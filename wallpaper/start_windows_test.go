package main

import (
	"bytes"
	"encoding/binary"
	"io"
	"os"
	"path/filepath"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

func TestStoreInfo(t *testing.T) {
	const fullName = "OpenAI.Codex_26.1218.6710.0_x64__2p2nqsd0c76g0"
	const root = `C:\Program Files\WindowsApps\` + fullName
	ok := storeInfo{Root: root, FullName: fullName, Family: codexFamily, Signature: "Store", Executable: `app\Codex.exe`}
	for _, arch := range []string{"x64", "arm64"} {
		for _, app := range []string{`app\Codex.exe`, `App\CHATGPT.EXE`} {
			info := ok
			info.FullName = "OpenAI.Codex_26.123.1234.0_" + arch + "__2p2nqsd0c76g0"
			info.Root = `D:\WindowsApps\` + info.FullName
			info.Executable = app
			got, err := info.executablePath()
			if err != nil || got != info.Root+`\`+app {
				t.Fatal("Failed to recognize official manifest", got, err)
			}
		}
	}
	for _, change := range []func(*storeInfo){
		func(p *storeInfo) { p.Signature = "Developer" },
		func(p *storeInfo) { p.Development = true },
		func(p *storeInfo) { p.Family = "OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0" },
		func(p *storeInfo) { p.Root = "WindowsApps\\" + fullName },
		func(p *storeInfo) { p.Root = `C:\WindowsApps\..\WindowsApps\` + fullName },
		func(p *storeInfo) { p.Root = `\\server\WindowsApps\` + fullName },
		func(p *storeInfo) { p.Root = `\\?\C:\WindowsApps\` + fullName },
		func(p *storeInfo) { p.Root = `C:\Downloads\` + fullName },
		func(p *storeInfo) {
			p.FullName = "OpenAI.Codex_26.1218.6710.0_x64__badpublisher"
			p.Root = `C:\WindowsApps\` + p.FullName
		},
		func(p *storeInfo) { p.Executable = "codex.exe" },
		func(p *storeInfo) { p.Executable = `app\resources\codex.exe` },
		func(p *storeInfo) { p.Executable = `app\..\Codex.exe` },
		func(p *storeInfo) { p.Executable = `app\ChatGPT.exe --anything` },
		func(p *storeInfo) { p.Executable = `app\Other.exe` },
	} {
		p := ok
		change(&p)
		if path, err := p.executablePath(); err == nil || path != "" {
			t.Fatalf("accepted untrusted package %+v", p)
		}
	}
}

func TestCRTLayout(t *testing.T) {
	var ours pipeStartupInfo
	var windows syscall.StartupInfo
	if unsafe.Offsetof(ours.attributes) != unsafe.Sizeof(windows) || unsafe.Offsetof(ours.in) != unsafe.Offsetof(windows.StdInput) ||
		unsafe.Offsetof(ours.flags) != unsafe.Offsetof(windows.Flags) || unsafe.Offsetof(ours.show) != unsafe.Offsetof(windows.ShowWindow) {
		t.Fatal("unexpected STARTUPINFOEXW layout")
	}
	fds := childHandles{0x100, 0x200, 0x300, 0x400, 0x500}
	raw := fds.crtDescriptors()
	if !bytes.Equal(raw[:9], []byte{5, 0, 0, 0, 65, 65, 65, 9, 9}) || len(raw) != 9+int(unsafe.Sizeof(fds)) {
		t.Fatal("invalid CRT header")
	}
	for i, h := range fds {
		if binary.LittleEndian.Uint64(raw[9+8*i:]) != uint64(h) {
			t.Fatal("invalid CRT descriptor", i)
		}
	}
}

// The subprocess in TestPrivatePipe is this test executable, never the user's
// Codex. Ask the actual Windows C runtime for fds 3/4 the same way Chromium does.
func init() {
	if len(os.Args) == 2 && os.Args[1] == "--remote-debugging-pipe" && os.Getenv("QUNXING_PRIVATE_PIPE_TEST") == "1" {
		os.Exit(echoFromCRT())
	}
}

func echoFromCRT() int {
	var si syscall.StartupInfo
	if syscall.GetStartupInfo(&si) != nil {
		return 10
	}
	for _, h := range []syscall.Handle{si.StdInput, si.StdOutput, si.StdErr} {
		if typ, err := syscall.GetFileType(h); err != nil || typ != syscall.FILE_TYPE_CHAR {
			return 11
		}
	}
	dir, err := windowsSystemDir()
	if err != nil {
		return 12
	}
	get := syscall.NewLazyDLL(filepath.Join(dir, "ucrtbase.dll")).NewProc("_get_osfhandle")
	r, _, _ := get.Call(3)
	w, _, _ := get.Call(4)
	for _, h := range []uintptr{r, w} {
		if typ, err := syscall.GetFileType(syscall.Handle(h)); err != nil || typ != syscall.FILE_TYPE_PIPE {
			return 13
		}
	}
	reader := os.NewFile(r, "in")
	writer := os.NewFile(w, "out")
	if _, err := io.Copy(writer, reader); err != nil {
		return 14
	}
	return 0
}

func TestPrivatePipe(t *testing.T) {
	t.Setenv("QUNXING_PRIVATE_PIPE_TEST", "1")
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	child, err := startWithPipe(exe)
	if err != nil {
		t.Fatal(err)
	}
	defer child.reader.Close()
	defer child.writer.Close()
	data := bytes.Repeat([]byte("月上群星\x00"), 35000)
	input := make(chan error, 1)
	go func() {
		_, err := child.writer.Write(data)
		child.writer.Close()
		input <- err
	}()
	type result struct {
		data []byte
		err  error
	}
	output := make(chan result, 1)
	go func() {
		b, e := io.ReadAll(child.reader)
		output <- result{b, e}
	}()
	timer := time.After(20 * time.Second)
	select {
	case got := <-output:
		if got.err != nil || !bytes.Equal(got.data, data) {
			t.Fatalf("got %d of %d bytes from UCRT descriptors: %v", len(got.data), len(data), got.err)
		}
	case <-timer:
		t.Fatal("pipe transport timeout")
	}
	select {
	case err := <-input:
		if err != nil {
			t.Fatal(err)
		}
	case <-timer:
		t.Fatal("writer did not stop")
	}
	select {
	case <-child.done:
	case <-timer:
		t.Fatal("pipe EOF did not allow child exit")
	}
}

func TestPrivatePipeMissingExe(t *testing.T) {
	if child, err := startWithPipe(filepath.Join(t.TempDir(), "missing.exe")); err == nil || child != nil {
		t.Fatal("nonexistent process appeared to start")
	}
}
