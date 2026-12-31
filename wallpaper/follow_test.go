package main

import (
	"bytes"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestFollowWindow(t *testing.T) {
	const modern = `D:\WindowsApps\OpenAI.Codex_26.1218.6710.0_arm64__2p2nqsd0c76g0\app\ChatGPT.exe`
	const other = "OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0"
	const widget = "Chrome_WidgetWin_1"
	for _, c := range []struct {
		path, family, class string
		want                bool
	}{
		{`C:\Program Files\Codex\CoDeX.EXE`, "", widget, true},
		{"C:/Tools/Codex.exe", codexFamily, "Chrome_WidgetWin_0", true},
		{modern, strings.ToLower(codexFamily), widget, true},
		{strings.ReplaceAll(modern, `\`, "/"), "", widget, true},
		{modern, other, widget, false},
		{"Codex.exe", other, widget, false},
		{`C:\Program Files\ChatGPT\ChatGPT.exe`, "", widget, false},
		{strings.Replace(modern, "__2p2nqsd0c76g0", "__unrelated", 1), "", widget, false},
		{`C:\Tools\codex.exe`, "", "ConsoleWindowClass", false},
		{modern, codexFamily, "Chrome_WidgetWin_2", false},
		{"chrome.exe", "", widget, false},
		{"Qunxing.exe", "", widget, false},
		{"OtherCodex.exe", "", widget, false},
		{"", codexFamily, widget, false},
	} {
		if codexWindow(c.path, c.family, c.class) != c.want {
			t.Errorf("unexpected desktop match for %+v", c)
		}
	}
}

func TestFollowBounds(t *testing.T) {
	for _, c := range []struct {
		b    box
		dpi  int
		want bool
	}{
		{box{-1920, -20, 1920, 1080}, 144, true},
		{box{0, 0, 270, 210}, 72, true},
		{box{0, 0, 720, 560}, 192, true},
		{box{0, 0, 719, 560}, 192, false},
		{box{0, 0, 720, 559}, 192, false},
		{box{0, 0, 6000, 6000}, 768, true},
		{box{0, 0, 6000, 6001}, 96, false},
		{box{0, 0, 16385, 410}, 96, false},
		{box{0, 0, 480, 16385}, 96, false},
		{box{0, 0, 1920, 1080}, 71, false},
		{box{0, 0, 3840, 2160}, 769, false},
		{box{-1 << 31, -1 << 31, 360, 280}, 96, true},
		{box{1<<31 - 360, 0, 360, 280}, 96, false},
		{box{0, 1<<31 - 280, 360, 280}, 96, false},
	} {
		if usable(c.b, c.dpi) != c.want {
			t.Errorf("unexpected geometry check %+v", c)
		}
	}
	for level, alpha := range []byte{82, 134, 181, 0} {
		if strength(level) != alpha {
			t.Errorf("wrong opacity at level %d", level)
		}
	}
	if strength(-1) != 0 || strength(4) != 0 {
		t.Fatal("invalid level must hide the wallpaper")
	}
}

func TestFollowRender(t *testing.T) {
	src, err := decodeSky(art)
	if err != nil || src.w != 1672 || src.h != 941 || len(src.data) != 4*src.w*src.h {
		t.Fatalf("embedded wallpaper: %dx%d, %v", src.w, src.h, err)
	}
	sheet, err := petMedia.ReadFile("assets/pet/0.webp")
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range [][]byte{nil, sheet, art[:len(art)/3], previewJPEG} {
		if _, err := decodeSky(bad); err == nil {
			t.Fatal("accepted damaged or unrelated wallpaper")
		}
	}
	// Render from the embedded WebP. Convert a copy of the premultiplied Windows
	// DIB to RGBA and round-trip as a PNG in memory to check the actual image.
	for _, size := range []image.Point{{1280, 720}, {390, 740}, {2560, 720}} {
		w, h := size.X, size.Y
		frame := image.NewRGBA(image.Rect(0, 0, w, h))
		renderSky(src, w, h, 96, frame.Pix)
		for i := 0; i < len(frame.Pix); i += 4 {
			p := frame.Pix[i : i+4]
			if p[3] == 0 || max(p[0], p[1], p[2]) > p[3] {
				t.Fatalf("%v: bad premultiplication at %d", size, i/4)
			}
			p[0], p[2] = p[2], p[0]
		}
		var buf bytes.Buffer
		if err := (&png.Encoder{CompressionLevel: png.BestSpeed}).Encode(&buf, frame); err != nil {
			t.Fatal(err)
		}
		pic, err := png.Decode(&buf)
		if err != nil || pic.Bounds() != frame.Bounds() {
			t.Fatalf("PNG round trip %v: %v", size, err)
		}
		alpha := func(x, y int) uint32 { _, _, _, a := pic.At(x*w/100, y*h/100).RGBA(); return a >> 8 }
		if alpha(0, 50) >= alpha(50, 50) || alpha(50, 50) > 60 || alpha(50, 90) >= alpha(50, 50) ||
			alpha(50, 99) <= alpha(50, 90) || alpha(90, 50) < 145 || alpha(90, 0) >= alpha(90, 50) ||
			(w >= 1280 && alpha(90, 50) != 255) || (w <= 690 && alpha(90, 50) > 145) ||
			alpha(82, 13) > 133 {
			t.Fatalf("%v: lost the sidebar, chat, composer or toolbar mask", size)
		}
		// A valid background needs visible artwork, even with correct alpha.
		var bright int
		for y := h / 12; y < h*2/3; y += 3 {
			for x := w * 7 / 10; x < w; x += 3 {
				// RGBA reports premultiplied values. Check the color of the
				// hair separately from the narrow-window opacity cap.
				r, g, b, a := pic.At(x, y).RGBA()
				if a > 96*257 && min(r, g, b)*255 > 120*a {
					bright++
				}
			}
		}
		if bright < 100 {
			t.Fatalf("%v: right side missing the silver-haired character", size)
		}
	}
	// At the original height only the empty left sky should stretch. The far
	// right of an ultrawide must retain exactly the original sampled pixels.
	for _, x := range []int{1, 12, 76, 153, 224} {
		if skyX(2*src.w-x, 2*src.w, src.h, src) != skyX(src.w-x, src.w, src.h, src) {
			t.Fatalf("ultrawide changed artwork %d pixels from right", x)
		}
	}
}

func TestFollowPreferences(t *testing.T) {
	root := t.TempDir()
	for _, key := range []string{"AppData", "XDG_CONFIG_HOME", "HOME"} {
		t.Setenv(key, root)
	}
	path := preferenceFile()
	if rel, err := filepath.Rel(root, path); err != nil || !filepath.IsLocal(rel) || filepath.Base(path) != "appearance.json" {
		t.Fatal("preferences outside isolated directory")
	}
	fallback := preferences{Level: 1, Size: 100, Sound: soundSoft}
	expect := func(want preferences) {
		t.Helper()
		if got := loadPreferences(); got != want {
			t.Fatalf("loaded %+v, want %+v", got, want)
		}
	}
	expect(fallback)
	for _, size := range []int{75, 100, 125, 150, 200} {
		p := preferences{Level: 3, Size: size, Hidden: true, Original: true, Paused: true, Keep: true}
		p.save()
		expect(p)
	}
	for volume := range soundLabels {
		p := preferences{Level: 2, Size: 125, Sound: volume, PlainSky: true}
		p.save()
		expect(p)
	}
	entries, err := os.ReadDir(filepath.Dir(path))
	if err != nil || len(entries) != 1 || entries[0].Name() != filepath.Base(path) {
		t.Fatalf("temporary files left: %v (%v)", entries, err)
	}
	for _, p := range []preferences{{Level: -1, Size: 0, Sound: -1}, {Level: 4, Size: 300, Sound: 4}} {
		p.save()
		expect(fallback)
	}
	write := func(s string) {
		t.Helper()
		if err := os.WriteFile(path, []byte(s), 0600); err != nil {
			t.Fatal(err)
		}
	}
	write(`{"Hidden":true}`)
	expect(preferences{Level: 1, Size: 100, Hidden: true, Sound: soundSoft})
	write(`{"Level":2,"Size":150,"Original":true,"Keep":true}`)
	expect(preferences{Level: 2, Size: 150, Original: true, Keep: true, Sound: soundSoft})
	write(`{"Level":0,"Size":150,"Paused":"yes"}`)
	expect(fallback)
	write(`{"Level":2}` + strings.Repeat(" ", 2048))
	expect(fallback)
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	expect(fallback)
	for _, key := range []string{"AppData", "XDG_CONFIG_HOME", "HOME"} {
		t.Setenv(key, "")
	}
	if preferenceFile() != "" {
		t.Fatal("configuration must not fall back to the working directory")
	}
	fallback.save()
	expect(fallback)
}
