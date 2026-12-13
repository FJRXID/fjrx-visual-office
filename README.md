# FJRX Visual Office — 3D Lo-Fi Night Attic for Google Antigravity

> **Built natively for [Google Antigravity](https://antigravity.google) IDE / CLI** — turn your live Antigravity conversations, Custom Agents, and Plugin subagents into animated 3D chibi characters working and hanging out in a cozy Lo-Fi Night Attic.

![Platform: Google Antigravity](https://img.shields.io/badge/Built%20for-Google%20Antigravity-4285F4?style=flat-square)
![LLM Tokens: 0](https://img.shields.io/badge/Extra%20LLM%20Tokens-0-2ecc71?style=flat-square)
![Dependencies: Zero](https://img.shields.io/badge/Dependencies-Python%20Stdlib%20%2B%20Three.js-ffbe5c?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-b794f4?style=flat-square)

A lightweight, **0-token, zero-dependency** 3D virtual office visualizer made specifically for **Google Antigravity** (`~/.gemini/antigravity/brain/` and `~/.gemini/config/`). Powered by **Blender Cycles-baked GLBs + vanilla Three.js + Python stdlib** — no `npm install`, no Docker, no database, and **0 extra LLM tokens**.

![FJRX Visual Office Preview](docs/preview.png)

## Built Specifically for Google Antigravity

- **Reads Antigravity's native logs (`transcript.jsonl`):** Watches only the last 48 KB of `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` — zero adapters, zero API keys, and **0 extra tokens**.
- **Auto-discovers your Antigravity Agents & Plugins:** Automatically scans `~/.gemini/config/plugins/*/agents/*.md`, `~/.gemini/config/agents/*.md`, and `<workspace>/.agents/` so every new agent you install spawns onto an open desk automatically.
- **Tracks real Antigravity tools & context tokens:** Translates live tool calls (`edit_file`, `write_file`, `run_command`, `call_mcp_tool`, `read_file`, `invoke_subagent`) into animations and displays each conversation's live token usage bar.

## Features

- **Cinematic Lo-Fi Night Attic (Cycles Baked, ~3 MB total):** Warm timber rafters, crescent-moon skylight, twinkling fairy lights, 10 work desks, plus a cozy break room with **2 retro arcade cabinets**, a **ping-pong table**, an **espresso coffee bar**, and a **nap sofa & beanbag**.
- **Living Idle Lounge AI:**
  - When **idle**, agents walk along the aisles to random free lounge spots — **playing arcade cabinets**, **playing ping-pong** (with a live bouncing ball!), **grabbing espresso**, **browsing bookshelves**, or **napping on the sofa (`Zzz`)**.
  - When **working** or **waiting for input**, they briskly walk back to their own desk, sit down, and type / render (with spinning status ring) / wave for attention.
- **Built-in Demo Mode:** Click **Mode: Live / Demo Animasi** (or visit `/?demo=1`) to preview all work & lounge animations immediately, even without active Antigravity chats.

---

## Quick Start

**Requirements:** **Google Antigravity** + **Python 3.10+** + any modern browser. Nothing else to install!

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

To customize your studio name (updates **both** the top-left HUD badge and the glowing **3D wooden wall sign** inside the attic!), desk roles, sweater colors, accessories (`glasses`, `beanie`, `headphones`, `beret`, `cap`), or pin specific conversation IDs without committing private IDs to git, copy `roster.json` to **`roster.local.json`** (automatically git-ignored!) and edit it freely:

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
