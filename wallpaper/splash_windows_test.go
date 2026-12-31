package main

import (
	"os"
	"runtime"
	"testing"
	"unsafe"
)

func TestSplashWindow(t *testing.T) {
	if os.Getenv("QUNXING_WINPET_TEST") != "1" {
		t.Skip("Optional GUI test")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	parent, _, err := uiUser.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(uiString("STATIC"))),
		uintptr(unsafe.Pointer(uiString("Splash test"))), 0x90000000, 4, 4, 480, 360, 0, 0, 0, 0)
	if parent == 0 {
		t.Fatal(err)
	}
	defer uiUser.NewProc("DestroyWindow").Call(parent)
	p := uiPanel{hwnd: parent, prefs: preferences{SkipSplash: true}}
	defer p.finishSplash(false)
	if p.playSplash(splashCodex) || p.playSplash(splashPanel) {
		t.Fatal("Splash opened while disabled")
	}
	for _, kind := range []splashKind{splashReplay, splashPanel, splashCodex} {
		if !p.playSplash(kind) {
			t.Fatal("Cannot show the splash", kind)
		}
		p.prefs.SkipSplash = false
		s := &p.intro
		window := s.hwnd
		if window == 0 || foreground() == window || s.surface.dc == 0 {
			t.Fatal("Splash not passive")
		}
		if v, _, _ := isVisible.Call(window); v == 0 {
			t.Fatal("Not visible")
		}
		if v, _, _ := uiUser.NewProc("SendMessageW").Call(window, 0x21, 0, 0); v != 3 {
			t.Fatal("Took keyboard focus")
		}
		p.stepSplash(s.started.Add(splashDuration / 2))
		if s.hwnd != window {
			t.Fatal("Reallocated window")
		}
		switch kind {
		case splashPanel:
			p.finishSplash(false)
		case splashCodex:
			p.confirmed = true
			p.stepSplash(s.started)
		default:
			p.stepSplash(s.started.Add(splashDuration))
		}
		if ok, _, _ := uiUser.NewProc("IsWindow").Call(window); ok != 0 || s.surface.dc != 0 || s.base != nil || s.hwnd != 0 {
			t.Fatal("Splash resources leaked")
		}
	}
}
