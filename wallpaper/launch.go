package main

// A launch preference is deliberately limited to two named choices. It never
// stores a command, executable path, URL, script, or process identifier.
type launchMode string

const (
	desktopStars launchMode = "stars-desktop"
	loginStars   launchMode = "stars-login"
)

// Normally --follow-codex only starts the passive window companion. A separate
// choice in the panel is required to start Codex on Windows sign-in.
type launchSource int

const (
	settingsOnly launchSource = iota
	fromDesktop
	fromLogin
	oneTime
)

func (s preferences) permits(source launchSource, desktopOwned, startupOwned bool) bool {
	switch source {
	case fromLogin:
		return s.Launch == loginStars && startupOwned
	case fromDesktop:
		return (s.Launch == desktopStars || s.Launch == loginStars) && desktopOwned
	case oneTime:
		// Only reached after a direct, one-session confirmation in the panel.
		return true
	}
	return false
}

// Transitions initiated by the user. If the user already chose ordinary
// automatic companionship, disabling pre-open must leave it in place.
func (s preferences) withLaunch(mode launchMode, hadStartup bool) preferences {
	if mode == loginStars {
		s.AddedFollow = !hadStartup || (s.Launch == loginStars && s.AddedFollow)
	} else {
		s.AddedFollow = false
	}
	if s.Launch == "" && mode != "" {
		// First setup is explicitly for the full UI, wallpaper and pet. Once
		// configured, later openings respect even an intentional mute/hide.
		s.PlainSky, s.Hidden = false, false
		if s.Level == 3 {
			s.Level = 2
		}
	}
	s.Launch = mode
	return validPreferences(s)
}

// No launch or restart is scheduled when a process exits. A new request must
// come from the user's shortcut, an explicit action or an opted-in sign-in.
type launchAction int

const (
	noLaunch launchAction = iota
	showSettings
	openStoreApp
	focusStoreApp
)

func planLaunch(source launchSource, allowed, opening, active bool) launchAction {
	if !allowed || source == settingsOnly {
		if source == fromLogin {
			return noLaunch
		}
		return showSettings
	}
	if opening {
		return noLaunch
	}
	if active {
		if source == fromLogin {
			return noLaunch
		}
		return focusStoreApp
	}
	return openStoreApp
}
