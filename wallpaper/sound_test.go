package main

import (
	"bytes"
	"encoding/binary"
	"slices"
	"testing"
	"time"
)

func TestSoundFiles(t *testing.T) {
	for _, name := range []string{"pat", "bubble", "purr", "flutter", "land", "stardust", "welcome", "choose"} {
		full := soundRequest{name, 3}.wave()
		if !soundPCM(full) || len(full) > 48044 {
			t.Fatal("invalid sound asset", name)
		}
		for _, level := range []int{1, 2} {
			quiet := soundRequest{name, level}.wave()
			if len(quiet) != len(full) || !bytes.Equal(quiet[:44], full[:44]) {
				t.Fatal("changed wave format", name)
			}
			var peak int
			for i := 44; i < len(full); i += 2 {
				a := int(int16(binary.LittleEndian.Uint16(full[i:])))
				b := int(int16(binary.LittleEndian.Uint16(quiet[i:])))
				if b != a*soundGain[level]/100 {
					t.Fatal("incorrect signed gain", name, level, a, b)
				}
				peak = max(peak, b, -b)
			}
			if peak < 1000 {
				t.Fatal("silent clip", name)
			}
		}
		if !bytes.Equal(full, soundRequest{name, 3}.wave()) {
			t.Fatal("modified shared asset", name)
		}
		if soundPCM(full[:44]) || soundPCM(full[:len(full)-2]) {
			t.Fatal("accepted truncated samples")
		}
		full[24] = 0
		if soundPCM(full) {
			t.Fatal("accepted wrong sample rate")
		}
	}
	for _, r := range []soundRequest{{"no-such-sound", 1}, {"pat", 0}, {"pat", -1}, {"pat", 4}} {
		if r.wave() != nil {
			t.Fatal("unexpected playback", r)
		}
	}
}

func TestSoundGestures(t *testing.T) {
	var requests []soundRequest
	s := petSound{volume: soundSoft, send: func(r soundRequest) { requests = append(requests, r) }}
	now := time.Now()
	for range 4 {
		s.react("tap", now)
		s.react("tap", now.Add(10*time.Millisecond))
		now = now.Add(250 * time.Millisecond)
	}
	s.react("flutter", now)
	s.react("land", now.Add(time.Millisecond))
	want := []soundRequest{{"pat", 1}, {"bubble", 1}, {"purr", 1}, {"pat", 1}, {"flutter", 1}, {"land", 1}}
	if !slices.Equal(requests, want) {
		t.Fatalf("gesture sequence: %v", requests)
	}
	for _, v := range []int{1, 1, 2, 3} {
		s.selectVolume(v)
		if requests[len(requests)-1] != (soundRequest{"choose", v}) {
			t.Fatal("no preview", v)
		}
	}
	s.selectVolume(0)
	count := len(requests)
	if requests[count-1].wave() != nil {
		t.Fatal("mute did not stop playback")
	}
	s.react("tap", now.Add(time.Minute))
	s.react("welcome", now.Add(time.Minute))
	s.selectVolume(-1)
	s.selectVolume(4)
	if len(requests) != count || s.volume != 0 {
		t.Fatal("unexpected sound while muted")
	}
	for _, original := range []bool{false, true} {
		_, n := petRange(original)
		if actionSound(original, -1) != "" || actionSound(original, n) != "" {
			t.Fatal("invalid menu index")
		}
		for i := range n {
			var out soundRequest
			s := petSound{volume: soundSoft, send: func(r soundRequest) { out = r }}
			s.react(actionSound(original, i), now)
			if out.wave() == nil {
				t.Fatal("missing action cue", original, i)
			}
		}
	}
}

func TestSoundQueue(t *testing.T) {
	// A slow device must not stall the UI or build up a backlog of taps.
	output := make(chan []byte, 1)
	resume := make(chan struct{})
	q := soundQueue{play: func(wave []byte) {
		output <- wave
		<-resume
	}}
	q.post(soundRequest{"pat", 1})
	select {
	case wave := <-output:
		if !soundPCM(wave) {
			t.Fatal("worker delivered invalid audio")
		}
	case <-time.After(time.Second):
		t.Fatal("worker did not start")
	}
	for range 100 {
		q.post(soundRequest{"bubble", 1})
	}
	q.post(soundRequest{})
	close(resume)
	select {
	case wave := <-output:
		if wave != nil {
			t.Fatal("stale gesture played after mute")
		}
	case <-time.After(time.Second):
		t.Fatal("mute did not supersede queued sounds")
	}
}
