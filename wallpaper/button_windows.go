package main

import (
	"math"
	"unsafe"
)

// Antialiased night-glass faces for real Win32 buttons. The native button
// still owns its accessible name, focus, default action and keyboard input.
func (p *uiPanel) drawButton(i int, item *uiItem) {
	bounds := item.area
	w, h := int(bounds.right-bounds.left), int(bounds.bottom-bounds.top)
	if w <= 0 || h <= 0 || w*h > 4_000_000 {
		return
	}
	dark := dockColor{15, 17, 37}
	ink := uintptr(uiText)
	left, right, rim := dockColor{38, 38, 72}, dockColor{27, 32, 60}, dockColor{75, 77, 123}
	lead := i == 9 || i == 11
	if lead || i == p.choice {
		left, right, rim = dockColor{167, 215, 255}, dockColor{218, 176, 255}, dockColor{238, 225, 255}
		ink = uiNight
	} else if i == 12 || i == 10 && p.preopen() {
		left, right, rim = dockColor{187, 244, 255}, dockColor{156, 192, 246}, dockColor{215, 248, 255}
		ink = uiNight
	} else if i == 7 && !p.prefs.PlainSky || i == 14 && !p.prefs.SkipSplash {
		left, right, rim = dockColor{58, 45, 94}, dockColor{39, 37, 75}, dockColor{137, 113, 198}
		ink = 0xffd9ed
	} else if i == 8 && p.prefs.Sound > 0 {
		left, right, rim = dockColor{31, 58, 85}, dockColor{24, 42, 64}, dockColor{66, 132, 162}
		ink = 0xffefab
	}
	if item.state&1 != 0 {
		left, right = dockColor{143, 153, 226}, dockColor{216, 154, 215}
		ink = uiNight
	} else if item.state&4 != 0 {
		left, right, rim = dark, dark, dockColor{52, 55, 82}
		ink = 0x9c958b
	}
	scale := float64(p.dpi) / 96
	cw, ch := float64(w)/2, float64(h)/2
	radius := min(10*scale, ch)
	frame := make([]byte, 4*w*h)
	for y := range h {
		dy := float64(y) + .5 - ch
		for x := range w {
			dx := float64(x) + .5 - cw
			edge := dockRound(dx, dy, cw, ch, radius)
			c := left.mix(right, .5+.47*dx/cw+.13*dy/ch)
			if lead {
				// Small symmetrical four-point stars on the primary action.
				ax, ay := math.Abs(math.Abs(dx)-cw+22*scale), math.Abs(dy)
				c = c.mix(dark, .55+7*scale-ax-ay-ax*ay/scale)
			}
			c = c.mix(rim, .5+edge+scale).mix(dark, .5+edge)
			a := frame[4*(y*w+x):][:4]
			a[0], a[1], a[2], a[3] = byte(c.b+.5), byte(c.g+.5), byte(c.r+.5), 255
		}
	}
	info := [11]int32{40, int32(w), -int32(h), 32<<16 | 1}
	dc := item.dc
	uiGDI.NewProc("StretchDIBits").Call(dc, 0, 0, uintptr(w), uintptr(h), 0, 0, uintptr(w), uintptr(h),
		uintptr(unsafe.Pointer(&frame[0])), uintptr(unsafe.Pointer(&info)), 0, 0xcc0020)
	font := p.labelFont
	if i >= 14 {
		font = p.bodyFont
	}
	uiTextAt(dc, font, ink, bounds, p.buttonLabel(i), 0x25)
	if item.state&0x10 != 0 && item.state&0x200 == 0 {
		pad := int32(p.px(5))
		bounds.left, bounds.top, bounds.right, bounds.bottom = pad, pad, bounds.right-pad, bounds.bottom-pad
		uiUser.NewProc("DrawFocusRect").Call(dc, uintptr(unsafe.Pointer(&bounds)))
	}
}
