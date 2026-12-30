package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path"
	"time"
)

const history = "qunxing-backups"
const stamp = "20060102T150405.000000000Z"

type change struct {
	Name      string `json:"name"`
	Prior     string `json:"before"`
	Installed string `json:"installed"`
}
type record struct {
	Version int      `json:"version"`
	Changes []change `json:"changes"`
	Created []string `json:"createdDirectories"`
}

func fresh(root *os.Root, name string, data []byte) error {
	f, err := root.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		_ = root.Remove(name)
	}
	return err
}

// Check the last observed contents again immediately before replacing a file.
// Never truncate an existing file in place or recursively delete a directory.
func replace(root *os.Root, name, expected string, next []byte) error {
	dir := path.Dir(name)
	if _, err := existsDir(root, dir); err != nil {
		return err
	}
	tmp := dir + "/.qx-" + rand.Text() + ".tmp"
	if next != nil {
		if err := fresh(root, tmp, next); err != nil {
			return err
		}
		defer root.Remove(tmp)
	}
	b, err := read(root, name, limit(name))
	if err != nil {
		return err
	}
	if checksum(b) != expected {
		return fmt.Errorf("文件已改动，操作停止 %s", name)
	}
	if next == nil {
		if b == nil {
			return nil
		}
		return root.Remove(name)
	}
	return root.Rename(tmp, name)
}

func validHash(s string) bool {
	_, err := hex.DecodeString(s)
	return len(s) == 64 && err == nil
}

// Receipts are data, not instructions. Only these 16 paths may ever change.
func validate(r record) error {
	problem := errors.New("安装记录不完整，请保留备份并核对。")
	if r.Version != 1 || len(r.Changes) == 0 {
		return problem
	}
	names := map[string]bool{}
	for _, name := range petFiles() {
		names[name] = true
	}
	dirs := map[string]bool{"pets": true}
	for _, c := range r.Changes {
		if !names[c.Name] || !validHash(c.Installed) ||
			(c.Prior != "" && !validHash(c.Prior)) || c.Prior == c.Installed {
			return problem
		}
		delete(names, c.Name)
		dirs[path.Dir(c.Name)] = true
	}
	for _, dir := range r.Created {
		if !dirs[dir] {
			return problem
		}
		delete(dirs, dir)
	}
	return nil
}

func latest(root *os.Root) (string, record, error) {
	var r record
	ok, err := existsDir(root, history)
	if err != nil || !ok {
		return "", r, err
	}
	dir, err := root.Open(history)
	if err != nil {
		return "", r, err
	}
	defer dir.Close()
	names, err := dir.Readdirnames(-1)
	if err != nil {
		return "", r, err
	}
	var chosen string
	var raw []byte
	for _, name := range names {
		if _, err := time.Parse(stamp, name); err != nil {
			continue
		}
		tx := history + "/" + name
		if tx <= chosen {
			continue
		}
		if _, err := existsDir(root, tx); err != nil {
			return "", r, err
		}
		mark, err := read(root, tx+"/restored", 128)
		if err != nil {
			return "", r, err
		}
		if mark != nil {
			continue
		}
		body, err := read(root, tx+"/record.json", 65536)
		if err != nil {
			return "", r, err
		}
		if body != nil {
			chosen = tx
			raw = body
		}
	}
	if chosen == "" {
		return "", r, nil
	}
	if err := json.Unmarshal(raw, &r); err != nil {
		return "", r, err
	}
	return chosen, r, validate(r)
}

func install(home string, files bundle) (string, error) {
	root, err := openProfile(home, true)
	if err != nil {
		return "", err
	}
	defer root.Close()
	prior, _, err := latest(root)
	if err != nil {
		return "", err
	}
	if prior != "" {
		done, err := read(root, prior+"/complete", 128)
		if err != nil {
			return "", err
		}
		if done == nil {
			return "", errors.New("上次安装未完成，请先运行「恢复原状」。")
		}
	}
	r := record{Version: 1}
	old := bundle{}
	created := map[string]bool{}
	for _, name := range petFiles() {
		for _, dir := range []string{"pets", path.Dir(name)} {
			ok, err := existsDir(root, dir)
			if err != nil {
				return "", err
			}
			if !ok && !created[dir] {
				created[dir] = true
				r.Created = append(r.Created, dir)
			}
		}
		before, err := read(root, name, limit(name))
		if err != nil {
			return "", err
		}
		if len(files[name]) == 0 {
			return "", fmt.Errorf("安装包缺少 %s", name)
		}
		change := change{name, checksum(before), checksum(files[name])}
		if change.Prior == change.Installed {
			continue
		}
		old[name] = before
		r.Changes = append(r.Changes, change)
	}
	if len(r.Changes) == 0 {
		return "", nil
	}
	if err := validate(r); err != nil {
		return "", err
	}
	if err := ensureDir(root, history); err != nil {
		return "", err
	}
	tx := history + "/" + time.Now().UTC().Format(stamp)
	if err := root.Mkdir(tx, 0700); err != nil {
		return "", err
	}
	// Save the exact previous bytes and a receipt before the first edit.
	for i, c := range r.Changes {
		if c.Prior == "" {
			continue
		}
		if err := fresh(root, fmt.Sprintf("%s/original-%02d", tx, i), old[c.Name]); err != nil {
			return "", err
		}
	}
	metadata, err := json.MarshalIndent(r, "", "  ")
	if err != nil {
		return "", err
	}
	if err := fresh(root, tx+"/record.json", metadata); err != nil {
		return "", err
	}
	commit := func() error {
		for _, dir := range r.Created {
			if err := root.Mkdir(dir, 0700); err != nil {
				return err
			}
		}
		for _, c := range r.Changes {
			if err := replace(root, c.Name, c.Prior, files[c.Name]); err != nil {
				return err
			}
		}
		return fresh(root, tx+"/complete", []byte("ok\n"))
	}
	if err := commit(); err != nil {
		if undo := revert(root, tx, r); undo != nil {
			return tx, fmt.Errorf("安装未完成 %v\n未能完整回退 %v\n请保留 %s 并重试恢复。", err, undo, tx)
		}
		return tx, fmt.Errorf("安装未完成，已回退本次更改。%w", err)
	}
	return tx, nil
}

func restore(home string) (string, error) {
	root, err := openProfile(home, false)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer root.Close()
	tx, r, err := latest(root)
	if err != nil || tx == "" {
		return "", err
	}
	return tx, revert(root, tx, r)
}

func revert(root *os.Root, tx string, r record) error {
	// Validate every backup and all live files before undoing any of them.
	// A stopped restore can safely resume from the same receipt.
	if _, err := existsDir(root, "pets"); err != nil {
		return err
	}
	old := bundle{}
	current := map[string]string{}
	for i, c := range r.Changes {
		if _, err := existsDir(root, path.Dir(c.Name)); err != nil {
			return err
		}
		if c.Prior != "" {
			bytes, err := read(root, fmt.Sprintf("%s/original-%02d", tx, i), limit(c.Name))
			if err != nil {
				return err
			}
			if checksum(bytes) != c.Prior {
				return fmt.Errorf("备份缺失或损坏 %s", c.Name)
			}
			old[c.Name] = bytes
		}
		b, err := read(root, c.Name, limit(c.Name))
		if err != nil {
			return err
		}
		digest := checksum(b)
		if digest != c.Prior && digest != c.Installed && digest != "" {
			return fmt.Errorf("安装后文件有改动。请将该文件另存并移出后重试恢复。\n%s", c.Name)
		}
		current[c.Name] = digest
	}
	for _, c := range r.Changes {
		if current[c.Name] == c.Prior {
			continue
		}
		if c.Prior != "" {
			for _, d := range []string{"pets", path.Dir(c.Name)} {
				if err := ensureDir(root, d); err != nil {
					return err
				}
			}
		}
		if err := replace(root, c.Name, current[c.Name], old[c.Name]); err != nil {
			return err
		}
	}
	for i := len(r.Created) - 1; i >= 0; i-- {
		d := r.Created[i]
		if ok, err := existsDir(root, d); ok && err == nil {
			_ = root.Remove(d) // Only empty directories created by this install.
		}
	}
	return fresh(root, tx+"/restored", []byte("ok\n"))
}
