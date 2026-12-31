package main

import (
	"image"
	"testing"
)

func TestDockPlacement(t *testing.T) {
	for _, work := range []image.Rectangle{image.Rect(0, 0, 1920, 1040), image.Rect(-1600, -400, -200, 520), image.Rect(100, 50, 420, 240)} {
		for _, dpi := range []int{96, 120, 144, 192, 240, 384} {
			scale := dockDPI(work, dpi)
			if scale == 0 {
				t.Fatal("No usable controls", work, dpi)
			}
			for _, size := range petSizes {
				for _, at := range []image.Point{work.Min, work.Max, work.Min.Add(work.Size().Div(2))} {
					available := work
					available.Max.Y -= dockPx(58, scale)
					stage := petLayout(available, dpi, size, image.Rect(0, 0, 192, 208).Add(at))
					for _, open := range []bool{false, true} {
						r := dockPlace(work, stage, scale, open)
						if r.Empty() || !r.In(work) || r.Min.Y <= stage.Max.Y || !stage.In(work) {
							t.Fatal("Dock outside work area or on pet", work, dpi, size, stage, r)
						}
					}
				}
			}
		}
	}
}

func TestDockActions(t *testing.T) {
	f := dockFace{dpi: 96, size: 100}
	if f.command(dockPause, nil) != 25 || f.label(dockPause) != "暂停" || f.label(dockSize) != "100%" {
		t.Fatal("Initial controls")
	}
	f.paused = true
	if f.label(dockPause) != "继续" {
		t.Fatal("Pause label did not change")
	}
	for i, size := range petSizes {
		f.size = size
		if f.command(dockSize, nil) != uintptr(30+(i+1)%len(petSizes)) {
			t.Fatal("Invalid zoom choice", size)
		}
	}
	for i, label := range soundLabels {
		f.volume = i
		if f.command(dockSound, nil) != uintptr(40+(i+1)%len(soundLabels)) || f.label(dockSound) != label {
			t.Fatal("Invalid volume choice", label)
		}
	}
	for _, original := range []bool{false, true} {
		var p petPlayer
		p.reset(original)
		start, n := petRange(original)
		for range 300 {
			prev, _ := p.current()
			next := int(f.command(dockRandom, &p)) - 100
			if next < 0 || next >= n || next+start == prev {
				t.Fatal("Wrong or repeated random pose", prev, next)
			}
			p.play(next)
		}
	}
}

func TestDockPixels(t *testing.T) {
	for _, dpi := range []int{72, 96, 120, 144, 192, 240} {
		for _, open := range []bool{false, true} {
			f := dockFace{open: open, dpi: dpi, hover: dockSound, volume: 3}
			size := dockPlace(image.Rect(0, 0, 1440, 900), image.Rect(0, 0, 192, 208), dpi, open).Size()
			w, h := size.X, size.Y
			pixels := make([]byte, w*h*4)
			f.render(w, h, pixels)
			if pixels[3] != 0 || pixels[len(pixels)-1] != 0 || pixels[4*(w*(h/2)+w/2)+3] != 255 {
				t.Fatal("Opaque corners or transparent center")
			}
			for i := 0; i < len(pixels); i += 4 {
				if max(pixels[i], pixels[i+1], pixels[i+2]) > pixels[i+3] {
					t.Fatal("Expected premultiplied BGRA")
				}
			}
			if open {
				for id := dockRandom; id <= dockFold; id++ {
					x := dockPx(4+(int(id)-1)*dockCell+dockCell/2, dpi)
					if f.hit(x, h/2) != id || f.label(id) == "" {
						t.Fatal("Button center not hittable", dpi, id)
					}
				}
			} else if f.hit(w/2, h/2) != dockOpen {
				t.Fatal("Closed gear is not hittable")
			}
			if f.hit(-1, h/2) != dockNone || f.hit(w, h/2) != dockNone || f.hit(0, h+1) != dockNone {
				t.Fatal("Out of bounds hit")
			}
		}
	}
}
