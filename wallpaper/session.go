package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"io"
	"strings"
	"time"
)

// Keep only the identifying fields needed to apply the bundled stylesheet.
// Ignore titles and content. Only ask for the document's numeric root,
// the matching chat container and its computed style. No execution, network
// inspection, document text, storage access or external page attachment.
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
		Root                    struct{ NodeID int }
		NodeID                  int
		ComputedStyle           []struct{ Name, Value string }
		FrameTree               struct{ Frame frame }
	}
}

type page struct {
	id, session, frame, sheet, applied, sending string
	wait                                        int
	since                                       time.Time
	next                                        string
	ready                                       bool
	verified                                    bool
	suspended                                   bool
	retry                                       int
	root, node                                  int
	verifyAt, deadline                          time.Time
}
type player struct {
	out    io.Writer
	report func(string)
	pages  map[string]*page
	serial int
	level  string
}

func chatSelector() string {
	_, tail, ok := strings.Cut(template, "/* QX_CHAT_SELECTOR */")
	if !ok {
		return ""
	}
	selector, _, ok := strings.Cut(strings.TrimSpace(tail), " {")
	if !ok || strings.ContainsAny(selector, "\n{}") {
		return ""
	}
	return selector
}

func matchesStyle(m event) bool {
	image, cover := false, false
	for _, prop := range m.Result.ComputedStyle {
		switch prop.Name {
		case "display":
			if prop.Value == "none" {
				return false
			}
		case "visibility":
			if prop.Value != "visible" {
				return false
			}
		case "opacity":
			if prop.Value == "0" {
				return false
			}
		case "width", "height":
			if prop.Value == "0px" {
				return false
			}
		case "background-image":
			// The wallpaper is the last layer, behind the two gradients.
			image = strings.HasSuffix(strings.TrimSpace(prop.Value), imageURL)
		case "background-size":
			cover = strings.HasSuffix(strings.TrimSpace(prop.Value), "cover")
		}
	}
	return image && cover
}

// Report the state of the current documents only. A second, still loading
// window must not turn the overlay back on over an already verified chat.
func (p *player) progress(pending string) {
	if p.level == "off" {
		for _, t := range p.pages {
			if t.sheet != "" && (t.applied != "off" || t.wait != 0) {
				p.report("正在关闭内嵌样式…")
				return
			}
		}
		p.report("壁纸已关闭")
		return
	}
	for _, t := range p.pages {
		if t.verified && t.applied == p.level {
			mode := map[string]string{"standard": "标准", "bright": "鲜明", "light": "淡雅"}[strings.TrimPrefix(t.applied, "plain-")]
			p.report("已核对内嵌样式 · " + mode)
			return
		}
	}
	p.report(pending)
}

const waitingChat = "正在等待聊天区 · 暂用随窗模式"

func (p *player) retryCheck(t *page) {
	t.wait = 0
	// A sign-in screen or project picker can outlive the initial fast
	// checks. Keep the existing, chat-scoped sheet and retry less often.
	// A verification, document change or the off setting cancels the timer.
	now, delay := time.Now(), 800*time.Millisecond
	if !now.Before(t.deadline) {
		delay = 5 * time.Second
		p.progress(waitingChat)
	}
	t.verifyAt = now.Add(delay)
}

func (t *page) checking() bool {
	return t.next == "DOM.getDocument" || t.next == "DOM.querySelector" || t.next == "CSS.getComputedStyleForNode"
}

func (p *player) tick(now time.Time) {
	for _, t := range p.pages {
		if t.wait == 0 && !t.verifyAt.IsZero() && !now.Before(t.verifyAt) {
			t.verifyAt = time.Time{}
			if p.level != "off" && t.applied == p.level && !t.verified && t.ready && t.frame != "" && t.sheet != "" {
				p.send(t, "DOM.getDocument")
			}
		}
		if t.wait != 0 && now.Sub(t.since) > 12*time.Second {
			p.failed(t)
		}
	}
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
	case "DOM.getDocument":
		if session == "" {
			return
		}
		params = map[string]any{"depth": 0, "pierce": false}
	case "DOM.querySelector":
		if t.root <= 0 || session == "" {
			return
		}
		params = map[string]any{"nodeId": t.root, "selector": chatSelector()}
	case "CSS.getComputedStyleForNode":
		if t.node <= 0 || session == "" {
			return
		}
		params = map[string]any{"nodeId": t.node}
	case "CSS.createStyleSheet":
		if t.frame == "" || session == "" {
			return
		}
		params = map[string]any{"frameId": t.frame, "force": true}
	case "CSS.setStyleSheetText":
		if t.sheet == "" || session == "" {
			return
		}
		t.verified, t.verifyAt = false, time.Time{}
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
			p.progress(waitingChat)
			return
		}
		p.send(t, "CSS.createStyleSheet")
	} else {
		p.send(t, "CSS.setStyleSheetText")
	}
}
func (p *player) change(level string) {
	switch level {
	case "off", "light", "standard", "bright", "plain-light", "plain-standard", "plain-bright":
		changed := p.level != level
		p.level = level
		if changed {
			p.progress("正在更新内嵌样式…")
		}
		for _, t := range p.pages {
			if t.suspended {
				continue
			}
			if changed {
				// Do not wait on a stale read to remove a style. Write replies
				// stay serialized so a previous level cannot win the race.
				if t.checking() {
					t.wait = 0
				}
				t.verified, t.verifyAt = false, time.Time{}
			}
			if t.wait == 0 && (!t.ready || t.frame == "" || t.retry > 2) {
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
	if p.level == "off" {
		return
	}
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
	if t.checking() {
		if p.level != t.applied {
			p.refresh(t)
		} else {
			p.retryCheck(t)
		}
		return
	}
	t.retry++
	if t.retry <= 2 {
		if t.next == "CSS.setStyleSheetText" && t.sheet != "" {
			p.send(t, t.next)
			return
		}
		p.start(t)
		return
	}
	if p.level == "off" {
		p.report("未能确认内嵌样式已关闭，请正常退出 Codex 后重试")
		return
	}
	p.progress("此版本未能加载样式，请检查版本或切换浓度重试")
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
			if t.checking() && p.level != t.applied {
				p.refresh(t)
				return
			}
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
				if t.applied != p.level {
					p.refresh(t)
					return
				}
				if t.applied == "off" {
					p.progress(waitingChat)
					return
				}
				p.progress("正在核对聊天区样式…")
				t.deadline = time.Now().Add(12 * time.Second)
				p.send(t, "DOM.getDocument")
			case "DOM.getDocument":
				t.root = m.Result.Root.NodeID
				if t.root <= 0 || chatSelector() == "" {
					p.retryCheck(t)
					return
				}
				p.send(t, "DOM.querySelector")
			case "DOM.querySelector":
				t.node = m.Result.NodeID
				if t.node <= 0 {
					p.retryCheck(t)
					return
				}
				p.send(t, "CSS.getComputedStyleForNode")
			case "CSS.getComputedStyleForNode":
				if !matchesStyle(m) {
					p.retryCheck(t)
					return
				}
				t.verified, t.verifyAt = true, time.Time{}
				p.progress(waitingChat)
			}
			return
		}
		return
	}
	switch m.Method {
	case "Target.targetCreated", "Target.targetInfoChanged":
		info := m.Params.TargetInfo
		if info.Type != "page" || info.TargetID == "" || !mainPage(info.URL) {
			if t := p.pages[info.TargetID]; t != nil {
				// A window discovered while off may have left the app before
				// the user re-enables the theme. Do not attach on its old URL.
				if t.session == "" {
					delete(p.pages, t.id)
				} else {
					*t = page{id: t.id, session: t.session, ready: t.ready, suspended: true}
				}
				p.progress(waitingChat)
			}
			return
		}
		if t := p.pages[info.TargetID]; t != nil {
			t.suspended = false
			if t.wait == 0 && t.frame == "" && t.retry <= 2 {
				// The top frame may have been provisional at first discovery.
				p.start(t)
			}
		} else if len(p.pages) < 24 {
			t := &page{id: info.TargetID}
			p.pages[t.id] = t
			p.start(t)
		}
	case "Target.targetDestroyed":
		if _, ok := p.pages[m.Params.TargetID]; ok {
			delete(p.pages, m.Params.TargetID)
			p.progress(waitingChat)
		}
	case "Target.detachedFromTarget":
		for id, t := range p.pages {
			if t.session != "" && t.session == m.Params.SessionID {
				delete(p.pages, id)
				p.progress(waitingChat)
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
			*t = page{id: t.id, session: t.session, ready: true}
			p.progress(waitingChat)
			if mainPage(f.URL) && f.ID != "" {
				t.frame = f.ID
				p.refresh(t)
			} else {
				t.suspended = true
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
	// The UI queues the persisted preference before starting the session.
	// Consume it before discovery, including when the user disabled the art.
	select {
	case level, ok := <-levels:
		if ok {
			p.change(level)
		} else {
			levels = nil
		}
	default:
	}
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
				if len(p.pages) == 0 && p.level != "off" {
					p.progress("正在等待 Codex 主界面 · 暂用随窗模式")
				}
				initial = time.Time{}
			}
			p.tick(now)
		}
	}
}
