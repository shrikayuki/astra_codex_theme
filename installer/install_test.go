package main

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
func put(t *testing.T, name string, data []byte) {
	t.Helper()
	must(t, os.MkdirAll(filepath.Dir(name), 0700))
	must(t, os.WriteFile(name, data, 0600))
}
func verify(t *testing.T, name string, b []byte) {
	t.Helper()
	data, err := os.ReadFile(name)
	if b == nil {
		if !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("unexpected file %s", name)
		}
		return
	}
	must(t, err)
	if !bytes.Equal(data, b) {
		t.Fatalf("unexpected contents %s", name)
	}
}
func fakeHome(t *testing.T) string {
	t.Helper()
	profile := filepath.Join(t.TempDir(), "群星 测试 🐉 (1) %dev%! & O'Brien")
	t.Setenv("HOME", profile)
	t.Setenv("USERPROFILE", profile)
	t.Setenv("CODEX_HOME", "")
	home, err := codexHome()
	must(t, err)
	if home != filepath.Join(profile, ".codex") {
		t.Fatalf("wrong home %s", home)
	}
	return home
}
func fixture(tag string) bundle {
	data := bundle{}
	for _, n := range petFiles() {
		data[n] = []byte(tag + n)
	}
	return data
}

func TestInstallUpgradeAndRestore(t *testing.T) {
	home := fakeHome(t)
	first, second := fixture("v1"), fixture("v2")
	original := map[string][]byte{
		"config.toml":                        []byte("\xef\xbb\xbf[tui]\r\ntheme = 'existing'\r\n"),
		"auth.json":                          []byte("fixture only"),
		"hooks.json":                         []byte("{}"),
		"pets/another/pet.json":              []byte("unrelated pet"),
		"pets/qunxing-star/pet.json":         []byte("old bytes \x00\r\n"),
		"pets/qunxing-star/spritesheet.webp": {},
		"pets/qunxing-star/keep.txt":         []byte("extra file"),
	}
	for k, b := range original {
		put(t, filepath.Join(home, k), b)
	}
	operation, err := install(home, first)
	must(t, err)
	if operation == "" {
		t.Fatal("missing receipt")
	}
	for k, b := range first {
		verify(t, filepath.Join(home, k), b)
	}
	for k, b := range original {
		if _, ok := first[k]; !ok {
			verify(t, filepath.Join(home, k), b)
		}
	}
	again, err := install(home, first)
	must(t, err)
	if again != "" {
		t.Fatal("duplicate backup")
	}
	update, err := install(home, second)
	must(t, err)
	if update == operation {
		t.Fatal("no new snapshot")
	}
	edited := filepath.Join(home, "pets", "qunxing-hug", "pet.json")
	put(t, edited, []byte("my edit"))
	if _, err := restore(home); err == nil {
		t.Fatal("updated file overwritten")
	}
	verify(t, edited, []byte("my edit"))
	verify(t, filepath.Join(home, petFiles()[0]), second[petFiles()[0]])
	must(t, os.Rename(edited, edited+".saved"))
	rollback, err := restore(home)
	must(t, err)
	if rollback != update {
		t.Fatal("incorrect update selected")
	}
	for k, b := range first {
		verify(t, filepath.Join(home, k), b)
	}
	rollback, err = restore(home)
	must(t, err)
	if rollback != operation {
		t.Fatal("incorrect original selected")
	}
	for k, b := range original {
		verify(t, filepath.Join(home, k), b)
	}
	verify(t, edited+".saved", []byte("my edit"))
	for k := range first {
		if _, ok := original[k]; !ok {
			verify(t, filepath.Join(home, k), nil)
		}
	}
	rollback, err = restore(home)
	must(t, err)
	if rollback != "" {
		t.Fatal("duplicate restore")
	}
}

func TestConflictsAndTampering(t *testing.T) {
	for _, kind := range []string{"file-blocks-directory", "inconsistent-backup", "changed-receipt", "interrupted"} {
		t.Run(kind, func(t *testing.T) {
			home := fakeHome(t)
			original := filepath.Join(home, petFiles()[0])
			put(t, original, []byte("original"))
			files := fixture("v")
			if kind == "file-blocks-directory" {
				put(t, filepath.Join(home, "pets/qunxing-mix"), []byte("not a folder"))
				if _, err := install(home, files); err == nil {
					t.Fatal("conflict missed")
				}
				verify(t, original, []byte("original"))
				return
			}
			id, err := install(home, files)
			must(t, err)
			switch kind {
			case "inconsistent-backup":
				put(t, filepath.Join(home, id, "original-00"), []byte("bad backup"))
			case "changed-receipt":
				file := filepath.Join(home, id, "record.json")
				data, err := os.ReadFile(file)
				must(t, err)
				put(t, file, bytes.ReplaceAll(data, []byte(petFiles()[0]), []byte("../private-file")))
			case "interrupted":
				must(t, os.Remove(filepath.Join(home, id, "complete")))
				must(t, os.Remove(filepath.Join(home, petFiles()[1])))
				if _, err := install(home, files); err == nil {
					t.Fatal("pending edit overwritten")
				}
				_, err = restore(home)
				must(t, err)
				verify(t, original, []byte("original"))
				return
			}
			if _, err := restore(home); err == nil {
				t.Fatal("tamper missed")
			}
			verify(t, original, files[petFiles()[0]])
		})
	}
}

func TestNoRedirects(t *testing.T) {
	profile := fakeHome(t)
	t.Setenv("CODEX_HOME", "relative")
	if _, err := codexHome(); err == nil {
		t.Fatal("relative home accepted")
	}
	t.Setenv("CODEX_HOME", profile)
	if runtime.GOOS == "windows" {
		t.Skip("link creation may require elevated privileges")
	}
	target := filepath.Join(t.TempDir(), "other")
	must(t, os.MkdirAll(target, 0700))
	for _, entry := range []string{"", "pets", "pets/qunxing-hug", "pets/qunxing-star/pet.json", history} {
		home := filepath.Join(profile, strings.ReplaceAll("case-"+entry, "/", "-"))
		file := filepath.Join(home, entry)
		must(t, os.MkdirAll(filepath.Dir(file), 0700))
		must(t, os.Symlink(target, file))
		t.Setenv("CODEX_HOME", home)
		if entry == "" {
			if _, err := codexHome(); err == nil {
				t.Fatal("linked home accepted")
			}
			if _, err := install(filepath.Join(home, "missing", "profile"), fixture("data")); err == nil {
				t.Fatal("linked parent accepted")
			}
		} else if _, err := install(home, fixture("data")); err == nil {
			t.Fatalf("link accepted %s", file)
		}
		children, err := os.ReadDir(target)
		must(t, err)
		if len(children) != 0 {
			t.Fatal("write through a link")
		}
	}
}

func TestInterruptedWriteAndRedirect(t *testing.T) {
	home := fakeHome(t)
	before, err := codexHome()
	must(t, err)
	if before != home {
		t.Fatal("wrong preflight location")
	}
	if runtime.GOOS != "windows" {
		outside := t.TempDir()
		must(t, os.MkdirAll(filepath.Dir(home), 0700))
		must(t, os.Symlink(outside, home))
		if _, err := install(before, fixture("a")); err == nil {
			t.Fatal("late directory link missed")
		}
		children, err := os.ReadDir(outside)
		must(t, err)
		if len(children) > 0 {
			t.Fatal("followed changed home")
		}
		must(t, os.Remove(home))
	}
	draft := fixture("a")
	_, err = install(home, draft)
	must(t, err)
	root, err := openProfile(home, false)
	must(t, err)
	defer root.Close()
	key := petFiles()[0]
	put(t, filepath.Join(home, key), []byte("changed mid-operation"))
	if err := replace(root, key, checksum(draft[key]), []byte("new")); err == nil {
		t.Fatal("concurrent update ignored")
	}
	verify(t, filepath.Join(home, key), []byte("changed mid-operation"))
}

func TestReleasePayload(t *testing.T) {
	path := os.Getenv("QUNXING_TEST_PAYLOAD")
	if path == "" {
		t.Skip("use node tests/installer.cjs for built archives")
	}
	data, err := loadBundle(path, os.Getenv("QUNXING_TEST_HASH"))
	must(t, err)
	if _, err := loadBundle(path, strings.Repeat("0", 64)); err == nil {
		t.Fatal("invalid payload accepted")
	}
	// The caller creates a fresh, isolated extraction folder. Never resolve
	// the real Codex profile for an integration test.
	home := filepath.Join(path, "isolated-profile", ".codex")
	t.Setenv("CODEX_HOME", home)
	resolved, err := codexHome()
	must(t, err)
	if resolved != home {
		t.Fatal("custom home not respected")
	}
	_, err = install(resolved, data)
	must(t, err)
	for _, name := range petFiles() {
		verify(t, filepath.Join(resolved, name), data[name])
	}
	for _, n := range []string{"auth.json", "hooks.json", "config.toml", "themes"} {
		verify(t, filepath.Join(resolved, n), nil)
	}
}
