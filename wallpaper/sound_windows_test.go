package main

import (
	"image"
	"slices"
	"testing"
	"time"
)

// Exercise menu and pointer handling without a sound card or a visible window.
func TestSoundControls(t *testing.T) {
	t.Setenv("AppData", t.TempDir())
	p := uiPanel{pet: &petWindow{}, prefs: loadPreferences()}
	var events []soundRequest
	s := &p.pet.sound
	s.volume = p.prefs.Sound
	s.send = func(r soundRequest) { events = append(events, r) }
	p.pet.player.reset(false)
	p.pet.setOriginal(true)
	p.pet.setOriginal(false)
	for range 100 {
		p.pet.player.advance(10 * time.Second)
	}
	if len(events) != 0 {
		t.Fatal("startup or idle playback was audible")
	}
	p.pet.pressed = true
	p.pet.moveTo(image.Pt(1, 2))
	p.pet.drop(true)
	p.pet.pressed = true
	p.pet.moveTo(image.Pt(4, 0))
	p.pet.moveTo(image.Pt(10, 3))
	p.pet.drop(true)
	p.pet.pressed = true
	p.pet.release() // lost capture is not a gesture
	if !slices.Equal(events, []soundRequest{{"pat", 1}, {"flutter", 1}, {"land", 1}}) {
		t.Fatal("incorrect touch/drag events", events)
	}
	events = nil
	for _, choice := range []uintptr{22, 24, 24, 102, 23, 109, 153, 41, 42, 43, 40} {
		clear(s.last[:]) // simulate time spent in the menu
		p.menuChoice(choice)
	}
	want := []soundRequest{{"welcome", 1}, {"choose", 1}, {"flutter", 1}, {"choose", 1}, {"bubble", 1}, {"stardust", 1}, {"choose", 1}, {"choose", 2}, {"choose", 3}, {"choose", 0}}
	if !slices.Equal(events, want) {
		t.Fatalf("menu sounds: %v", events)
	}
	p.menuChoice(22)
	p.menuChoice(100)
	if len(events) != len(want) || loadPreferences().Sound != 0 {
		t.Fatal("mute was not preserved")
	}
}
