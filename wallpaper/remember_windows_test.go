package main

import (
	"bytes"
	"errors"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestEntryArguments(t *testing.T) {
	for _, test := range []struct {
		args []string
		want launchSource
	}{
		{[]string{"Qunxing.exe", openArgument}, fromDesktop},
		{[]string{"Qunxing.exe", followArgument}, fromLogin},
		{[]string{"Qunxing.exe"}, settingsOnly},
		{[]string{"Qunxing.exe", "--open-codex=foo"}, settingsOnly},
		{[]string{"Qunxing.exe", openArgument, "C:\\Other.exe"}, settingsOnly},
		{[]string{"Qunxing.exe", followArgument, openArgument}, settingsOnly},
	} {
		if got := launchOrigin(test.args); got != test.want {
			t.Fatal(test, got)
		}
	}
}

func isolatedStars(t *testing.T) starLinks {
	t.Helper()
	root, startup := shortcutSandbox(t)
	t.Setenv("APPDATA", root)
	app := shortcutTarget(t, root, "群星 测试", "Qunxing.exe")
	return starLinks{app, filepath.Join(filepath.Dir(startup), desktopShortcutName), startup}
}

func TestStarSetupRoundTrip(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	for _, preexisting := range []bool{false, true} {
		l := isolatedStars(t)
		if preexisting {
			if err := updateShortcut(l.startup, l.app, true); err != nil {
				t.Fatal(err)
			}
		}
		before := preferences{Level: 3, Size: 150, Sound: 0, PlainSky: true, Hidden: true}
		check := func(mode launchMode, install, d, s bool) {
			t.Helper()
			p, err := l.apply(before, mode, install)
			if err != nil || p != loadPreferences() || p.Launch != mode || p.Size != 150 || p.Sound != 0 || p.Level != 2 || p.Hidden || p.PlainSky {
				t.Fatal("settings", p, err)
			}
			desktop, e := readDesktopShortcut(l.desktop, l.app)
			if e != nil || (desktop == linked) != d {
				t.Fatal("desktop", desktop, e)
			}
			auto, e := readShortcut(l.startup, l.app)
			if e != nil || (auto == linked) != s {
				t.Fatal("startup", auto, e)
			}
			if (p.Launch == loginStars && !preexisting) != p.AddedFollow {
				t.Fatal("ownership", p)
			}
			before = p
		}
		check(desktopStars, true, true, preexisting)
		check(loginStars, true, true, true)
		check(loginStars, true, true, true)
		check(desktopStars, false, true, preexisting)
		check(loginStars, true, true, true)
		check("", false, false, preexisting)
		check(loginStars, true, true, true)
		check(desktopStars, true, true, preexisting)
		check("", false, false, preexisting)
	}
}

func TestStarSetupRollback(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	l := isolatedStars(t)
	original := loadPreferences()
	free := func(name string) {
		if _, err := os.Lstat(name); !os.IsNotExist(err) {
			t.Fatal("unexpected new link", name, err)
		}
	}
	if err := os.MkdirAll(preferenceFile(), 0700); err != nil {
		t.Fatal(err)
	}
	if p, err := l.apply(original, loginStars, true); !errors.Is(err, errLaunchSave) || p != original {
		t.Fatal(p, err)
	}
	free(l.desktop)
	free(l.startup)
	if err := os.Remove(preferenceFile()); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(l.startup, []byte("unrelated"), 0600); err != nil {
		t.Fatal(err)
	}
	if p, err := l.apply(original, loginStars, true); err == nil || p != original {
		t.Fatal(p, err)
	}
	free(l.desktop)
	if data, err := os.ReadFile(l.startup); err != nil || string(data) != "unrelated" {
		t.Fatal("foreign startup link touched")
	}
	// A foreign startup file must not prevent creation of the independent
	// desktop shortcut or be overwritten later when the user unpins it.
	p, err := l.apply(original, desktopStars, true)
	if err != nil || p.Launch != desktopStars {
		t.Fatal(p, err)
	}
	if err := os.WriteFile(l.desktop, []byte("someone else"), 0600); err != nil {
		t.Fatal(err)
	}
	next, err := l.apply(p, "", false)
	if err == nil || next.Launch != "" || loadPreferences().Launch != "" {
		t.Fatal("unpin retained consent", next, err)
	}
	if b, e := os.ReadFile(l.desktop); e != nil || string(b) != "someone else" {
		t.Fatal("foreign file touched")
	}
}

func TestRetireAndRapidClicks(t *testing.T) {
	done := make(chan struct{})
	_, w := io.Pipe()
	status := new(atomic.Pointer[string])
	p := uiPanel{child: &childProcess{done: done, reader: io.NopCloser(bytes.NewReader(nil)), writer: w}, firstWindowBy: time.Now().Add(time.Minute), status: status, levels: make(chan string, 1), native: true, confirmed: true, choice: 2}
	if p.retireChild() {
		t.Fatal("active session retired")
	}
	p.requestStars(oneTime)
	if p.result != nil || p.lastFailure != "" || p.child == nil {
		t.Fatal("a rapid second click must not spawn or prompt")
	}
	close(done)
	if !p.retireChild() || p.child != nil || p.confirmed || p.native || p.status != nil || !p.firstWindowBy.IsZero() {
		t.Fatal("last session leaked")
	}
	late := "已核对内嵌样式 · 鲜明"
	status.Store(&late)
	p.pollSession()
	if p.confirmed || p.feedback != "" || p.result != nil {
		t.Fatal("closed session restarted or contaminated next launch")
	}
	// A second, live session has its own level queue.
	p.child = &childProcess{done: make(chan struct{})}
	p.levels = make(chan string, 1)
	p.native = true
	p.acceptStatus("正在等待聊天区 · 暂用随窗模式")
	if !p.native || p.confirmed {
		t.Fatal("late chat lost eligibility")
	}
	p.acceptStatus(late)
	if !p.confirmed || !strings.HasPrefix(p.feedback, "已核对") {
		t.Fatal("no recovery")
	}
	p.acceptStatus("样式连接已断开")
	if p.native || p.confirmed || len(p.levels) != 1 || <-p.levels != "off" {
		t.Fatal("lost fallback")
	}
}
