package main

import (
	"testing"
	"unsafe"
)

// The controller ships as x64 and ARM64, both using the 64-bit Win32 ABI.
func TestPanelLayout(t *testing.T) {
	if unsafe.Sizeof(uiNotification{}) != 976 || unsafe.Sizeof(uiItem{}) != 64 ||
		unsafe.Sizeof(uiPaint{}) != 72 || unsafe.Sizeof(uiMsg{}) != 48 ||
		unsafe.Sizeof(uiClassInfo{}) != 80 {
		t.Fatal("unexpected native structure layout")
	}
	if panel.choice != 1 || uiModes[panel.choice] != "standard" {
		t.Fatal("startup must default to standard")
	}
	// A valid controller selection has a style, except for the restore action.
	for i, name := range uiModes {
		if (cssFor(name) == "") != (i == 3) {
			t.Fatalf("unexpected style for %s", name)
		}
	}
	if len(uiModes) != len(uiLabels) {
		t.Fatal("missing level labels")
	}
}

func TestPanelFitsWorkArea(t *testing.T) {
	for _, screen := range []struct {
		width, height int32
		dpi           int
	}{
		{1280, 650, 144}, {1920, 1030, 168}, {3840, 2076, 240}, {800, 520, 144}, {1024, 722, 96},
	} {
		p := uiPanel{dpi: screen.dpi}
		w, h := p.fit(uiRect{right: screen.width, bottom: screen.height}, uiRect{-5, -43, 5, 5})
		if w > screen.width || h > screen.height || p.dpi > screen.dpi || p.dpi < 72 {
			t.Fatal("unreachable action", screen, w, h, p.dpi)
		}
	}
}
