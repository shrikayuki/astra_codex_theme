package main

import (
	"runtime"
	"unsafe"
)

var (
	playSoundW    = uiSystem("winmm.dll").NewProc("PlaySoundW")
	desktopSounds = soundQueue{play: playWave}
	activeWave    *runtime.Pinner
)

// desktopSounds serializes every PlaySoundW call for this process. Windows
// can read the wave after SND_ASYNC returns, so keep the buffer pinned until
// PlaySoundW successfully replaces or stops it. A failed call must not free
// a previous buffer that the device may still be reading.
func playWave(wave []byte) {
	if playSoundW.Find() != nil {
		return
	}
	var next *runtime.Pinner
	var data *byte
	var flags uintptr
	if len(wave) != 0 {
		data = &wave[0]
		next = new(runtime.Pinner)
		next.Pin(data)
		flags = 1 | 2 | 4 // SND_ASYNC | SND_NODEFAULT | SND_MEMORY
	}
	// A nil pointer and zero flags silence only our process's PlaySound.
	if ok, _, _ := playSoundW.Call(uintptr(unsafe.Pointer(data)), 0, flags); ok != 0 {
		next, activeWave = activeWave, next
	}
	if next != nil {
		next.Unpin()
	}
}
