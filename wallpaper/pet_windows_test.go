package main

import (
	"os"
	"runtime"
	"testing"
	"time"
)

// Run only in the opt-in GUI harness. These messages go to the test's own
// window. They don't move the real cursor or generate desktop-wide input.
func TestPetWindow(t *testing.T) {
	if os.Getenv("QUNXING_WINPET_TEST") != "1" {
		t.Skip("Optional interactive Windows test")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	menu := 0
	p, err := newPetWindow(func() { menu++ })
	if err != nil {
		t.Fatal(err)
	}
	defer p.close()
	if _, err := newPetWindow(nil); err == nil {
		t.Fatal("Accepted a duplicate pet window")
	}
	if style, _, _ := getStyle.Call(p.hwnd, ^uintptr(19)); style&exTransparent != 0 || style&(exLayered|exToolWindow|exNoActivate) != exLayered|exToolWindow|exNoActivate {
		t.Fatalf("Unexpected styles %#x", style)
	}
	await := func(index int) {
		t.Helper()
		limit := time.Now().Add(12 * time.Second)
		for time.Now().Before(limit) {
			p.tick(true, time.Now())
			if p.err != nil {
				t.Fatal(p.err)
			}
			if p.visible() && p.sheet.key == (petKey{index, p.stage.Dx()}) {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatal("Pending pet window", index)
	}
	await(36)
	p.raise()
	if active := foreground(); active == p.hwnd {
		t.Fatal("The pet stole focus")
	}
	send := uiUser.NewProc("SendMessageW")
	if status, _, _ := send.Call(p.hwnd, 0x21, 0, 0); status != 3 {
		t.Fatal("Activating click")
	}
	send.Call(p.hwnd, 0x201, 1, 0)
	send.Call(p.hwnd, 0x202, 0, 0)
	await(0)
	if !p.visible() || p.surface.dc == 0 || p.slot < 0 {
		t.Fatal("A tap did not paint a frame")
	}
	send.Call(p.hwnd, 0x205, 0, 0)
	if menu != 1 {
		t.Fatal("Context menu callback missing")
	}
	p.setPaused(true)
	p.setSize(150)
	p.setOriginal(true)
	p.play(3)
	await(57)
	held := p.position
	p.tick(true, time.Now().Add(3*time.Second))
	if held != p.position {
		t.Fatal("Paused pet moved")
	}
	p.resetPosition()
	p.setPaused(false)
	p.setOriginal(false)
	p.play(10)
	p.play(48)
	await(48)
	p.tick(false, time.Now())
	if visible, _, _ := isVisible.Call(p.hwnd); p.visible() || visible != 0 {
		t.Fatal("Failed to hide")
	}
	await(48)
	p.close()
	if p.hwnd != 0 || p.surface.dc != 0 || p.surface.data != nil || petLive != nil {
		t.Fatal("Pet resources not released")
	}
}
