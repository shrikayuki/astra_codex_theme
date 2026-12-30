package main

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"os"
	"testing"
)

func TestPremultipliedBGRA(t *testing.T) {
	src := image.NewNRGBA(image.Rect(0, 0, 127, 141))
	src.SetNRGBA(0, 0, color.NRGBA{R: 255, G: 128, B: 32, A: 128})
	src.SetNRGBA(1, 0, color.NRGBA{R: 255, G: 255, B: 255, A: 0})
	var raw bytes.Buffer
	if err := png.Encode(&raw, src); err != nil {
		t.Fatal(err)
	}
	levels, err := decodePortrait(raw.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	pix := levels[0].data
	if !bytes.Equal(pix[:8], []byte{16, 64, 128, 128, 0, 0, 0, 0}) {
		t.Fatalf("unexpected BGRA %v", pix[:8])
	}
	if p := levels[0].half(); p.w != 64 || p.h != 71 || !bytes.Equal(p.data[:4], []byte{4, 16, 32, 32}) {
		t.Fatal("half")
	}
	if _, err := decodePortrait(nil); err == nil {
		t.Fatal("bad png accepted")
	}
}

func TestPortrait(t *testing.T) {
	raw, err := os.ReadFile("portrait.png")
	if os.IsNotExist(err) {
		t.Skip("staged portrait checked via tests/backdrop.cjs")
	}
	if err != nil {
		t.Fatal(err)
	}
	levels, err := decodePortrait(raw)
	if err != nil {
		t.Fatal(err)
	}
	for _, wh := range [][2]int{{levels[0].w, levels[0].h}, {127, 157}, {207, 279}, {373, 496}, {839, 1117}} {
		out := make([]byte, wh[0]*wh[1]*4)
		scale(levels, wh[0], wh[1], out)
		var visible, clear int
		for i := 0; i < len(out); i += 4 {
			a := out[i+3]
			if out[i] > a || out[i+1] > a || out[i+2] > a {
				t.Fatal("not premultiplied")
			}
			if a == 0 {
				clear++
			}
			if a >= 64 {
				visible++
			}
		}
		if clear == 0 || visible == 0 {
			t.Fatal("transparency lost", wh, clear, visible)
		}
	}
}
