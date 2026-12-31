package main

import (
	"bytes"
	"os"
	"runtime"
	"testing"
	"unsafe"
)

// Use only the test's own synthetic target. Never discover or modify a live
// Codex instance or synthesize input in the user's desktop session.
func TestFollowSurface(t *testing.T) {
	if os.Getenv("QUNXING_WINPET_TEST") != "1" {
		t.Skip("Optional interactive Windows test")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	instance, _, _ := uiKernel.NewProc("GetModuleHandleW").Call(0)
	window, _, err := uiUser.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(uiString("STATIC"))),
		uintptr(unsafe.Pointer(uiString("Group wallpaper test"))), 0x90000000, 10, 20, 716, 458, 0, 0, instance, 0)
	if window == 0 {
		t.Fatal("creating synthetic window", err)
	}
	defer uiUser.NewProc("DestroyWindow").Call(window)
	uiUser.NewProc("SetForegroundWindow").Call(window)
	if foreground() != window {
		t.Fatal("test window requires interactive foreground access")
	}
	var filter tracker
	if filter.matches(window) {
		t.Fatal("unrelated foreground accepted")
	}
	sky, decodeErr := decodeSky(art)
	if decodeErr != nil {
		t.Fatal(decodeErr)
	}
	o := overlay{art: sky}
	defer o.canvas.close()
	defer o.hide()
	b := box{10, 20, 716, 458}
	visible := func(b box, a byte) {
		t.Helper()
		if !o.show(window, b, a) || !o.shown || o.target != window || o.hwnd == 0 || foreground() != window {
			t.Fatal("non-activating overlay failed")
		}
		if v, _, _ := isVisible.Call(o.hwnd); v == 0 {
			t.Fatal("wallpaper hidden")
		}
		const flags = exLayered | exTransparent | exNoActivate | exToolWindow
		if style, _, _ := getStyle.Call(o.hwnd, ^uintptr(19)); style&flags != flags {
			t.Fatal("wallpaper must remain click-through")
		}
		if hit, _, _ := uiUser.NewProc("SendMessageW").Call(o.hwnd, 0x84, 0, 0); hit != ^uintptr(0) {
			t.Fatal("opaque hit test")
		}
		var bounds uiRect
		ok, _, _ := uiUser.NewProc("GetWindowRect").Call(o.hwnd, uintptr(unsafe.Pointer(&bounds)))
		if ok == 0 || bounds != (uiRect{int32(b.x), int32(b.y), int32(b.x + b.w), int32(b.y + b.h)}) {
			t.Fatal("moved or resized incorrectly", bounds, b)
		}
	}
	for range 3 {
		visible(b, 134)
		dc := o.canvas.dc
		starred := bytes.Clone(o.canvas.data)
		o.plain = true
		visible(b, 134)
		if bytes.Equal(starred, o.canvas.data) {
			t.Fatal("style switch retained stale frame")
		}
		o.plain = false
		visible(b, 134)
		if !bytes.Equal(starred, o.canvas.data) {
			t.Fatal("style switch blended twice")
		}
		o.dpi = 144
		visible(b, 134)
		if bytes.Equal(starred, o.canvas.data) {
			t.Fatal("cached frame at wrong DPI")
		}
		o.dpi = 96
		visible(b, 134)
		b.x += 8
		visible(b, 134)
		visible(b, 181)
		if dc != o.canvas.dc || o.opacity != 181 {
			t.Fatal("reallocated the image during a move or opacity change")
		}
		b.w -= 12
		b.h += 8
		visible(b, 82)
		hwnd := o.hwnd
		o.hide()
		if ok, _, _ := uiUser.NewProc("IsWindow").Call(hwnd); ok != 0 || o.hwnd != 0 || o.shown || o.target != 0 {
			t.Fatal("overlay left behind after losing focus")
		}
	}
	o.canvas.close()
	if o.canvas.dc != 0 || o.canvas.data != nil {
		t.Fatal("GDI cleanup incomplete")
	}
}
