package main

import (
	"bytes"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"unsafe"
)

// Never look up the user's Startup directory in tests. Both the links and
// their inert targets live under t.TempDir, with a separate mock Temp folder.
func shortcutSandbox(t *testing.T) (root, path string) {
	t.Helper()
	root = t.TempDir()
	links := filepath.Join(root, "test links")
	scratch := filepath.Join(root, "scratch")
	for _, dir := range []string{links, scratch} {
		if err := os.Mkdir(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("TMP", scratch)
	t.Setenv("TEMP", scratch)
	path = filepath.Join(links, shortcutName)
	if filepath.Dir(path) != links || filepath.Ext(path) != ".lnk" {
		t.Fatal("invalid test link path")
	}
	return root, path
}

func shortcutTarget(t *testing.T, root, folder, name string) string {
	t.Helper()
	dir := filepath.Join(root, folder)
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(dir, name)
	if err := os.WriteFile(target, []byte("test fixture only"), 0600); err != nil {
		t.Fatal(err)
	}
	return target
}

func TestStartupLocation(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	root, link := shortcutSandbox(t)
	executable := filepath.Join(os.TempDir(), "from zip", "Qunxing.exe")
	for _, bad := range []string{
		executable, strings.ToUpper(executable),
		"Qunxing.exe", `C:Qunxing.exe`, `\\server\share\Qunxing.exe`,
		filepath.Join(root, "Codex.exe"), filepath.Join(root, strings.Repeat("x", 231), "Qunxing.exe"),
	} {
		if fixedLocation(bad) || updateShortcut(link, bad, true) != errLocation {
			t.Errorf("accepted transient or invalid target %q", bad)
		}
	}
	if _, err := os.Lstat(link); !os.IsNotExist(err) {
		t.Fatal("created a link for an invalid target")
	}
	if !fixedLocation(filepath.Join(root, "scratch copy", "Qunxing.exe")) {
		t.Fatal("temp restriction also matched a sibling folder")
	}
}

func TestStartupShortcut(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	root, link := shortcutSandbox(t)
	first := shortcutTarget(t, root, "first version", "Qunxing.exe")
	second := shortcutTarget(t, root, "群星 新版", "Qunxing.exe")
	check := func(exe string, want shortcutMode) {
		t.Helper()
		if got, err := readShortcut(link, exe); err != nil || got != want {
			t.Fatalf("shortcut state %d, want %d (%v)", got, want, err)
		}
	}
	set := func(exe string, on bool) {
		t.Helper()
		if err := updateShortcut(link, exe, on); err != nil {
			t.Fatalf("enable=%t: %v", on, err)
		}
	}
	check(first, unlinked)
	set(first, true)
	check(strings.ToUpper(first), linked)
	check(second, previousLocation)
	original, err := os.Lstat(link)
	if err != nil || !original.Mode().IsRegular() || original.Size() == 0 {
		t.Fatalf("missing shell link: %v", err)
	}
	set(first, true)
	if after, err := os.Lstat(link); err != nil || !os.SameFile(original, after) {
		t.Fatal("unnecessarily replaced an existing link")
	}
	if err := os.Remove(first); err != nil {
		t.Fatal(err)
	}
	check(second, previousLocation)
	set(second, true)
	check(first, previousLocation)
	check(second, linked)
	set(second, false)
	check(second, unlinked)
	set(second, false)
	if files, err := os.ReadDir(filepath.Dir(link)); err != nil || len(files) != 0 {
		t.Fatalf("unexpected shortcut files: %v (%v)", files, err)
	}
}

func TestStartupProtectUnrelated(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	root, path := shortcutSandbox(t)
	exe := shortcutTarget(t, root, "tools", "Qunxing.exe")
	other := shortcutTarget(t, root, "tools", "Other.exe")
	protected := func() {
		t.Helper()
		original, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		for _, enable := range []bool{true, false} {
			if err := updateShortcut(path, exe, enable); err != errShortcutOther {
				t.Fatalf("unrelated file: enable=%v, err=%v", enable, err)
			}
			after, err := os.ReadFile(path)
			if err != nil || !bytes.Equal(after, original) {
				t.Fatal("a foreign file was changed")
			}
		}
		if err := os.Remove(path); err != nil {
			t.Fatal(err)
		}
	}
	for _, raw := range [][]byte{[]byte("other user's file"), make([]byte, (1<<20)+1)} {
		if err := os.WriteFile(path, raw, 0600); err != nil {
			t.Fatal(err)
		}
		protected()
	}
	// Also test valid Shell links with just one mismatching ownership marker.
	for _, c := range []struct{ target, description, args string }{
		{exe, "Other shortcut", followArgument},
		{exe, shortcutMark, "--unrelated"},
		{other, shortcutMark, followArgument},
	} {
		err := shellLink(func(link, file *shellObject) error {
			for _, part := range []struct {
				slot  int
				value string
			}{{20, c.target}, {7, c.description}, {11, c.args}} {
				hr, _, _ := syscall.SyscallN(link.vtable[part.slot], uintptr(unsafe.Pointer(link)), uintptr(unsafe.Pointer(uiString(part.value))))
				if failedHR(hr) {
					return errShortcut
				}
			}
			hr, _, _ := syscall.SyscallN(file.vtable[6], uintptr(unsafe.Pointer(file)), uintptr(unsafe.Pointer(uiString(path))), 1)
			if failedHR(hr) {
				return errShortcut
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
		protected()
	}
	if err := os.Mkdir(path, 0700); err != nil {
		t.Fatal(err)
	}
	if err := updateShortcut(path, exe, false); err != errShortcutOther {
		t.Fatal("conflicting directory not protected", err)
	}
	if st, err := os.Stat(path); err != nil || !st.IsDir() {
		t.Fatal("conflicting directory lost")
	}
}
