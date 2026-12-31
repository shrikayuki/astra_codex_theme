package main

import (
	"errors"
	"strings"
	"time"
	"unsafe"
)

// All persistent changes are made from a visible, user-initiated setup
// action. Neither Windows login nor a launch request installs or repairs links.
var errLaunchSave = errors.New("无法保存内嵌偏好。请检查当前用户的群星设置目录是否可写。")

type starLinks struct {
	app, desktop, startup string
}

// Work only with the two known links. Shared with the private test sandbox,
// which supplies its own temporary Desktop and Startup directories.
func (l starLinks) apply(before preferences, mode launchMode, install bool) (preferences, error) {
	if mode != "" && mode != desktopStars && mode != loginStars {
		return before, errLaunchSave
	}
	desk, deskErr := readDesktopShortcut(l.desktop, l.app)
	if l.desktop == "" {
		deskErr = errDesktopShortcut
	}
	start, startErr := readShortcut(l.startup, l.app)
	if l.startup == "" {
		startErr = errShortcut
	}
	cancelLogin := before.Launch == loginStars && mode != loginStars
	removeStartup := cancelLogin && before.AddedFollow
	removeDesk := mode == ""
	// Disable first, so a conflicting/replaced link or a read-only Desktop
	// cannot keep the user's permission to pre-open the app in effect.
	if removeDesk || (cancelLogin && !install) {
		after := before.withLaunch(mode, start != unlinked)
		if !after.save() {
			return before, errLaunchSave
		}
		var problems []error
		remove := func(path string, state shortcutMode, readErr error, update func(string, string, bool) error) {
			if readErr != nil {
				problems = append(problems, readErr)
			} else if state != unlinked {
				if err := update(path, l.app, false); err != nil {
					problems = append(problems, err)
				}
			}
		}
		if removeStartup {
			remove(l.startup, start, startErr, updateShortcut)
		}
		if removeDesk {
			remove(l.desktop, desk, deskErr, updateDesktopShortcut)
		}
		return after, errors.Join(problems...)
	}
	if deskErr != nil {
		return before, deskErr
	}
	if mode == loginStars && startErr != nil {
		return before, startErr
	}
	after := before.withLaunch(mode, start != unlinked)
	if err := updateDesktopShortcut(l.desktop, l.app, true); err != nil {
		return before, err
	}
	rollbackDesk := func() {
		if desk == unlinked {
			_ = updateDesktopShortcut(l.desktop, l.app, false)
		}
	}
	if mode == loginStars {
		if err := updateShortcut(l.startup, l.app, true); err != nil {
			rollbackDesk()
			return before, err
		}
	}
	if !after.save() {
		if mode == loginStars && start == unlinked {
			_ = updateShortcut(l.startup, l.app, false)
		}
		rollbackDesk()
		return before, errLaunchSave
	}
	if removeStartup && start != unlinked {
		if err := updateShortcut(l.startup, l.app, false); err != nil {
			return after, err
		}
	}
	return after, nil
}

func launchOrigin(args []string) launchSource {
	if len(args) == 2 {
		switch args[1] {
		case openArgument:
			return fromDesktop
		case followArgument:
			return fromLogin
		}
	}
	return settingsOnly
}

func (p *uiPanel) ask(text string) bool {
	if p.confirming {
		return false
	}
	p.confirming = true
	defer func() { p.confirming = false }()
	yes, _, _ := uiUser.NewProc("MessageBoxW").Call(p.hwnd, uintptr(unsafe.Pointer(uiString(text))), uintptr(unsafe.Pointer(uiString(uiTitle))), 0x124)
	return yes == 6
}

const pipeReminder = "群星只启动已核对的 Microsoft Store 版 Codex，通过权限较高的本机 Electron 私有调试管道加载内置样式，不开网络端口。退出时请先正常退出 Codex，再退出群星。"

var setupText = [6]string{
	"登录 Windows 时打开商店版 Codex，可从原图标切回。",
	"会添加群星启动项。彻底退出后，请点桌面「Codex · 群星」。",
	"不想登录时打开 Codex？每次直接点新入口即可。",
	"两种方式都会创建桌面入口，打开原版 Codex 并加载星轨与桌宠。",
	"使用高权限的本机 Electron 私有调试管道，不开网络端口。",
	"请先退出 Codex 再退出群星。可从「更多设置」取消固定。",
}

func setupButton(index int) bool { return index >= 11 && index <= 13 }

func (p *uiPanel) setupVisible(on bool) {
	p.setup = on
	if on {
		p.restore()
	}
	show := uiUser.NewProc("ShowWindow")
	set := func(h uintptr, visible bool) {
		cmd := uintptr(0)
		if visible {
			cmd = 5
		}
		show.Call(h, cmd)
	}
	for i, b := range p.buttons {
		set(b, setupButton(i) == on)
	}
	for _, label := range p.lines {
		set(label, !on)
	}
	for _, label := range p.setupLines {
		set(label, on)
	}
	uiUser.NewProc("InvalidateRect").Call(p.hwnd, 0, 1)
	index := 9
	if on {
		index = 13
	}
	uiUser.NewProc("SetFocus").Call(p.buttons[index])
}

func (p *uiPanel) pinned() bool {
	return p.prefs.permits(fromDesktop, p.desktop == linked, false)
}
func (p *uiPanel) preopen() bool {
	return p.prefs.permits(fromLogin, false, p.shortcut == linked)
}
func (p *uiPanel) configureLaunch(mode launchMode, install bool) {
	if p.result != nil || p.confirming {
		return
	}
	p.readStart()
	disabling := !install
	if mode == "" {
		if !p.ask("取消固定内嵌并移除群星创建的桌面入口？\n\n将关闭登录预开。原先单独开启的自动陪伴会保留。当前 Codex 不会退出。") {
			return
		}
	}
	links := starLinks{p.appPath, p.desktopPath, p.linkPath}
	was := p.prefs
	prefs, err := links.apply(was, mode, install)
	p.prefs = prefs
	p.readStart()
	p.choice = p.prefs.Level
	p.sky.plain = p.prefs.PlainSky
	p.lastFailure = ""
	if p.hwnd != 0 {
		for _, b := range p.buttons[:4] {
			uiUser.NewProc("InvalidateRect").Call(b, 0, 0)
		}
	}
	p.refreshText()
	if err != nil {
		p.notice(err.Error())
		return
	}
	if disabling {
		if mode == "" && p.child != nil && p.native {
			p.menuChoice(16)
		}
		return
	}
	p.requestStars(fromDesktop)
}
func (p *uiPanel) togglePreopen() {
	p.readStart()
	if p.preopen() {
		p.configureLaunch(desktopStars, false)
	} else {
		p.setupVisible(true)
	}
}
func (p *uiPanel) pinOrOpen() {
	p.readStart()
	if p.pinned() {
		p.requestStars(fromDesktop)
	} else {
		p.setupVisible(true)
	}
}

func (p *uiPanel) starLabel() string {
	switch {
	case p.result != nil:
		return "正在启动 Codex…"
	case p.pinned() && p.child != nil && p.native:
		return "回到 Codex"
	case p.pinned():
		return "打开内嵌 Codex"
	case p.prefs.Launch != "" || p.desktop == previousLocation:
		return "修复内嵌入口…"
	default:
		return "固定完整星轨…"
	}
}

func (p *uiPanel) launchLines() (string, string) {
	if p.preopen() {
		if !p.pinned() {
			return "已开启登录预开 · 桌面入口需要修复。", "点「修复内嵌入口」，不会改动原版快捷方式。"
		}
		return "登录 Windows 时打开原版 Codex，自动加载完整星轨。", "完全退出后再开，请点桌面「Codex · 群星」。"
	}
	if p.pinned() {
		return "已固定内嵌 · 点桌面「Codex · 群星」直接打开。", "想用原图标切回？开启「登录预开」，保留 Codex 进程。"
	}
	if p.shortcut == previousLocation {
		return "检测到旧目录的群星快捷方式。开启后会更新到当前目录。", "原版图标会启动普通会话，完整主题请选「固定完整星轨」。"
	}
	if p.shortcut == linked {
		return "已开启随窗陪伴 · 登录 Windows 时仅在托盘等待。", "选择「登录预开」可在登录时直接打开带主题的 Codex。"
	}
	return "登录预开会在你登录 Windows 时打开带主题的原版 Codex。", "不想预开，可只创建「Codex · 群星」桌面入口。"
}

// React only to a fixed command, never a caller-supplied path, argument,
// session, theme or target. A second click is coalesced while starting.
func (p *uiPanel) requestStars(source launchSource) {
	if p.confirming {
		return
	}
	if source == fromDesktop {
		p.readStart()
	}
	p.retireChild()
	allowed := p.prefs.permits(source, p.desktop == linked, p.shortcut == linked)
	switch planLaunch(source, allowed, p.result != nil, p.child != nil) {
	case showSettings:
		p.restore()
	case focusStoreApp:
		if !p.native && p.choice != 3 {
			p.menuChoice(17)
		} else if p.native {
			p.sendLevel(uiModes[p.choice])
		}
		if !p.child.focus() {
			// The session exists before its first HWND. Coalesce repeated
			// shortcut clicks while the native application is still starting.
			if time.Now().Before(p.firstWindowBy) {
				return
			}
			// The app may still be creating its first window or be in its
			// own tray. Do not create a duplicate or fight for focus.
			p.lastFailure = "内嵌会话正在运行，可从原版 Codex 图标切回。"
			p.restore()
		} else {
			p.lastFailure = ""
			p.close()
		}
	case openStoreApp:
		p.startStars(source)
	}
}

// A separate path for a one-off preview. It grants no future permission.
func (p *uiPanel) launch() {
	if p.result != nil || p.child != nil || !p.ask("仅本次打开内嵌壁纸？请先完全退出商店版 Codex。\n\n"+pipeReminder) {
		return
	}
	if p.choice == 3 {
		p.choose(1)
	}
	p.requestStars(oneTime)
}

func (p *uiPanel) startStars(source launchSource) {
	p.lastFailure = ""
	p.startedFrom = source
	queue := make(chan uiStart, 1)
	p.result = queue
	p.refreshText()
	go func() {
		child, err := launchCodex()
		queue <- uiStart{child, err}
	}()
	p.playSplash(splashCodex)
}

func (p *uiPanel) launchFailed(err error) {
	p.finishSplash(false)
	silent := p.startedFrom == fromLogin
	p.startedFrom = settingsOnly
	if err == errCodexRunning {
		p.lastFailure = "已运行普通版 · 完全退出后点桌面「Codex · 群星」。"
	} else {
		p.lastFailure = "未能打开内嵌版 · 请核对商店版 Codex，或用随窗模式。"
	}
	if p.prefs.Launch != "" && !p.enabled {
		p.enabled = true
		if !p.tray {
			p.installTray()
		}
	}
	p.refreshText()
	if silent {
		return
	}
	p.restore()
	msg := err.Error()
	if err == errCodexRunning && p.pinned() {
		msg = "原版 Codex 已经打开，这次先用随窗壁纸和桌宠。\n\n请保存工作，从 Codex 菜单完全退出，再点桌面「Codex · 群星」。以后不必进托盘。群星不会关闭正在运行的任务。"
	}
	p.notice(msg)
}

// Release a completed session before handling the next request. A chat that
// finishes between WM_TIMER ticks must not swallow the user's next launch.
func (p *uiPanel) retireChild() bool {
	if p.child == nil {
		return false
	}
	select {
	case <-p.child.done:
		p.child.reader.Close()
		p.child.writer.Close()
		p.child = nil
		p.firstWindowBy = time.Time{}
		p.native, p.confirmed = false, false
		p.status = nil
		p.levels = nil
		p.startedFrom = settingsOnly
		p.feedback, p.lastSeen, p.lastFailure = "", "", ""
		return true
	default:
		return false
	}
}

func (p *uiPanel) currentStatus() string {
	if p.lastFailure != "" {
		return p.lastFailure
	}
	if p.child != nil {
		return p.feedback
	}
	if p.lastSeen != "" {
		return p.lastSeen
	}
	if p.pinned() {
		return "已记住完整星轨 · 点桌面「Codex · 群星」即可。"
	}
	return "等待 Codex 主窗口。窗口置于前台后会自动显示。"
}

// A fresh status slot per session prevents late reports from an exiting
// process from changing the state of the next window.
func (p *uiPanel) acceptStatus(text string) {
	if !p.native {
		return
	}
	p.feedback = text
	p.confirmed = strings.HasPrefix(text, "已核对内嵌样式")
	if !p.confirmed && !strings.HasPrefix(text, "正在") && text != "壁纸已关闭" {
		p.native = false
		p.sendLevel("off")
		p.feedback = "内嵌样式未确认 · 已切换到随窗模式"
	}
}
