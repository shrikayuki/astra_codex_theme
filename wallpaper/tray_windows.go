package main

// Passive companionship remains the default. The panel can also remember an
// explicit choice to open the Store-signed app with the built-in star theme.
import (
	"bytes"
	"image/jpeg"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

const (
	uiClass     = "QunxingFollowWindow"
	uiTitle     = "群星 · Codex 自动陪伴"
	uiTrayEvent = 0x8001
	uiRecall    = 0x8002
	uiOpenStars = 0x8003
	uiWidth     = 548
	uiHeight    = 582
	// GDI COLORREF values are BGR.
	uiNight = 0x26180f
	uiText  = 0xfff7f3
	uiLilac = 0xffb9d6
)

var (
	uiKernel     = syscall.NewLazyDLL("kernel32.dll")
	uiUser       = uiSystem("user32.dll")
	uiGDI        = uiSystem("gdi32.dll")
	uiNotifyIcon = uiSystem("shell32.dll").NewProc("Shell_NotifyIconW")
	uiModes      = [...]string{"light", "standard", "bright", "off"}
	uiLabels     = [...]string{"淡雅", "标准", "鲜明", "关闭壁纸"}
)

func uiSystem(dll string) *syscall.LazyDLL {
	dir, err := windowsSystemDir()
	if err != nil {
		panic("Windows 系统目录不可用")
	}
	return syscall.NewLazyDLL(filepath.Join(dir, dll))
}

func uiString(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(strings.ReplaceAll(s, "\x00", ""))
	return p
}

// Win32 structures for 64-bit Windows (x64 and ARM64).
type uiRect struct{ left, top, right, bottom int32 }
type uiClassInfo struct {
	size, style                   uint32
	proc                          uintptr
	classExtra, windowExtra       int32
	instance, icon, cursor, brush uintptr
	menu, name                    *uint16
	smallIcon                     uintptr
}
type uiMsg struct {
	window  uintptr
	code    uint32
	w, l    uintptr
	time    uint32
	x, y    int32
	private uint32
}
type uiPaint struct {
	dc              uintptr
	erase           int32
	area            uiRect
	restore, update int32
	data            [32]byte
}
type uiItem struct {
	kind, control, item, action, state uint32
	window, dc                         uintptr
	area                               uiRect
	data                               uintptr
}
type uiNotification struct {
	size               uint32
	window             uintptr
	id, flags, message uint32
	icon               uintptr
	tip                [128]uint16
	state, mask        uint32
	info               [256]uint16
	timeout            uint32
	title              [64]uint16
	infoFlags          uint32
	guid               [16]byte
	balloon            uintptr
}
type uiStart struct {
	child *childProcess
	err   error
}
type uiPanel struct {
	hwnd, instance, icon, brush, taskbarCreated uintptr
	dpi                                         int
	titleFont, bodyFont, labelFont              uintptr
	buttons                                     [14]uintptr
	setupLines                                  [6]uintptr
	setup                                       bool
	lines                                       [4]uintptr
	pixels                                      []byte
	width, height                               int
	tray                                        bool
	enabled, native, confirmed, quiet, inMenu   bool
	shortcut, desktop                           shortcutMode
	desktopPath                                 string
	confirming                                  bool
	startedFrom                                 launchSource
	appPath, linkPath, feedback, lastSeen       string
	prefs                                       preferences
	track                                       tracker
	sky                                         overlay
	pet                                         *petWindow
	tickRate                                    uintptr
	lastShown, firstWindowBy                    time.Time
	lastFailure                                 string

	choice int
	result chan uiStart
	child  *childProcess
	levels chan string
	status *atomic.Pointer[string]
}

var panel = uiPanel{choice: 1, levels: make(chan string, 1)}

func (p *uiPanel) px(n int) uintptr { return uintptr((n*p.dpi + 48) / 96) }
func (p *uiPanel) font(size, weight int) uintptr {
	// Request simplified Chinese glyphs even on a non-Chinese system.
	h, _, _ := uiGDI.NewProc("CreateFontW").Call(-p.px(size), 0, 0, 0, uintptr(weight), 0, 0, 0, 134, 0, 0, 5, 0,
		uintptr(unsafe.Pointer(uiString("Microsoft YaHei UI"))))
	return h
}

// Both the banner and the icon are embedded. No sidecar assets are required.
func (p *uiPanel) prepareArt() {
	art, err := jpeg.Decode(bytes.NewReader(previewJPEG))
	if err != nil {
		return
	}
	w, h := art.Bounds().Dx(), art.Bounds().Dy()
	if w != 800 || h != 450 {
		return
	}
	p.width, p.height = w, h
	p.pixels = make([]byte, 4*w*h)
	for y := range h {
		// Fade the illustration into the panel behind the controls.
		mix := min(150, max(0, 310-y))
		for x := range w {
			r, g, b, _ := art.At(x, y).RGBA()
			for c, value := range []uint32{b >> 8, g >> 8, r >> 8} {
				base := (uiNight >> (16 - c*8)) & 255
				p.pixels[4*(y*w+x)+c] = byte((int(value)*mix + base*(150-mix)) / 150)
			}
		}
	}
}

func uiTextAt(dc, font, color uintptr, at uiRect, s string, flags uintptr) {
	old, _, _ := uiGDI.NewProc("SelectObject").Call(dc, font)
	uiGDI.NewProc("SetBkMode").Call(dc, 1)
	uiGDI.NewProc("SetTextColor").Call(dc, color)
	uiUser.NewProc("DrawTextW").Call(dc, uintptr(unsafe.Pointer(uiString(s))), ^uintptr(0), uintptr(unsafe.Pointer(&at)), flags|0x800)
	uiGDI.NewProc("SelectObject").Call(dc, old)
}

func (p *uiPanel) paint() {
	var ps uiPaint
	dc, _, _ := uiUser.NewProc("BeginPaint").Call(p.hwnd, uintptr(unsafe.Pointer(&ps)))
	defer uiUser.NewProc("EndPaint").Call(p.hwnd, uintptr(unsafe.Pointer(&ps)))
	uiUser.NewProc("FillRect").Call(dc, uintptr(unsafe.Pointer(&ps.area)), p.brush)
	if len(p.pixels) > 0 {
		info := [11]int32{40, int32(p.width), -int32(p.height), 32<<16 | 1}
		uiGDI.NewProc("SetStretchBltMode").Call(dc, 4)
		uiGDI.NewProc("StretchDIBits").Call(dc, 0, 0, p.px(uiWidth), p.px(uiWidth*p.height/p.width),
			0, 0, uintptr(p.width), uintptr(p.height), uintptr(unsafe.Pointer(&p.pixels[0])), uintptr(unsafe.Pointer(&info)), 0, 0xcc0020)
	}
	label := func(y int, font, color uintptr, s string) {
		at := uiRect{int32(p.px(28)), int32(p.px(y)), int32(p.px(510)), int32(p.px(y + 50))}
		uiTextAt(dc, font, color, at, s, 0x20)
	}
	label(28, p.labelFont, uiLilac, "Q U N X I N G   /   C O D E X")
	label(59, p.titleFont, uiText, "月上群星")
	label(111, p.bodyFont, uiText, "完整星轨  ·  54 个动作  ·  8 种音效")
	if p.setup {
		label(190, p.labelFont, uiLilac, "固定完整星轨   /   选择打开方式")
	} else {
		label(190, p.labelFont, uiLilac, "壁纸浓度")
	}
}

func (p *uiPanel) drawButton(i int, item *uiItem) {
	caption := p.buttonLabel(i)
	bg, fg := uintptr(0x453026), uintptr(uiText)
	if i == 12 {
		bg, fg = 0xf3ddad, uiNight
	} else if i == 10 && p.preopen() {
		bg, fg = 0xf3ddad, uiNight
	} else if i == 7 && !p.prefs.PlainSky {
		bg, fg = 0x543334, 0xffe2d2
	} else if i == 8 && p.prefs.Sound > 0 {
		bg, fg = 0x493725, 0xffefab
	}
	if i == p.choice || i == 9 || i == 11 {
		bg, fg = uiLilac, uiNight
	}
	if item.state&1 != 0 {
		bg, fg = 0xd689a9, uiNight
	}
	if item.state&4 != 0 {
		bg, fg = 0x32231b, 0x83766c
	}
	dc, at := item.dc, item.area
	uiUser.NewProc("FillRect").Call(dc, uintptr(unsafe.Pointer(&at)), p.brush)
	pen, _, _ := uiGDI.NewProc("GetStockObject").Call(8) // NULL_PEN
	brush, _, _ := uiGDI.NewProc("CreateSolidBrush").Call(bg)
	oldPen, _, _ := uiGDI.NewProc("SelectObject").Call(dc, pen)
	oldBrush, _, _ := uiGDI.NewProc("SelectObject").Call(dc, brush)
	uiGDI.NewProc("RoundRect").Call(dc, 0, 0, uintptr(at.right), uintptr(at.bottom), p.px(16), p.px(16))
	uiGDI.NewProc("SelectObject").Call(dc, oldBrush)
	uiGDI.NewProc("SelectObject").Call(dc, oldPen)
	uiGDI.NewProc("DeleteObject").Call(brush)
	uiTextAt(dc, p.labelFont, fg, at, caption, 0x25)
	if item.state&0x10 != 0 && item.state&0x200 == 0 {
		at.left, at.top, at.right, at.bottom = 4, 4, at.right-4, at.bottom-4
		uiUser.NewProc("DrawFocusRect").Call(dc, uintptr(unsafe.Pointer(&at)))
	}
}

func (p *uiPanel) buttonLabel(i int) string {
	switch {
	case i < 4:
		return uiLabels[i]
	case i == 4 && p.shortcut == linked:
		return "关闭自动陪伴"
	case i == 4 && p.enabled:
		return "退出群星"
	case i == 4:
		return "仅本次"
	case i == 6:
		return "更多设置"
	case i == 7 && p.prefs.PlainSky:
		return "星轨界面   ·   关"
	case i == 7:
		return "星轨界面   ·   开"
	case i == 8:
		return "互动音效   ·   " + soundLabels[p.prefs.Sound]
	case i == 9:
		return p.starLabel()
	case i == 11:
		return "登录预开并打开 Codex"
	case i == 12:
		return "只建桌面入口并打开"
	case i == 13:
		return "返回，不更改设置"
	case i == 10 && p.preopen():
		return "登录预开 Codex   ·   开"
	case i == 10:
		return "登录预开 Codex   ·   关"
	case p.shortcut == linked:
		return "收起到托盘"
	default:
		return "开启自动陪伴"
	}
}
func (p *uiPanel) createControls() bool {
	create := func(class, label string, style, id uintptr, x, y, w, h int) uintptr {
		handle, _, _ := uiUser.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(uiString(class))),
			uintptr(unsafe.Pointer(uiString(label))), 0x50000000|style, p.px(x), p.px(y), p.px(w), p.px(h), p.hwnd, id, p.instance, 0)
		return handle
	}
	p.titleFont, p.bodyFont, p.labelFont = p.font(34, 700), p.font(14, 400), p.font(15, 600)
	for i := range p.lines {
		line := create("STATIC", "", 0x80|0x4000, uintptr(30+i), 28, []int{391, 417, 447, 472}[i], 492, 22)
		if line == 0 {
			return false
		}
		uiUser.NewProc("SendMessageW").Call(line, 0x30, p.bodyFont, 0)
		p.lines[i] = line
	}
	for i, row := range setupText {
		label := create("STATIC", row, 0x80|0x4000, uintptr(40+i), 28, []int{226, 250, 342, 434, 458, 482}[i], 492, 22)
		if label == 0 {
			return false
		}
		uiUser.NewProc("SendMessageW").Call(label, 0x30, p.bodyFont, 0)
		uiUser.NewProc("ShowWindow").Call(label, 0)
		p.setupLines[i] = label
	}
	for i := range p.buttons {
		x, y, w, h := 28+i*126, 222, 114, 38
		switch i {
		case 4:
			x, y, w, h = 28, 513, 132, 43
		case 9:
			x, y, w, h = 172, 513, 226, 43
		case 6:
			x, y, w, h = 410, 513, 110, 43
		case 7, 8:
			x, y, w, h = 28+(i-7)*252, 276, 240, 39
		case 5:
			x, y, w, h = 28, 330, 240, 41
		case 10:
			x, y, w, h = 280, 330, 240, 41
		case 11, 12, 13:
			x, y, w, h = 28, []int{282, 375, 521}[i-11], 492, 41
		}
		b := create("BUTTON", p.buttonLabel(i), 0x1000b, uintptr(10+i), x, y, w, h)
		if b == 0 {
			return false
		}
		p.buttons[i] = b
		if i >= 11 {
			uiUser.NewProc("ShowWindow").Call(b, 0)
		}
	}
	p.refreshText()
	return true
}
func uiSet(hwnd uintptr, text string) {
	uiUser.NewProc("SetWindowTextW").Call(hwnd, uintptr(unsafe.Pointer(uiString(text))))
}
func (p *uiPanel) refreshText() {
	intro, detail := "想让完整星轨跟着 Codex 打开？首次选择「固定完整星轨」。", "只需要随窗壁纸和桌宠，可选「仅本次」或「开启自动陪伴」。"
	tip, action := p.launchLines()
	if p.enabled {
		intro = "随窗陪伴已就绪 · 直接打开或切回原版 Codex。"
		detail = p.currentStatus()
	}
	if p.result != nil {
		intro, detail = "正在核对商店版 Codex 并启动内嵌模式…", "已运行的 Codex 会保持原状，不会关闭你的任务。"
	}
	if p.child != nil {
		intro, detail = "本次已通过群星打开原版 Codex · 请先退出 Codex 再退出群星。", p.currentStatus()
	}
	for i, text := range []string{intro, detail, tip, action} {
		uiSet(p.lines[i], text)
	}
	for _, i := range []int{4, 5, 6, 7, 8, 9, 10} {
		uiSet(p.buttons[i], p.buttonLabel(i))
		uiUser.NewProc("InvalidateRect").Call(p.buttons[i], 0, 0)
	}
}
func (p *uiPanel) notice(message string) {
	uiUser.NewProc("MessageBoxW").Call(p.hwnd, uintptr(unsafe.Pointer(uiString(message))), uintptr(unsafe.Pointer(uiString(uiTitle))), 0x30)
}
func (p *uiPanel) restore() {
	p.readStart()
	p.refreshText()
	uiUser.NewProc("ShowWindow").Call(p.hwnd, 9)
	uiUser.NewProc("SetForegroundWindow").Call(p.hwnd)
	index := 9
	if p.setup {
		index = 13
	}
	uiUser.NewProc("SetFocus").Call(p.buttons[index])
}
func (p *uiPanel) close() {
	if p.setup {
		p.setupVisible(false)
		return
	}
	if p.result != nil {
		return
	}
	if !p.enabled && p.child == nil {
		p.exit()
		return
	}
	if p.tray {
		uiUser.NewProc("ShowWindow").Call(p.hwnd, 0)
	} else {
		uiUser.NewProc("ShowWindow").Call(p.hwnd, 6)
	}
}
func (p *uiPanel) exit() {
	if p.result != nil || p.child != nil {
		p.notice("内嵌模式正在连接。请先正常退出 Codex，再退出群星。")
		return
	}
	uiUser.NewProc("DestroyWindow").Call(p.hwnd)
}
func (p *uiPanel) notify(action uintptr) bool {
	n := uiNotification{window: p.hwnd, id: 1, flags: 7, message: uiTrayEvent, icon: p.icon}
	n.size = uint32(unsafe.Sizeof(n))
	tip, _ := syscall.UTF16FromString(uiTitle + " · " + uiLabels[p.choice])
	copy(n.tip[:], tip)
	h, _, _ := uiNotifyIcon.Call(action, uintptr(unsafe.Pointer(&n)))
	return h != 0
}
func (p *uiPanel) installTray() {
	p.tray = p.notify(0)
	if !p.tray {
		uiUser.NewProc("ShowWindow").Call(p.hwnd, 8)
	}
}

func (p *uiPanel) readStart() {
	p.linkPath, p.desktopPath = "", ""
	p.shortcut, p.desktop = unlinked, unlinked
	if path, err := desktopShortcutPath(); err == nil {
		p.desktopPath = path
		p.desktop, _ = readDesktopShortcut(path, p.appPath)
	}
	if path, err := shortcutPath(); err == nil {
		p.linkPath = path
		p.shortcut, _ = readShortcut(path, p.appPath)
	}
}

func (p *uiPanel) setFollow(enable bool) bool {
	if p.linkPath == "" {
		p.notice(errShortcut.Error())
		return false
	}
	if p.prefs.Launch == loginStars && (!enable || p.shortcut != linked) {
		next := p.prefs.withLaunch(desktopStars, false)
		if !next.save() {
			p.notice(errLaunchSave.Error())
			return false
		}
		p.prefs = next
	}
	if err := updateShortcut(p.linkPath, p.appPath, enable); err != nil {
		p.notice(err.Error())
		return false
	}
	p.readStart()
	if enable != (p.shortcut == linked) {
		p.notice(errShortcut.Error())
		return false
	}
	if !enable {
		p.enabled = p.child != nil
		if !p.enabled && p.tray {
			p.notify(2)
			p.tray = false
		}
		p.lastSeen, p.lastFailure = "", ""
		p.restore()
	}
	return true
}
func (p *uiPanel) activate() {
	p.enabled = true
	if !p.tray {
		p.installTray()
	}
	p.refreshText()
	p.close()
}
func (p *uiPanel) action(index int) {
	if p.result != nil || p.confirming {
		return
	}
	if p.setup {
		if index < 11 {
			return
		}
		p.setupVisible(false)
		if index == 11 {
			p.configureLaunch(loginStars, true)
		}
		if index == 12 {
			p.configureLaunch(desktopStars, true)
		}
		return
	}
	switch {
	case index < 4:
		p.choose(index)
	case index == 4 && p.shortcut == linked:
		p.setFollow(false)
	case index == 4 && p.enabled:
		p.exit()
	case index == 4:
		p.activate()
	case index == 5:
		if p.shortcut == linked || p.setFollow(true) {
			p.activate()
		}
	case index == 6:
		p.popup()
		p.refreshText()
	case index == 7:
		p.toggleOrbit()
	case index == 8:
		p.menuChoice(uintptr(40 + (p.prefs.Sound+1)%len(soundLabels)))
		p.refreshText()
	case index == 9:
		p.pinOrOpen()
	case index == 10:
		p.togglePreopen()
	}
}

func (p *uiPanel) toggleOrbit() {
	p.prefs.PlainSky = !p.prefs.PlainSky
	p.prefs.save()
	p.sky.plain = p.prefs.PlainSky
	if p.native {
		p.sendLevel(uiModes[p.choice])
	}
	p.refreshText()
}

func (p *uiPanel) sendLevel(level string) {
	if p.child == nil {
		return
	}
	select {
	case <-p.levels:
	default:
	}
	if level != "off" && p.prefs.PlainSky {
		level = "plain-" + level
	}
	p.levels <- level
}
func (p *uiPanel) choose(i int) {
	if i < 0 || i >= len(uiModes) {
		return
	}
	p.choice = i
	p.prefs.Level = i
	p.prefs.save()
	for _, b := range p.buttons[:4] {
		uiUser.NewProc("InvalidateRect").Call(b, 0, 0)
	}
	if p.native {
		p.sendLevel(uiModes[i])
	}
	if p.tray {
		p.notify(1)
	}
}

func (p *uiPanel) pollSession() {
	select {
	case reply := <-p.result:
		p.result = nil
		if reply.err != nil {
			p.launchFailed(reply.err)
			return
		}
		c := reply.child
		p.child = c
		p.firstWindowBy = time.Now().Add(8 * time.Second)
		p.feedback = "正在等待聊天页面，期间使用随窗模式"
		p.native, p.confirmed = true, false
		p.levels = make(chan string, 1)
		p.sendLevel(uiModes[p.choice])
		status := new(atomic.Pointer[string])
		p.status = status
		go manage(c.reader, c.writer, c.done, p.levels, func(text string) { status.Store(&text) })
		p.activate()
	default:
	}
	if p.retireChild() {
		p.refreshText()
	}
	if p.status != nil {
		if text := p.status.Swap(nil); text != nil && p.native {
			p.acceptStatus(*text)
			p.refreshText()
		}
	}
}
func (p *uiPanel) poll() {
	p.pollSession()
	if p.inMenu || p.confirming {
		return
	}
	now := time.Now()
	hwnd, b, ok := uintptr(0), box{}, false
	if p.enabled {
		hwnd, b, ok = p.track.target()
	}
	showSky := ok && strength(p.choice) > 0 && !(p.confirmed && p.native)
	initial := !p.sky.shown || p.sky.target != hwnd
	if ok {
		p.sky.dpi = p.track.dpi
	}
	if !showSky {
		p.sky.hide()
	} else if !p.sky.show(hwnd, b, strength(p.choice)) {
		p.sky.hide()
		if foreground() == hwnd {
			p.lastFailure = "随窗图层未能绘制，请恢复 Codex 窗口后重试。"
		}
	}
	showPet := p.enabled && !p.prefs.Hidden && (ok || p.prefs.Keep)
	if p.pet != nil {
		p.pet.tick(showPet, now)
		if initial && p.sky.shown && p.pet.visible() {
			p.pet.raise()
		}
		if showPet && p.pet.err != nil {
			p.lastFailure = "桌宠未能显示，请退出群星后重试。"
		}
	}
	if ok && (!showSky || p.sky.shown) && (!showPet || p.pet.visible()) {
		if p.lastSeen == "" || now.Sub(p.lastShown) > time.Second {
			p.lastShown = now
			if strings.HasPrefix(p.lastFailure, "随窗图层") || strings.HasPrefix(p.lastFailure, "桌宠未能") {
				p.lastFailure = ""
			}
			p.lastSeen = now.Format("15:04:05") + "  已识别 Codex"
			if p.sky.shown {
				p.lastSeen += "  ·  随窗壁纸已绘制"
			}
			if p.pet.visible() {
				p.lastSeen += "  ·  桌宠已显示"
			}
		}
	}
	rate := uintptr(240)
	if ok || showPet {
		rate = 33
	}
	if rate != p.tickRate {
		if result, _, _ := uiUser.NewProc("SetTimer").Call(p.hwnd, 1, rate, 0); result != 0 {
			p.tickRate = rate
		}
	}
}
func uiProc(window uintptr, code uint32, w, l uintptr) uintptr {
	p := &panel
	switch code {
	case 0x10: // WM_CLOSE
		p.close()
		return 0
	case 0x02: // WM_DESTROY
		if p.tray {
			p.notify(2)
		}
		uiUser.NewProc("PostQuitMessage").Call(0)
		return 0
	case 0x0f: // WM_PAINT
		if p.hwnd != 0 {
			p.paint()
			return 0
		}
	case 0x14: // WM_ERASEBKGND
		return 1
	case 0x138: // WM_CTLCOLORSTATIC
		color := uintptr(uiText)
		if l == p.setupLines[4] || l == p.setupLines[5] {
			color = uiLilac
		} else if l == p.lines[2] || l == p.lines[3] {
			color = 0xd2bef8
		}
		uiGDI.NewProc("SetBkColor").Call(w, uiNight)
		uiGDI.NewProc("SetTextColor").Call(w, color)
		return p.brush
	case 0x2b: // WM_DRAWITEM. Copy the system-provided DRAWITEMSTRUCT.
		if l != 0 && w >= 10 && w < 10+uintptr(len(p.buttons)) {
			var item uiItem
			uiKernel.NewProc("RtlMoveMemory").Call(uintptr(unsafe.Pointer(&item)), l, unsafe.Sizeof(item))
			p.drawButton(int(w-10), &item)
			return 1
		}
	case 0x111: // WM_COMMAND from a panel button, BN_CLICKED only
		if w >= 10 && w < 10+uintptr(len(p.buttons)) && l != 0 && l == p.buttons[w-10] {
			p.action(int(w - 10))
		}
		return 0
	case uiOpenStars:
		if !p.confirming && !p.inMenu && !p.setup {
			p.requestStars(fromDesktop)
		}
		return 0
	case uiRecall:
		p.restore()
		return 0
	case uiTrayEvent:
		if p.tray && w == 1 {
			if l == 0x202 {
				p.restore()
			} else if l == 0x205 {
				p.popup()
			}
		}
		return 0
	case 0x113: // WM_TIMER
		if w == 1 {
			p.poll()
		}
		return 0
	default:
		if p.taskbarCreated != 0 && uintptr(code) == p.taskbarCreated && p.enabled {
			p.installTray()
			return 0
		}
	}
	r, _, _ := uiUser.NewProc("DefWindowProcW").Call(window, uintptr(code), w, l)
	return r
}

// Keep the confirmation and its safety notice above the taskbar even on a
// small laptop at high display scaling. Account for the native title bar.
func (p *uiPanel) fit(area, border uiRect) (int32, int32) {
	bw, bh := border.right-border.left, border.bottom-border.top
	w, h := area.right-area.left-bw, area.bottom-area.top-bh
	if w > 0 && h > 0 {
		p.dpi = max(72, min(p.dpi, int(w)*96/uiWidth, int(h)*96/uiHeight))
	}
	return int32(p.px(uiWidth)) + bw, int32(p.px(uiHeight)) + bh
}

func (p *uiPanel) open() bool {
	if dpi := uiUser.NewProc("SetProcessDpiAwarenessContext"); dpi.Find() == nil {
		dpi.Call(^uintptr(3))
	} else {
		uiUser.NewProc("SetProcessDPIAware").Call()
	}
	p.appPath, _ = os.Executable()
	p.readStart()
	p.prefs = loadPreferences()
	p.choice = p.prefs.Level
	origin := launchOrigin(os.Args)
	p.quiet = origin == fromLogin || (origin == fromDesktop && p.pinned())
	p.enabled = p.shortcut == linked || p.quiet
	p.dpi = 96
	if dpi := uiUser.NewProc("GetDpiForSystem"); dpi.Find() == nil {
		if v, _, _ := dpi.Call(); v >= 96 && v <= 768 {
			p.dpi = int(v)
		}
	}
	p.instance, _, _ = uiKernel.NewProc("GetModuleHandleW").Call(0)
	p.prepareArt()
	p.icon, _, _ = uiUser.NewProc("LoadIconW").Call(p.instance, 1)
	if p.icon == 0 {
		p.icon, _, _ = uiUser.NewProc("LoadIconW").Call(0, 32512)
	}
	p.brush, _, _ = uiGDI.NewProc("CreateSolidBrush").Call(uiNight)
	cursor, _, _ := uiUser.NewProc("LoadCursorW").Call(0, 32512)
	c := uiClassInfo{proc: syscall.NewCallback(uiProc), instance: p.instance, cursor: cursor, icon: p.icon, smallIcon: p.icon, name: uiString(uiClass)}
	c.size = uint32(unsafe.Sizeof(c))
	atom, _, _ := uiUser.NewProc("RegisterClassExW").Call(uintptr(unsafe.Pointer(&c)))
	if atom == 0 {
		return false
	}
	const style = 0x02ca0000 // caption, system menu, minimize and clip children
	var frame uiRect
	uiUser.NewProc("AdjustWindowRectEx").Call(uintptr(unsafe.Pointer(&frame)), style, 0, 0)
	var area uiRect
	uiUser.NewProc("SystemParametersInfoW").Call(0x30, 0, uintptr(unsafe.Pointer(&area)), 0)
	w, h := p.fit(area, frame)
	x, y := area.left+max(0, area.right-area.left-w)/2, area.top+max(0, area.bottom-area.top-h)/2
	p.hwnd, _, _ = uiUser.NewProc("CreateWindowExW").Call(0, atom, uintptr(unsafe.Pointer(uiString(uiTitle))), style,
		uintptr(x), uintptr(y), uintptr(w), uintptr(h), 0, 0, p.instance, 0)
	if p.hwnd == 0 || !p.createControls() {
		return false
	}
	if dwm := uiSystem("dwmapi.dll").NewProc("DwmSetWindowAttribute"); dwm.Find() == nil {
		dark := uint32(1)
		dwm.Call(p.hwnd, 20, uintptr(unsafe.Pointer(&dark)), 4)
	}
	p.taskbarCreated, _, _ = uiUser.NewProc("RegisterWindowMessageW").Call(uintptr(unsafe.Pointer(uiString("TaskbarCreated"))))
	if ok, _, _ := uiUser.NewProc("SetTimer").Call(p.hwnd, 1, 220, 0); ok == 0 {
		return false
	}
	image, err := decodeSky(art)
	if err != nil {
		return false
	}
	p.sky = overlay{art: image, plain: p.prefs.PlainSky}
	p.pet, err = newPetWindow(p.popup)
	if err != nil {
		return false
	}
	p.pet.sound.volume = p.prefs.Sound
	p.pet.setSize(p.prefs.Size)
	p.pet.setOriginal(p.prefs.Original)
	p.pet.setPaused(p.prefs.Paused)
	if p.enabled {
		p.installTray()
	}
	if !p.quiet || !p.tray {
		p.restore()
	}
	if origin == fromDesktop || origin == fromLogin {
		p.requestStars(origin)
	}
	return true
}

func (p *uiPanel) run() {
	defer p.sky.canvas.close()
	defer p.pet.close()
	defer p.sky.hide()
	get, dialog := uiUser.NewProc("GetMessageW"), uiUser.NewProc("IsDialogMessageW")
	for {
		var m uiMsg
		n, _, _ := get.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(n) <= 0 {
			break
		}
		if m.code == 0x100 {
			switch m.w {
			case 27:
				p.close()
				continue
			case 13:
				focus, _, _ := uiUser.NewProc("GetFocus").Call()
				for _, b := range p.buttons {
					if focus == b {
						uiUser.NewProc("SendMessageW").Call(b, 0xf5, 0, 0)
					}
				}
				continue
			}
		}
		if ok, _, _ := dialog.Call(p.hwnd, uintptr(unsafe.Pointer(&m))); ok == 0 {
			uiUser.NewProc("TranslateMessage").Call(uintptr(unsafe.Pointer(&m)))
			uiUser.NewProc("DispatchMessageW").Call(uintptr(unsafe.Pointer(&m)))
		}
	}
	// Even if the native message loop is interrupted, keep the pipe open.
	if p.result != nil {
		p.child = (<-p.result).child
	}
	if p.child != nil {
		<-p.child.done
	}
}

func main() {
	runtime.LockOSThread()
	handle, _, status := uiKernel.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(uiString("Local\\QunxingCompanion43"))))
	if handle != 0 {
		defer syscall.CloseHandle(syscall.Handle(handle))
		if status == syscall.ERROR_ALREADY_EXISTS {
			origin := launchOrigin(os.Args)
			if origin == fromLogin {
				return
			}
			for range 16 {
				hwnd, _, _ := uiUser.NewProc("FindWindowW").Call(uintptr(unsafe.Pointer(uiString(uiClass))), uintptr(unsafe.Pointer(uiString(uiTitle))))
				if hwnd != 0 {
					if !sameCompanion(hwnd) {
						uiUser.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(uiString("另一个目录的群星仍在运行。请先从托盘退出旧版群星，再双击新版。若正在使用内嵌模式，请先保存工作并正常退出 Codex。"))), uintptr(unsafe.Pointer(uiString(uiTitle))), 0x30)
						return
					}
					command := uintptr(uiRecall)
					if origin == fromDesktop {
						command = uiOpenStars
					} else {
						uiUser.NewProc("SetForegroundWindow").Call(hwnd)
					}
					uiUser.NewProc("PostMessageW").Call(hwnd, command, 0, 0)
					return
				}
				time.Sleep(50 * time.Millisecond)
			}
			return
		}
		if panel.open() {
			panel.run()
			return
		}
	}
	uiUser.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(uiString("无法创建群星窗口。请检查桌面环境并重新打开。"))), uintptr(unsafe.Pointer(uiString(uiTitle))), 0x30)
}
