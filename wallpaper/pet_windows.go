package main

import (
	"errors"
	"image"
	"syscall"
	"time"
	"unsafe"
)

// All Win32 calls stay on the locked panel thread. The WebP decoder hands
// the UI a single set of frames and never touches a window or a GDI object.
var (
	petLive          *petWindow
	petClassCallback = syscall.NewCallback(petProc)
	petGetCursor     = uiUser.NewProc("GetCursorPos")
	petGetMonitorDPI = uiSystem("shcore.dll").NewProc("GetDpiForMonitor")
	petPaintError    = errors.New("无法显示桌宠，请重新启动群星")
)

type petWindow struct {
	hwnd              uintptr
	menu              func()
	err               error
	player            petPlayer
	sound             petSound
	percent           int
	relayout          bool
	stage             image.Rectangle
	last              time.Time
	sheet             petSheet
	loading           <-chan petSheet
	surface           surface
	slot              int
	shown             bool
	position          image.Point
	pressed, dragging bool
	down              image.Point
	initial           image.Rectangle
}

func newPetWindow(onMenu func()) (*petWindow, error) {
	if petCatalogErr != nil {
		return nil, petCatalogErr
	}
	if petLive != nil {
		return nil, errors.New("桌宠窗口已存在")
	}
	instance, _, _ := uiKernel.NewProc("GetModuleHandleW").Call(0)
	cursor, _, _ := uiUser.NewProc("LoadCursorW").Call(0, 32649) // IDC_HAND
	name := uiString("QunxingDragonPet")
	cl := uiClassInfo{proc: petClassCallback, instance: instance, cursor: cursor, name: name}
	cl.size = uint32(unsafe.Sizeof(cl))
	if atom, _, err := uiUser.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&cl))); atom == 0 && err != syscall.Errno(1410) {
		return nil, err
	}
	// WS_EX_LAYERED gives us pixel hit-testing. WS_EX_TRANSPARENT would
	// incorrectly make even the character itself impossible to click.
	const ex = exLayered | exNoActivate | exToolWindow
	hwnd, _, err := uiUser.NewProc("CreateWindowExW").Call(ex, uintptr(unsafe.Pointer(name)),
		uintptr(unsafe.Pointer(uiString("群星 · GPT 龙娘"))), 0x80000000, 0, 0, 1, 1, 0, 0, instance, 0)
	if hwnd == 0 {
		return nil, err
	}
	p := &petWindow{hwnd: hwnd, menu: onMenu, percent: 100, relayout: true, slot: -1}
	p.player.reset(false)
	p.sound.send = desktopSounds.post
	petLive = p
	return p, nil
}

func (p *petWindow) close() {
	if p == nil || p.hwnd == 0 {
		return
	}
	p.hide()
	p.sound.selectVolume(0)
	petLive = nil
	uiUser.NewProc("DestroyWindow").Call(p.hwnd)
	p.hwnd = 0
	p.surface.close()
	p.loading = nil
	p.sheet = petSheet{}
}

func (p *petWindow) visible() bool { return p != nil && p.shown }

// A newly visible wallpaper may have been brought forward in the topmost
// band. Restore the pet above it without disturbing the active text editor.
func (p *petWindow) raise() {
	if p.visible() {
		const noMoveOrSize = 1 | 2 | 0x10 | 0x200
		setPosition.Call(p.hwnd, ^uintptr(0), 0, 0, 0, 0, noMoveOrSize)
	}
}

func (p *petWindow) setSize(n int) {
	switch n {
	case 75, 100, 125, 150, 200:
		if n != p.percent {
			p.percent = n
			p.relayout = true
		}
	}
}

func (p *petWindow) setPaused(paused bool) {
	if p.player.paused != paused {
		p.player.paused = paused
		p.last = time.Time{}
	}
}

func (p *petWindow) setOriginal(original bool) {
	if p.player.original != original {
		p.player.reset(original)
		p.last = time.Time{}
	}
}

func (p *petWindow) play(index int) { p.player.play(index); p.last = time.Time{} }

func (p *petWindow) resetPosition() {
	p.release()
	p.stage = image.Rectangle{}
	p.relayout = true
}

// Re-evaluate the work area only on creation, drag end, display/DPI change,
// and user-initiated resize. Secondary displays can have negative origins.
func (p *petWindow) layout() {
	var monitor uintptr
	if p.stage.Empty() {
		active, _, _ := uiUser.NewProc("GetForegroundWindow").Call()
		monitor, _, _ = uiUser.NewProc("MonitorFromWindow").Call(active, 2)
	} else {
		r := uiRect{int32(p.stage.Min.X), int32(p.stage.Min.Y), int32(p.stage.Max.X), int32(p.stage.Max.Y)}
		monitor, _, _ = uiUser.NewProc("MonitorFromRect").Call(uintptr(unsafe.Pointer(&r)), 2)
	}
	var m struct {
		size         uint32
		screen, work uiRect
		flags        uint32
	}
	m.size = uint32(unsafe.Sizeof(m))
	if ok, _, _ := uiUser.NewProc("GetMonitorInfoW").Call(monitor, uintptr(unsafe.Pointer(&m))); ok == 0 {
		uiUser.NewProc("SystemParametersInfoW").Call(0x30, 0, uintptr(unsafe.Pointer(&m.work)), 0)
	}
	dpi := 96
	var dx, dy uint32
	if petGetMonitorDPI.Find() == nil {
		if hr, _, _ := petGetMonitorDPI.Call(monitor, 0, uintptr(unsafe.Pointer(&dx)), uintptr(unsafe.Pointer(&dy))); hr == 0 && dx > 0 {
			dpi = int(dx)
		}
	}
	work := image.Rect(int(m.work.left), int(m.work.top), int(m.work.right), int(m.work.bottom))
	p.stage = petLayout(work, dpi, p.percent, p.stage)
	p.relayout = p.stage.Empty()
}

func (p *petWindow) hide() {
	p.release()
	if p.shown {
		hideWindow.Call(p.hwnd, 0)
		p.shown = false
	}
	p.last = time.Time{}
}

func (p *petWindow) tick(visible bool, now time.Time) {
	if p == nil || p.hwnd == 0 {
		return
	}
	if !visible || p.err != nil {
		p.hide()
		return
	}
	if p.pressed {
		p.move()
	}
	if p.relayout && !p.pressed {
		p.layout()
		if p.stage.Empty() {
			p.hide()
			return
		}
	}
	if !p.last.IsZero() && !p.pressed {
		p.player.advance(min(100*time.Millisecond, now.Sub(p.last)))
	}
	p.last = now
	index, elapsed := p.player.current()
	key := petKey{index, p.stage.Dx()}
	select {
	case ready := <-p.loading:
		p.loading = nil
		if ready.key == key {
			if ready.err != nil {
				p.err = ready.err
				p.hide()
				return
			}
			p.sheet = ready
			p.slot = -1
		}
	default:
	}
	if p.sheet.key != key {
		// Keep the old picture until the replacement is ready. At most one
		// decoder can be outstanding, even while clicking through the menu.
		if p.loading == nil {
			result := make(chan petSheet, 1)
			p.loading = result
			go func() { result <- petDecode(key) }()
		}
		p.last = time.Time{}
		return
	}
	slot, offset := petClips[index].sample(elapsed, key.width)
	if !p.draw(slot, p.stage.Min.Add(offset)) {
		p.err = petPaintError
		p.hide()
	}
}

func petCursor() (image.Point, bool) {
	var pt [2]int32
	ok, _, _ := petGetCursor.Call(uintptr(unsafe.Pointer(&pt)))
	return image.Pt(int(pt[0]), int(pt[1])), ok != 0
}

func (p *petWindow) press() {
	if !p.shown || p.pressed {
		return
	}
	pos, ok := petCursor()
	if !ok {
		return
	}
	p.down, p.initial, p.pressed = pos, p.stage, true
	uiUser.NewProc("SetCapture").Call(p.hwnd)
}

func (p *petWindow) move() {
	if !p.pressed {
		return
	}
	pos, ok := petCursor()
	if !ok {
		return
	}
	p.moveTo(pos)
}

func (p *petWindow) moveTo(pos image.Point) {
	delta := pos.Sub(p.down)
	if !p.dragging && delta.X*delta.X+delta.Y*delta.Y >= 16 {
		p.dragging = true
		p.sound.react("flutter", time.Now())
	}
	if p.dragging {
		p.stage = p.initial.Add(delta)
	}
}

func (p *petWindow) drop(tapAllowed bool) {
	dragged := p.dragging
	p.release()
	if dragged {
		p.sound.react("land", time.Now())
	} else if tapAllowed {
		p.play(0)
		p.sound.react("tap", time.Now())
	}
}

func (p *petWindow) release() {
	if p.pressed {
		if p.dragging {
			p.relayout = true
		}
		p.pressed, p.dragging = false, false
		if target, _, _ := uiUser.NewProc("GetCapture").Call(); target == p.hwnd {
			uiUser.NewProc("ReleaseCapture").Call()
		}
	}
}

func petProc(hwnd uintptr, msg uint32, w, l uintptr) uintptr {
	if p := petLive; p != nil && hwnd == p.hwnd {
		switch msg {
		case 0x21: // WM_MOUSEACTIVATE, deliver clicks without stealing focus.
			return 3
		case 0x14: // WM_ERASEBKGND
			return 1
		case 0x201: // WM_LBUTTONDOWN
			p.press()
			return 0
		case 0x200: // WM_MOUSEMOVE
			if p.pressed {
				if w&1 == 0 {
					p.drop(false)
				} else {
					p.move()
				}
			}
			return 0
		case 0x202: // WM_LBUTTONUP
			if p.pressed {
				p.move()
				p.drop(true)
			}
			return 0
		case 0x205: // WM_RBUTTONUP
			p.release()
			if p.menu != nil {
				p.menu()
			}
			return 0
		case 0x1f, 0x215: // WM_CANCELMODE, WM_CAPTURECHANGED
			p.release()
			return 0
		case 0x7e, 0x1a, 0x2e0: // display, work area, or DPI changed
			p.relayout = true
			return 0
		case 0x10: // The panel owns the lifetime of this tool window.
			return 0
		}
	}
	r, _, _ := defWindowProc.Call(hwnd, uintptr(msg), w, l)
	return r
}

// One top-down DIB is reused across frames. If only the position changes,
// Windows can move the existing surface without copying any pixels.
func (p *petWindow) draw(slot int, at image.Point) bool {
	if p.shown && p.slot == slot && p.position == at {
		return true
	}
	changed := slot != p.slot
	if changed {
		s := &p.surface
		if !s.allocate(p.sheet.w, p.sheet.h) {
			return false
		}
		copy(s.data, p.sheet.frames[slot])
		if !s.paint(p.hwnd, box{at.X, at.Y, s.w, s.h}, 255) {
			return false
		}
	}
	if !p.shown || !changed {
		const topmost = ^uintptr(0)
		flags := uintptr(1 | 0x10 | 0x200) // NOSIZE, NOACTIVATE, NOOWNERZORDER
		if p.shown {
			flags |= 4
		} else {
			flags |= 0x40
		}
		if ok, _, _ := setPosition.Call(p.hwnd, topmost, uintptr(at.X), uintptr(at.Y), 0, 0, flags); ok == 0 {
			return false
		}
	}
	p.slot, p.position, p.shown = slot, at, true
	return true
}
