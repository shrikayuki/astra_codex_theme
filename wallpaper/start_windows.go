package main

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

// Only the registered, Store-signed package for this interactive user. The
// executable declared by OpenAI.Codex changed in late 2026. A separately
// installed ChatGPT application and the codex CLI are never candidates.
const codexFamily = "OpenAI.Codex_2p2nqsd0c76g0"

var codexPackageName = regexp.MustCompile(`(?i)^OpenAI\.Codex_\d+\.\d+\.\d+\.\d+_(x64|arm64)__2p2nqsd0c76g0$`)

var (
	startKernel     = syscall.NewLazyDLL("kernel32.dll")
	errCodexRunning = errors.New("Codex 桌面版正在运行。请先保存工作，从 Codex 菜单完全退出，再打开群星壁纸。不会自动关闭现有窗口。")
	errCodexUnknown = errors.New("未找到受支持的 Microsoft Store 版 Codex，或安装信息无法验证。请检查当前用户的 Codex 安装。")
	errCodexQuery   = errors.New("无法查询 Windows 应用包。请检查当前用户能否使用系统的 Windows PowerShell 和 Appx 模块。")
	errCodexLaunch  = errors.New("Windows 未能启动带壁纸的 Codex。请用原快捷方式打开 Codex，保留系统安全设置。")
)

// A fixed query, no profile, no user arguments, no policy overrides. Limit
// module discovery to Windows itself. Process matching uses only the two
// possible paths in the actual MSIX package, never window titles or arguments.
const storeQuery = `
$ErrorActionPreference = "Stop"
$env:PSModulePath = [IO.Path]::Combine($PSHOME, "Modules")
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$p = Get-AppxPackage -Name OpenAI.Codex | Where-Object {
    $_.PackageFamilyName -eq "OpenAI.Codex_2p2nqsd0c76g0" -and
    $_.SignatureKind -eq "Store" -and !$_.IsDevelopmentMode -and
    $_.Status -eq "Ok"
} | Sort-Object Version -Descending | Select-Object -First 1
if (!$p) { exit 20 }
$entries = (Get-AppxPackageManifest -Package $p.PackageFullName).Package.Applications.Application
$exe = $entries | ForEach-Object { "$($_.Executable)".Replace('/', '\') } |
    Where-Object { $_ -in @("app\Codex.exe", "app\ChatGPT.exe") } | Select-Object -First 1
if (!$exe) { exit 20 }
$targets = @([IO.Path]::Combine($p.InstallLocation,"app\Codex.exe"), [IO.Path]::Combine($p.InstallLocation,"app\ChatGPT.exe"))
foreach ($proc in (Get-Process -Name Codex,ChatGPT -ErrorAction SilentlyContinue)) {
    if ($targets -contains $proc.Path) { exit 21 }
}
[pscustomobject]@{
    Root = $p.InstallLocation
    FullName = $p.PackageFullName
    Family = $p.PackageFamilyName
    Executable = $exe
    Signature = "$($p.SignatureKind)"
    Development = [bool]$p.IsDevelopmentMode
} | ConvertTo-Json -Compress
`

type storeInfo struct {
	Root, FullName, Family, Executable, Signature string
	Development                                   bool
}

func (p storeInfo) executablePath() (string, error) {
	root := p.Root
	if !strings.EqualFold(p.Family, codexFamily) || !codexPackageName.MatchString(p.FullName) ||
		p.Signature != "Store" || p.Development ||
		(!strings.EqualFold(p.Executable, `app\Codex.exe`) && !strings.EqualFold(p.Executable, `app\ChatGPT.exe`)) {
		return "", errCodexUnknown
	}
	if !filepath.IsAbs(root) || len(filepath.VolumeName(root)) != 2 ||
		filepath.Clean(root) != root || strings.ContainsAny(root[2:], ":\"<>|?*\x00") ||
		!strings.EqualFold(filepath.Base(root), p.FullName) ||
		!strings.EqualFold(filepath.Base(filepath.Dir(root)), "WindowsApps") {
		return "", errCodexUnknown
	}
	return filepath.Join(root, p.Executable), nil
}

func windowsSystemDir() (string, error) {
	var dir [32768]uint16
	n, _, _ := startKernel.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&dir[0])), uintptr(len(dir)))
	if n == 0 || n >= uintptr(len(dir)) {
		return "", errCodexQuery
	}
	return syscall.UTF16ToString(dir[:n]), nil
}

func installedCodex() (string, error) {
	dir, err := windowsSystemDir()
	if err != nil {
		return "", err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, filepath.Join(dir, `WindowsPowerShell\v1.0\powershell.exe`),
		"-NoLogo", "-NoProfile", "-NonInteractive", "-Command", storeQuery)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	cmd.Dir = dir
	out, err := cmd.Output()
	if err != nil {
		if cmd.ProcessState != nil {
			switch cmd.ProcessState.ExitCode() {
			case 20:
				return "", errCodexUnknown
			case 21:
				return "", errCodexRunning
			}
		}
		return "", errCodexQuery
	}
	var info storeInfo
	if json.Unmarshal(out, &info) != nil {
		return "", errCodexQuery
	}
	path, err := info.executablePath()
	if err != nil {
		return "", err
	}
	for _, item := range []string{info.Root, filepath.Dir(path), path} {
		p, err := syscall.UTF16PtrFromString(item)
		if err != nil {
			return "", errCodexUnknown
		}
		attr, err := syscall.GetFileAttributes(p)
		if err != nil || attr&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 ||
			(attr&syscall.FILE_ATTRIBUTE_DIRECTORY != 0) != (item != path) {
			return "", errCodexUnknown
		}
	}
	return path, nil
}

type childProcess struct {
	reader io.ReadCloser
	writer io.WriteCloser
	done   <-chan struct{}
}

func launchCodex() (*childProcess, error) {
	path, err := installedCodex()
	if err != nil {
		return nil, err
	}
	child, err := startWithPipe(path)
	if err != nil {
		return nil, errCodexLaunch
	}
	return child, nil
}

// The Windows C runtime consumes the packed inherited descriptors in
// STARTUPINFO.lpReserved2. syscall.StartupInfo leaves these two fields unnamed.
// The final pointer is STARTUPINFOEX.lpAttributeList.
type pipeStartupInfo struct {
	size                                         uint32
	reserved, desktop, title                     *uint16
	x, y, width, height, cols, rows, fill, flags uint32
	show, reservedSize                           uint16
	reservedData                                 *byte
	in, out, stderr                              syscall.Handle
	attributes                                   *uintptr
}

type childHandles [5]syscall.Handle

func (fds childHandles) crtDescriptors() []byte {
	const (
		open       = 1
		pipe       = 8
		device     = 64
		handleSize = int(unsafe.Sizeof(syscall.Handle(0)))
	)
	raw := make([]byte, 4+len(fds)*(1+handleSize))
	binary.LittleEndian.PutUint32(raw, uint32(len(fds)))
	for i, h := range fds {
		raw[4+i] = open | device
		if i >= 3 {
			raw[4+i] = open | pipe
		}
		at := 4 + len(fds) + i*handleSize
		if handleSize == 8 {
			binary.LittleEndian.PutUint64(raw[at:], uint64(h))
		} else {
			binary.LittleEndian.PutUint32(raw[at:], uint32(h))
		}
	}
	return raw
}

func createPipeProcess(path string, fds childHandles) (syscall.Handle, error) {
	exe, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return 0, err
	}
	args, err := syscall.UTF16PtrFromString(syscall.EscapeArg(path) + " --remote-debugging-pipe")
	if err != nil {
		return 0, err
	}
	dir, err := syscall.UTF16PtrFromString(filepath.Dir(path))
	if err != nil {
		return 0, err
	}

	// STARTUPINFOEX restricts inheritance to five explicit descriptors.
	const handleList = 0x00020002
	const extendedStartup = 0x00080000
	init := startKernel.NewProc("InitializeProcThreadAttributeList")
	var size uintptr
	init.Call(0, 1, 0, uintptr(unsafe.Pointer(&size)))
	word := unsafe.Sizeof(uintptr(0))
	if size == 0 || size > 65536 {
		return 0, syscall.EINVAL
	}
	list := make([]uintptr, (size+word-1)/word)
	ok, _, err := init.Call(uintptr(unsafe.Pointer(&list[0])), 1, 0, uintptr(unsafe.Pointer(&size)))
	if ok == 0 {
		return 0, err
	}
	defer startKernel.NewProc("DeleteProcThreadAttributeList").Call(uintptr(unsafe.Pointer(&list[0])))
	ok, _, err = startKernel.NewProc("UpdateProcThreadAttribute").Call(uintptr(unsafe.Pointer(&list[0])), 0, handleList,
		uintptr(unsafe.Pointer(&fds[0])), unsafe.Sizeof(fds), 0, 0)
	if ok == 0 {
		return 0, err
	}

	raw := fds.crtDescriptors()
	si := pipeStartupInfo{flags: syscall.STARTF_USESTDHANDLES, in: fds[0], out: fds[1], stderr: fds[2],
		reservedSize: uint16(len(raw)), reservedData: &raw[0], attributes: &list[0]}
	si.size = uint32(unsafe.Sizeof(si))
	var pi syscall.ProcessInformation
	err = syscall.CreateProcess(exe, args, nil, nil, true, extendedStartup, nil, dir,
		(*syscall.StartupInfo)(unsafe.Pointer(&si)), &pi)
	runtime.KeepAlive(fds)
	runtime.KeepAlive(raw)
	if err != nil {
		return 0, err
	}
	syscall.CloseHandle(pi.Thread)
	return pi.Process, nil
}

func privatePipe() (*os.File, *os.File, error) {
	var r, w syscall.Handle
	// Non-inheritable by default, including the parent's own endpoints.
	if err := syscall.CreatePipe(&r, &w, nil, 0); err != nil {
		return nil, nil, err
	}
	return os.NewFile(uintptr(r), "pipe-r"), os.NewFile(uintptr(w), "pipe-w"), nil
}

func startWithPipe(path string) (*childProcess, error) {
	null, err := os.OpenFile(os.DevNull, os.O_RDWR, 0)
	if err != nil {
		return nil, err
	}
	defer null.Close()
	req, writer, err := privatePipe()
	if err != nil {
		return nil, err
	}
	defer req.Close()
	reader, resp, err := privatePipe()
	if err != nil {
		writer.Close()
		return nil, err
	}
	defer resp.Close()
	started := false
	defer func() {
		if !started {
			reader.Close()
			writer.Close()
		}
	}()
	self, err := syscall.GetCurrentProcess()
	if err != nil {
		return nil, err
	}
	var fds childHandles
	for i, f := range [5]*os.File{null, null, null, req, resp} {
		if err := syscall.DuplicateHandle(self, syscall.Handle(f.Fd()), self, &fds[i], 0, true, syscall.DUPLICATE_SAME_ACCESS); err != nil {
			return nil, err
		}
		defer syscall.CloseHandle(fds[i])
	}
	handle, err := createPipeProcess(path, fds)
	if err != nil {
		return nil, err
	}
	started = true
	done := make(chan struct{})
	go func() {
		syscall.WaitForSingleObject(handle, syscall.INFINITE)
		syscall.CloseHandle(handle)
		close(done)
	}()
	return &childProcess{reader: reader, writer: writer, done: done}, nil
}
