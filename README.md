# FJRX Visual Office — 3D Lo-Fi Night Attic for AI Agents

A lightweight, **0-token, zero-dependency** 3D virtual office visualizer for **Google Antigravity** agents and conversations. Built with **Blender Cycles-baked GLBs + vanilla Three.js + Python stdlib** — no `npm install`, no Docker, no database, and **0 extra LLM tokens**.

![FJRX Visual Office Preview](docs/preview.png)

## Features

- **Cinematic Lo-Fi Night Attic (Cycles Baked, ~3 MB total):** Warm timber rafters, crescent-moon skylight, twinkling fairy lights, 10 work desks, plus a cozy break room with **2 retro arcade cabinets**, a **ping-pong table**, an **espresso coffee bar**, and a **nap sofa & beanbag**.
- **0 LLM Tokens & Featherweight:** Python watches only the last 48 KB of local Antigravity `transcript.jsonl` files (`~/.gemini/antigravity/brain/`) — zero API calls, ~20 MB RAM, smooth 60 fps in any browser.
- **Auto-Discovers Your Agents (No Setup Required):** Automatically detects agents from your installed plugins (`~/.gemini/config/plugins/*/agents/*.md`), standalone Custom Agents (`~/.gemini/config/agents/*.md`), and live active sessions, spawning cute articulated chibi characters onto open desks (up to 10 agents).
- **Living Idle Lounge AI:**
  - When **idle**, agents walk along the aisles to random free lounge spots — **playing arcade cabinets**, **playing ping-pong** (with a live bouncing ball!), **grabbing espresso**, **browsing bookshelves**, or **napping on the sofa (`Zzz`)**.
  - When **working** or **waiting for input**, they briskly walk back to their own desk, sit down, and type / render (with spinning status ring) / wave for attention.
- **Live Context Token Meter:** Click any character or bottom roster chip to inspect their current tool, last task snippet, and context token fullness.
- **Built-in Demo Mode:** Click **Mode: Live / Demo Animasi** (or visit `/?demo=1`) to preview all work & lounge animations immediately.

---

## Quick Start

**Requirements:** Python 3.10+ and any modern browser. Nothing else to install!

### Windows
Double-click **`START_OFFICE.bat`** — it starts the local server and opens `http://127.0.0.1:3333`.

### macOS / Linux / Terminal
```bash
git clone https://github.com/FJRXID/fjrx-visual-office.git
cd fjrx-visual-office
python3 server.py
```
Then open **http://127.0.0.1:3333** in your browser.

### Optional CLI Flags
```bash
python3 server.py --port 3333 --brain-dir ~/.gemini/antigravity/brain
python3 server.py --self-check   # Runs built-in unit self-check
```

---

## Customizing Your Studio (`roster.json`)

You do **not** need any special plugin to use FJRX Visual Office — any active Antigravity conversation or agent works automatically.

To customize desk names, sweater colors, accessories (`glasses`, `beanie`, `headphones`, `beret`, `cap`), or pin specific conversation IDs without committing private IDs to git, copy `roster.json` to **`roster.local.json`** (automatically git-ignored!) and edit it freely:

```bash
cp roster.json roster.local.json
```

`server.py` automatically loads `roster.local.json` if it exists, falling back to `roster.json`.

---

## Project Structure

```text
fjrx-visual-office/
├── server.py                  # Zero-dependency Python status & auto-discovery server
├── roster.json                # Public default desk/role template
├── START_OFFICE.bat           # Windows 1-click launcher
├── lib/                       # Bundled offline Three.js r160 + GLTFLoader (MIT)
├── public/
│   ├── index.html             # Lo-Fi HUD overlay & inspector drawer
│   ├── office.js              # Three.js scene, spawner, aisle pathfinding & idle AI
│   └── assets/                # Cycles-baked GLBs (~3.0 MB total)
│       ├── loft_room_baked.glb
│       ├── loft_desks_baked.glb
│       ├── loft_dynamic.glb
│       └── char_template.glb
├── blender/
│   └── fjrx_loft_v2.blend     # Editable Blender 5.3 master scene
└── docs/
    └── preview.png
```

---

## License

MIT License — see [LICENSE](LICENSE). Includes Three.js (MIT) in `lib/` for 100% offline usage.
