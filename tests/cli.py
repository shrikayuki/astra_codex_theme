#!/usr/bin/env python3
"""Verify published files with the real Codex TUI (Linux, Python 3.11+, pexpect).

Run python3 tests/cli.py after npm run build. The CLI gets a temporary HOME,
an untrusted folder, no API keys and an intentionally unavailable local model
provider. Never type chat text or run a task. Stop on unexpected CLI screens.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import tempfile
import time
import tomllib
from zipfile import ZipFile

import pexpect


ROOT = Path(__file__).resolve().parents[1]
PETS = ["qunxing-" + key for key in ("momo", "sweet", "dream", "orbit", "star", "hug", "art")]
THEMES = ["qunxing-" + key for key in ("aurora", "lunar", "nebula", "rose")]
CONTROL = re.compile(r"\x1b\[[0-9;:?<>=!]*[ -/]*[@-~]|\x1b\].*?(?:\x07|\x1b\\)|\x1b_G.*?\x1b\\|\x1b[78M=]")


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def copy_assets(site, config):
    """Only write explicitly named entries, never extract archive paths."""
    assets = {}
    packs = [("Qunxing-Moe.zip", "Qunxing/pet/", PETS), ("Qunxing-Mix.zip", "", ["qunxing-mix"])]
    for archive, prefix, ids in packs:
        with ZipFile(site / archive) as package:
            entries = [k for k in package.namelist() if k.endswith("/pet.json")]
            check(sorted(entries) == sorted(prefix + pet + "/pet.json" for pet in ids), archive)
            for pet in ids:
                path = config / "pets" / pet
                path.mkdir(parents=True)
                for name in ("pet.json", "spritesheet.webp"):
                    data = package.read(prefix + pet + "/" + name)
                    (path / name).write_bytes(data)
                manifest = json.loads((path / "pet.json").read_text(encoding="utf-8-sig"))
                check(manifest["id"] == pet and manifest["spritesheetPath"] == "spritesheet.webp", pet)
                assets[pet] = hashlib.sha256((path / "spritesheet.webp").read_bytes()).hexdigest()
    with ZipFile(site / "Qunxing-CLI.zip") as package:
        themes = config / "themes"
        themes.mkdir()
        for theme in THEMES:
            filename = theme + ".tmTheme"
            (themes / filename).write_bytes(package.read("terminal/themes/" + filename))
    return assets


def configure(home, config):
    # No inherited credentials or daemon sockets. An explicit restricted
    # folder is also checked interactively and again after testing.
    (config / "config.toml").write_text(f"""
check_for_update_on_startup = false
model_provider = "preview"
model = "gpt-5.4"
[analytics]
enabled = false
[feedback]
enabled = false
[model_providers.preview]
name = "Offline TUI test"
base_url = "http://127.0.0.1:1/v1"
wire_api = "responses"
requires_openai_auth = false
[projects.{json.dumps(str(home), ensure_ascii=False)}]
trust_level = "untrusted"
""", encoding="utf-8")
    return {
        "PATH": os.environ["PATH"], "HOME": str(home), "CODEX_HOME": str(config),
        "USER": "qa", "TERM": "xterm-256color", "COLORTERM": "truecolor",
        "LANG": "C.UTF-8", "LC_ALL": "C.UTF-8", "TERM_PROGRAM": "iTerm.app",
        "TERM_PROGRAM_VERSION": "3.6.6", "ITERM_SESSION_ID": "local-ui-test",
    }


class Screen:
    def __init__(self, home, config):
        self.config = config
        self.cli = pexpect.spawn(
            os.environ.get("QUNXING_CODEX", "codex"),
            ["--no-daemon", "--strict-config", "--no-alt-screen"],
            cwd=str(home), env=configure(home, config), dimensions=(50, 150),
            encoding="utf-8", codec_errors="replace", echo=False,
        )
        # Allow each newly drawn TUI overlay to install its keyboard handler.
        self.cli.delaybeforesend = 0.12

    def wait(self, *texts, image=None):
        # Answer the terminal's cursor and colour queries, including when the
        # escape sequence crosses read boundaries. No terminal is required.
        deadline = time.monotonic() + 20
        raw = ""
        while time.monotonic() < deadline:
            try:
                incoming = self.cli.read_nonblocking(65536, timeout=0.2)
            except pexpect.TIMEOUT:
                continue
            except pexpect.EOF:
                break
            tail = raw[-9:]
            raw += incoming
            for token, answer in [
                ("\x1b[6n", "\x1b[1;1R"),
                ("\x1b]11;?", "\x1b]11;rgb:0a0a/1010/2424\x1b\\"),
                ("\x1b]10;?", "\x1b]10;rgb:e9e9/eded/ffff\x1b\\"),
            ]:
                for _ in range((tail + incoming).count(token) - tail.count(token)):
                    self.cli.send(answer)
            plain = " ".join(CONTROL.sub("", raw).split())
            if all(value in plain for value in texts) and (image is None or image in raw):
                return plain
        raise RuntimeError(f"Codex did not reach {texts}. Last screen: {CONTROL.sub('',raw)[-380:]}")

    def start(self):
        screen = self.wait("Folder access", "› 1. Open restricted", "enter continue")
        print(re.search(r"OpenAI Codex \(v[^)]+\)", screen).group(0), "· restricted", flush=True)
        self.cli.send("\r")
        self.wait("Ask Codex to do anything", "gpt-5.4 default", "for shortcuts")

    def themes(self):
        self.cli.send("/theme")
        self.wait("/theme", "choose a syntax highlighting theme")
        self.cli.send("\r")
        self.wait("Select Syntax Theme", "enter select")
        self.cli.send("qunxing")
        self.wait(*(f"{name} (custom)" for name in THEMES))
        print("/theme recognised", ", ".join(THEMES), flush=True)
        self.cli.send("\x1b")
        self.wait("Ask Codex to do anything", "for shortcuts")

    def pet(self, name, digest):
        cache = self.config / "cache/tui-pets/frame-cache" / ("custom-" + name)
        frames = cache / f"sha256-{digest}-192x208-8x9" / "frames"
        first = base64.b64encode(os.fsencode(frames / "frame_000.png")).decode()
        self.cli.send("/pets")
        self.wait("/pets", "choose or hide the terminal pet")
        self.cli.send(" " + name)
        self.wait("/pets " + name)
        self.cli.send("\r")
        self.wait("Ask Codex to do anything", image=";" + first + "\x1b\\")
        cells = sorted(frames.glob("frame_*.png"))
        check(len(cells) == 72, f"{name}: found {len(cells)} cells")
        for path in cells:
            with path.open("rb") as image:
                header = image.read(24)
            check(header[:8] == b"\x89PNG\r\n\x1a\n" and
                  struct.unpack(">II", header[16:24]) == (192, 208), str(path))
        print("/pets", name, "· 72 cells and frame_000 emitted", flush=True)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--site", type=Path, default=ROOT / "dist/site")
    site = args.parse_args().site.resolve()
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cli-test-", dir=cache) as temp:
        home, config = Path(temp) / "home", Path(temp) / "codex"
        home.mkdir()
        config.mkdir()
        assets = copy_assets(site, config)
        screen = Screen(home, config)
        try:
            screen.start()
            screen.themes()
            for pet, digest in assets.items():
                screen.pet(pet, digest)
        finally:
            screen.cli.close(force=True)
        settings = tomllib.loads((config / "config.toml").read_text(encoding="utf-8"))
        check(settings["projects"][str(home)]["trust_level"] == "untrusted", "Trust changed")
        check(settings["model_provider"] == "preview", "Model provider changed")
        check(not (config / "auth.json").exists(), "Unexpected authentication data")
        print("8 pets, 576 cells and 4 terminal themes verified in a temporary profile.")


if __name__ == "__main__":
    main()
