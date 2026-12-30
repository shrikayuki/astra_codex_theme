// Qunxing-Backdrop is a non-activating, transparent Windows overlay.
// The Electron parent owns its lifetime via stdin. It has no saved settings.
package main

import (
	_ "embed"
	"os"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"syscall"
	"unsafe"
)

// tools/backdrop.cjs prepares the PNG in an isolated build directory.
//
//go:embed portrait.png
var portrait []byte

const (
	exNoActivate  = 0x08000000
	exLayered     = 0x00080000
	exTransparent = 0x00000020
	exToolWindow  = 0x00000080
	wmTimer       = 0x0113
	wmControl     = 0x8001 // WM_APP + 1 only wakes the UI; parameters are ignored.
)

var (
	kernel          = syscall.NewLazyDLL("kernel32.dll")
	user            = systemLibrary("user32.dll")
	defWindowProc   = user.NewProc("DefWindowProcW")
	getMessage      = user.NewProc("GetMessageW")
	dispatchMessage = user.NewProc("DispatchMessageW")
	postMessage     = user.NewProc("PostMessageW")
	setTimer        = user.NewProc("SetTimer")
)

func systemLibrary(name string) *syscall.LazyDLL {
	var dir [32768]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&dir[0])), uintptr(len(dir)))
	if n == 0 || n >= uintptr(len(dir)) {
		os.Exit(1)
	}
	return syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(dir[:n]), name))
}

type windowClass struct {
	size, style                        uint32
	proc                               uintptr
	classExtra, windowExtra            int32
	instance, icon, cursor, background uintptr
	menuName, className                *uint16
	smallIcon                          uintptr
}

type message struct {
	window         uintptr
	code           uint32
	wParam, lParam uintptr
	time           uint32
	where          point
	private        uint32
}

func windowProc(window uintptr, code uint32, wParam, lParam uintptr) uintptr {
	switch code {
	case 0x0084: // WM_NCHITTEST: HTTRANSPARENT
		return ^uintptr(0)
	case 0x0021: // WM_MOUSEACTIVATE: MA_NOACTIVATE
		return 3
	case 0x0014: // WM_ERASEBKGND
		return 1
	case 0x0002: // WM_DESTROY
		user.NewProc("PostQuitMessage").Call(0)
		return 0
	}
	result, _, _ := defWindowProc.Call(window, uintptr(code), wParam, lParam)
	return result
}

func newWindow() uintptr {
	// Per-monitor awareness applies only to this helper.
	dpi := user.NewProc("SetProcessDpiAwarenessContext")
	if dpi.Find() == nil {
		dpi.Call(^uintptr(3)) // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
	} else {
		user.NewProc("SetProcessDPIAware").Call()
	}
	name, _ := syscall.UTF16PtrFromString("QunxingBackdrop")
	instance, _, _ := kernel.NewProc("GetModuleHandleW").Call(0)
	class := windowClass{proc: syscall.NewCallback(windowProc), instance: instance, className: name}
	class.size = uint32(unsafe.Sizeof(class))
	atom, _, _ := user.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&class)))
	if atom == 0 {
		return 0
	}
	const wsPopup = 0x80000000
	// WS_EX_TRANSPARENT on a layered window passes mouse input through the
	// entire image, including opaque pixels. No owner or input hook is used.
	window, _, _ := user.NewProc("CreateWindowExW").Call(
		exNoActivate|exLayered|exTransparent|exToolWindow, atom, 0, wsPopup,
		0, 0, 1, 1, 0, 0, instance, 0)
	return window
}

func run() bool {
	art, err := decodePortrait(portrait)
	if err != nil {
		return false
	}
	window := newWindow()
	if window == 0 {
		return false
	}
	defer user.NewProc("DestroyWindow").Call(window)
	o := overlay{hwnd: window, art: art}
	defer o.canvas.close()
	defer o.hide()

	var selected atomic.Uint32
	go commands(os.Stdin, func(m mode) {
		selected.Store(uint32(m))
		postMessage.Call(window, wmControl, 0, 0)
	})

	const timerID = 1
	var interval uintptr
	defer user.NewProc("KillTimer").Call(window, timerID)
	for {
		m := mode(selected.Load())
		if m == quit {
			return true
		}
		if next := o.tick(m); interval != next {
			ok, _, _ := setTimer.Call(window, timerID, next, 0)
			if ok == 0 {
				return false
			}
			interval = next
		}
		for {
			var msg message
			status, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
			if int32(status) <= 0 {
				return status == 0
			}
			if msg.window == window && (msg.code == wmTimer || msg.code == wmControl) {
				break
			}
			dispatchMessage.Call(uintptr(unsafe.Pointer(&msg)))
		}
	}
}

func main() {
	runtime.LockOSThread()
	if !run() {
		os.Exit(1)
	}
}
