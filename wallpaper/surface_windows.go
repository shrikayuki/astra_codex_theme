package main

import "unsafe"

var (
	createDC     = uiGDI.NewProc("CreateCompatibleDC")
	createBitmap = uiGDI.NewProc("CreateDIBSection")
	selectBitmap = uiGDI.NewProc("SelectObject")
	deleteBitmap = uiGDI.NewProc("DeleteObject")
	deleteDC     = uiGDI.NewProc("DeleteDC")
	updateLayer  = uiUser.NewProc("UpdateLayeredWindow")
	setPosition  = uiUser.NewProc("SetWindowPos")
	hideWindow   = uiUser.NewProc("ShowWindow")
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
	data                 []byte // DIB storage, valid until close()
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

// Both the background and the pet use a single top-down premultiplied DIB.
// Only size changes allocate a new bitmap.
func (s *surface) allocate(w, h int) bool {
	if w <= 0 || h <= 0 || w > 16384 || h > 16384 || w*h > 36000000 {
		return false
	}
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
	s.data = unsafe.Slice((*byte)(ptr), w*h*4)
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
	hwnd                uintptr
	art                 pixels
	target              uintptr
	canvas              surface
	shown               bool
	last                box
	opacity             byte
	plain, paintedPlain bool
	dpi, paintedDPI     int
}

func (o *overlay) hide() {
	// Remove the entire topmost window on loss of focus. Do not leave an
	// invisible or stale, screen-sized surface over the next app. Keep only
	// the cached pixels so restoring the same size is immediate.
	if o.hwnd != 0 {
		uiUser.NewProc("DestroyWindow").Call(o.hwnd)
		o.hwnd = 0
	}
	o.target, o.shown = 0, false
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
	// Cache the composite across moves, focus changes and opacity changes.
	// A DPI or style change can invalidate an otherwise equal size.
	redraw := o.canvas.w != b.w || o.canvas.h != b.h || o.paintedPlain != o.plain || o.paintedDPI != o.dpi
	if !redraw && o.shown && o.target == target && o.last == b && o.opacity == alpha {
		return true
	}
	repaint := redraw || !o.shown || o.opacity != alpha
	if redraw {
		if !o.canvas.allocate(b.w, b.h) {
			return false
		}
		renderSky(o.art, b.w, b.h, o.dpi, o.canvas.data)
		if !o.plain {
			drawOrbit(o.canvas.data, b.w, b.h, o.dpi)
		}
		o.paintedPlain, o.paintedDPI = o.plain, o.dpi
	}
	// The user may have changed apps while the bitmap was being resampled.
	if foreground() != target {
		return false
	}
	if o.hwnd == 0 {
		o.hwnd = newWindow()
		if o.hwnd == 0 {
			return false
		}
	}
	if repaint && !o.canvas.paint(o.hwnd, b, alpha) {
		return false
	}
	if !o.shown || o.target != target || !repaint {
		flags := uintptr(noSize | noActivate | noOwnerZOrder)
		if o.shown && o.target == target {
			flags |= noZOrder
		} else {
			flags |= showWindow
		}
		ok, _, _ := setPosition.Call(o.hwnd, topmost, uintptr(b.x), uintptr(b.y), 0, 0, flags)
		if ok == 0 {
			return false
		}
	}
	o.target = target
	o.shown, o.last, o.opacity = true, b, alpha
	return true
}
