package main

import (
	"syscall"
	"time"
	"unsafe"
)

var (
	getFamily      = uiKernel.NewProc("GetPackageFamilyName")
	getForeground  = uiUser.NewProc("GetForegroundWindow")
	getAncestor    = uiUser.NewProc("GetAncestor")
	getWindow      = uiUser.NewProc("GetWindow")
	getStyle       = uiUser.NewProc("GetWindowLongPtrW")
	getClassName   = uiUser.NewProc("GetClassNameW")
	isVisible      = uiUser.NewProc("IsWindowVisible")
	isMinimized    = uiUser.NewProc("IsIconic")
	getProcessID   = uiUser.NewProc("GetWindowThreadProcessId")
	queryImage     = uiKernel.NewProc("QueryFullProcessImageNameW")
	getDPI         = uiUser.NewProc("GetDpiForWindow")
	getClientRect  = uiUser.NewProc("GetClientRect")
	clientToScreen = uiUser.NewProc("ClientToScreen")
)

type tracker struct {
	window uintptr
	pid    uint32
	ok     bool
	until  time.Time
	dpi    int
}

// Query the executable name of this single foreground candidate. No process
// enumeration, window text, process memory, file access or screen capture.
func matchImage(pid uint32, class string) bool {
	const processQueryLimitedInformation = 0x1000
	handle, err := syscall.OpenProcess(processQueryLimitedInformation, false, pid)
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(handle)
	var path [32768]uint16
	n := uint32(len(path))
	ok, _, _ := queryImage.Call(uintptr(handle), 0, uintptr(unsafe.Pointer(&path[0])), uintptr(unsafe.Pointer(&n)))
	if ok == 0 || n == 0 || n > uint32(len(path)) {
		return false
	}
	var family [256]uint16
	count := uint32(len(family))
	var registered string
	if getFamily.Find() == nil {
		if result, _, _ := getFamily.Call(uintptr(handle), uintptr(unsafe.Pointer(&count)), uintptr(unsafe.Pointer(&family[0]))); result == 0 && count <= uint32(len(family)) {
			registered = syscall.UTF16ToString(family[:count])
		}
	}
	return codexWindow(syscall.UTF16ToString(path[:n]), registered, class)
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
	if n == 0 || n >= uintptr(len(class)) {
		return false
	}

	cls := syscall.UTF16ToString(class[:n])
	if cls != "Chrome_WidgetWin_1" && cls != "Chrome_WidgetWin_0" {
		return false
	}
	var pid uint32
	if v, _, _ := getProcessID.Call(hwnd, uintptr(unsafe.Pointer(&pid))); v == 0 || pid == 0 {
		return false
	}
	if hwnd != t.window || pid != t.pid || time.Now().After(t.until) {
		*t = tracker{window: hwnd, pid: pid, ok: matchImage(pid, cls), until: time.Now().Add(2 * time.Second)}
	}
	return t.ok
}

func (t *tracker) target() (uintptr, box, bool) {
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
	if dpi == 0 {
		dpi = 96
	}
	t.dpi = int(dpi)
	return hwnd, client, usable(client, t.dpi)
}
