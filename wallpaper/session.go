package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"time"
)

// Keep only the identifying fields needed to apply the bundled stylesheet.
// Ignore titles in page metadata. Never fetch nodes, scripts, traffic or storage.
type targetInfo struct {
	TargetID string
	Type     string
	URL      string
}
type frame struct{ ID, ParentID, URL string }
type event struct {
	ID                int
	Method, SessionID string
	Error             *struct{}
	Params            struct {
		TargetID, SessionID string
		TargetInfo          targetInfo
		Frame               frame
	}
	Result struct {
		SessionID, StyleSheetID string
		FrameTree               struct{ Frame frame }
	}
}

type page struct {
	id, session, frame, sheet, applied, sending string
	wait                                        int
	since                                       time.Time
	next                                        string
	ready                                       bool
	retry                                       int
}
type player struct {
	out    io.Writer
	report func(string)
	pages  map[string]*page
	serial int
	level  string
}

// The only operations available over the private pipe. No script execution,
// port, filesystem access, target navigation or client shutdown command.
func (p *player) send(t *page, step string) {
	var params any = struct{}{}
	session := t.session
	switch step {
	case "Target.setDiscoverTargets":
		params = map[string]any{"discover": true, "filter": []any{map[string]string{"type": "page"}}}
	case "Target.attachToTarget":
		params = map[string]any{"targetId": t.id, "flatten": true}
		session = ""
	case "Page.enable", "DOM.enable", "CSS.enable", "Page.getFrameTree":
		if session == "" {
			return
		}
	case "CSS.createStyleSheet":
		if t.frame == "" || session == "" {
			return
		}
		params = map[string]any{"frameId": t.frame, "force": true}
	case "CSS.setStyleSheetText":
		if t.sheet == "" || session == "" {
			return
		}
		t.sending = p.level
		params = map[string]any{"styleSheetId": t.sheet, "text": cssFor(t.sending)}
	default:
		return
	}
	p.serial++
	cmd := struct {
		ID      int    `json:"id"`
		Session string `json:"sessionId,omitempty"`
		Method  string `json:"method"`
		Params  any    `json:"params"`
	}{p.serial, session, step, params}
	buf, err := json.Marshal(cmd)
	if err == nil {
		buf = append(buf, 0)
		var n int
		n, err = p.out.Write(buf)
		if err == nil && n != len(buf) {
			err = io.ErrShortWrite
		}
	}
	if err != nil {
		t.wait = 0
		p.report("无法连接样式通道，请正常退出 Codex 后重试")
		return
	}
	t.next, t.wait, t.since = step, p.serial, time.Now()
}

func (p *player) refresh(t *page) {
	if t.wait != 0 || !t.ready || t.frame == "" || t.applied == p.level {
		return
	}
	if t.sheet == "" {
		if p.level == "off" {
			p.report("壁纸已关闭")
			return
		}
		p.send(t, "CSS.createStyleSheet")
	} else {
		p.send(t, "CSS.setStyleSheetText")
	}
}
func (p *player) change(level string) {
	switch level {
	case "off", "light", "standard", "bright":
		p.level = level
		for _, t := range p.pages {
			if t.wait == 0 && (!t.ready || t.retry > 2) {
				t.retry = 0
				if t.sheet != "" {
					p.send(t, "CSS.setStyleSheetText")
				} else {
					p.start(t)
				}
			} else {
				p.refresh(t)
			}
		}
	}
}

func (p *player) start(t *page) {
	switch {
	case t.session == "":
		p.send(t, "Target.attachToTarget")
	case !t.ready:
		p.send(t, "Page.enable")
	default:
		p.send(t, "Page.getFrameTree")
	}
}

func (p *player) failed(t *page) {
	t.wait = 0
	t.retry++
	if t.retry <= 2 {
		if t.next == "CSS.setStyleSheetText" && t.sheet != "" {
			p.send(t, t.next)
			return
		}
		p.start(t)
		return
	}
	p.report("此版本未能加载样式，请检查版本或切换浓度重试")
}

func (p *player) receive(m event) {
	if m.ID > 0 {
		if m.ID == 1 {
			if m.Error != nil {
				p.report("当前客户端不支持本地样式通道")
			}
			return
		}
		for _, t := range p.pages {
			if t.wait != m.ID {
				continue
			}
			t.wait = 0
			if m.Error != nil {
				p.failed(t)
				return
			}
			switch t.next {
			case "Target.attachToTarget":
				if m.Result.SessionID == "" {
					p.failed(t)
					return
				}
				t.session = m.Result.SessionID
				p.send(t, "Page.enable")
			case "Page.enable":
				p.send(t, "DOM.enable")
			case "DOM.enable":
				p.send(t, "CSS.enable")
			case "CSS.enable":
				t.ready = true
				p.send(t, "Page.getFrameTree")
			case "Page.getFrameTree":
				f := m.Result.FrameTree.Frame
				if !mainPage(f.URL) || f.ID == "" || f.ParentID != "" {
					return
				}
				t.frame, t.sheet, t.applied = f.ID, "", ""
				p.refresh(t)
			case "CSS.createStyleSheet":
				if m.Result.StyleSheetID == "" {
					p.failed(t)
					return
				}
				t.sheet = m.Result.StyleSheetID
				p.refresh(t)
			case "CSS.setStyleSheetText":
				t.retry = 0
				t.applied = t.sending
				if t.applied == "off" {
					p.report("壁纸已关闭")
				} else {
					p.report("已加载 · " + map[string]string{"standard": "标准", "bright": "鲜明", "light": "淡雅"}[t.applied])
				}
				p.refresh(t)
			}
			return
		}
		return
	}
	switch m.Method {
	case "Target.targetCreated", "Target.targetInfoChanged":
		info := m.Params.TargetInfo
		if info.Type != "page" || info.TargetID == "" || !mainPage(info.URL) {
			return
		}
		if p.pages[info.TargetID] == nil && len(p.pages) < 24 {
			t := &page{id: info.TargetID}
			p.pages[t.id] = t
			p.start(t)
		}
	case "Target.targetDestroyed":
		delete(p.pages, m.Params.TargetID)
	case "Target.detachedFromTarget":
		for id, t := range p.pages {
			if t.session != "" && t.session == m.Params.SessionID {
				delete(p.pages, id)
			}
		}
	case "Page.frameNavigated":
		f := m.Params.Frame
		if f.ParentID != "" || m.SessionID == "" {
			return
		}
		for _, t := range p.pages {
			if t.session != m.SessionID || !t.ready {
				continue
			}
			// Responses from the previous document must not affect the new one.
			t.frame, t.applied, t.sheet, t.wait, t.retry = "", "", "", 0, 0
			if mainPage(f.URL) && f.ID != "" {
				t.frame = f.ID
				p.refresh(t)
			}
		}
	}
}

// Keep reading even when the style is off. Electron treats a closed control
// pipe as a request to quit. Only the owner of the app decides when to exit.
func readEvents(r io.Reader, done <-chan struct{}, ch chan<- event) {
	defer close(ch)
	in := bufio.NewReaderSize(r, 64*1024)
	var packet []byte
	discard := false
	for {
		part, err := in.ReadSlice(0)
		if len(packet)+len(part) > 2<<20 {
			discard = true
			packet = nil
		}
		if !discard {
			packet = append(packet, part...)
		}
		if err == bufio.ErrBufferFull {
			continue
		}
		if err != nil {
			return
		}
		if !discard && len(packet) > 1 {
			var m event
			if json.Unmarshal(bytes.TrimSuffix(packet, []byte{0}), &m) == nil {
				select {
				case ch <- m:
				case <-done:
					return
				}
			}
		}
		discard = false
		packet = packet[:0]
	}
}
func manage(reader io.Reader, writer io.Writer, done <-chan struct{}, levels <-chan string, report func(string)) {
	p := &player{out: writer, report: report, pages: make(map[string]*page), level: "standard"}
	ch := make(chan event, 32)
	go readEvents(reader, done, ch)
	p.send(&page{}, "Target.setDiscoverTargets")
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	initial := time.Now()
	for {
		select {
		case <-done:
			return
		case level, ok := <-levels:
			if !ok {
				levels = nil
				continue
			}
			p.change(level)
		case m, ok := <-ch:
			if !ok {
				// Normal shutdown can close the pipe just before the process signals.
				select {
				case <-done:
				case <-time.After(1200 * time.Millisecond):
					report("样式连接已断开，请检查 Codex 是否仍在运行")
				}
				return
			}
			p.receive(m)
		case now := <-tick.C:
			if !initial.IsZero() && now.Sub(initial) > 22*time.Second {
				if len(p.pages) == 0 {
					report("未检测到主界面，请检查是否已完全退出旧版 Codex")
				}
				initial = time.Time{}
			}
			for _, t := range p.pages {
				if t.wait != 0 && now.Sub(t.since) > 12*time.Second {
					p.failed(t)
				}
			}
		}
	}
}
