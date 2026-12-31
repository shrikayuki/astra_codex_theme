package main

import (
	"bytes"
	"strings"
	"testing"
)

func TestOrbitLayout(t *testing.T) {
	q := orbitArt()
	if q.wash == nil || q.port == nil || q.crown == nil || q.edge == nil || q.horizon == nil {
		t.Fatal("missing instrument artwork")
	}
	for _, screen := range [][3]int{
		{270, 210, 72}, {390, 760, 96}, {720, 560, 192}, {1366, 768, 96},
		{1536, 864, 120}, {2560, 720, 96}, {1920, 1080, 144},
	} {
		w, h, dpi := screen[0], screen[1], screen[2]
		base := make([]byte, w*h*4)
		drawOrbit(base, w, h, dpi)
		var top, left, bottom, chart int
		for y := range h {
			for x := range w {
				i := (y*w + x) * 4
				p := base[i : i+4]
				if max(p[0], p[1], p[2]) > p[3] {
					t.Fatalf("invalid premultiplied BGRA at %v, %d,%d", screen, x, y)
				}
				if p[3] == 0 {
					continue
				}
				// Neither message text nor right-hand portrait should be touched.
				if x >= w/4 && y >= h/8 && y < h*7/8 {
					t.Fatalf("instrument inside the reading area at %v, %d,%d", screen, x, y)
				}
				switch {
				case y < h/8 && x > w/3:
					top++
				case y >= h*7/8 && x > w/3:
					bottom++
				case x < w/10:
					left++
				case y > h/2 && y < h*7/8 && x > w/10:
					chart++
				}
			}
		}
		if min(top, left, bottom) < 40 {
			t.Fatalf("missing edge instrument at %v: %d %d %d", screen, top, left, bottom)
		}
		if w*96/dpi < 884 && chart > 0 {
			t.Fatal("narrow layout must suppress sidebar ornaments", screen)
		}
		if w*96/dpi >= 884 && h*96/dpi > 550 && w*96/dpi < 2300 && chart < 2000 {
			t.Fatal("sidebar missing", screen)
		}
		other := make([]byte, len(base))
		drawOrbit(other, w, h, dpi)
		if !bytes.Equal(base, other) {
			t.Fatal("frame changes between repaints", screen)
		}
	}
}

func TestOrbitEmbeddedSwitch(t *testing.T) {
	for _, level := range []string{"light", "standard", "bright"} {
		full, plain := cssFor(level), cssFor("plain-"+level)
		if !strings.HasPrefix(full, plain) || !strings.Contains(plain, imageURL) ||
			strings.Contains(plain, "/* QX_ORBIT */") || !strings.Contains(full, "/* QX_ORBIT */") ||
			!strings.Contains(full, ".app-shell-left-panel") || !strings.Contains(full, ":focus-within") ||
			strings.Contains(plain, ".app-shell-left-panel") || strings.Contains(full, "__") {
			t.Fatal("cannot independently restore the wallpaper", level)
		}
	}
	if cssFor("plain-plain-standard") != "" || cssFor("plain-off") != "" {
		t.Fatal("unrecognized level should carry no CSS")
	}
}
