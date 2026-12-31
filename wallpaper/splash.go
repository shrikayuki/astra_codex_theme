package main

import (
	"bytes"
	_ "embed"
	"image"
	"image/jpeg"
	"math"
	"time"

	"golang.org/x/image/draw"
)

//go:embed launch.jpg
var launchJPEG []byte

type splashKind int

const (
	splashPanel splashKind = iota
	splashCodex
	splashReplay
	splashDuration = 1800 * time.Millisecond
)

func (p preferences) showSplash(kind splashKind) bool {
	return !p.SkipSplash || kind == splashReplay
}

// Keep the title and the two horns intact on small work areas and on mixed
// DPI monitors. The source artwork is twice the default presentation size.
func splashBounds(work box, dpi int) box {
	unit := min(104, (52*max(72, dpi)+48)/96, work.w*9/160, work.h/10)
	if unit < 20 {
		return box{}
	}
	w, h := unit*16, unit*9
	return box{work.x + (work.w-w)/2, work.y + (work.h-h)/2, w, h}
}

// The large layer lives only for the duration of the splash. Keep a pristine
// premultiplied copy and redraw the little glints against it, never on top
// of their previous positions.
func splashBase(w, h int) []byte {
	if w < 320 || w > 1664 || 16*h != 9*w {
		return nil
	}
	src, err := jpeg.Decode(bytes.NewReader(launchJPEG))
	if err != nil || src.Bounds().Size() != image.Pt(1664, 936) {
		return nil
	}
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.ApproxBiLinear.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Src, nil)
	radius := float64(w) * 32 / 1664
	for i := 0; i < len(dst.Pix); i += 4 {
		dst.Pix[i], dst.Pix[i+2] = dst.Pix[i+2], dst.Pix[i]
	}
	for y := 0; y < int(math.Ceil(radius)); y++ {
		for x := 0; x < int(math.Ceil(radius)); x++ {
			a := max(0.0, min(1.0, radius+.5-math.Hypot(radius-float64(x)-.5, radius-float64(y)-.5)))
			if a >= 1 {
				continue
			}
			for _, j := range []int{y, h - 1 - y} {
				for _, i := range []int{x, w - 1 - x} {
					p := dst.Pix[(j*w+i)*4:][:4]
					for c := range p {
						p[c] = byte(float64(p[c])*a + .5)
					}
				}
			}
		}
	}
	return dst.Pix
}

func launchFrame(dst, base []byte, w int, elapsed time.Duration) byte {
	copy(dst, base)
	t := max(0.0, min(1.0, float64(elapsed)/float64(splashDuration)))
	scale := float64(w) / 1664
	// Delta-free rendering also makes dropped frames and instant dismissal
	// safe. This is a timed shooting star, not an installation percentage.
	blend := func(x, y int, light float64, b, g, r float64) {
		if light <= 0 || x < 0 || x >= w || y < 0 || y >= w*9/16 {
			return
		}
		p := dst[(y*w+x)*4:][:4]
		for i, c := range [3]float64{b, g, r} {
			p[i] = byte(min(float64(p[3]), float64(p[i])+light*c+.5))
		}
	}
	glint := func(cx, cy, r, brightness float64) {
		cx *= scale
		cy *= scale
		r *= scale
		for y := int(cy - r); y <= int(cy+r); y++ {
			dy := math.Abs(float64(y)+.5-cy) / r
			for x := int(cx - r); x <= int(cx+r); x++ {
				dx := math.Abs(float64(x)+.5-cx) / r
				q := max(0.0, 1-dx*dx-dy*dy)
				spike := max(0.0, 1-dx-dy-48*dx*dy)
				strength := brightness * (.29*q*q*q + 1.65*spike*spike)
				blend(x, y, strength, 129, 195, 255)
			}
		}
	}
	end := (64 + 506*(.5-.5*math.Cos(math.Pi*min(1.0, t*1.1)))) * scale
	for y := int(857 * scale); y <= int(873*scale); y++ {
		dy := math.Abs(float64(y)+.5-865*scale) / scale
		for x := int(64 * scale); x <= int(end); x++ {
			k := min(1.0, (end-float64(x))/(173*scale))
			blend(x, y, max(0.0, 1-dy/3)+.24*max(0.0, 1-dy/8), 186+69*k, 223-32*k, 255-130*k)
		}
	}
	glint(end/scale, 865, 26, 1.1)
	glint(861, 483, 110, .4+.3*math.Sin(t*math.Pi*4))
	glint(522, 413, 32, .5+.5*math.Sin(t*math.Pi*6))
	glint(332, 249, 42, .5+.5*math.Cos(t*math.Pi*4))
	for i, p := range [][2]int{{120, 199}, {723, 204}, {1520, 99}, {1075, 831}, {337, 664}, {117, 595}, {1467, 651}, {613, 157}, {1411, 54}} {
		pulse := math.Max(0, math.Cos(2*math.Pi*(t*1.7+float64(i)*.38)))
		glint(float64(p[0]), float64(p[1]), 12+float64(i%4)*5, pulse*pulse)
	}
	return byte(255*min(1.0, .65+t*5, (1-t)*8) + .5)
}
