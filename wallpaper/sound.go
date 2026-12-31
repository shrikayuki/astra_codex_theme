package main

import (
	"embed"
	"encoding/binary"
	"sync"
	"time"
)

//go:embed assets/sound/*.wav
var soundMedia embed.FS

const soundSoft = 1

var soundLabels = [...]string{"静音", "轻柔", "标准", "响亮"}
var soundGain = [...]int{0, 28, 52, 100}

type soundRequest struct {
	name   string
	volume int
}

// Only explicit gestures and menu choices call this. The animation timer,
// rendering, and Codex session never drive the audio.
type petSound struct {
	volume  int
	send    func(soundRequest)
	last    [3]time.Time
	nextPat int
	active  bool
}

func (s *petSound) selectVolume(level int) {
	if level < 0 || level >= len(soundLabels) {
		return
	}
	s.volume = level
	if s.send != nil && (s.active || level != 0) {
		s.active = level != 0
		s.send(soundRequest{"choose", level})
	}
}

func (s *petSound) react(name string, now time.Time) {
	if s.volume == 0 || s.send == nil || name == "" {
		return
	}
	// Limit bursts, but don't swallow the drop after a short drag.
	slot := 0
	switch name {
	case "flutter":
		slot = 1
	case "land":
		slot = 2
	}
	if now.Sub(s.last[slot]) < 170*time.Millisecond {
		return
	}
	s.last[slot] = now
	if name == "tap" {
		pats := [...]string{"pat", "bubble", "purr"}
		name = pats[s.nextPat]
		s.nextPat = (s.nextPat + 1) % len(pats)
	}
	s.active = true
	s.send(soundRequest{name, s.volume})
}

func actionSound(original bool, index int) string {
	_, count := petRange(original)
	if index < 0 || index >= count {
		return ""
	}
	if original {
		return [...]string{"pat", "bubble", "flutter", "welcome", "stardust", "land", "purr", "choose", "choose"}[index]
	}
	// Match the interactive player's gesture families across all six
	// illustrated sets, in the order defined in pet/catalog.cjs.
	switch index {
	case 0, 46:
		return "tap"
	case 2, 19, 20, 29, 38, 48:
		return "flutter"
	case 3, 39:
		return "welcome"
	case 4, 13, 22, 40:
		return "land"
	case 9, 10, 11, 14, 15, 16, 17, 45, 51:
		return "bubble"
	case 24:
		return "pat"
	case 18, 21, 23, 47, 50:
		return "purr"
	case 12, 25, 26, 31, 35, 52, 53:
		return "stardust"
	default:
		return "choose"
	}
}

// Only the eight embedded mono PCM16 files are accepted. ReadFile returns
// a private copy so changing the gain never touches another play or the mixer.
func (r soundRequest) wave() []byte {
	if r.volume <= 0 || r.volume >= len(soundGain) {
		return nil
	}
	b, err := soundMedia.ReadFile("assets/sound/" + r.name + ".wav")
	if err != nil || !soundPCM(b) {
		return nil
	}
	gain := soundGain[r.volume]
	if gain < 100 {
		for i := 44; i < len(b); i += 2 {
			v := int(int16(binary.LittleEndian.Uint16(b[i:])))
			binary.LittleEndian.PutUint16(b[i:], uint16(v*gain/100))
		}
	}
	return b
}

func soundPCM(b []byte) bool {
	le := binary.LittleEndian
	return len(b) > 44 && len(b)%2 == 0 && string(b[:4]) == "RIFF" &&
		int(le.Uint32(b[4:])) == len(b)-8 && string(b[8:16]) == "WAVEfmt " &&
		le.Uint32(b[16:]) == 16 && le.Uint16(b[20:]) == 1 && le.Uint16(b[22:]) == 1 &&
		le.Uint32(b[24:]) == 24000 && le.Uint32(b[28:]) == 48000 &&
		le.Uint16(b[32:]) == 2 && le.Uint16(b[34:]) == 16 &&
		string(b[36:40]) == "data" && int(le.Uint32(b[40:])) == len(b)-44
}

// Keep at most one pending gesture if the audio device takes time to open.
// No call into the driver holds this lock; the worker exits when idle.
type soundQueue struct {
	mu      sync.Mutex
	play    func([]byte)
	running bool
	next    *soundRequest
}

func (q *soundQueue) post(r soundRequest) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.running {
		q.next = &r
		return
	}
	q.running = true
	go q.run(r)
}

func (q *soundQueue) run(r soundRequest) {
	for {
		q.play(r.wave())
		q.mu.Lock()
		if q.next == nil {
			q.running = false
			q.mu.Unlock()
			return
		}
		r, q.next = *q.next, nil
		q.mu.Unlock()
	}
}
