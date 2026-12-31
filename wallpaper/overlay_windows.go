package main

import (
	"syscall"
	"unsafe"
)

const (
	exNoActivate  = 0x08000000
	exLayered     = 0x00080000
	exTransparent = 0x00000020
	exToolWindow  = 0x00000080
)

var (
	defWindowProc = uiUser.NewProc("DefWindowProcW")
	windowAtom    uintptr
)

func windowProc(window uintptr, code uint32, wParam, lParam uintptr) uintptr {
	switch code {
	case 0x0084: // WM_NCHITTEST: HTTRANSPARENT
		return ^uintptr(0)
	case 0x0021: // WM_MOUSEACTIVATE: MA_NOACTIVATE
		return 3
	case 0x0014: // WM_ERASEBKGND
		return 1
	case 0x0002: // WM_DESTROY
		return 0
	}
	result, _, _ := defWindowProc.Call(window, uintptr(code), wParam, lParam)
	return result
}

func newWindow() uintptr {
	instance, _, _ := uiKernel.NewProc("GetModuleHandleW").Call(0)
	if windowAtom == 0 {
		name, _ := syscall.UTF16PtrFromString("QunxingMoonrise")
		class := uiClassInfo{proc: syscall.NewCallback(windowProc), instance: instance, name: name}
		class.size = uint32(unsafe.Sizeof(class))
		windowAtom, _, _ = uiUser.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&class)))
		if windowAtom == 0 {
			return 0
		}
	}
	const wsPopup = 0x80000000
	// WS_EX_TRANSPARENT on a layered window passes mouse input through the
	// entire image, including opaque pixels. No owner or input hook is used.
	window, _, _ := uiUser.NewProc("CreateWindowExW").Call(
		exNoActivate|exLayered|exTransparent|exToolWindow, windowAtom, 0, wsPopup,
		0, 0, 1, 1, 0, 0, instance, 0)
	return window
}
