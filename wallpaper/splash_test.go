package main

import (
	"bytes"
	"testing"
	"time"
)

func TestSplashGeometry(t *testing.T) {
	for _, work := range []box{{0, 0, 1920, 1040}, {-1680, -1080, 1680, 1020}, {40, 20, 480, 272}, {0, 0, 3840, 2160}} {
		for _, dpi := range []int{72, 96, 120, 144, 192, 384} {
			b := splashBounds(work, dpi)
			if b.w == 0 || b.w*9 != b.h*16 || b.w > 1664 || b.x < work.x || b.y < work.y ||
				b.x+b.w > work.x+work.w || b.y+b.h > work.y+work.h ||
				(work.w-b.w)/2 != b.x-work.x || (work.h-b.h)/2 != b.y-work.y {
				t.Fatal(work, dpi, b)
			}
		}
	}
	if splashBounds(box{0, 0, 180, 160}, 96).w != 0 || splashBase(0, 0) != nil || splashBase(832, 467) != nil {
		t.Fatal("Expected no splash on an invalid work area")
	}
}

func TestSplashMotion(t *testing.T) {
	const w, h = 832, 468
	base := splashBase(w, h)
	if len(base) != 4*w*h || base[3] != 0 || base[len(base)-1] != 0 {
		t.Fatal("Missing rounded artwork")
	}
	a, b := make([]byte, len(base)), make([]byte, len(base))
	if launchFrame(a, base, w, 800*time.Millisecond) != 255 {
		t.Fatal("Midpoint should be opaque")
	}
	launchFrame(b, base, w, time.Second)
	if bytes.Equal(a, b) {
		t.Fatal("No animation")
	}
	for i := 0; i < len(b); i += 4 {
		if max(b[i], b[i+1], b[i+2]) > b[i+3] {
			t.Fatal("Invalid premultiplication")
		}
	}
	launchFrame(b, base, w, 800*time.Millisecond)
	if !bytes.Equal(a, b) {
		t.Fatal("The motion trail accumulated stale frames")
	}
	if launchFrame(a, base, w, splashDuration) != 0 {
		t.Fatal("No fade out")
	}
}

func TestSplashPreference(t *testing.T) {
	for _, k := range []splashKind{splashPanel, splashCodex, splashReplay} {
		if !(preferences{}).showSplash(k) || (preferences{SkipSplash: true}).showSplash(k) != (k == splashReplay) {
			t.Fatal("Disabled splash may only be replayed", k)
		}
	}
	t.Setenv("APPDATA", t.TempDir())
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	old := preferences{Level: 2, Size: 125, Sound: 0, SkipSplash: true, Launch: desktopStars}
	if !old.save() || loadPreferences() != old {
		t.Fatal("Preference did not persist")
	}
	if !old.withLaunch(loginStars, false).SkipSplash {
		t.Fatal("Lost preference switching startup mode")
	}
}
