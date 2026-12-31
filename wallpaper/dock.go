package main

import (
	"image"
	"math/rand/v2"
	"strconv"
)

// Dock dimensions are independent of the portrait zoom. Anchoring the
// controls to the stage keeps their touch targets still while she bounces.
type dockButton int

const (
	dockNone dockButton = iota
	dockRandom
	dockPause
	dockSound
	dockSize
	dockMore
	dockFold
	dockOpen
)

const (
	dockCell       = 44
	dockWidth      = 8 + int(dockFold)*dockCell
	dockHeight     = 54
	dockChip       = 88
	dockChipHeight = 30
)

func dockPx(n, dpi int) int { return (n*dpi + 48) / 96 }

func dockDPI(work image.Rectangle, dpi int) int {
	// Keep the entire row inside small or very high-DPI work areas.
	scale := min(max(dpi, 72), 384, work.Dx()*96/dockWidth, work.Dy()*96/180)
	if scale < 60 {
		return 0
	}
	return scale
}

func dockPlace(work, stage image.Rectangle, dpi int, open bool) image.Rectangle {
	if dpi == 0 || stage.Empty() {
		return image.Rectangle{}
	}
	w, h := dockChip, dockChipHeight
	if open {
		w, h = dockWidth, dockHeight
	}
	w, h = dockPx(w, dpi), dockPx(h, dpi)
	left := stage.Min.X + (stage.Dx()-w)/2
	left = max(work.Min.X, min(left, work.Max.X-w))
	top := stage.Max.Y + dockPx(2, dpi)
	return image.Rect(left, top, left+w, top+h)
}

type dockFace struct {
	dpi, volume, size int
	open, paused      bool
	hover, down       dockButton
}

func (f dockFace) label(id dockButton) string {
	switch id {
	case dockOpen:
		return "设置"
	case dockRandom:
		return "随机"
	case dockPause:
		if f.paused {
			return "继续"
		}
		return "暂停"
	case dockSound:
		return soundLabels[f.volume]
	case dockSize:
		return strconv.Itoa(f.size) + "%"
	case dockMore:
		return "更多"
	case dockFold:
		return "收起"
	}
	return ""
}

// Map the quick actions to the existing context-menu commands, so sound
// previews, pause, persistence and both sets of portraits stay in sync.
func (f dockFace) command(id dockButton, player *petPlayer) uintptr {
	switch id {
	case dockRandom:
		start, n := petRange(player.original)
		active, _ := player.current()
		index := rand.IntN(n - 1)
		if index >= active-start {
			index++
		}
		return uintptr(100 + index)
	case dockPause:
		return 25
	case dockSound:
		return uintptr(40 + (f.volume+1)%len(soundLabels))
	case dockSize:
		for i, percent := range petSizes {
			if percent == f.size {
				return uintptr(30 + (i+1)%len(petSizes))
			}
		}
	}
	return 0
}

func (f dockFace) hit(x, y int) dockButton {
	if !f.open {
		if x >= 0 && x < dockPx(dockChip, f.dpi) && y >= 0 && y < dockPx(dockChipHeight, f.dpi) {
			return dockOpen
		}
		return dockNone
	}
	if y < dockPx(3, f.dpi) || y >= dockPx(dockHeight-3, f.dpi) || x < dockPx(4, f.dpi) {
		return dockNone
	}
	for id := dockRandom; id <= dockFold; id++ {
		if x < dockPx(4+int(id)*dockCell, f.dpi) {
			return id
		}
	}
	return dockNone
}
