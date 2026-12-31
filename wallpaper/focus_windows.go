package main

import (
	"os"
	"strings"
	"syscall"
	"unsafe"
)

// A user can unpack a new version while the previous one is still running.
// Never silently send a launch request to a different copy or an older build.
func sameCompanion(hwnd uintptr) bool {
	var pid uint32
	if ok, _, _ := getProcessID.Call(hwnd, uintptr(unsafe.Pointer(&pid))); ok == 0 || pid == 0 {
		return false
	}
	h, err := syscall.OpenProcess(0x1000, false, pid) // PROCESS_QUERY_LIMITED_INFORMATION
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(h)
	var path [32768]uint16
	n := uint32(len(path))
	ok, _, _ := queryImage.Call(uintptr(h), 0, uintptr(unsafe.Pointer(&path[0])), uintptr(unsafe.Pointer(&n)))
	current, err := os.Executable()
	if ok == 0 || n == 0 || err != nil {
		return false
	}
	other := syscall.UTF16ToString(path[:n])
	if strings.EqualFold(current, other) {
		return true
	}
	a, err1 := os.Stat(current)
	b, err2 := os.Stat(other)
	return err1 == nil && err2 == nil && os.SameFile(a, b)
}

// Reuse only a window belonging to the exact live app that this panel
// launched. Ignore tool windows, pop-ups, pet overlays and unrelated apps.
// A window title (which could include a thread name) is never queried.
func (c *childProcess) focus() bool {
	if c.pid == 0 {
		return false
	}
	find := uiUser.NewProc("FindWindowExW")
	for _, cls := range []string{"Chrome_WidgetWin_1", "Chrome_WidgetWin_0"} {
		var prev uintptr
		name := uiString(cls)
		for range 256 {
			hwnd, _, _ := find.Call(0, prev, uintptr(unsafe.Pointer(name)), 0)
			if hwnd == 0 || hwnd == prev {
				break
			}
			prev = hwnd
			var pid uint32
			getProcessID.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
			if pid != c.pid {
				continue
			}
			if visible, _, _ := isVisible.Call(hwnd); visible == 0 {
				continue
			}
			if owner, _, _ := getWindow.Call(hwnd, 4); owner != 0 {
				continue
			}
			if style, _, _ := getStyle.Call(hwnd, ^uintptr(19)); style&(exNoActivate|exToolWindow|exTransparent) != 0 {
				continue
			}
			select {
			case <-c.done:
				return false
			default:
			}
			if minimized, _, _ := isMinimized.Call(hwnd); minimized != 0 {
				uiUser.NewProc("ShowWindowAsync").Call(hwnd, 9) // SW_RESTORE
			}
			// Windows may choose to flash the taskbar instead of moving focus.
			uiUser.NewProc("SetForegroundWindow").Call(hwnd)
			return true
		}
	}
	return false
}
