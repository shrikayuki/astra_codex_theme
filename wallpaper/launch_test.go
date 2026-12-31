package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStartupRequiresDeliberateOptIn(t *testing.T) {
	for _, mode := range []launchMode{"", desktopStars, loginStars, "other"} {
		p := preferences{Launch: mode}
		for _, desk := range []bool{false, true} {
			for _, start := range []bool{false, true} {
				if p.permits(fromLogin, desk, start) != (mode == loginStars && start) {
					t.Fatalf("login gate %q desktop=%t startup=%t", mode, desk, start)
				}
				if p.permits(fromDesktop, desk, start) != (desk && (mode == desktopStars || mode == loginStars)) {
					t.Fatalf("desktop gate %q desktop=%t startup=%t", mode, desk, start)
				}
				if p.permits(settingsOnly, desk, start) || p.permits(launchSource(99), desk, start) {
					t.Fatal("settings started Codex")
				}
			}
		}
	}
	for _, test := range []struct {
		source                   launchSource
		allowed, pending, active bool
		want                     launchAction
	}{
		{fromDesktop, true, false, false, openStoreApp},
		{fromDesktop, true, true, false, noLaunch},
		{fromDesktop, true, false, true, focusStoreApp},
		{fromDesktop, false, false, false, showSettings},
		{fromLogin, true, false, false, openStoreApp},
		{fromLogin, true, true, false, noLaunch},
		{fromLogin, true, false, true, noLaunch},
		{fromLogin, false, false, false, noLaunch},
		{settingsOnly, true, false, false, showSettings},
		{oneTime, true, false, false, openStoreApp},
	} {
		if got := planLaunch(test.source, test.allowed, test.pending, test.active); got != test.want {
			t.Fatal(test, got)
		}
	}
}

func TestRememberStars(t *testing.T) {
	root := t.TempDir()
	for _, key := range []string{"AppData", "XDG_CONFIG_HOME", "HOME"} {
		t.Setenv(key, root)
	}
	legacy := preferences{Level: 3, Size: 125, PlainSky: true, Hidden: true, Original: true, Sound: 0}
	if !legacy.save() {
		t.Fatal("write")
	}
	first := loadPreferences().withLaunch(desktopStars, false)
	if first.Hidden || first.PlainSky || first.Level != 2 || first.Sound != 0 || !first.Original || first.Size != 125 || first.AddedFollow {
		t.Fatal(first)
	}
	if !first.save() || loadPreferences() != first {
		t.Fatal("desktop did not persist")
	}
	first.Hidden = true
	first.PlainSky = true
	first.Level = 3
	for _, started := range []bool{false, true} {
		p := first.withLaunch(loginStars, started)
		if p.AddedFollow == started || !p.Hidden || !p.PlainSky || p.Level != 3 {
			t.Fatalf("lost user preferences: %+v", p)
		}
		if !p.save() || loadPreferences() != p || p.withLaunch(loginStars, true) != p {
			t.Fatal(p)
		}
		if got := p.withLaunch(desktopStars, true); got != first {
			t.Fatal("login removal changed the desktop profile")
		}
		if got := p.withLaunch("", true); got != legacy {
			t.Fatal("opt out retained permission")
		}
	}
	path := preferenceFile()
	for _, raw := range []string{`{"AddedFollow":true}`, `{"Launch":"other","AddedFollow":true}`, `{"Launch":true}`, `{"Launch":"stars-login",`} {
		if err := os.WriteFile(path, []byte(raw), 0600); err != nil {
			t.Fatal(err)
		}
		if p := loadPreferences(); p.Launch != "" || p.AddedFollow {
			t.Fatalf("corrupt settings enabled launch: %s", raw)
		}
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(path, 0700); err != nil {
		t.Fatal(err)
	}
	if first.save() || filepath.Base(path) != "appearance.json" {
		t.Fatal("unexpected success on unwritable path")
	}
}
