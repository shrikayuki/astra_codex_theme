package main

import "math"

// Draw the small symbols at the actual monitor scale. Signed distances
// keep the edges antialiased even at fractional Windows zoom levels.
type dockColor struct{ r, g, b float64 }

func (a dockColor) mix(b dockColor, t float64) dockColor {
	t = max(0, min(t, 1))
	return dockColor{a.r + (b.r-a.r)*t, a.g + (b.g-a.g)*t, a.b + (b.b-a.b)*t}
}

func dockRound(x, y, w, h, r float64) float64 {
	dx, dy := math.Abs(x)-w+r, math.Abs(y)-h+r
	return math.Hypot(max(0, dx), max(0, dy)) + min(0, max(dx, dy)) - r
}

// Glyph centers coincide with the centers of the hit targets. Units are
// 1/96 inch and signs follow the top-down coordinate system of a Win32 DIB.
func (f dockFace) glyph(id dockButton, x, y float64) float64 {
	ax, ay := math.Abs(x), math.Abs(y)
	switch id {
	case dockOpen:
		r := math.Hypot(x, y)
		tooth := max(0, min(1, .5+1.5*math.Cos(8*math.Atan2(y, x))))
		return max(3-r, r-6.2-2*tooth)
	case dockRandom:
		// Constrain the concave points to their own square.
		spark := func(x, y, r float64) float64 {
			dx, dy := math.Abs(x)-r, math.Abs(y)-r
			return max(r-math.Hypot(min(0, dx), min(0, dy)), dx, dy)
		}
		return min(spark(x+2, y-1, 8), spark(x-6, y+6, 3.5), spark(x-6, y-6, 2.5))
	case dockPause:
		if f.paused {
			return max(-x-5, (x+ay*1.6-7)*.58)
		}
		return dockRound(ax-3.7, y, 1.8, 7, 1.1)
	case dockSound:
		speaker := max(-x-8, x+.6, ay-max(3, x+7.6))
		if f.volume == 0 {
			return min(speaker, max(math.Abs(math.Abs(x-5)-ay)*.707-.85, ay-3))
		}
		for ring := 1; ring <= f.volume; ring++ {
			arc := math.Abs(math.Hypot(x+1, y)-float64(ring*3+1)) - .85
			speaker = min(speaker, max(arc, ay-x-1))
		}
		return speaker
	case dockSize:
		if x < y {
			x, y = -x, -y
		}
		diagonal := max(math.Abs(y+x)*.707-.9, ax-7, ay-7)
		corner := max(math.Abs(max(x, -y)-7)-.9, .6-x, .6+y)
		return min(diagonal, corner)
	case dockMore:
		if y > 0 {
			x = -x
		}
		bar := max(ax-8, math.Abs(ay-4)-.85)
		knob := math.Hypot(x-3, ay-4) - 2.6
		return min(bar, knob)
	case dockFold:
		return max(math.Abs(ax-y-3)*.707-1, ax-7.4)
	}
	return 100
}

func (f dockFace) render(w, h int, dst []byte) {
	scale := float64(f.dpi) / 96
	width, height := float64(w)/scale, float64(h)/scale
	lilac, ice, gold := dockColor{193, 167, 255}, dockColor{140, 228, 255}, dockColor{255, 218, 152}
	radius := min(height/2, 16)
	cy := height / 2
	if f.open {
		cy -= 10
	}
	for row := range h {
		y := (float64(row) + .5) / scale
		bg := (dockColor{44, 42, 84}).mix(dockColor{14, 19, 44}, y/height)
		for col := range w {
			x := (float64(col) + .5) / scale
			edge := dockRound(x-width/2, y-height/2, width/2, height/2, radius)
			alpha := max(0, min(1, .5-scale*edge))
			d := dst[4*(row*w+col):][:4]
			if alpha == 0 {
				clear(d)
				continue
			}
			band := x / width
			rim := lilac.mix(ice, band).mix(gold, max(0, 1-5*band))
			color := bg.mix(lilac, .12*math.Abs(2*band-1))
			id, cx := dockOpen, 19.
			if f.open {
				id = dockButton(min(int(dockFold), 1+max(0, int(x)-4)/dockCell))
				cx = 4 + (float64(id)-.5)*dockCell
			}
			if id == f.hover {
				weight := .22
				if f.down == id {
					weight = .4
				}
				if f.open {
					weight *= max(0, min(1, .5-scale*dockRound(x-cx, y-height/2, dockCell/2-1, height/2-4, 11)))
				}
				color = color.mix(lilac, weight)
			}
			if f.open && id > dockRandom && id != f.hover && id-1 != f.hover {
				color = color.mix(lilac, .27*max(0, 1-math.Abs(x-cx+dockCell/2))*max(0, 1-math.Abs(y-height/2)/20))
			}
			tint := lilac
			switch id {
			case dockOpen, dockRandom:
				tint = gold
			case dockSound, dockMore:
				tint = ice
			}
			if id == f.hover {
				tint = tint.mix(dockColor{255, 255, 255}, .6)
			}
			if math.Abs(x-cx) < 11 && math.Abs(y-cy) < 11 {
				color = color.mix(tint, .5-scale*f.glyph(id, x-cx, y-cy))
			}
			if !f.open {
				chevron := max(math.Abs(math.Abs(x-70)+y-17)*.707-.8, math.Abs(x-70)-4)
				color = color.mix(ice, .5-scale*chevron)
			}
			color = color.mix(rim, .8*max(0, min(1, .5+scale*(edge+1))))
			d[0], d[1], d[2], d[3] = byte(color.b*alpha+.5), byte(color.g*alpha+.5), byte(color.r*alpha+.5), byte(255*alpha+.5)
		}
	}
}
