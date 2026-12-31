package main

import (
	"image"
	"unsafe"
)

// A second alpha-hit-tested layer leaves the gap between the dragon and
// the controls transparent, and never takes focus from the text editor.
type petDock struct {
	hwnd         uintptr
	choose       func(uintptr)
	surface      surface
	dpi          int
	work, bounds image.Rectangle
	shown, open  bool
	hover, down  dockButton
	painted      dockFace
}

func (d *petDock) release() {
	if d.down != dockNone {
		d.down = dockNone
		if target, _, _ := uiUser.NewProc("GetCapture").Call(); target == d.hwnd {
			uiUser.NewProc("ReleaseCapture").Call()
		}
	}
}

func (d *petDock) hide() {
	d.release()
	d.open, d.hover = false, dockNone
	if d.shown {
		hideWindow.Call(d.hwnd, 0)
		d.shown = false
	}
}

func (d *petDock) close() {
	if d.hwnd != 0 {
		uiUser.NewProc("DestroyWindow").Call(d.hwnd)
		d.hwnd = 0
	}
	d.surface.close()
}

func (p *petWindow) syncDock() {
	d := &p.dock
	if d.hwnd == 0 || !p.shown {
		return
	}
	r := dockPlace(d.work, p.stage, d.dpi, d.open)
	if r.Empty() || !r.In(d.work) || !p.stage.Overlaps(d.work) {
		d.hide()
		return
	}
	face := dockFace{dpi: d.dpi, open: d.open, volume: p.sound.volume, size: p.percent, paused: p.player.paused, hover: d.hover, down: d.down}
	changed := d.painted != face
	if d.shown && !changed && d.bounds == r {
		return
	}
	if changed {
		s := &d.surface
		if !s.allocate(r.Dx(), r.Dy()) {
			d.hide()
			return
		}
		face.render(s.w, s.h, s.data)
		face.text(s)
		if !s.paint(d.hwnd, box{r.Min.X, r.Min.Y, r.Dx(), r.Dy()}, 255) {
			d.hide()
			d.painted = dockFace{}
			return
		}
		d.painted = face
		if d.bounds.Size() != r.Size() {
			// Some compositors ignore pixel alpha for input. Clip the region
			// on resize only, leaving one pixel for the antialiased edge.
			diameter := uintptr(min(s.h, dockPx(32, d.dpi)) - 2)
			region, _, _ := uiGDI.NewProc("CreateRoundRectRgn").Call(0, 0, uintptr(s.w+1), uintptr(s.h+1), diameter, diameter)
			if region != 0 {
				// A successful call transfers ownership of the region to Windows.
				if ok, _, _ := uiUser.NewProc("SetWindowRgn").Call(d.hwnd, region, 0); ok == 0 {
					uiGDI.NewProc("DeleteObject").Call(region)
				}
			}
		}
	}
	if !d.shown || !changed {
		flags := uintptr(1 | 0x10 | 0x200) // NOSIZE, NOACTIVATE, NOOWNERZORDER
		if d.shown {
			flags |= 4
		} else {
			flags |= 0x40
		}
		if ok, _, _ := setPosition.Call(d.hwnd, ^uintptr(0), uintptr(r.Min.X), uintptr(r.Min.Y), 0, 0, flags); ok == 0 {
			d.hide()
			return
		}
	}
	d.shown, d.bounds = true, r
}

func (f dockFace) text(s *surface) {
	panel := uiPanel{dpi: f.dpi}
	font := panel.font(12, 500)
	if font == 0 {
		return
	}
	defer uiGDI.NewProc("DeleteObject").Call(font)
	label := func(id dockButton, l, t, r, b int) {
		px := func(n int) int32 { return int32(dockPx(n, f.dpi)) }
		rect := uiRect{px(l), px(t), px(r), px(b)}
		uiTextAt(s.dc, font, uiText, rect, f.label(id), 0x25)
	}
	if !f.open {
		label(dockOpen, 28, 4, 65, 26)
	} else {
		for id := dockRandom; id <= dockFold; id++ {
			left := 4 + int(id-1)*dockCell
			label(id, left+1, 27, left+dockCell-1, 48)
		}
	}
	// DrawTextW can clear alpha in its glyphs. Labels only occupy the
	// opaque interior, so restore that band without filling the corners.
	uiGDI.NewProc("GdiFlush").Call()
	pad, top, bottom := 22, 4, 26
	if f.open {
		pad, top, bottom = 5, 27, 48
	}
	padding := dockPx(pad, f.dpi)
	for y := dockPx(top, f.dpi); y < dockPx(bottom, f.dpi); y++ {
		for x := padding; x < s.w-padding; x++ {
			s.data[4*(y*s.w+x)+3] = 255
		}
	}
}

func (p *petWindow) dockPress(id dockButton) {
	d := &p.dock
	switch id {
	case dockOpen, dockFold:
		d.hover = dockNone
		d.open = id == dockOpen
	case dockMore:
		if p.menu != nil {
			p.menu()
		}
	default:
		if command := d.painted.command(id, &p.player); command != 0 && d.choose != nil {
			d.choose(command)
		}
	}
}

func (d *petDock) hit(x, y int) dockButton {
	if x < 0 || x >= d.surface.w || y < 0 || y >= d.surface.h || d.surface.data[4*(y*d.surface.w+x)+3] == 0 {
		return dockNone
	}
	return d.painted.hit(x, y)
}

func (p *petWindow) dockProc(msg uint32, w, l uintptr) uintptr {
	d := &p.dock
	x, y := int(int16(l)), int(int16(l>>16))
	switch msg {
	case 0x84: // WM_NCHITTEST uses screen coordinates, including negative origins.
		if d.hit(x-d.bounds.Min.X, y-d.bounds.Min.Y) == dockNone {
			return ^uintptr(0)
		}
		return 1
	case 0x21: // MA_NOACTIVATE
		return 3
	case 0x14:
		return 1
	case 0x10:
		return 0
	case 0x200: // WM_MOUSEMOVE
		if !d.shown {
			return 0
		}
		if w&1 == 0 {
			d.release()
		}
		next := d.hit(x, y)
		if next == d.hover {
			return 0
		}
		d.hover = next
		if next != dockNone {
			track := struct {
				size, flags uint32
				window      uintptr
				delay       uint32
			}{flags: 2, window: d.hwnd}
			track.size = uint32(unsafe.Sizeof(track))
			uiUser.NewProc("TrackMouseEvent").Call(uintptr(unsafe.Pointer(&track)))
		}
	case 0x2a3: // WM_MOUSELEAVE
		d.hover = dockNone
	case 0x201: // WM_LBUTTONDOWN
		if d.shown {
			d.down = d.hit(x, y)
			if d.down != dockNone {
				uiUser.NewProc("SetCapture").Call(d.hwnd)
			}
		}
	case 0x202: // WM_LBUTTONUP
		id := d.down
		d.release()
		if d.shown && id != dockNone && id == d.hit(x, y) {
			p.dockPress(id)
		}
	case 0x205: // WM_RBUTTONUP
		d.release()
		if d.shown {
			p.dockPress(dockMore)
		}
	case 0x1f, 0x215: // WM_CANCELMODE, WM_CAPTURECHANGED
		d.release()
	default:
		result, _, _ := defWindowProc.Call(d.hwnd, uintptr(msg), w, l)
		return result
	}
	if d.shown {
		p.syncDock()
	}
	return 0
}
