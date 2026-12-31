package main

import (
	"encoding/json"
	"os"
	"path/filepath"
)

type preferences struct {
	Level                          int
	Size                           int
	Sound                          int
	PlainSky                       bool
	SkipSplash                     bool       `json:",omitempty"`
	Launch                         launchMode `json:",omitempty"`
	AddedFollow                    bool       `json:",omitempty"`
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
	if s.Launch != desktopStars && s.Launch != loginStars {
		s.Launch = ""
	}
	if s.Launch != loginStars {
		s.AddedFollow = false
	}
	if s.Level < 0 || s.Level > 3 {
		s.Level = 1
	}
	if s.Sound < 0 || s.Sound >= len(soundLabels) {
		s.Sound = soundSoft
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
	// Overlay old files onto these defaults so an explicit mute (0)
	// remains distinct from a version that predates interaction sounds.
	fallback := preferences{Level: 1, Size: 100, Sound: soundSoft}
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

// Store appearance, audio and launch choices only. No target path, arguments, window metadata,
// account details or conversation content are saved.
func (s preferences) save() bool {
	path := preferenceFile()
	if path == "" {
		return false
	}
	dir := filepath.Dir(path)
	if os.MkdirAll(dir, 0700) != nil {
		return false
	}
	if st, err := os.Lstat(path); !os.IsNotExist(err) && (err != nil || !st.Mode().IsRegular()) {
		return false
	}
	file, err := os.CreateTemp(dir, "appearance-*.tmp")
	if err != nil {
		return false
	}
	defer os.Remove(file.Name())
	err = json.NewEncoder(file).Encode(validPreferences(s))
	return file.Close() == nil && err == nil && os.Rename(file.Name(), path) == nil
}
