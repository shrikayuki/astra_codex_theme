package main

import (
	"os"
	"runtime"
	"testing"
	"time"
)

// Exercise only our own layered window, without moving the system cursor.
func TestDockWindow(t *testing.T) {
	if os.Getenv("QUNXING_WINPET_TEST") != "1" {
		t.Skip("Optional Windows dock test")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	var menus int
	var chosen uintptr
	p, err := newPetWindow(func() { menus++ })
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	d := &p.dock
	d.choose = func(command uintptr) { chosen = command }
	until := time.Now().Add(10 * time.Second)
	for !d.shown && time.Now().Before(until) {
		p.tick(true, time.Now())
		time.Sleep(10 * time.Millisecond)
	}
	if !d.shown || d.open || d.hwnd == 0 || !d.bounds.In(d.work) || d.bounds.Min.Y <= p.stage.Max.Y {
		t.Fatal("Hidden or misplaced gear")
	}
	if style, _, _ := getStyle.Call(d.hwnd, ^uintptr(19)); style&(exLayered|exToolWindow|exNoActivate|exTransparent) != exLayered|exToolWindow|exNoActivate {
		t.Fatal("Unexpected style", style)
	}
	send := uiUser.NewProc("SendMessageW")
	if result, _, _ := send.Call(d.hwnd, 0x21, 0, 0); result != 3 {
		t.Fatal("Settings steal focus")
	}
	at := func(x, y int) uintptr { return uintptr(dockPx(x, d.dpi)) | uintptr(dockPx(y, d.dpi))<<16 }
	click := func(where uintptr) {
		send.Call(d.hwnd, 0x201, 1, where)
		send.Call(d.hwnd, 0x202, 0, where)
	}
	corner := uintptr(uint16(d.bounds.Min.X)) | uintptr(uint16(d.bounds.Min.Y))<<16
	if result, _, _ := send.Call(d.hwnd, 0x84, 0, corner); result != ^uintptr(0) {
		t.Fatal("Unexpected hit on dock corner")
	}
	click(0)
	if d.open {
		t.Fatal("Transparent corner triggered controls")
	}
	click(at(44, 15))
	if !d.open {
		t.Fatal("Failed to open dock")
	}
	send.Call(d.hwnd, 0x201, 1, at(70, 24))
	send.Call(d.hwnd, 0x202, 0, at(114, 24))
	if chosen != 0 {
		t.Fatal("Mismatched press and release activated an action")
	}
	click(at(70, 24))
	if chosen != 25 {
		t.Fatal("Missing pause")
	}
	click(at(114, 24))
	if chosen != 41 {
		t.Fatal("Missing volume change")
	}
	click(at(158, 24))
	if chosen != 32 {
		t.Fatal("Missing size change")
	}
	click(at(202, 24))
	if menus != 1 {
		t.Fatal("Missing context menu")
	}
	click(at(246, 24))
	if d.open || foreground() == d.hwnd {
		t.Fatal("Failed to fold controls without activation")
	}
	click(at(44, 15))
	p.tick(false, time.Now())
	if d.shown || d.open {
		t.Fatal("Dock remained visible without the pet")
	}
	p.tick(true, time.Now())
	if !d.shown || d.open {
		t.Fatal("Dock did not return collapsed")
	}
	p.close()
	if d.hwnd != 0 || d.surface.dc != 0 || d.surface.data != nil {
		t.Fatal("Dock resources were retained")
	}
}
