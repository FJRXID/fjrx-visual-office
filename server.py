#!/usr/bin/env python3
"""Zero-dependency local status & agent auto-discovery server for FJRX Studio 3D Loft v2.

Watches local Antigravity `transcript.jsonl` logs (tail-only, 0 LLM tokens) and
auto-discovers installed agents from plugins and standalone Custom Agents folders.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import re
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = ROOT_DIR / "public"
LIB_DIR = ROOT_DIR / "lib"
ROSTER_PATH = ROOT_DIR / "roster.json"
LOCAL_ROSTER_PATH = ROOT_DIR / "roster.local.json"
DEFAULT_BRAIN_DIR = Path.home() / ".gemini" / "antigravity" / "brain"
DEFAULT_CONFIG_DIR = Path.home() / ".gemini" / "config"

TAIL_BYTES = 48 * 1024

TOOL_ACTIVITIES = {
    "edit_file": ("coding", "Mengedit file"),
    "write_file": ("coding", "Menulis file"),
    "run_command": ("rendering", "Menjalankan perintah"),
    "call_mcp_tool": ("rendering", "Memakai Blender / MCP"),
    "read_file": ("reading", "Membaca file"),
    "search_web": ("reading", "Riset di web"),
    "invoke_subagent": ("working", "Koordinasi tim"),
    "send_message": ("working", "Koordinasi agent"),
    "manage_task": ("rendering", "Memantau proses"),
}

AUTO_PALETTE = [
    ("#b794f4", "#7b5eb5", "#352014", "cap"),
    ("#f6ad55", "#c97a2b", "#4a2815", "glasses"),
    ("#63b3ed", "#3c7db3", "#24160f", "beanie"),
    ("#f687b3", "#c45684", "#3d1e12", "headphones"),
    ("#68d391", "#3e9663", "#2b1a10", "beret"),
    ("#fc8181", "#c24e52", "#3a2114", "cap"),
]


def parse_iso_ts(value: str | None) -> float | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except ValueError:
        return None


def pretty_agent_name(slug: str) -> str:
    return " ".join(part.capitalize() for part in re.split(r"[-_]+", slug.strip()) if part)


def parse_agent_md(path: Path) -> tuple[str, str] | None:
    try:
        text = path.read_text(encoding="utf-8", errors="replace")[:2048]
    except OSError:
        return None
    name = path.stem
    subtitle = "Custom Agent"
    m = re.match(r"^---\s*\n(.*?)\n---", text, re.DOTALL)
    if m:
        fm = m.group(1)
        nm = re.search(r"^name:\s*(.+)$", fm, re.MULTILINE)
        if nm:
            name = nm.group(1).strip().strip("\"'")
        dm = re.search(r"^description:\s*>?-?\s*\n?\s*(.+)$", fm, re.MULTILINE)
        if dm:
            subtitle = dm.group(1).strip().strip("\"'")[:38]
    return name, subtitle


def discover_installed_agents(config_dir: Path, workspace_dir: Path | None = None) -> list[dict[str, Any]]:
    """Discover agents from global plugins, standalone Custom Agents, and workspace .agents."""
    roots: list[Path] = []
    if config_dir.exists():
        roots.append(config_dir / "agents")
        plugins_dir = config_dir / "plugins"
        if plugins_dir.exists():
            try:
                for p in sorted(plugins_dir.iterdir()):
                    if p.is_dir():
                        roots.append(p / "agents")
            except OSError:
                pass
    if workspace_dir:
        roots.append(workspace_dir / ".agents" / "agents")
        wp = workspace_dir / ".agents" / "plugins"
        if wp.exists():
            try:
                for p in sorted(wp.iterdir()):
                    if p.is_dir():
                        roots.append(p / "agents")
            except OSError:
                pass

    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    for folder in roots:
        try:
            if not folder.is_dir():
                continue
            for md in sorted(folder.glob("*.md")):
                parsed = parse_agent_md(md)
                if not parsed:
                    continue
                slug, desc = parsed
                key = slug.lower()
                if key in seen:
                    continue
                seen.add(key)
                h = int(hashlib.md5(key.encode("utf-8")).hexdigest()[:6], 16)
                accent, sweater, hair, acc = AUTO_PALETTE[h % len(AUTO_PALETTE)]
                found.append({
                    "id": key,
                    "name": pretty_agent_name(slug),
                    "subtitle": desc,
                    "accent": accent,
                    "sweater": sweater,
                    "hair": hair,
                    "accessory": acc,
                    "conversationIds": [],
                    "keywords": [key, slug.replace("-", " ").lower()],
                    "source": "discovered",
                })
        except OSError:
            continue
    return found


def read_tail_entries(path: Path, max_bytes: int = TAIL_BYTES) -> list[dict[str, Any]]:
    try:
        size = path.stat().st_size
        with path.open("rb") as fh:
            if size > max_bytes:
                fh.seek(size - max_bytes)
                fh.readline()
            raw = fh.read().decode("utf-8", errors="replace")
    except OSError:
        return []

    entries: list[dict[str, Any]] = []
    for line in raw.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
            if isinstance(obj, dict):
                entries.append(obj)
        except json.JSONDecodeError:
            continue
    return entries


def extract_user_text(raw_content: str) -> str:
    if "<USER_REQUEST>" in raw_content and "</USER_REQUEST>" in raw_content:
        return raw_content.split("<USER_REQUEST>", 1)[1].split("</USER_REQUEST>", 1)[0].strip()
    return raw_content.strip()


def summarize_transcript(
    conv_id: str,
    transcript_path: Path,
    now_ts: float,
    active_sec: int,
    waiting_sec: int,
) -> dict[str, Any] | None:
    entries = read_tail_entries(transcript_path)
    if not entries:
        return None
    try:
        mtime = transcript_path.stat().st_mtime
    except OSError:
        mtime = now_ts

    last = entries[-1]
    last_ts = parse_iso_ts(last.get("created_at")) or mtime
    age_sec = max(0.0, now_ts - last_ts)

    tokens = 0
    last_tool = None
    last_user = ""
    last_ai = ""
    search_blob_parts: list[str] = [conv_id.lower()]

    for e in entries[-25:]:
        etype = e.get("type")
        if etype == "PLANNER_RESPONSE":
            inp = int(e.get("input_tokens") or 0)
            cache = int(e.get("cache_read_tokens") or 0)
            if inp + cache > 0:
                tokens = inp + cache
            tcalls = e.get("tool_calls") or []
            if tcalls:
                last_tool = tcalls[-1].get("name")
                for tc in tcalls:
                    search_blob_parts.append(str(tc.get("name", "")).lower())
                    search_blob_parts.append(str(tc.get("args", "")).lower()[:240])
            resp = e.get("response") or e.get("content") or ""
            if resp:
                last_ai = str(resp).strip().replace("\n", " ")[:140]
                search_blob_parts.append(last_ai.lower())
        elif etype == "USER_INPUT":
            u = extract_user_text(str(e.get("content") or ""))
            if u:
                last_user = u.replace("\n", " ")[:140]
                search_blob_parts.append(last_user.lower())

    last_type = last.get("type")
    last_status = str(last.get("status") or "").upper()
    has_running_tool = last_status == "RUNNING" or (
        last_type == "PLANNER_RESPONSE" and bool(last.get("tool_calls"))
    )

    if age_sec <= active_sec:
        if last_type == "PLANNER_RESPONSE" and not last.get("tool_calls") and (last.get("response") or last.get("content")):
            state, activity, label = "waiting", "waiting", "Menunggu balasanmu"
        elif has_running_tool or last_type in ("USER_INPUT", "GENERIC", "SYSTEM_MESSAGE"):
            state = "working"
            activity, label = TOOL_ACTIVITIES.get(last_tool or "", ("working", "Sedang memproses"))
        else:
            state, activity, label = "working", "thinking", "Sedang berpikir"
    elif age_sec <= waiting_sec:
        if last_type == "PLANNER_RESPONSE" and not last.get("tool_calls"):
            state, activity, label = "waiting", "waiting", "Siap ditinjau"
        else:
            state, activity, label = "idle", "idle", "Santai di lounge"
    else:
        state, activity, label = "idle", "idle", "Idle · Santai"

    return {
        "conversationId": conv_id,
        "state": state,
        "activity": activity,
        "activityLabel": label,
        "lastTool": last_tool,
        "tokens": tokens,
        "ageSeconds": round(age_sec),
        "lastTimestamp": last_ts,
        "snippet": last_user or last_ai or "Menunggu tugas baru",
        "_blob": " ".join(search_blob_parts),
    }


def load_roster(roster_path: Path = ROSTER_PATH) -> dict[str, Any]:
    with roster_path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def match_desk(summary: dict[str, Any], desks: list[dict[str, Any]]) -> str | None:
    cid = summary["conversationId"]
    for d in desks:
        if cid in (d.get("conversationIds") or []):
            return d["id"]
    blob = summary.get("_blob", "")
    best_id, best_score = None, 0
    for d in desks:
        did = d["id"].lower()
        score = 5 if did in blob else 0
        score += sum(1 for kw in (d.get("keywords") or []) if kw.lower() in blob)
        if score > best_score:
            best_score = score
            best_id = d["id"]
    return best_id


def collect_office_status(
    brain_dir: Path = DEFAULT_BRAIN_DIR,
    roster_path: Path = ROSTER_PATH,
    config_dir: Path = DEFAULT_CONFIG_DIR,
    workspace_dir: Path | None = None,
    now_ts: float | None = None,
) -> dict[str, Any]:
    now = now_ts if now_ts is not None else time.time()
    roster = load_roster(roster_path)
    max_desks = int(roster.get("maxDesks", 10))
    active_sec = int(roster.get("activeThresholdSeconds", 90))
    waiting_sec = int(roster.get("waitingThresholdSeconds", 600))

    # 1. Start with curated roster desks, then auto-append newly discovered installed agents!
    desks_cfg: list[dict[str, Any]] = [dict(d) for d in (roster.get("desks") or [])]
    known_ids = {d["id"].lower() for d in desks_cfg}

    discovered_count = 0
    if roster.get("autoDiscoverAgents", True):
        for ag in discover_installed_agents(config_dir, workspace_dir or ROOT_DIR.parent):
            if ag["id"] not in known_ids and len(desks_cfg) < max_desks:
                desks_cfg.append(ag)
                known_ids.add(ag["id"])
                discovered_count += 1

    # 2. Scan recent Antigravity brain transcripts
    transcripts: list[tuple[float, str, Path]] = []
    try:
        if brain_dir.exists():
            for entry in brain_dir.iterdir():
                try:
                    if not entry.is_dir():
                        continue
                    tpath = entry / ".system_generated" / "logs" / "transcript.jsonl"
                    if tpath.is_file():
                        transcripts.append((tpath.stat().st_mtime, entry.name, tpath))
                except OSError:
                    continue
    except OSError:
        pass

    transcripts.sort(key=lambda x: x[0], reverse=True)
    matched: dict[str, dict[str, Any]] = {}
    unassigned_active: list[dict[str, Any]] = []

    for _, conv_id, tpath in transcripts[:35]:
        s = summarize_transcript(conv_id, tpath, now, active_sec, waiting_sec)
        if not s:
            continue
        desk_id = match_desk(s, desks_cfg)
        if desk_id and desk_id not in matched:
            matched[desk_id] = s
        elif not desk_id and s["state"] != "idle":
            unassigned_active.append(s)

    # 3. Any live unassigned chat/subagent dynamically spawns onto an open desk (up to maxDesks)!
    for idx_u, s in enumerate(unassigned_active):
        if len(desks_cfg) >= max_desks:
            break
        cid_short = s["conversationId"][:6]
        accent, sweater, hair, acc = AUTO_PALETTE[(len(desks_cfg) + idx_u) % len(AUTO_PALETTE)]
        dyn_id = f"session-{cid_short}"
        desks_cfg.append({
            "id": dyn_id,
            "name": f"Agent #{len(desks_cfg) + 1}",
            "subtitle": f"Sesi aktif · {cid_short}",
            "accent": accent,
            "sweater": sweater,
            "hair": hair,
            "accessory": acc,
            "source": "session",
        })
        matched[dyn_id] = s

    desks_out: list[dict[str, Any]] = []
    for desk_idx, d in enumerate(desks_cfg[:max_desks]):
        s = matched.get(d["id"])
        desks_out.append({
            "deskIndex": desk_idx,
            "id": d["id"],
            "name": d["name"],
            "subtitle": d.get("subtitle", ""),
            "accent": d.get("accent", "#ffbe6b"),
            "sweater": d.get("sweater", "#5889b8"),
            "hair": d.get("hair", "#321c11"),
            "accessory": d.get("accessory", "glasses"),
            "source": d.get("source", "roster"),
            "state": s["state"] if s else "idle",
            "activity": s["activity"] if s else "idle",
            "activityLabel": s["activityLabel"] if s else "Santai di lounge",
            "lastTool": s["lastTool"] if s else None,
            "tokens": s["tokens"] if s else 0,
            "ageSeconds": s["ageSeconds"] if s else None,
            "snippet": s["snippet"] if s else "Sedang istirahat di area santai",
            "conversationId": s["conversationId"] if s else None,
        })

    return {
        "studioName": roster.get("studioName", "FJRX STUDIO"),
        "maxDesks": max_desks,
        "timestamp": round(now),
        "brainFound": brain_dir.exists(),
        "discoveredAgents": discovered_count,
        "scannedConversations": len(transcripts),
        "desks": desks_out,
    }


def make_handler(brain_dir: Path, roster_path: Path, config_dir: Path):
    class OfficeHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _send_bytes(self, code: int, body: bytes, content_type: str) -> None:
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:  # noqa: N802
            req_path = self.path.split("?", 1)[0]
            if req_path == "/api/status":
                payload = collect_office_status(
                    brain_dir=brain_dir,
                    roster_path=roster_path,
                    config_dir=config_dir,
                )
                self._send_bytes(200, json.dumps(payload).encode("utf-8"), "application/json; charset=utf-8")
                return

            if req_path == "/":
                target = PUBLIC_DIR / "index.html"
            elif req_path.startswith("/lib/"):
                rel = req_path[len("/lib/"):]
                target = (LIB_DIR / rel).resolve()
                if not str(target).startswith(str(LIB_DIR.resolve())):
                    self._send_bytes(403, b"Forbidden", "text/plain")
                    return
            else:
                rel = req_path.lstrip("/")
                target = (PUBLIC_DIR / rel).resolve()
                if not str(target).startswith(str(PUBLIC_DIR.resolve())):
                    self._send_bytes(403, b"Forbidden", "text/plain")
                    return

            if not target.is_file():
                self._send_bytes(404, b"Not Found", "text/plain")
                return

            ctype, _ = mimetypes.guess_type(str(target))
            if target.suffix == ".js":
                ctype = "application/javascript; charset=utf-8"
            elif target.suffix == ".glb":
                ctype = "model/gltf-binary"
            elif not ctype:
                ctype = "application/octet-stream"
            self._send_bytes(200, target.read_bytes(), ctype)

    return OfficeHandler


def run_self_check() -> None:
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        brain = root / "brain"
        cfg = root / "config"
        # Simulate a newly installed custom agent file + an active unassigned session!
        (cfg / "plugins" / "demo" / "agents").mkdir(parents=True)
        (cfg / "plugins" / "demo" / "agents" / "tukang-edit-lehti.md").write_text(
            "---\nname: tukang-edit-lehti\ndescription: Editor Shorts LEHTI\n---\n",
            encoding="utf-8",
        )
        now = 1_760_000_000.0
        iso_now = datetime.fromtimestamp(now - 4, tz=timezone.utc).isoformat()
        log1 = brain / "conv-lehti" / ".system_generated" / "logs"
        log1.mkdir(parents=True)
        (log1 / "transcript.jsonl").write_text(
            json.dumps({"type": "USER_INPUT", "created_at": iso_now, "content": "<USER_REQUEST>Panggil tukang-edit-lehti</USER_REQUEST>"})
            + "\n"
            + json.dumps({"type": "PLANNER_RESPONSE", "created_at": iso_now, "input_tokens": 5000, "cache_read_tokens": 12000, "tool_calls": [{"name": "edit_file"}]}),
            encoding="utf-8",
        )
        res = collect_office_status(brain_dir=brain, roster_path=ROSTER_PATH, config_dir=cfg, workspace_dir=root, now_ts=now)
        ids = [d["id"] for d in res["desks"]]
        assert "tukang-edit-lehti" in ids, f"Expected auto-discovered agent in {ids}"
        lehti = next(d for d in res["desks"] if d["id"] == "tukang-edit-lehti")
        assert lehti["state"] == "working" and lehti["tokens"] == 17000
        print(f"SELF_CHECK_OK total_agents={len(ids)} auto_discovered=tukang-edit-lehti state=working")


def main() -> None:
    parser = argparse.ArgumentParser(description="FJRX Studio 3D Loft v2 local server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3333)
    parser.add_argument("--brain-dir", type=Path, default=DEFAULT_BRAIN_DIR)
    parser.add_argument("--config-dir", type=Path, default=DEFAULT_CONFIG_DIR)
    parser.add_argument("--self-check", action="store_true")
    args = parser.parse_args()

    if args.self_check:
        run_self_check()
        return

    active_roster = LOCAL_ROSTER_PATH if LOCAL_ROSTER_PATH.is_file() else ROSTER_PATH
    server = ThreadingHTTPServer((args.host, args.port), make_handler(args.brain_dir, active_roster, args.config_dir))
    print(f"FJRX Visual Office running at http://{args.host}:{args.port}")
    print(f"Roster config: {active_roster.name}")
    print(f"Watching Antigravity logs: {args.brain_dir}")
    print(f"Auto-discovering agents in: {args.config_dir}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
