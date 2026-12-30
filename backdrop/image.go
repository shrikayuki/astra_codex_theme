package main

import (
	"bytes"
	"errors"
	"image"
	"image/draw"
	"image/png"
)

const (
	maxArtWidth  = 840
	maxArtHeight = 1120
)

type pixels struct {
	w, h int
	data []byte // premultiplied BGRA, top-down rows for a Windows DIB
}

func decodePortrait(raw []byte) ([]pixels, error) {
	cfg, err := png.DecodeConfig(bytes.NewReader(raw))
	if err != nil || cfg.Width < 64 || cfg.Height < 64 || cfg.Width > maxArtWidth || cfg.Height > maxArtHeight {
		return nil, errors.New("invalid embedded portrait")
	}
	src, err := png.Decode(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	rgba := image.NewRGBA(src.Bounds())
	draw.Draw(rgba, rgba.Bounds(), src, src.Bounds().Min, draw.Src)
	for i := 0; i < len(rgba.Pix); i += 4 {
		rgba.Pix[i], rgba.Pix[i+2] = rgba.Pix[i+2], rgba.Pix[i]
	}
	layer := pixels{cfg.Width, cfg.Height, rgba.Pix}
	levels := []pixels{layer}
	// Downsample premultiplied colors, avoiding a dark fringe on fine hair.
	for layer.w >= 128 && layer.h >= 128 {
		layer = layer.half()
		levels = append(levels, layer)
	}
	return levels, nil
}

func (p pixels) half() pixels {
	w, h := (p.w+1)/2, (p.h+1)/2
	out := pixels{w, h, make([]byte, w*h*4)}
	for y := range h {
		top, bottom := 2*y*p.w*4, min(2*y+1, p.h-1)*p.w*4
		for x := range w {
			a, b := 8*x, 4*min(2*x+1, p.w-1)
			for c := range 4 {
				total := int(p.data[top+a+c]) + int(p.data[top+b+c]) + int(p.data[bottom+a+c]) + int(p.data[bottom+b+c])
				out.data[(y*w+x)*4+c] = byte((total + 2) / 4)
			}
		}
	}
	return out
}

type sample struct{ a, b, t int }

func axis(i, target, source, stride int) sample {
	u := min(max((2*i+1)*source*128/target-128, 0), (source-1)*256)
	return sample{u / 256 * stride, min(u/256+1, source-1) * stride, u % 256}
}

// Render only when size changes. Pure moves and opacity changes reuse the DIB.
func scale(levels []pixels, w, h int, dst []byte) {
	src := levels[0]
	for _, candidate := range levels[1:] {
		if candidate.w < w || candidate.h < h {
			break
		}
		src = candidate
	}
	if src.w == w && src.h == h {
		copy(dst, src.data)
		return
	}
	xs := make([]sample, w)
	for x := range w {
		xs[x] = axis(x, w, src.w, 4)
	}
	for y := range h {
		v := axis(y, h, src.h, 4*src.w)
		for x, u := range xs {
			for c := range 4 {
				a := int(src.data[v.a+u.a+c])*(256-u.t) + int(src.data[v.a+u.b+c])*u.t
				b := int(src.data[v.b+u.a+c])*(256-u.t) + int(src.data[v.b+u.b+c])*u.t
				dst[(y*w+x)*4+c] = byte((a*(256-v.t) + b*v.t + 32768) >> 16)
			}
		}
	}
}
