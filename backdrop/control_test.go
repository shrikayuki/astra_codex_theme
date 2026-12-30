package main

import (
	"io"
	"slices"
	"strings"
	"testing"
	"time"
)

func TestControl(t *testing.T) {
	for _, tc := range []struct {
		input string
		want  []mode
	}{
		{"", []mode{quit}},
		{"dark\r\nstandard\n OFF \nlight\nbright\nquit\ndark\n", []mode{standard, off, light, bright, quit}},
		{"switch\nswitch\nswitch\nswitch\nswitch\n", []mode{light, standard, bright, off, light, quit}},
		{"off\ninvalid\nnot-a-command\n", []mode{quit}},
		{"light\n" + strings.Repeat("x", 400) + "\ndark\n", []mode{light, quit}},
	} {
		var got []mode
		commands(strings.NewReader(tc.input), func(m mode) { got = append(got, m) })
		if !slices.Equal(got, tc.want) {
			t.Errorf("got %v want %v", got, tc.want)
		}
	}
	if off.alpha() != 0 || light.alpha() != 28 || standard.alpha() != 51 || bright.alpha() != 82 || quit.alpha() != 0 {
		t.Fatal("unexpected opacity")
	}
}

func TestParentDisconnect(t *testing.T) {
	r, w := io.Pipe()
	defer r.Close()
	defer w.Close()
	out := make(chan mode, 3)
	go commands(r, func(m mode) { out <- m })
	if _, err := io.WriteString(w, "bright\n"); err != nil {
		t.Fatal(err)
	}
	if m := <-out; m != bright {
		t.Fatal(m)
	}
	w.Close()
	select {
	case m := <-out:
		if m != quit {
			t.Fatal(m)
		}
	case <-time.After(time.Second):
		t.Fatal("EOF must end the overlay")
	}
}

func TestIdentity(t *testing.T) {
	for _, name := range []string{`C:\Program Files\WindowsApps\OpenAI.Codex_123\app\Codex.exe`, `D:\群星 🐉\cOdEx.ExE`, "codex.exe", "/app/CODEX.EXE"} {
		if !isCodex(name) {
			t.Error(name)
		}
	}
	for _, name := range []string{"", "Code.exe", "Codex-helper.exe", "Codex.exe.bak", "Codex.exe ", "Codex", "codex.EXE/other.exe", "notCodex.exe"} {
		if isCodex(name) {
			t.Error(name)
		}
	}
	if !isMainClass("Chrome_WidgetWin_1") {
		t.Fatal("main class rejected")
	}
	for _, name := range []string{"", "Chrome_WidgetWin_0", "Chrome_WidgetWin_11", "Chrome_WidgetWin_1-other", "QunxingBackdrop", "#32770"} {
		if isMainClass(name) {
			t.Error(name)
		}
	}
}

func TestLayout(t *testing.T) {
	for _, tc := range []struct {
		client box
		dpi    int
	}{
		{box{0, 0, 520, 410}, 96}, {box{100, 100, 1280, 800}, 96}, {box{-1920, -200, 920, 740}, 120},
		{box{1920, -1080, 1920, 1080}, 144}, {box{-4096, -2048, 3840, 2160}, 192},
		{box{5600, 0, 7680, 4320}, 288}, {box{0, 0, 1280, 2200}, 192},
	} {
		for _, wh := range [][2]int{{840, 1120}, {759, 1088}, {810, 850}} {
			c := tc.client
			b, ok := placement(c, tc.dpi, wh[0], wh[1])
			if !ok || b.x <= c.x+c.w*60/100 || b.x+b.w >= c.x+c.w || b.y < c.y+80*tc.dpi/96 || b.y+b.h >= c.y+c.h ||
				b.w > wh[0] || b.h > wh[1] || b.h != b.w*wh[1]/wh[0] {
				t.Errorf("bad placement %v in %v at %d dpi", b, c, tc.dpi)
			}
			moved, ok := placement(box{c.x - 37, c.y + 13, c.w, c.h}, tc.dpi, wh[0], wh[1])
			if !ok || moved != (box{b.x - 37, b.y + 13, b.w, b.h}) {
				t.Errorf("jump while moving %+v -> %+v", b, moved)
			}
		}
	}
	for _, tc := range []struct {
		client box
		dpi    int
	}{
		{box{}, 96}, {box{0, 0, 519, 410}, 96}, {box{0, 0, 900, 409}, 96}, {box{0, 0, 900, 900}, 192},
		{box{0, 0, 1500, 900}, 0}, {box{0, 0, -1200, 900}, 96}, {box{1<<31 - 1, 0, 640, 480}, 96},
	} {
		if b, ok := placement(tc.client, tc.dpi, 840, 1120); ok {
			t.Errorf("must hide %v in %v", b, tc)
		}
	}
	for _, wh := range [][2]int{{0, 10}, {100, 0}, {1 << 20, 10}, {10, 1 << 20}} {
		if _, ok := placement(box{0, 0, 1280, 800}, 96, wh[0], wh[1]); ok {
			t.Fatal(wh)
		}
	}
}
