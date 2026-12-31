package main

import (
	"bufio"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Integration test only. The real Electron engine runs an isolated synthetic
// chat fixture. It has no account, Codex installation, network or user files.
func TestElectron(t *testing.T) {
	bin := os.Getenv("QX_FIXTURE_ENGINE")
	if bin == "" {
		t.Skip("optional Electron fixture")
	}
	script := os.Getenv("QX_FIXTURE_SCRIPT")
	home := t.TempDir()
	cmd := exec.Command(bin, "--ozone-platform=headless", "--ozone-override-screen-size=2560,1440", "--disable-dev-shm-usage", "--disable-gpu", "--remote-debugging-pipe", "--user-data-dir="+filepath.Join(home, "data"), script)
	cmd.Env = append(os.Environ(), "HOME="+home, "XDG_CONFIG_HOME="+home, "XDG_CACHE_HOME="+home, "CODEX_HOME="+home)
	in, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	r, out, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	defer w.Close()
	defer r.Close()
	cmd.ExtraFiles = []*os.File{in, out}
	cmd.Stderr = os.Stderr
	log, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err = cmd.Start(); err != nil {
		t.Fatal(err)
	}
	in.Close()
	out.Close()
	done := make(chan struct{})

	timer := time.AfterFunc(55*time.Second, func() { cmd.Process.Kill() })
	defer timer.Stop()
	levels := make(chan string, 8)
	finished := make(chan struct{})
	restored := false
	go func() {
		defer close(finished)
		waiting := false
		manage(r, w, done, levels, func(s string) {
			t.Log("wallpaper:", s)
			if s == waitingChat {
				waiting = true
			}
			if strings.HasPrefix(s, "已核对内嵌样式") {
				if waiting && strings.HasSuffix(s, "鲜明") {
					restored = true
				}
				waiting = false
			}
		})
	}()
	scan := bufio.NewScanner(log)
	passed := false
	for scan.Scan() {
		s := scan.Text()
		t.Log(s)
		if strings.HasPrefix(s, "CHOOSE ") {
			levels <- strings.TrimPrefix(s, "CHOOSE ")
		}
		if s == "Fixture passed" {
			passed = true
		}
	}
	err = cmd.Wait()
	close(done)
	<-finished
	if err != nil {
		t.Fatal(err)
	}
	if !passed {
		t.Fatal("Fixture did not complete")
	}
	if !restored {
		t.Fatal("no computed-style confirmation for the reopened chat")
	}
}
