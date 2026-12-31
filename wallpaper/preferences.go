package main

import (
	"encoding/json"
	"os"
	"path/filepath"
)

type preferences struct {
	Level                          int
	Size                           int
	Hidden, Original, Paused, Keep bool
}

var petSizes = [...]int{75, 100, 125, 150, 200}

func preferenceFile() string {
	root, err := os.UserConfigDir()
	if err != nil || !filepath.IsAbs(root) {
		return ""
	}
	return filepath.Join(root, "Qunxing-Codex", "appearance.json")
}
func validPreferences(s preferences) preferences {
	if s.Level < 0 || s.Level > 3 {
		s.Level = 1
	}
	for _, n := range petSizes {
		if s.Size == n {
			return s
		}
	}
	s.Size = 100
	return s
}
func loadPreferences() preferences {
	fallback := preferences{Level: 1, Size: 100}
	file := preferenceFile()
	if info, err := os.Lstat(file); err != nil || !info.Mode().IsRegular() || info.Size() > 2048 {
		return fallback
	}
	raw, err := os.ReadFile(file)
	p := fallback
	if err != nil || json.Unmarshal(raw, &p) != nil {
		return fallback
	}
	return validPreferences(p)
}

// Store display choices only. No target path, arguments, window metadata,
// account details or conversation content are saved.
func (s preferences) save() {
	path := preferenceFile()
	if path == "" {
		return
	}
	dir := filepath.Dir(path)
	if os.MkdirAll(dir, 0700) != nil {
		return
	}
	file, err := os.CreateTemp(dir, "appearance-*.tmp")
	if err != nil {
		return
	}
	defer os.Remove(file.Name())
	err = json.NewEncoder(file).Encode(validPreferences(s))
	if file.Close() == nil && err == nil {
		_ = os.Rename(file.Name(), path)
	}
}
