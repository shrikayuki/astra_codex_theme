package main

import (
	_ "embed"
	"encoding/base64"
	"net/url"
	"strings"
)

// Generated locally by tools/wallpaper.cjs, from the same original as the
// launcher. Nothing in the style is interpolated from an app or user input.
//
//go:embed moonrise.webp
var art []byte

//go:embed preview.jpg
var previewJPEG []byte

//go:embed moonrise.css
var template string

var imageURL = "url(\"data:image/webp;base64," + base64.StdEncoding.EncodeToString(art) + "\")"

// The main app page is local. A web preview, browser, pet, floating panel or
// unrelated URL must not be styled. A SPA route change doesn't require new CSS.
func mainPage(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "app" || u.User != nil || (u.Host != "-" && u.Host != "codex") ||
		(u.EscapedPath() != "/index.html" && u.EscapedPath() != "/") {
		return false
	}
	q, err := url.ParseQuery(u.RawQuery)
	if err != nil {
		return false
	}
	if q.Has("initialRoute") {
		route := q.Get("initialRoute")
		return route == "/" || route == "/new" || strings.HasPrefix(route, "/thread/") || strings.HasPrefix(route, "/local/")
	}
	return true
}

func cssFor(level string) string {
	var opacity, home string
	styles := template
	if base, plain := strings.CutPrefix(level, "plain-"); plain {
		level = base
		styles, _, _ = strings.Cut(template, "/* QX_ORBIT */")
	}
	switch level {
	case "light":
		opacity, home = ".77", ".55"
	case "standard":
		opacity, home = ".48", ".13"
	case "bright":
		opacity, home = ".28", ".02"
	default:
		return ""
	}
	return strings.NewReplacer("__SHADE__", opacity, "__HOME__", home, "__ART__", imageURL).Replace(styles)
}
