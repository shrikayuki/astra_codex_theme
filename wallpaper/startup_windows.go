package main

// A normal, visible shell shortcut in this user's Startup folder. It opens only
// this executable, never Codex. No changes to the official app or its shortcuts.
import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

const (
	followArgument = "--follow-codex"
	shortcutName   = "群星 · Codex 自动陪伴.lnk"
	shortcutMark   = "群星 · 随 Codex 显示壁纸与桌宠（Qunxing companion）"
)

var (
	errShortcut      = errors.New("无法管理当前用户的启动快捷方式。可选「仅本次」继续使用。")
	errShortcutOther = errors.New("启动目录里已有同名文件，群星没有改动它。请先在 Windows 启动文件夹核对。")
	errLocation      = errors.New("请先把群星解压到本机固定文件夹，再开启自动陪伴。")
	ole              = uiSystem("ole32.dll")
)

type shortcutMode int

const (
	unlinked shortcutMode = iota
	linked
	previousLocation
)

// Only the three interfaces needed to read and write a local .lnk file.
type shortcutID struct {
	a    uint32
	b, c uint16
	d    [8]byte
}
type shellObject struct{ vtable *[21]uintptr }

func (s *shellObject) release() { syscall.SyscallN(s.vtable[2], uintptr(unsafe.Pointer(s))) }
func failedHR(hr uintptr) bool  { return int32(hr) < 0 }
func shellLink(use func(link, file *shellObject) error) error {
	// The caller pins the window thread for its lifetime.
	hr, _, _ := ole.NewProc("CoInitializeEx").Call(0, 2)
	if failedHR(hr) {
		return errShortcut
	}
	defer ole.NewProc("CoUninitialize").Call()
	clsid := shortcutID{0x00021401, 0, 0, [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	iid := shortcutID{0x000214f9, 0, 0, [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	persist := shortcutID{0x0000010b, 0, 0, [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	var link, file *shellObject
	hr, _, _ = ole.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(&clsid)), 0, 1, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&link)))
	if failedHR(hr) || link == nil {
		return errShortcut
	}
	defer link.release()
	hr, _, _ = syscall.SyscallN(link.vtable[0], uintptr(unsafe.Pointer(link)), uintptr(unsafe.Pointer(&persist)), uintptr(unsafe.Pointer(&file)))
	if failedHR(hr) || file == nil {
		return errShortcut
	}
	defer file.release()
	return use(link, file)
}

func shortcutPath() (string, error) {
	var dir [260]uint16
	// CSIDL_STARTUP. Respect redirected known folders without writing a registry key.
	hr, _, _ := uiSystem("shell32.dll").NewProc("SHGetFolderPathW").Call(0, 7, 0, 0, uintptr(unsafe.Pointer(&dir[0])))
	if failedHR(hr) {
		return "", errShortcut
	}
	path := syscall.UTF16ToString(dir[:])
	if !filepath.IsAbs(path) {
		return "", errShortcut
	}
	return filepath.Join(path, shortcutName), nil
}

func readShortcut(linkPath, exe string) (shortcutMode, error) {
	st, err := os.Lstat(linkPath)
	if os.IsNotExist(err) {
		return unlinked, nil
	}
	if err != nil || !st.Mode().IsRegular() || st.Size() > 1<<20 {
		return unlinked, errShortcutOther
	}
	var target string
	err = shellLink(func(link, file *shellObject) error {
		hr, _, _ := syscall.SyscallN(file.vtable[5], uintptr(unsafe.Pointer(file)), uintptr(unsafe.Pointer(uiString(linkPath))), 0)
		if failedHR(hr) {
			return errShortcutOther
		}
		get := func(i int) string {
			var text [32768]uint16
			var hr uintptr
			if i == 3 { // SLGP_RAWPATH. Never resolve a missing path or open a target.
				hr, _, _ = syscall.SyscallN(link.vtable[i], uintptr(unsafe.Pointer(link)), uintptr(unsafe.Pointer(&text[0])), uintptr(len(text)), 0, 4)
			} else {
				hr, _, _ = syscall.SyscallN(link.vtable[i], uintptr(unsafe.Pointer(link)), uintptr(unsafe.Pointer(&text[0])), uintptr(len(text)))
			}
			if failedHR(hr) {
				return ""
			}
			return syscall.UTF16ToString(text[:])
		}
		if get(6) != shortcutMark || get(10) != followArgument {
			return errShortcutOther
		}
		target = get(3)
		if !filepath.IsAbs(target) || !strings.EqualFold(filepath.Base(target), "Qunxing.exe") {
			return errShortcutOther
		}
		return nil
	})
	if err != nil {
		return unlinked, err
	}
	if strings.EqualFold(filepath.Clean(target), filepath.Clean(exe)) || strings.EqualFold(target, shortAlias(exe)) {
		return linked, nil
	}
	return previousLocation, nil
}

func fixedLocation(exe string) bool {
	if len(exe) > 230 || len(filepath.VolumeName(exe)) != 2 || !filepath.IsAbs(exe) || !strings.EqualFold(filepath.Base(exe), "Qunxing.exe") {
		return false
	}
	dir := strings.ToLower(filepath.Clean(os.TempDir())) + "\\"
	return !strings.HasPrefix(strings.ToLower(filepath.Clean(exe)), dir)
}

// Some Shell implementations persist the target in the local code page.
// Use only an alias returned by Windows for our own file. Never guess a name
// or attempt to resolve an arbitrary link target read from the Startup folder.
func shortAlias(exe string) string {
	if !filepath.IsAbs(exe) || len(filepath.VolumeName(exe)) != 2 {
		return ""
	}
	var buf [260]uint16
	n, _, _ := uiKernel.NewProc("GetShortPathNameW").Call(uintptr(unsafe.Pointer(uiString(exe))), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return ""
	}
	s := syscall.UTF16ToString(buf[:n])
	if !strings.EqualFold(filepath.Base(s), "Qunxing.exe") {
		return ""
	}
	return s
}

func saveTarget(path, exe, target string) error {
	file, err := os.CreateTemp(filepath.Dir(path), ".qunxing-*.tmp")
	if err != nil {
		return errShortcut
	}
	tmp := file.Name()
	defer os.Remove(tmp)
	if file.Close() != nil {
		return errShortcut
	}
	err = shellLink(func(link, persist *shellObject) error {
		for _, s := range []struct {
			i int
			v string
		}{{20, target}, {9, filepath.Dir(target)}, {11, followArgument}, {7, shortcutMark}} {
			hr, _, _ := syscall.SyscallN(link.vtable[s.i], uintptr(unsafe.Pointer(link)), uintptr(unsafe.Pointer(uiString(s.v))))
			if failedHR(hr) {
				return errShortcut
			}
		}
		hr, _, _ := syscall.SyscallN(persist.vtable[6], uintptr(unsafe.Pointer(persist)), uintptr(unsafe.Pointer(uiString(tmp))), 1)
		if failedHR(hr) {
			return errShortcut
		}
		return nil
	})
	if err != nil {
		return err
	}
	if status, err := readShortcut(tmp, exe); err != nil || status != linked {
		if target == exe {
			if short := shortAlias(exe); short != "" && !strings.EqualFold(short, exe) {
				return saveTarget(path, exe, short)
			}
		}
		return errShortcut
	}
	// Verify ownership again immediately before installation.
	state, err := readShortcut(path, exe)
	if err != nil {
		return err
	}
	if state == unlinked {
		err = syscall.MoveFile(uiString(tmp), uiString(path))
	} else if state == previousLocation {
		err = os.Rename(tmp, path)
	}
	if err != nil {
		return errShortcut
	}
	return nil
}

func updateShortcut(path, exe string, enable bool) error {
	state, err := readShortcut(path, exe)
	if err != nil {
		return err
	}
	if !enable {
		if state == unlinked {
			return nil
		}
		if os.Remove(path) != nil {
			return errShortcut
		}
		return nil
	}
	if !fixedLocation(exe) {
		return errLocation
	}
	if state != linked {
		if err = saveTarget(path, exe, exe); err != nil {
			return err
		}
	}
	if state, err = readShortcut(path, exe); err != nil || state != linked {
		return errShortcut
	}
	return nil
}
