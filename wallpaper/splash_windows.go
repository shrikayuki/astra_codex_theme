package main

import (
	"image"
	"syscall"
	"time"
)

const splashTimer = 2

var splashCallback = syscall.NewCallback(splashProc)

type splashWindow struct {
	hwnd    uintptr
	surface surface
	bounds  box
	started time.Time
	base    []byte
	kind    splashKind
}

func splashProc(hwnd uintptr, msg uint32, w, l uintptr) uintptr {
	switch msg {
	case 0x21: // WM_MOUSEACTIVATE
		return 3
	case 0x14:
		return 1
	case 0x202, 0x10, 0x7e, 0x2e0: // click, close, monitor or DPI change
		if panel.intro.hwnd == hwnd {
			uiUser.NewProc("PostMessageW").Call(panel.hwnd, uiDismissSplash, hwnd, 0)
		}
		return 0
	}
	result, _, _ := defWindowProc.Call(hwnd, uintptr(msg), w, l)
	return result
}

// Use the panel's existing event loop. No modal window, network requests,
// or sleeps on the app launch path. Failure is cosmetic and always falls
// through to the ordinary panel or Store launch.
func (p *uiPanel) playSplash(kind splashKind) bool {
	if p.hwnd == 0 || !p.prefs.showSplash(kind) {
		return false
	}
	p.finishSplash(false)
	work, dpi := toolMonitor(image.Rectangle{})
	b := splashBounds(box{work.Min.X, work.Min.Y, work.Dx(), work.Dy()}, dpi)
	if b.w == 0 {
		return false
	}
	s := &p.intro
	s.hwnd, _ = newToolLayer("QunxingStarflight", "群星 · 星轨启航", splashCallback)
	if s.hwnd == 0 {
		return false
	}
	s.bounds, s.kind = b, kind
	s.base = splashBase(b.w, b.h)
	if s.base == nil || !s.surface.allocate(b.w, b.h) {
		p.finishSplash(false)
		return false
	}
	s.started = time.Now()
	if !s.paint(0) {
		p.finishSplash(false)
		return false
	}
	// HWND_TOP, not topmost. Switching to a different app naturally covers
	// the splash, and painting another frame never reorders the windows.
	const show = 1 | 2 | 0x10 | 0x40 | 0x200
	ok, _, _ := setPosition.Call(s.hwnd, 0, 0, 0, 0, 0, show)
	if ok != 0 {
		if timer, _, _ := uiUser.NewProc("SetTimer").Call(p.hwnd, splashTimer, 32, 0); timer != 0 {
			return true
		}
	}
	p.finishSplash(false)
	return false
}

func (s *splashWindow) paint(elapsed time.Duration) bool {
	a := launchFrame(s.surface.data, s.base, s.bounds.w, elapsed)
	return s.surface.paint(s.hwnd, s.bounds, a)
}

func (p *uiPanel) stepSplash(now time.Time) {
	s := &p.intro
	if s.hwnd == 0 {
		return
	}
	dt := now.Sub(s.started)
	if dt >= splashDuration || (s.kind == splashCodex && p.confirmed) || !s.paint(dt) {
		p.finishSplash(true)
	}
}

func (p *uiPanel) finishSplash(reveal bool) {
	if p.intro.hwnd == 0 {
		return
	}
	s := p.intro
	p.intro = splashWindow{}
	uiUser.NewProc("KillTimer").Call(p.hwnd, splashTimer)
	uiUser.NewProc("DestroyWindow").Call(s.hwnd)
	s.surface.close()
	if reveal && s.kind == splashPanel {
		p.restore()
	}
}
