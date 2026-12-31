package main

import (
	"embed"
	"encoding/json"
	"errors"
	"image"
	"math/rand/v2"
	"strconv"
	"time"

	"golang.org/x/image/draw"
	"golang.org/x/image/webp"
)

// The atlas files are the same compact WebPs used by the offline gallery.
// Only the active clip is decoded. The executable never extracts these files.
//
//go:embed assets/pet
var petMedia embed.FS

const (
	petMoves     = 54
	petPortraits = 9
	petWidth     = 192
	petHeight    = 208
)

type petClip struct {
	Name     string
	Duration int // milliseconds per loop
	Width    int
	Samples  [][3]int // frame, x and y in hundredths of one logical pixel
}

var petClips, petCatalogErr = petCatalog()

func petCatalog() ([]petClip, error) {
	b, err := petMedia.ReadFile("assets/pet/index.json")
	if err != nil {
		return nil, err
	}
	var clips []petClip
	bad := errors.New("桌宠动作数据无效")
	if json.Unmarshal(b, &clips) != nil || len(clips) != petMoves+petPortraits {
		return nil, bad
	}
	for i, c := range clips {
		if c.Name == "" || c.Duration < 500 || c.Duration > 10000 || c.Width < 1 || c.Width > petWidth || len(c.Samples) == 0 {
			return nil, bad
		}
		for _, s := range c.Samples {
			if s[0] < 0 || s[0] > 3 || (i >= petMoves && s[0] != 0) || s[1] < 0 || s[1] >= 100*petWidth || s[2] < 0 || s[2] >= 100*petHeight {
				return nil, bad
			}
		}
	}
	return clips, nil
}

func petRange(original bool) (int, int) {
	if original {
		return petMoves, petPortraits
	}
	return 0, petMoves
}

func petNames(original bool) []string {
	if petCatalogErr != nil {
		return nil
	}
	start, count := petRange(original)
	out := make([]string, count)
	for i := range out {
		out[i] = petClips[start+i].Name
	}
	return out
}

func (c petClip) period() time.Duration { return time.Duration(c.Duration) * time.Millisecond }

func (c petClip) sample(elapsed time.Duration, width int) (int, image.Point) {
	t := elapsed % c.period()
	s := c.Samples[int(t)*len(c.Samples)/int(c.period())]
	return s[0], image.Pt((s[1]*width+9600)/19200, (s[2]*width+9600)/19200)
}

// A tap or menu selection borrows a complete cycle, then resumes the exact
// point in the idle sequence. Nothing consumes idle time while hidden.
type petPlayer struct {
	original, paused   bool
	idle, guest        int
	elapsed, guestTime time.Duration
	bag                []int
}

func (s *petPlayer) reset(original bool) {
	start, count := petRange(original)
	first := 36 // 星尾轻摇
	if original {
		first = 0
	}
	*s = petPlayer{original: original, paused: s.paused, idle: start + first, guest: -1}
	for _, id := range rand.Perm(count) {
		if id != first {
			s.bag = append(s.bag, start+id)
		}
	}
}

func (s *petPlayer) current() (int, time.Duration) {
	if s.guest >= 0 {
		return s.guest, s.guestTime
	}
	return s.idle, s.elapsed
}

func (s *petPlayer) play(index int) {
	start, count := petRange(s.original)
	if index >= 0 && index < count {
		s.guest, s.guestTime = start+index, 0
	}
}

func (s *petPlayer) advance(dt time.Duration) {
	if s.paused || dt <= 0 {
		return
	}
	if s.guest >= 0 {
		s.guestTime += dt
		if s.guestTime >= petClips[s.guest].period() {
			s.guest = -1
		}
		return
	}
	s.elapsed += dt
	period := petClips[s.idle].period()
	if s.elapsed < period*((6*time.Second+period-1)/period) {
		return
	}
	if len(s.bag) == 0 {
		start, count := petRange(s.original)
		s.bag = rand.Perm(count)
		for i := range s.bag {
			s.bag[i] += start
		}
		if s.bag[0] == s.idle {
			j := 1 + rand.IntN(count-1)
			s.bag[0], s.bag[j] = s.bag[j], s.bag[0]
		}
	}
	s.idle, s.elapsed, s.bag = s.bag[0], 0, s.bag[1:]
}

func petLayout(work image.Rectangle, dpi, percent int, previous image.Rectangle) image.Rectangle {
	dpi = min(768, max(72, dpi))
	width := min(864, (petWidth*min(200, max(75, percent))*dpi+4800)/9600, work.Dx(), work.Dy()*12/13)
	if width <= 0 {
		return image.Rectangle{}
	}
	height := (width*13 + 6) / 12
	x, y := work.Min.X+24*dpi/96, work.Max.Y-height-60*dpi/96
	if !previous.Empty() {
		x, y = previous.Min.X+(previous.Dx()-width)/2, previous.Max.Y-height
	}
	x = min(work.Max.X-width, max(work.Min.X, x))
	y = min(work.Max.Y-height, max(work.Min.Y, y))
	return image.Rect(x, y, x+width, y+height)
}

type petKey struct{ index, width int }

type petSheet struct {
	key    petKey
	w, h   int
	frames [][]byte // top-down, premultiplied BGRA
	err    error
}

func petDecode(key petKey) petSheet {
	a := petSheet{key: key}
	f, err := petMedia.Open("assets/pet/" + strconv.Itoa(key.index) + ".webp")
	if err != nil {
		a.err = err
		return a
	}
	defer f.Close()
	img, err := webp.Decode(f)
	if err != nil {
		a.err = err
		return a
	}
	srcW, srcH, count := 432, 468, 4
	if key.index >= petMoves {
		srcW, srcH, count = 540, 720, 1
	}
	if img.Bounds().Dx()*img.Bounds().Dy() != count*srcW*srcH ||
		img.Bounds().Dx() != srcW*min(count, 2) || key.width < 1 || key.width > 864 {
		a.err = errors.New("桌宠立绘尺寸无效")
		return a
	}
	a.w = (petClips[key.index].Width*key.width + petWidth/2) / petWidth
	a.h = (a.w*srcH + srcW/2) / srcW
	for n := 0; n < count; n++ {
		r := image.Rect(0, 0, srcW, srcH).Add(image.Pt(n%2*srcW, n/2*srcH))
		frame := image.NewRGBA(image.Rect(0, 0, a.w, a.h))
		draw.BiLinear.Scale(frame, frame.Bounds(), img, r, draw.Src, nil)
		for i := 0; i < len(frame.Pix); i += 4 {
			px := frame.Pix[i : i+4]
			// Zero alpha is hit-test transparent in a Win32 layered window.
			if px[3] < 12 {
				clear(px)
			} else {
				px[0], px[2] = px[2], px[0]
			}
		}
		a.frames = append(a.frames, frame.Pix)
	}
	return a
}
