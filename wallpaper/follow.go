package main

import (
	"bytes"
	"errors"
	"image"
	"image/draw"
	"strings"

	"golang.org/x/image/webp"
)

// Recognize the desktop client, never the CLI console, a browser tab or the
// standalone ChatGPT package. Some OpenAI.Codex builds use ChatGPT.exe.
func codexWindow(path, family, class string) bool {
	if class != "Chrome_WidgetWin_1" && class != "Chrome_WidgetWin_0" {
		return false
	}
	name := path[strings.LastIndexAny(path, "\\/")+1:]
	if family != "" && !strings.EqualFold(family, codexFamily) {
		return false
	}
	if strings.EqualFold(name, "Codex.exe") {
		return true
	}
	if !strings.EqualFold(name, "ChatGPT.exe") {
		return false
	}
	if strings.EqualFold(family, codexFamily) {
		return true
	}
	lower := strings.ToLower(strings.ReplaceAll(path, "/", "\\"))
	return strings.Contains(lower, `\windowsapps\openai.codex_`) && strings.HasSuffix(lower, `__2p2nqsd0c76g0\app\chatgpt.exe`)
}

const codexFamily = "OpenAI.Codex_2p2nqsd0c76g0"

type box struct{ x, y, w, h int }

func usable(client box, dpi int) bool {
	return dpi >= 72 && dpi <= 768 && client.w >= 360*dpi/96 && client.h >= 280*dpi/96 &&
		client.w <= 16384 && client.h <= 16384 && client.w*client.h <= 36000000 &&
		client.x >= -1<<31 && client.y >= -1<<31 && client.x <= (1<<31-1)-client.w && client.y <= (1<<31-1)-client.h
}

func strength(level int) byte {
	switch level {
	case 0:
		return 82
	case 1:
		return 134
	case 2:
		return 181
	}
	return 0
}

type pixels struct {
	w, h int
	data []byte // premultiplied BGRA
}

func decodeSky(raw []byte) (pixels, error) {
	cfg, err := webp.DecodeConfig(bytes.NewReader(raw))
	if err != nil || cfg.Width != 1672 || cfg.Height != 941 {
		return pixels{}, errors.New("壁纸尺寸异常")
	}
	src, err := webp.Decode(bytes.NewReader(raw))
	if err != nil {
		return pixels{}, err
	}
	rgba := image.NewRGBA(src.Bounds())
	draw.Draw(rgba, rgba.Bounds(), src, image.Point{}, draw.Src)
	for i := 0; i < len(rgba.Pix); i += 4 {
		rgba.Pix[i], rgba.Pix[i+2] = rgba.Pix[i+2], rgba.Pix[i]
	}
	return pixels{cfg.Width, cfg.Height, rgba.Pix}, nil
}

type sample struct{ a, b, t int }

func axis(i, target, source, stride int) sample {
	u := min(max((2*i+1)*source*128/target-128, 0), (source-1)*256)
	return sample{u / 256 * stride, min(u/256+1, source-1) * stride, u % 256}
}

// The moon stays anchored on the right. At extreme aspect ratios, extend
// the empty side of the sky. Do not crop the horns to fill a wide monitor.
func skyX(x, w, h int, src pixels) sample {
	scaled := max(1, h*src.w/src.h)
	if scaled >= w {
		offset := min(scaled-w, max(0, scaled*77/100-w*84/100))
		return axis(x+offset, scaled, src.w, 4)
	}
	// Expand only the star field left of the character, preserving the moon.
	right := scaled * 53 / 100
	if x >= w-right {
		return axis(scaled-w+x, scaled, src.w, 4)
	}
	return axis(x, w-right, src.w*(scaled-right)/scaled, 4)
}
func ramp(i, a, b int) int {
	u := min(256, max(0, 256*(i-a)/max(1, b-a)))
	return u * u * (768 - 2*u) / 65536
}

// The chat column has a low opacity ceiling. Fine text and composer controls
// stay readable. The mask is geometric: no screen capture or UI inspection.
func renderSky(src pixels, w, h, dpi int, dst []byte) {
	if dpi < 72 || dpi > 768 {
		dpi = 96
	}
	// On a small window the conversation reaches farther into the portrait.
	// Lower its opacity ceiling and soften the hair behind right-aligned prompts.
	right := 93 + 110*ramp(w*96/dpi, 690, 1280)/256
	xs := make([]sample, w)
	mask := make([]int, w)
	composer := make([]int, w)
	for x := range w {
		xs[x] = skyX(x, w, h, src)
		mask[x] = 52 + right*ramp(x, w*70/100, w*90/100)/256
		composer[x] = ramp(x, w*14/100, w*25/100) * (256 - ramp(x, w*83/100, w*96/100)) / 256
		if x < w/5 {
			mask[x] = 25 + 27*ramp(x, 0, w/5)/256
		}
	}
	for y := range h {
		v := axis(y, h, src.h, 4*src.w)
		top := 68 + 188*ramp(y, h*5/100, h*24/100)/256
		bottom := ramp(y, h*71/100, h*88/100)
		rim := ramp(y, h*92/100, h)
		for x, u := range xs {
			d := (y*w + x) * 4
			mix := mask[x] * top / 256
			// Protect the typing area. Bring out the planet at the bottom edge.
			weight := composer[x]
			mix -= mix * bottom * weight / (256 * 256 * 2)
			mix += min(255-mix, 49) * rim * weight / (256 * 256)
			for c := range 3 {
				a := int(src.data[v.a+u.a+c])*(256-u.t) + int(src.data[v.a+u.b+c])*u.t
				b := int(src.data[v.b+u.a+c])*(256-u.t) + int(src.data[v.b+u.b+c])*u.t
				dst[d+c] = byte(((a*(256-v.t) + b*v.t + 32768) >> 16) * mix / 255)
			}
			dst[d+3] = byte(mix)
		}
	}
}
