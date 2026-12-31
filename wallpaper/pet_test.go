package main

import (
	"hash/crc32"
	"image"
	"testing"
	"time"
)

func TestPetSheets(t *testing.T) {
	if petCatalogErr != nil {
		t.Fatal(petCatalogErr)
	}
	if len(petNames(false)) != 54 || len(petNames(true)) != 9 {
		t.Fatal("Incomplete menu")
	}
	seen := make(map[uint32]bool)
	for i, c := range petClips {
		sheet := petDecode(petKey{i, 192})
		if sheet.err != nil {
			t.Fatalf("%s: %v", c.Name, sheet.err)
		}
		used := make(map[int]bool)
		for ms := 0; ms < c.Duration; ms += 5 {
			slot, offset := c.sample(time.Duration(ms)*time.Millisecond, 192)
			if slot >= len(sheet.frames) || !image.Rect(0, 0, sheet.w, sheet.h).Add(offset).In(image.Rect(0, 0, 192, 208)) {
				t.Fatalf("Out of bounds sample for %s at %d ms", c.Name, ms)
			}
			used[slot] = true
		}
		if len(used) != len(sheet.frames) {
			t.Fatalf("Missing frames in %s", c.Name)
		}
		for j, pixels := range sheet.frames {
			h := crc32.ChecksumIEEE(pixels)
			if seen[h] {
				t.Fatalf("Duplicate illustration %s %d", c.Name, j)
			}
			seen[h] = true
			var clear, solid int
			for k := 0; k < len(pixels); k += 4 {
				a := pixels[k+3]
				if a == 0 {
					clear++
				}
				if a >= 220 {
					solid++
				}
				if pixels[k] > a || pixels[k+1] > a || pixels[k+2] > a {
					t.Fatalf("Non-premultiplied pixel in %s", c.Name)
				}
			}
			if min(clear, solid) < sheet.w*sheet.h/12 {
				t.Fatalf("Opaque background or missing illustration in %s", c.Name)
			}
		}
	}
	if len(seen) != 216+9 {
		t.Fatalf("Found %d unique drawings", len(seen))
	}
}

func TestPetRotation(t *testing.T) {
	var s petPlayer
	for _, original := range []bool{false, true, false} {
		start, count := petRange(original)
		s.reset(original)
		last := -1
		for range 8 {
			seen := make(map[int]bool)
			for i := 0; i < count; i++ {
				id, at := s.current()
				if id < start || id >= start+count || id == last || seen[id] || at != 0 {
					t.Fatalf("Idle order: %d after %d", id, last)
				}
				last, seen[id] = id, true
				s.advance(time.Second)
				s.play(-1)
				s.play(count)
				if s.guest != -1 {
					t.Fatal("Accepted invalid menu selection")
				}
				s.play(i)
				s.paused = true
				s.advance(time.Minute)
				if active, elapsed := s.current(); active != i+start || elapsed != 0 {
					t.Fatal("Pause or manual playback failed")
				}
				s.paused = false
				s.advance(petClips[i+start].period())
				if active, elapsed := s.current(); active != id || elapsed != time.Second {
					t.Fatal("Manual playback consumed idle time")
				}
				period := petClips[id].period()
				hold := period * ((6*time.Second + period - 1) / period)
				s.advance(hold - time.Second - time.Millisecond)
				if s.idle != id {
					t.Fatal("Interrupted cycle")
				}
				s.advance(time.Millisecond)
			}
		}
	}
}

func TestPetLayout(t *testing.T) {
	if !petLayout(image.Rectangle{}, 96, 100, image.Rectangle{}).Empty() {
		t.Fatal("No workspace")
	}
	for _, work := range []image.Rectangle{image.Rect(0, 0, 1920, 1040), image.Rect(-1920, -20, 0, 980), image.Rect(50, 50, 370, 240)} {
		for _, dpi := range []int{96, 120, 144, 192, 240, 384} {
			for _, size := range []int{75, 100, 125, 150, 200} {
				for _, old := range []image.Rectangle{{}, image.Rect(3500, 450, 3700, 670), image.Rect(-2800, -1100, -2700, -800)} {
					b := petLayout(work, dpi, size, old)
					if b.Empty() || !b.In(work) || b.Dx() > 864 || b.Dy() != (b.Dx()*13+6)/12 {
						t.Fatalf("Bad %d%% layout on %v: %v", size, work, b)
					}
				}
			}
		}
	}
}
