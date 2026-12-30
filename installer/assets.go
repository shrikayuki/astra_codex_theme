// The Windows release uses only the standard library and a fixed list of
// project assets. No network, downloaded commands, Codex secrets or config.
package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
)

// Set by the packager. The digest covers the names and exact file bytes.
var releaseHash string

var petIDs = []string{
	"qunxing-star", "qunxing-hug", "qunxing-momo", "qunxing-sweet",
	"qunxing-dream", "qunxing-orbit", "qunxing-art", "qunxing-mix",
}
var palette = []string{"nebula", "rose", "aurora", "lunar"}

func petFiles() []string {
	var out []string
	for _, id := range petIDs {
		for _, file := range []string{"pet.json", "spritesheet.webp"} {
			out = append(out, "pets/"+id+"/"+file)
		}
	}
	return out
}

func codexHome() (string, error) {
	home := os.Getenv("CODEX_HOME")
	if home == "" {
		profile, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		home = filepath.Join(profile, ".codex")
	}
	home = filepath.Clean(home)
	return home, checkDestination(home)
}

func checkDestination(home string) error {
	if !filepath.IsAbs(home) || filepath.Dir(home) == home || strings.HasPrefix(home, `\\`) {
		return errors.New("请将 CODEX_HOME 设为本机用户目录下的绝对路径。")
	}
	// Reject redirects from the drive down, including directory junctions.
	var dirs []string
	for dir := home; ; dir = filepath.Dir(dir) {
		dirs = append(dirs, dir)
		if filepath.Dir(dir) == dir {
			break
		}
	}
	for i := len(dirs) - 1; i >= 0; i-- {
		dir := dirs[i]
		info, err := os.Lstat(dir)
		if errors.Is(err, os.ErrNotExist) {
			break
		}
		if err != nil {
			return err
		}
		if !info.IsDir() || linked(info) {
			return fmt.Errorf("请使用普通目录，已停止访问 %s", dir)
		}
	}
	return nil
}

// Recheck after the confirmation dialog. If the destination does not exist
// yet, create each missing component relative to a pinned directory handle.
func openProfile(home string, create bool) (*os.Root, error) {
	if err := checkDestination(home); err != nil {
		return nil, err
	}
	dir := home
	var missing []string
	for {
		info, err := os.Lstat(dir)
		if err == nil {
			if !info.IsDir() || linked(info) {
				return nil, fmt.Errorf("目录已变化 %s", dir)
			}
			break
		}
		if !create || !errors.Is(err, os.ErrNotExist) || filepath.Dir(dir) == dir {
			return nil, err
		}
		missing = append(missing, filepath.Base(dir))
		dir = filepath.Dir(dir)
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	for i := len(missing) - 1; i >= 0; i-- {
		if err := root.Mkdir(missing[i], 0700); err != nil {
			root.Close()
			return nil, err
		}
		next, err := root.OpenRoot(missing[i])
		root.Close()
		if err != nil {
			return nil, err
		}
		root = next
	}
	return root, nil
}

func checksum(data []byte) string {
	if data == nil {
		return ""
	}
	return fmt.Sprintf("%x", sha256.Sum256(data))
}

func existsDir(root *os.Root, name string) (bool, error) {
	info, err := root.Lstat(name)
	if errors.Is(err, os.ErrNotExist) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	if linked(info) || !info.IsDir() {
		return false, fmt.Errorf("无法使用链接或非目录路径 %s", name)
	}
	return true, nil
}

func ensureDir(root *os.Root, name string) error {
	ok, err := existsDir(root, name)
	if err != nil || ok {
		return err
	}
	return root.Mkdir(name, 0700)
}

// Only nil means absent. An empty file is still a real file to back up.
func read(root *os.Root, name string, limit int64) ([]byte, error) {
	info, err := root.Lstat(name)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || linked(info) || info.Size() > limit {
		return nil, fmt.Errorf("跳过链接、非普通文件或异常大小的文件 %s", name)
	}
	f, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(b)) != info.Size() {
		return nil, fmt.Errorf("文件正在变化，请稍后重试 %s", name)
	}
	return b, nil
}

func limit(name string) int64 {
	if strings.HasSuffix(name, ".webp") {
		return 20 << 20
	}
	return 256 << 10
}

type bundle map[string][]byte

func loadBundle(directory, expected string) (bundle, error) {
	root, err := os.OpenRoot(directory)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	paths := petFiles()
	for _, id := range palette {
		paths = append(paths, "theme/qunxing-"+id+".txt")
	}
	sort.Strings(paths)
	digest := sha256.New()
	files := bundle{}
	for _, name := range paths {
		for _, dir := range []string{strings.Split(name, "/")[0], path.Dir(name)} {
			if _, err := existsDir(root, dir); err != nil {
				return nil, err
			}
		}
		b, err := read(root, name, limit(name))
		if err != nil {
			return nil, err
		}
		if len(b) == 0 {
			return nil, fmt.Errorf("缺少 %s，请完整解压安装包。", name)
		}
		if path.Base(name) == "pet.json" {
			var meta struct {
				ID              string
				SpritesheetPath string
			}
			if json.Unmarshal(b, &meta) != nil || meta.ID != path.Base(path.Dir(name)) || meta.SpritesheetPath != "spritesheet.webp" {
				return nil, fmt.Errorf("桌宠清单不正确 %s", name)
			}
		}
		files[name] = b
		fmt.Fprintf(digest, "%s\t%s\n", name, checksum(b))
	}
	if fmt.Sprintf("%x", digest.Sum(nil)) != expected {
		return nil, errors.New("文件校验失败，请完整解压同一版本的安装包。")
	}
	return files, nil
}
