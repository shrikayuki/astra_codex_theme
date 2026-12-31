package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestPageScope(t *testing.T) {
	for _, raw := range []string{"app://-/index.html", "app://-/index.html?windowId=2#/local/sample", "app://codex/", "app://-/index.html?initialRoute=%2Fthread%2Fsample"} {
		if !mainPage(raw) {
			t.Errorf("missing %s", raw)
		}
	}
	for _, raw := range []string{"https://example.com/", "file:///index.html", "app://user@-/index.html", "app://-:80/index.html", "app://-/other.html", "app://-/index.html?initialRoute=/pet", "app://-/index.html?initialRoute=%2Fsettings", "app://evil/index.html", "app://-/index.html?bad=%z", "app://-/%69ndex.html", "app://-/../index.html", "data:text/html,chat"} {
		if mainPage(raw) {
			t.Errorf("accepted %s", raw)
		}
	}
	for _, mode := range []string{"light", "standard", "bright"} {
		css := cssFor(mode)
		if strings.Count(css, imageURL) != 1 || strings.Contains(css, "@@") || strings.Contains(css, "__") || strings.Contains(css, "http:") || strings.Contains(css, "https:") || strings.Contains(css, "@import") || strings.Contains(css, "pointer-events") || strings.Contains(css, "position: fixed") || !strings.Contains(css, "cover") {
			t.Fatal("unexpected CSS", mode)
		}
	}
	if cssFor("off") != "" || cssFor("external") != "" {
		t.Fatal("unsupported mode")
	}
}

func TestSession(t *testing.T) {
	var buf bytes.Buffer
	var status string
	p := player{out: &buf, level: "standard", pages: map[string]*page{}, report: func(s string) { status = s }}
	type command struct {
		ID                int
		SessionID, Method string
		Params            struct{ Text, StyleSheetID, FrameID string }
	}
	next := func(step string) command {
		t.Helper()
		var m command
		b, err := buf.ReadBytes(0)
		if err != nil || json.Unmarshal(b[:len(b)-1], &m) != nil || m.Method != step {
			t.Fatalf("expected %s, got %s", step, m.Method)
		}
		if buf.Len() != 0 {
			t.Fatal("unexpected command")
		}
		return m
	}
	add := func(id, kind, url string) {
		m := event{Method: "Target.targetCreated"}
		m.Params.TargetInfo = targetInfo{id, kind, url}
		p.receive(m)
	}
	p.send(&page{}, "Target.setDiscoverTargets")
	next("Target.setDiscoverTargets")
	add("other", "page", "app://-/index.html?initialRoute=/pet")
	add("external", "page", "https://example.com")
	add("embedded", "iframe", "app://-/index.html")
	if len(p.pages) != 0 || buf.Len() != 0 {
		t.Fatal("matched non-app target")
	}
	const main = "app://-/index.html"
	add("app", "page", main)
	add("app", "page", main)
	cmd := next("Target.attachToTarget")
	reply := event{ID: cmd.ID}
	reply.Result.SessionID = "s"
	p.receive(reply)
	for _, step := range []string{"Page.enable", "DOM.enable", "CSS.enable", "Page.getFrameTree"} {
		cmd = next(step)
		if cmd.SessionID != "s" {
			t.Fatal("wrong session")
		}
		m := event{ID: cmd.ID}
		m.Result.FrameTree.Frame = frame{ID: "main", URL: main}
		p.receive(m)
	}
	cmd = next("CSS.createStyleSheet")
	if cmd.Params.FrameID != "main" {
		t.Fatal("wrong frame")
	}
	reply = event{ID: cmd.ID}
	reply.Result.StyleSheetID = "own"
	p.receive(reply)
	cmd = next("CSS.setStyleSheetText")
	if cmd.Params.Text != cssFor("standard") || cmd.Params.StyleSheetID != "own" {
		t.Fatal("wrong stylesheet")
	}
	p.change("light")
	p.change("bright")
	if buf.Len() != 0 {
		t.Fatal("multiple writes in flight")
	}
	p.receive(event{ID: cmd.ID})
	cmd = next("CSS.setStyleSheetText")
	if cmd.Params.Text != cssFor("bright") {
		t.Fatal("latest choice missing")
	}
	p.receive(event{ID: cmd.ID})
	if strings.Contains(status, "已核对") {
		t.Fatal("a stylesheet write alone should never count as a visual match")
	}
	cmd = next("DOM.getDocument")
	doc := event{ID: cmd.ID}
	doc.Result.Root.NodeID = 1
	p.receive(doc)
	cmd = next("DOM.querySelector")
	hit := event{ID: cmd.ID}
	hit.Result.NodeID = 7
	p.receive(hit)
	cmd = next("CSS.getComputedStyleForNode")
	style := event{ID: cmd.ID}
	style.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", imageURL}, {"background-size", "cover"}}
	p.receive(style)
	if !strings.Contains(status, "已核对") || !strings.Contains(status, "鲜明") {
		t.Fatal(status)
	}
	p.change("off")
	for i := 0; i < 3; i++ {
		cmd = next("CSS.setStyleSheetText")
		if cmd.Params.Text != "" || cmd.Params.StyleSheetID != "own" {
			t.Fatal("failed to remove style")
		}
		if i < 2 {
			p.receive(event{ID: cmd.ID, Error: &struct{}{}})
		}
	}
	p.receive(event{ID: cmd.ID})
	if status != "壁纸已关闭" {
		t.Fatal(status)
	}
	nav := event{Method: "Page.frameNavigated", SessionID: "s"}
	nav.Params.Frame = frame{ID: "new", URL: main}
	p.receive(nav)
	if buf.Len() != 0 {
		t.Fatal("off state not preserved during reload")
	}
	p.change("standard")
	cmd = next("CSS.createStyleSheet")
	if cmd.Params.FrameID != "new" {
		t.Fatal("stale document")
	}
	nav.Params.Frame.URL = "https://example.com"
	p.receive(nav)
	reply.ID = cmd.ID
	p.receive(reply)
	p.change("bright")
	if buf.Len() != 0 {
		t.Fatal("wrote CSS after navigation away")
	}
	detached := event{Method: "Target.detachedFromTarget"}
	detached.Params.SessionID = "s"
	p.receive(detached)
	if len(p.pages) != 0 {
		t.Fatal("detached page retained")
	}
}

func TestPipeFraming(t *testing.T) {
	r := strings.NewReader("invalid\x00" + strings.Repeat("x", 3<<20) + "\x00" + `{"id":12,"unused":"` + strings.Repeat("x", 250000) + `"}` + "\x00" + `{"id":13}` + "\x00")
	ch := make(chan event, 4)
	readEvents(r, make(chan struct{}), ch)
	if len(ch) != 2 || (<-ch).ID != 12 || (<-ch).ID != 13 {
		t.Fatal("pipe did not recover")
	}
}

func TestNoFalseSuccess(t *testing.T) {
	if chatSelector() == "" || !strings.Contains(chatSelector(), "thread-scroll-container") {
		t.Fatal("missing selector")
	}
	p := &page{wait: 7, next: "CSS.getComputedStyleForNode", applied: "standard", session: "s", id: "chat"}
	var status string
	state := player{out: &bytes.Buffer{}, level: "standard", pages: map[string]*page{"chat": p}, report: func(s string) { status = s }}
	msg := event{ID: 7}
	msg.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", "none"}, {"background-size", "cover"}}
	state.receive(msg)
	if !strings.Contains(status, "随窗") {
		t.Fatal("false native success", status)
	}
	msg.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", imageURL}, {"background-size", "cover"}, {"display", "none"}}
	if matchesStyle(msg) {
		t.Fatal("hidden parent matched")
	}
	msg.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", "none, " + imageURL}, {"background-size", "cover, auto"}}
	if matchesStyle(msg) {
		t.Fatal("a different background layer was set to cover")
	}
}

func TestLateChatAndOff(t *testing.T) {
	// The window stayed on the project picker longer than the initial
	// verification period. Advance the retry clock without sleeping.
	tab := &page{id: "chat", session: "s", frame: "f", ready: true, sheet: "ours",
		applied: "standard", wait: 9, next: "DOM.querySelector", deadline: time.Now().Add(-time.Second)}
	var out bytes.Buffer
	var status string
	p := player{out: &out, report: func(s string) { status = s }, serial: 9,
		pages: map[string]*page{tab.id: tab}, level: "standard"}
	p.receive(event{ID: tab.wait})
	if status != waitingChat || tab.wait != 0 || tab.verifyAt.IsZero() {
		t.Fatal("did not keep waiting for the chat", status)
	}
	p.tick(tab.verifyAt.Add(-time.Millisecond))
	if out.Len() != 0 {
		t.Fatal("retried early")
	}
	p.tick(tab.verifyAt)
	if tab.next != "DOM.getDocument" || tab.wait == 0 {
		t.Fatal("did not resume verification")
	}
	root := event{ID: tab.wait}
	root.Result.Root.NodeID = 7
	p.receive(root)
	match := event{ID: tab.wait}
	match.Result.NodeID = 8
	p.receive(match)
	if tab.next != "CSS.getComputedStyleForNode" || tab.node != 8 || tab.sheet != "ours" {
		t.Fatal("did not reuse the original sheet")
	}
	style := event{ID: tab.wait}
	style.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", imageURL}, {"background-size", "cover"}}
	p.receive(style)
	if !strings.HasPrefix(status, "已核对内嵌样式") || !tab.verified {
		t.Fatal("late mount was not confirmed", status)
	}
	out.Reset()
	p.tick(time.Now().Add(time.Hour))
	if out.Len() != 0 {
		t.Fatal("continued probing a verified document")
	}

	// Off takes precedence over pending reads and late acknowledgements.
	p.change("bright")
	p.receive(event{ID: tab.wait})
	if tab.next != "DOM.getDocument" {
		t.Fatal("expected new verification request")
	}
	root.ID = tab.wait
	p.change("off")
	if tab.next != "CSS.setStyleSheetText" || tab.sending != "off" || tab.wait == 0 {
		t.Fatal("off waited for the obsolete verification")
	}
	disable := tab.wait
	out.Reset()
	p.receive(root)
	p.receive(style)
	p.receive(event{ID: disable})
	p.tick(time.Now().Add(time.Hour))
	if status != "壁纸已关闭" || tab.verified || !tab.verifyAt.IsZero() || out.Len() != 0 {
		t.Fatal("stale response interfered with off", status)
	}
}

func TestSessionWindowLifecycle(t *testing.T) {
	var out bytes.Buffer
	var status string
	first := &page{id: "first", session: "s", frame: "f", sheet: "a", applied: "light", ready: true, verified: true}
	second := &page{id: "second", session: "s2", frame: "f2", sheet: "b", applied: "light", ready: true}
	p := player{out: &out, report: func(s string) { status = s }, serial: 7, level: "light",
		pages: map[string]*page{first.id: first, second.id: second}}
	p.retryCheck(second)
	if !strings.HasPrefix(status, "已核对内嵌样式") {
		t.Fatal("a loading window overrode a working chat")
	}
	end := event{Method: "Target.targetDestroyed"}
	end.Params.TargetID = first.id
	p.receive(end)
	if status != waitingChat {
		t.Fatal("a destroyed window remained confirmed", status)
	}
	p.change("off")
	p.receive(event{ID: second.wait})
	if status != "壁纸已关闭" || !second.verifyAt.IsZero() {
		t.Fatal("off did not cancel the retry", status)
	}
	out.Reset()
	end.Params.TargetID = second.id
	p.receive(end)
	add := event{Method: "Target.targetCreated"}
	add.Params.TargetInfo = targetInfo{"third", "page", "app://-/index.html"}
	p.receive(add)
	p.tick(time.Now().Add(time.Hour))
	if out.Len() != 0 || status != "壁纸已关闭" {
		t.Fatal("new window ignored off")
	}
	add.Method = "Target.targetInfoChanged"
	add.Params.TargetInfo.URL = "https://example.com/"
	p.receive(add)
	p.change("plain-bright")
	if out.Len() != 0 || len(p.pages) != 0 {
		t.Fatal("resumed a window that had left the chat")
	}
	p.change("off")
	add.Params.TargetInfo.URL = "app://-/index.html"
	p.receive(add)
	p.change("plain-bright")
	third := p.pages["third"]
	if third == nil || third.next != "Target.attachToTarget" || third.wait == 0 {
		t.Fatal("a window created while disabled could not be resumed")
	}
}

func TestReloadDuringVerification(t *testing.T) {
	var status string
	tab := &page{id: "chat", session: "s", frame: "old", sheet: "old", applied: "bright",
		ready: true, wait: 9, next: "CSS.getComputedStyleForNode"}
	p := player{out: &bytes.Buffer{}, report: func(s string) { status = s }, serial: 9,
		pages: map[string]*page{tab.id: tab}, level: "bright"}
	nav := event{Method: "Page.frameNavigated", SessionID: tab.session}
	nav.Params.Frame = frame{ID: "new", URL: "app://-/index.html"}
	p.receive(nav)
	stale := event{ID: 9}
	stale.Result.ComputedStyle = []struct{ Name, Value string }{{"background-image", imageURL}, {"background-size", "cover"}}
	p.receive(stale)
	if tab.frame != "new" || tab.sheet != "" || tab.next != "CSS.createStyleSheet" || tab.verified || status != waitingChat {
		t.Fatal("old document confirmed a different window", status)
	}
}
