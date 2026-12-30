package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"
)

// Only load the Windows system libraries. No subprocess or elevation.
var kernel = syscall.NewLazyDLL("kernel32.dll")
var user = systemLibrary("user32.dll")
var shell = systemLibrary("shell32.dll")

func systemLibrary(name string) *syscall.LazyDLL {
	var dir [32768]uint16
	n, _, _ := kernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&dir[0])), uintptr(len(dir)))
	if n == 0 || n >= uintptr(len(dir)) {
		panic("Windows system directory unavailable")
	}
	return syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(dir[:n]), name))
}

func linked(info os.FileInfo) bool {
	data, ok := info.Sys().(*syscall.Win32FileAttributeData)
	return info.Mode()&os.ModeSymlink != 0 || ok && data.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0
}

func wide(s string) *uint16 {
	v, err := syscall.UTF16PtrFromString(s)
	if err != nil {
		panic(err)
	}
	return v
}

func dialog(title, text string, flags uintptr) uintptr {
	choice, _, _ := user.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(wide(text))),
		uintptr(unsafe.Pointer(wide("群星  ·  "+title))), flags|0x10000)
	return choice
}

// CF_UNICODETEXT is the only clipboard format written. A successful
// SetClipboardData transfers ownership of the movable block to Windows.
func clipboard(code string) bool {
	data, err := syscall.UTF16FromString(code)
	if err != nil {
		return false
	}
	move := kernel.NewProc("RtlMoveMemory")
	if move.Find() != nil {
		return false
	}
	memory, _, _ := kernel.NewProc("GlobalAlloc").Call(0x42, uintptr(2*len(data)))
	if memory == 0 {
		return false
	}
	defer func() {
		if memory != 0 {
			kernel.NewProc("GlobalFree").Call(memory)
		}
	}()
	p, _, _ := kernel.NewProc("GlobalLock").Call(memory)
	if p == 0 {
		return false
	}
	move.Call(p, uintptr(unsafe.Pointer(&data[0])), uintptr(2*len(data)))
	kernel.NewProc("GlobalUnlock").Call(memory)
	hwnd, _, _ := user.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(wide("STATIC"))),
		0, 0, 0, 0, 1, 1, ^uintptr(2), 0, 0, 0)
	if hwnd == 0 {
		return false
	}
	defer user.NewProc("DestroyWindow").Call(hwnd)
	for range 10 {
		ok, _, _ := user.NewProc("OpenClipboard").Call(hwnd)
		if ok != 0 {
			defer user.NewProc("CloseClipboard").Call()
			if r, _, _ := user.NewProc("EmptyClipboard").Call(); r == 0 {
				return false
			}
			if r, _, _ := user.NewProc("SetClipboardData").Call(13, memory); r == 0 {
				return false
			}
			memory = 0
			return true
		}
		time.Sleep(45 * time.Millisecond)
	}
	return false
}

func activate(code string) {
	copied := clipboard(code)
	opened, _, _ := shell.NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(wide("open"))),
		uintptr(unsafe.Pointer(wide("codex://settings"))), 0, 0, 5)
	guidance := "在 Codex 设置里完成两步"
	if opened <= 32 {
		guidance = "请手动打开 Codex → 设置，完成两步"
	}
	theme := "「星夜紫」主题码已复制。"
	if !copied {
		theme = "剪贴板正忙，请复制 theme 文件夹中 qunxing-nebula.txt 的全部内容。"
	}
	dialog("安装完成", "8 款桌宠已就绪。"+theme+"\n\n"+guidance+"\n\n"+
		"1  桌宠（Pets）→ 刷新 → 选择「群星 · 星航」。\n    如未显示，输入 /pet 唤醒她。\n\n"+
		"2  外观 → 深色主题 → 导入，按 Ctrl+V 并确认。\n    如需重新复制，请打开「切换配色.html」。\n\n"+
		"看不到新桌宠时，请完全退出并重开 Codex。", 0x40)
}

func run() error {
	action := "install"
	if len(os.Args) > 1 {
		action = os.Args[1]
	}
	if len(os.Args) > 2 || (action != "install" && action != "restore") {
		return fmt.Errorf("请从解压目录双击「安装群星」或「恢复原状」。")
	}
	handle, _, status := kernel.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(wide(`Local\QunxingCodexPetSetupV1`))))
	if handle == 0 {
		return status
	}
	defer syscall.CloseHandle(syscall.Handle(handle))
	if status == syscall.ERROR_ALREADY_EXISTS {
		return fmt.Errorf("已有操作正在进行，请先完成前一个窗口。")
	}
	home, err := codexHome()
	if err != nil {
		return err
	}
	if action == "restore" {
		if dialog("恢复原状", "撤销最近一次安装，恢复之前的同名文件。\n\n"+home+
			"\n\n将保留其他桌宠、备份和手动导入的外观。确定要继续吗？", 0x121) != 1 {
			return nil
		}
		tx, err := restore(home)
		if err != nil {
			return err
		}
		if tx == "" {
			dialog("无需恢复", "当前 Codex 目录没有待恢复的安装记录。", 0x40)
		} else {
			dialog("已恢复", "已撤销最近一次安装。请刷新 Codex 的桌宠列表。\n\n备份保留在\n"+filepath.Join(home, tx), 0x40)
		}
		return nil
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	files, err := loadBundle(filepath.Dir(filepath.Dir(exe)), releaseHash)
	if err != nil {
		return err
	}
	if dialog("安装到 Codex", "将安装 8 款原生桌宠，推荐「群星 · 星航」。\n\n"+
		filepath.Join(home, "pets")+"\n\n同名文件会先备份，其他桌宠不变。\n"+
		"完成后会将「星夜紫」主题码放入剪贴板，替换当前内容，并打开 Codex 设置。若有需要，请先导出旧配色。\n\n"+
		"点击「确定」继续。", 0x41) != 1 {
		return nil
	}
	if _, err := install(home, files); err != nil {
		return err
	}
	activate(string(files["theme/qunxing-nebula.txt"]))
	return nil
}

func main() {
	runtime.LockOSThread()
	if err := run(); err != nil {
		dialog("操作未完成", err.Error()+"\n\n请确认已完整解压、目录可写，或查看「安装说明.txt」。", 0x10)
		os.Exit(1)
	}
}
