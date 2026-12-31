package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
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
}
