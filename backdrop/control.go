package main

import (
	"bufio"
	"io"
	"strings"
)

type mode uint32

const (
	off mode = iota
	light
	standard
	bright
	quit
)

// The opacity is independent of the PNG's own per-pixel alpha.
func (m mode) alpha() byte {
	switch m {
	case light:
		return 28 // 11%
	case standard:
		return 51 // 20%
	case bright:
		return 82 // 32%
	}
	return 0
}

// All control is through the parent pipe. Never interpret filenames or run
// commands. A disconnected pipe, invalid stream or overlong line ends the app.
func commands(r io.Reader, send func(mode)) {
	state := off
	scanner := bufio.NewScanner(r)
	scanner.Buffer(make([]byte, 256), 256)
	for scanner.Scan() {
		before := state
		switch strings.ToLower(strings.TrimSpace(scanner.Text())) {
		case "off":
			state = off
		case "light":
			state = light
		case "dark", "standard":
			state = standard
		case "bright":
			state = bright
		case "switch":
			state = (state + 1) % quit
		case "quit":
			send(quit)
			return
		}
		if state != before {
			send(state)
		}
	}
	send(quit)
}

func isCodex(path string) bool {
	base := path[strings.LastIndexAny(path, `\/`)+1:]
	return strings.EqualFold(base, "Codex.exe")
}

func isMainClass(class string) bool {
	return class == "Chrome_WidgetWin_1"
}

type box struct {
	x, y, w, h int
}

// Physical pixels in the client's own coordinate system. Leave the left
// navigation, toolbar and message composer clear, including in split view.
// Negative origins are valid when another display is left/above the primary.
func placement(client box, dpi, artW, artH int) (box, bool) {
	if dpi < 72 || dpi > 768 || artW < 1 || artH < 1 || artW > maxArtWidth || artH > maxArtHeight {
		return box{}, false
	}
	if client.w < 520*dpi/96 || client.h < 410*dpi/96 || client.w > 131072 || client.h > 131072 ||
		client.x < -1<<31 || client.y < -1<<31 || client.x > (1<<31-1)-client.w || client.y > (1<<31-1)-client.h {
		return box{}, false
	}
	right := min(client.w/30, 54*dpi/96)
	bottom := min(client.h/5, 168*dpi/96)
	available := min(client.h*65/100, client.h-bottom-80*dpi/96)
	width := min(client.w*31/100, available*artW/artH, 452*dpi/96, artW)
	height := width * artH / artW
	if width < 64 || height < 64 {
		return box{}, false
	}
	return box{
		x: client.x + client.w - width - right, y: client.y + client.h - height - bottom,
		w: width, h: height,
	}, true
}
