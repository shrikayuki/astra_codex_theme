package main

import "unsafe"

var (
	gdi          = systemLibrary("gdi32.dll")
	createDC     = gdi.NewProc("CreateCompatibleDC")
	createBitmap = gdi.NewProc("CreateDIBSection")
	selectBitmap = gdi.NewProc("SelectObject")
	deleteBitmap = gdi.NewProc("DeleteObject")
	deleteDC     = gdi.NewProc("DeleteDC")
	updateLayer  = user.NewProc("UpdateLayeredWindow")
	setPosition  = user.NewProc("SetWindowPos")
	hideWindow   = user.NewProc("ShowWindow")
)

type point struct{ x, y int32 }
type dibInfo struct {
	size                     uint32
	width, height            int32
	planes, bits             uint16
	compression, imageSize   uint32
	xResolution, yResolution int32
	used, important          uint32
	rgbQuad                  uint32
}

type surface struct {
	dc, bitmap, original uintptr
	w, h                 int
}

func (s *surface) close() {
	if s.original != 0 {
		selectBitmap.Call(s.dc, s.original)
	}
	if s.bitmap != 0 {
		deleteBitmap.Call(s.bitmap)
	}
	if s.dc != 0 {
		deleteDC.Call(s.dc)
	}
	*s = surface{}
}

func (s *surface) resize(art []pixels, w, h int) bool {
	if s.w == w && s.h == h {
		return true
	}
	s.close()
	s.dc, _, _ = createDC.Call(0)
	if s.dc == 0 {
		return false
	}
	info := dibInfo{size: 40, width: int32(w), height: -int32(h), planes: 1, bits: 32}
	var ptr unsafe.Pointer
	s.bitmap, _, _ = createBitmap.Call(s.dc, uintptr(unsafe.Pointer(&info)), 0, uintptr(unsafe.Pointer(&ptr)), 0, 0)
	if s.bitmap == 0 || ptr == nil {
		s.close()
		return false
	}
	old, _, _ := selectBitmap.Call(s.dc, s.bitmap)
	if old == 0 || old == ^uintptr(0) {
		s.close()
		return false
	}
	s.original = old
	scale(art, w, h, unsafe.Slice((*byte)(ptr), w*h*4))
	s.w, s.h = w, h
	return true
}

func (s *surface) paint(hwnd uintptr, b box, alpha byte) bool {
	at, size, zero := point{int32(b.x), int32(b.y)}, point{int32(b.w), int32(b.h)}, point{}
	// AC_SRC_OVER, no flags, global opacity, AC_SRC_ALPHA.
	blend := [4]byte{0, 0, alpha, 1}
	const ulwAlpha = 2
	ok, _, _ := updateLayer.Call(hwnd, 0, uintptr(unsafe.Pointer(&at)), uintptr(unsafe.Pointer(&size)), s.dc,
		uintptr(unsafe.Pointer(&zero)), 0, uintptr(unsafe.Pointer(&blend)), ulwAlpha)
	return ok != 0
}

type overlay struct {
	hwnd    uintptr
	art     []pixels
	target  tracker
	canvas  surface
	shown   bool
	last    box
	opacity byte
}

func (o *overlay) hide() {
	if o.shown {
		const swHide = 0
		hideWindow.Call(o.hwnd, swHide)
		o.shown = false
	}
}

func (o *overlay) show(target uintptr, b box, alpha byte) bool {
	const (
		noSize        = 0x0001
		noZOrder      = 0x0004
		noActivate    = 0x0010
		showWindow    = 0x0040
		noOwnerZOrder = 0x0200
		topmost       = ^uintptr(0)
	)
	if o.shown && o.last == b && o.opacity == alpha {
		return true
	}
	repaint := !o.shown || o.opacity != alpha || o.last.w != b.w || o.last.h != b.h
	if repaint && !o.canvas.resize(o.art, b.w, b.h) {
		return false
	}
	// The user may have changed apps while the bitmap was being resampled.
	if foreground() != target {
		return false
	}
	if repaint && !o.canvas.paint(o.hwnd, b, alpha) {
		return false
	}
	if !o.shown || !repaint {
		flags := uintptr(noSize | noActivate | noOwnerZOrder)
		if o.shown {
			flags |= noZOrder
		} else {
			flags |= showWindow
		}
		ok, _, _ := setPosition.Call(o.hwnd, topmost, uintptr(b.x), uintptr(b.y), 0, 0, flags)
		if ok == 0 {
			return false
		}
	}
	o.shown, o.last, o.opacity = true, b, alpha
	return true
}

func (o *overlay) tick(m mode) uintptr {
	if m == off {
		o.hide()
		o.target = tracker{}
		return 750 // no foreground queries while off
	}
	target, b, ok := o.target.target(o.art[0])
	if !ok || !o.show(target, b, m.alpha()) {
		o.hide()
		return 175
	}
	return 40
}
