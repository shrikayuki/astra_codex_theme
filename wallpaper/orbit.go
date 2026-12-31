package main

import (
	"embed"
	"image"
	"sync"

	"golang.org/x/image/draw"
	"golang.org/x/image/webp"
)

//go:embed assets/orbit/*.webp
var orbitMedia embed.FS

// The transparent frame is designed against the outside of the window.
// Avoid guessing the position of individual messages, tabs or buttons.
// All layers are local, with no UI scraping or screenshot sampling.
type starFrame struct {
	wash, port, edge, crown, horizon *image.RGBA
}

var orbitArt = sync.OnceValue(func() starFrame {
	read := func(id string) *image.RGBA {
		f, err := orbitMedia.Open("assets/orbit/" + id + ".webp")
		if err != nil {
			return nil
		}
		defer f.Close()
		src, err := webp.Decode(f)
		if err != nil {
			return nil
		}
		img := image.NewRGBA(src.Bounds())
		draw.Draw(img, img.Bounds(), src, image.Point{}, draw.Src)
		// Win32 DIBs are premultiplied BGRA, in a top-down scan.
		for i := 0; i < len(img.Pix); i += 4 {
			img.Pix[i], img.Pix[i+2] = img.Pix[i+2], img.Pix[i]
		}
		return img
	}
	return starFrame{read("wash"), read("port"), read("edge"), read("crown"), read("horizon")}
})

func drawOrbit(dst []byte, w, h, dpi int) {
	if w < 1 || h < 1 || len(dst) != 4*w*h {
		return
	}
	if dpi < 72 || dpi > 768 {
		dpi = 96
	}
	canvas := &image.RGBA{Pix: dst, Stride: w * 4, Rect: image.Rect(0, 0, w, h)}
	paint := func(layer *image.RGBA, x, y, width, height int) {
		if layer == nil || width < 1 || height < 1 {
			return
		}
		rect := image.Rect(x, y, x+width, y+height)
		draw.ApproxBiLinear.Scale(canvas, rect, layer, layer.Bounds(), draw.Over, nil)
	}
	q := orbitArt()
	px := func(x int) int { return (x*dpi + 48) / 96 }

	// Keep the constellation round and away from the title and status bars.
	// On compact windows only the border instruments are used.
	gutter := 0
	if w >= px(884) {
		paint(q.wash, 0, 0, min(px(284), w/4), h)
		if h >= px(550) {
			width := min(px(274), w/4, h*274/620)
			height := width * 312 / 274
			paint(q.port, 0, (h-height)*80/100, width, height)
		}
		gutter = px(238)
	}
	rail := min(px(532), h*4/5)
	paint(q.edge, 0, (h-rail)/2, px(18), rail)
	mid := (w + gutter) / 2
	for _, item := range []struct {
		art   *image.RGBA
		w, h  int
		floor bool
	}{{q.crown, 688, 32, false}, {q.horizon, 820, 36, true}} {
		width := min(px(item.w), (w-gutter)*9/10)
		height := width * item.h / item.w
		y := 0
		if item.floor {
			y = h - height
		}
		paint(item.art, mid-width/2, y, width, height)
	}
}
