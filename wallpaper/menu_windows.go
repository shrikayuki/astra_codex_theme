package main

import (
	"strconv"
	"time"
	"unsafe"
)

func (p *uiPanel) popup() {
	if p.inMenu || p.setup || p.pet == nil || p.confirming || p.result != nil {
		return
	}
	p.inMenu = true
	defer func() { p.inMenu = false }()
	menu, _, _ := uiUser.NewProc("CreatePopupMenu").Call()
	if menu == 0 {
		p.restore()
		return
	}
	defer uiUser.NewProc("DestroyMenu").Call(menu)
	appendItem := uiUser.NewProc("AppendMenuW")
	item := func(parent, id uintptr, label string, checked bool) {
		flags := uintptr(0)
		if id == 0 {
			flags = 1
		}
		if checked {
			flags |= 8
		}
		appendItem.Call(parent, flags, id, uintptr(unsafe.Pointer(uiString(label))))
	}
	sub := func(parent uintptr, label string) uintptr {
		m, _, _ := uiUser.NewProc("CreatePopupMenu").Call()
		if m != 0 {
			appendItem.Call(parent, 0x10, m, uintptr(unsafe.Pointer(uiString(label))))
		}
		return m
	}
	sep := func() { appendItem.Call(menu, 0x800, 0, 0) }
	p.readStart()
	item(menu, 1, "群星 · 打开设置", false)
	item(menu, 7, "显示启动画面", !p.prefs.SkipSplash)
	item(menu, 8, "重播启动画面", false)
	item(menu, 4, p.starLabel(), false)
	item(menu, 5, "登录 Windows 时预开 Codex", p.preopen())
	if p.prefs.Launch != "" || p.desktop != unlinked {
		item(menu, 6, "取消固定内嵌…", false)
	}
	sep()
	if p.shortcut != unlinked {
		item(menu, 2, "关闭自动陪伴", false)
	} else {
		item(menu, 3, "设置自动陪伴…", false)
	}
	sep()
	wall := sub(menu, "壁纸浓度")
	for i, label := range uiLabels {
		item(wall, uintptr(10+i), label, p.choice == i)
	}
	item(menu, 14, "星轨界面", !p.prefs.PlainSky)
	if p.child == nil {
		if p.prefs.Launch == "" {
			item(menu, 15, "仅本次试用内嵌壁纸…", false)
		}
	} else if p.native {
		item(menu, 16, "切换到随窗壁纸", false)
	} else {
		item(menu, 17, "重试内嵌壁纸", false)
	}
	sep()
	item(menu, 20, "显示龙娘桌宠", !p.prefs.Hidden)
	item(menu, 21, "切到其他应用时也保留桌宠", p.prefs.Keep)
	item(menu, 22, "召回桌宠", false)
	mode := sub(menu, "桌宠画风")
	item(mode, 23, "精绘 · 54 个随机动作", !p.prefs.Original)
	item(mode, 24, "原画 · 9 幅立绘", p.prefs.Original)
	size := sub(menu, "桌宠大小")
	for i, n := range petSizes {
		item(size, uintptr(30+i), strconv.Itoa(n)+"%", p.prefs.Size == n)
	}
	sound := sub(menu, "互动音效")
	for i, label := range soundLabels {
		item(sound, uintptr(40+i), label, p.prefs.Sound == i)
	}
	actions := sub(menu, "点播动作")
	group := actions
	for i, label := range petNames(p.prefs.Original) {
		if !p.prefs.Original && i%9 == 0 {
			group = sub(actions, []string{"摸摸", "甜点", "晚安", "巡航", "星航", "贴贴"}[i/9])
		}
		item(group, uintptr(100+i), label, false)
	}
	if p.prefs.Paused {
		item(menu, 25, "继续动作", false)
	} else {
		item(menu, 25, "暂停动作", false)
	}
	sep()
	if p.child != nil {
		item(menu, 0, "退出群星前请先退出内嵌模式的 Codex", false)
	} else {
		item(menu, 99, "退出群星", false)
	}

	var pt [2]int32
	uiUser.NewProc("GetCursorPos").Call(uintptr(unsafe.Pointer(&pt)))
	before := foreground()
	uiUser.NewProc("SetForegroundWindow").Call(p.hwnd)
	selected, _, _ := uiUser.NewProc("TrackPopupMenu").Call(menu, 0x102, uintptr(pt[0]), uintptr(pt[1]), 0, p.hwnd, 0)
	uiUser.NewProc("PostMessageW").Call(p.hwnd, 0, 0, 0)
	p.menuChoice(selected)
	// A native popup needs a foreground owner. After dismissal the hidden
	// tray window must not keep keyboard focus, or Codex loses its pet too.
	// Leave a newly opened panel or any other foreground app untouched.
	if before != 0 && before != p.hwnd && foreground() == p.hwnd {
		if visible, _, _ := isVisible.Call(p.hwnd); visible == 0 {
			uiUser.NewProc("SetForegroundWindow").Call(before)
		}
	}
}

func (p *uiPanel) menuChoice(selected uintptr) {
	switch {
	case selected == 1 || selected == 3:
		p.restore()
		return
	case selected == 4:
		p.pinOrOpen()
		return
	case selected == 5:
		p.togglePreopen()
		return
	case selected == 6:
		p.configureLaunch("", false)
		return
	case selected == 2:
		p.setFollow(false)
		return
	case selected == 7:
		next := p.prefs
		next.SkipSplash = !next.SkipSplash
		if !next.save() {
			p.notice("未能保存启动画面偏好，请检查设置目录是否可写。")
			return
		}
		p.prefs = next
		p.refreshText()
		if next.SkipSplash {
			p.finishSplash(true)
		}
		return
	case selected == 8:
		p.playSplash(splashReplay)
		return
	case selected >= 10 && selected <= 13:
		p.choose(int(selected) - 10)
		return
	case selected == 14:
		p.toggleOrbit()
		return
	case selected == 15:
		p.launch()
		return
	case selected == 16:
		p.native, p.confirmed = false, false
		p.feedback = "正在使用随窗模式"
		p.sendLevel("off")
		p.refreshText()
		return
	case selected == 17:
		p.native = true
		if p.choice == 3 {
			p.choose(1)
		} else {
			p.sendLevel(uiModes[p.choice])
		}
		return
	case selected == 20:
		p.prefs.Hidden = !p.prefs.Hidden
	case selected == 21:
		p.prefs.Hidden = false
		p.prefs.Keep = !p.prefs.Keep
	case selected == 22:
		p.prefs.Hidden = false
		p.pet.resetPosition()
		p.pet.sound.react("welcome", time.Now())
	case selected == 23 || selected == 24:
		if p.prefs.Original != (selected == 24) {
			p.pet.sound.react("choose", time.Now())
		}
		p.prefs.Original = selected == 24
		p.prefs.Hidden = false
		p.pet.setOriginal(p.prefs.Original)
	case selected == 25:
		p.prefs.Paused = !p.prefs.Paused
	case selected >= 30 && int(selected) < 30+len(petSizes):
		p.prefs.Size = petSizes[selected-30]
		p.pet.setSize(p.prefs.Size)
	case selected >= 40 && selected < 40+uintptr(len(soundLabels)):
		p.prefs.Sound = int(selected) - 40
		p.pet.sound.selectVolume(p.prefs.Sound)
	case selected >= 100 && selected < 100+petMoves:
		index := int(selected) - 100
		cue := actionSound(p.prefs.Original, index)
		if cue == "" {
			return
		}
		p.prefs.Hidden = false
		p.prefs.Paused = false
		p.pet.play(index)
		p.pet.sound.react(cue, time.Now())
	case selected == 99:
		p.exit()
		return
	default:
		return
	}
	p.pet.setPaused(p.prefs.Paused)
	p.prefs.save()
	if p.enabled && !p.prefs.Hidden && (p.prefs.Keep || p.pet.visible()) {
		p.pet.tick(true, time.Now())
		p.pet.raise()
	}
}
