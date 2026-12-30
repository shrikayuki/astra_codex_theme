package main

import (
	"syscall"
	"time"
	"unsafe"
)

var (
	getForeground  = user.NewProc("GetForegroundWindow")
	getAncestor    = user.NewProc("GetAncestor")
	getWindow      = user.NewProc("GetWindow")
	getStyle       = user.NewProc("GetWindowLongPtrW")
	getClassName   = user.NewProc("GetClassNameW")
	isVisible      = user.NewProc("IsWindowVisible")
	isMinimized    = user.NewProc("IsIconic")
	getProcessID   = user.NewProc("GetWindowThreadProcessId")
	queryImage     = kernel.NewProc("QueryFullProcessImageNameW")
	getDPI         = user.NewProc("GetDpiForWindow")
	getClientRect  = user.NewProc("GetClientRect")
	clientToScreen = user.NewProc("ClientToScreen")
)

type tracker struct {
	window uintptr
	pid    uint32
	ok     bool
	until  time.Time
}

// Query the executable name of this single foreground candidate. No process
// enumeration, window text, process memory, file access or screen capture.
func matchImage(pid uint32) bool {
	const processQueryLimitedInformation = 0x1000
	handle, err := syscall.OpenProcess(processQueryLimitedInformation, false, pid)
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(handle)
	var path [32768]uint16
	n := uint32(len(path))
	ok, _, _ := queryImage.Call(uintptr(handle), 0, uintptr(unsafe.Pointer(&path[0])), uintptr(unsafe.Pointer(&n)))
	return ok != 0 && n > 0 && n <= uint32(len(path)) && isCodex(syscall.UTF16ToString(path[:n]))
}

func foreground() uintptr {
	hwnd, _, _ := getForeground.Call()
	return hwnd
}

func (t *tracker) matches(hwnd uintptr) bool {
	if hwnd == 0 {
		return false
	}
	if v, _, _ := isVisible.Call(hwnd); v == 0 {
		return false
	}
	if v, _, _ := isMinimized.Call(hwnd); v != 0 {
		return false
	}
	if v, _, _ := getAncestor.Call(hwnd, 2); v != hwnd {
		return false
	} // GA_ROOT
	if owner, _, _ := getWindow.Call(hwnd, 4); owner != 0 {
		return false
	} // GW_OWNER
	const gwlExStyle = ^uintptr(19)
	flags, _, _ := getStyle.Call(hwnd, gwlExStyle)
	if flags&(exNoActivate|exToolWindow|exTransparent) != 0 {
		return false
	}
	var class [64]uint16
	n, _, _ := getClassName.Call(hwnd, uintptr(unsafe.Pointer(&class[0])), uintptr(len(class)))
	if n == 0 || !isMainClass(syscall.UTF16ToString(class[:n])) {
		return false
	}

	var pid uint32
	if v, _, _ := getProcessID.Call(hwnd, uintptr(unsafe.Pointer(&pid))); v == 0 || pid == 0 {
		return false
	}
	if hwnd != t.window || pid != t.pid || time.Now().After(t.until) {
		*t = tracker{hwnd, pid, matchImage(pid), time.Now().Add(2 * time.Second)}
	}
	return t.ok
}

func (t *tracker) target(art pixels) (uintptr, box, bool) {
	hwnd := foreground()
	if !t.matches(hwnd) {
		return 0, box{}, false
	}
	var rect struct{ left, top, right, bottom int32 }
	if ok, _, _ := getClientRect.Call(hwnd, uintptr(unsafe.Pointer(&rect))); ok == 0 {
		return 0, box{}, false
	}
	origin := point{rect.left, rect.top}
	if ok, _, _ := clientToScreen.Call(hwnd, uintptr(unsafe.Pointer(&origin))); ok == 0 {
		return 0, box{}, false
	}
	dpi := uintptr(96)
	if getDPI.Find() == nil {
		dpi, _, _ = getDPI.Call(hwnd)
	}
	client := box{int(origin.x), int(origin.y), int(rect.right) - int(rect.left), int(rect.bottom) - int(rect.top)}
	b, ok := placement(client, int(dpi), art.w, art.h)
	return hwnd, b, ok
}
