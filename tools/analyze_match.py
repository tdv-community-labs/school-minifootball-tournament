#!/usr/bin/env python3
"""
TDV BTL Minifutbol — Full Sofascore 5v5 Video Analytics Pipeline
================================================================
Extracts Sofascore-grade match analytics from a YouTube URL or local MP4 video:
  - Full Match Stats (xG, Possession, Shots, On Target, Saves, Big Chances, Corners, Fouls, Cards, Passes)
  - Shotmap (pitchX/Y, goalX/Y, xG, xGOT, outcome, situation, shotType, minute)
  - Play-by-Play Commentary Timeline (goals, saves, shots, yellow/red cards, subs)
  - Attack Momentum Graph (minute-by-minute pressure curve)
  - 5v5 Lineups & Sofascore Player Ratings (1.0 - 10.0) + MVP
  - Optional future Heatmap (--with-heatmap via YOLO11 + ByteTrack + OpenCV Homography)

Supported Multimodal Providers:
  1. Gemini (--provider gemini, default model: gemini-2.5-flash)
  2. DeepSeek (--provider deepseek, default model: deepseek-v4.1-flash-1214)

Usage:
  pip install -r tools/requirements.txt

  # With Gemini API Key:
  $env:GEMINI_API_KEY="YOUR_KEY"
  python tools/analyze_match.py --match-id m_22_17 --youtube "https://www.youtube.com/watch?v=m20xtzRdges" --team-a 10F --team-b 11A --score-a 5 --score-b 4

  # With DeepSeek V4.1 Flash 1214:
  $env:DEEPSEEK_API_KEY="YOUR_KEY"
  python tools/analyze_match.py --provider deepseek --match-id m_22_17 --video ./match.mp4 --team-a 10F --team-b 11A --score-a 5 --score-b 4

  # Optional future ByteTrack heatmap pass:
  python tools/analyze_match.py ... --with-heatmap
"""

import argparse
import base64
import json
import os
from typing import Dict, Optional, Tuple
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import requests


# ─────────────────────────────────────────────────────────────────────────────
# 1. VIDEO DOWNLOAD & TIMESTAMPED STORYBOARD EXTRACTION (6x TOKEN SAVINGS)
# ─────────────────────────────────────────────────────────────────────────────
def download_youtube(url: str, out_dir: str) -> str:
    out_template = os.path.join(out_dir, "match.%(ext)s")
    cmd = [
        sys.executable, "-m", "yt_dlp",
        "-f", "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best",
        "-o", out_template,
        url,
    ]
    print(f"[1/4] Downloading video (480p for fast analysis): {url}")
    subprocess.run(cmd, check=True)
    for f in os.listdir(out_dir):
        if f.startswith("match.") and f.endswith((".mp4", ".mkv", ".webm")):
            return os.path.join(out_dir, f)
    raise RuntimeError("Downloaded video file not found.")


def format_mmss(seconds: float) -> str:
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"


def build_storyboards(
    video_path: str,
    interval_sec: float = 4.0,
    cols: int = 3,
    rows: int = 2,
    tile_w: int = 426,
    tile_h: int = 240,
    max_sheets: int = 45,
) -> list[tuple[str, str]]:
    """
    Sample 1 frame every `interval_sec`, stamp MM:SS on each frame, and pack 6 frames
    into each 3x2 JPEG contact sheet (~1278x480). Cuts VLM token cost by ~6x while
    keeping goals, saves, shots, and match timestamps clearly legible.
    Returns list of (time_range_label, base64_jpeg).
    """
    import cv2
    import numpy as np

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration_sec = total_frames / fps if fps > 0 else 0
    step = max(1, int(round(fps * interval_sec)))

    per_sheet = cols * rows
    # Auto-adjust interval if video is very long so we never exceed max_sheets
    max_frames = max_sheets * per_sheet
    est_frames = int(duration_sec / interval_sec) if duration_sec > 0 else 0
    if est_frames > max_frames and duration_sec > 0:
        interval_sec = round(duration_sec / max_frames, 2)
        step = max(1, int(round(fps * interval_sec)))
        print(f"  -> Long video ({format_mmss(duration_sec)}): auto-adjusted sampling to every {interval_sec}s")

    tiles: list[tuple[str, np.ndarray]] = []
    frame_idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % step == 0:
            ts = format_mmss(frame_idx / fps)
            resized = cv2.resize(frame, (tile_w, tile_h), interpolation=cv2.INTER_AREA)
            cv2.rectangle(resized, (4, 4), (74, 26), (17, 15, 41), -1)
            cv2.putText(resized, ts, (10, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (52, 211, 153), 2, cv2.LINE_AA)
            tiles.append((ts, resized))
        frame_idx += 1
    cap.release()

    sheets: list[tuple[str, str]] = []
    for i in range(0, len(tiles), per_sheet):
        chunk = tiles[i : i + per_sheet]
        canvas = np.zeros((rows * tile_h, cols * tile_w, 3), dtype=np.uint8)
        for idx, (_, img) in enumerate(chunk):
            r, c = divmod(idx, cols)
            canvas[r * tile_h : (r + 1) * tile_h, c * tile_w : (c + 1) * tile_w] = img
        ok, buf = cv2.imencode(".jpg", canvas, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
        if ok:
            label = f"{chunk[0][0]}-{chunk[-1][0]}"
            sheets.append((label, base64.b64encode(buf.tobytes()).decode("ascii")))

    print(f"[2/4] Extracted {len(tiles)} timestamped frames -> {len(sheets)} storyboard sheets (every {interval_sec}s)")
    return sheets


# ─────────────────────────────────────────────────────────────────────────────
# 2. SOFASCORE JSON SCHEMA PROMPT & MULTIMODAL PROVIDERS (GEMINI / DEEPSEEK)
# ─────────────────────────────────────────────────────────────────────────────
def build_sofascore_prompt(team_a: str, team_b: str, score_a: int | None, score_b: int | None) -> str:
    score_hint = f"Final score is {team_a} {score_a} - {score_b} {team_b}." if score_a is not None and score_b is not None else "Infer the exact final score from the goals you observe."
    return f"""You are a professional football video analyst creating Sofascore-grade match statistics for a 5v5 school minifootball match: {team_a} vs {team_b}.
{score_hint}

Each image is a 3x2 timestamped storyboard grid (MM:SS stamped at top-left of each tile) from the match video.
Carefully inspect EVERY frame for:
1. Goals (exact timestamp MM:SS, which team scored, shot location on pitch 0-100, target zone in goal 0-100)
2. Goalkeeper Saves (saves count, shot-on-target details, xGOT)
3. Shots off target / blocked / woodwork & Big Chances
4. Corners, Fouls, Yellow/Red Cards, Substitutions
5. Territorial pressure / Attack Momentum in 2-minute buckets (0-100 split between {team_a} and {team_b})
6. Estimated 5v5 Lineup ratings (1.0 to 10.0 Sofascore scale) and MVP.

Return ONLY valid JSON (no markdown fences, no prose) matching this exact schema:
{{
  "scoreA": 0,
  "scoreB": 0,
  "tacticalSummary": "Azərbaycan dilində 2-3 cümləlik taktiki icmal.",
  "teamRatings": {{ "teamA": 7.1, "teamB": 6.8 }},
  "stats": {{
    "possession": [52, 48],
    "xg": [2.45, 1.80],
    "totalShots": [14, 11],
    "shotsOnTarget": [8, 6],
    "shotsOffTarget": [4, 3],
    "blockedShots": [2, 2],
    "bigChances": [5, 3],
    "bigChancesMissed": [1, 1],
    "saves": [3, 4],
    "corners": [4, 2],
    "fouls": [3, 5],
    "yellowCards": [1, 2],
    "redCards": [0, 0],
    "passes": [140, 125],
    "passAccuracy": [78, 74]
  }},
  "shots": [
    {{
      "id": "s1",
      "minute": "03:24",
      "team": "{team_a}",
      "player": "{team_a} #9",
      "number": 9,
      "outcome": "goal",
      "xg": 0.36,
      "xgot": 0.88,
      "situation": "Açıq Oyun",
      "shotType": "Sağ Ayaq",
      "goalZone": "Aşağı Sağ",
      "pitchX": 78,
      "pitchY": 44,
      "goalX": 80,
      "goalY": 76,
      "desc": "Azərbaycan dilində qısa təsvir"
    }}
  ],
  "commentary": [
    {{
      "min": 3,
      "timestamp": "03:24",
      "type": "goal",
      "isKey": true,
      "team": "{team_a}",
      "player": "{team_a} #9",
      "title": "QOL!",
      "desc": "Azərbaycan dilində hadisə təsviri"
    }}
  ],
  "momentum": [
    {{ "min": 2, "valA": 60, "valB": 40, "event": null }}
  ],
  "lineupA": [
    {{ "id": "a1", "name": "{team_a} Qapıçı", "number": 1, "pos": "GK", "roleName": "Qapıçı", "x": 14, "y": 50, "rating": 7.2, "isKeeper": true, "saves": 3, "goals": 0, "assists": 0 }}
  ],
  "lineupB": [
    {{ "id": "b1", "name": "{team_b} Qapıçı", "number": 1, "pos": "GK", "roleName": "Qapıçı", "x": 86, "y": 50, "rating": 6.9, "isKeeper": true, "saves": 4, "goals": 0, "assists": 0 }}
  ]
}}

Rules (CRITICAL — DO NOT SHORTEN OR TRUNCATE ARRAYS):
- `shots` MUST include EVERY SINGLE GOAL scored in the match (exact count of `outcome: "goal"` must match the real final score) PLUS at least 5-8 key saves, shots off target, or woodwork you observe in the video, each with its real `MM:SS` timestamp.
- `commentary` MUST cover the FULL match chronologically: kickoff whistle, EVERY goal with exact `MM:SS`, key goalkeeper saves, yellow/red cards, and final whistle (at least 12-22 events).
- `momentum` MUST cover the ENTIRE match in 2-minute intervals from min 2 to the end of the match (at least 8-15 data points).
- `outcome` must be one of: "goal", "saved", "miss", "post", "blocked".
- `commentary.type` must be one of: "whistle", "goal", "save", "shot", "card_yellow", "card_red", "sub", "foul".
- `pitchX` is 0..100 (left to right), `pitchY` is 0..100 (top to bottom). `goalX`/`goalY` are 0..100 inside the goal frame.
- Provide 5 players in `lineupA` (1 GK, 1 DF, 2 MF, 1 FW) and 5 in `lineupB`, marking one player `"isMvp": true`.
- Write all descriptions in natural Azerbaijani. Never invent fake goals beyond the real score."""


def extract_json_object(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1:
        raise ValueError(f"Model did not return JSON. Preview: {cleaned[:300]}")
    return json.loads(cleaned[start : end + 1])


def call_gemini(
    sheets: list[tuple[str, str]] | None,
    prompt: str,
    model: str,
    api_key: str,
    youtube_url: str | None = None,
    start_sec: int | None = None,
    end_sec: int | None = None,
) -> dict:
    if youtube_url and not sheets:
        file_part: dict = {"file_data": {"file_uri": youtube_url}}
        if start_sec is not None and end_sec is not None:
            file_part["video_metadata"] = {
                "start_offset": f"{start_sec}s",
                "end_offset": f"{end_sec}s",
            }
        parts = [file_part, {"text": prompt}]
    else:
        parts = [{"text": prompt}]
        for label, b64 in (sheets or []):
            parts.append({"text": f"Storyboard {label}:"})
            parts.append({"inline_data": {"mime_type": "image/jpeg", "data": b64}})

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "temperature": 0.15,
            "maxOutputTokens": 8192,
            "responseMimeType": "application/json",
        },
    }
    fallback_models = [model] + [m for m in ["gemini-4-hydrogen", "gemini-3.1-pro-preview", "gemini-3-flash-preview"] if m != model]
    last_err = None
    for idx, cur_model in enumerate(fallback_models):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{cur_model}:generateContent?key={api_key}"
        window_tag = f" [{format_mmss(start_sec)}-{format_mmss(end_sec)}]" if start_sec is not None and end_sec is not None else ""
        if idx > 0:
            print(f"  -> Retrying{window_tag} with fallback model ({cur_model})...")
        elif youtube_url and not sheets:
            print(f"  -> Scanning YouTube{window_tag} via {cur_model}...")
        else:
            print(f"[3/4] Sending {len(sheets or [])} storyboards to Gemini ({cur_model})...")
        resp = requests.post(url, json=payload, timeout=300)
        if resp.ok:
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return extract_json_object(text)
        last_err = f"Gemini API {resp.status_code} ({cur_model}): {resp.text[:400]}"
        if resp.status_code not in (429, 500, 503):
            break
    raise RuntimeError(last_err)


def build_chunk_prompt(team_a: str, team_b: str, start_sec: int, end_sec: int) -> str:
    return f"""You are a meticulous football video analyst logging EVERY SINGLE MATCH EVENT in this 4-minute clip ({format_mmss(start_sec)} to {format_mmss(end_sec)}) of a 5v5 school minifootball match: {team_a} vs {team_b}.

DO NOT SKIP non-goal shots! Log EVERY shot attempt (goals, goalkeeper saves, shots off target, blocked shots, woodwork), every corner, every foul, and every yellow/red card you see in this exact time window.

Return ONLY valid JSON:
{{
  "possession": [50, 50],
  "corners": [0, 0],
  "fouls": [0, 0],
  "yellowCards": [0, 0],
  "redCards": [0, 0],
  "shots": [
    {{
      "minute": "02:15",
      "team": "{team_a}",
      "player": "{team_a} #10",
      "number": 10,
      "outcome": "saved",
      "xg": 0.24,
      "xgot": 0.65,
      "situation": "Açıq Oyun",
      "shotType": "Sağ Ayaq",
      "goalZone": "Aşağı Sağ",
      "pitchX": 74,
      "pitchY": 48,
      "goalX": 78,
      "goalY": 72,
      "desc": "Azərbaycanca qısa təsvir"
    }}
  ],
  "commentary": [
    {{
      "min": 2,
      "timestamp": "02:15",
      "type": "save",
      "isKey": true,
      "team": "{team_a}",
      "player": "{team_a} #10",
      "title": "Qapıçı Seyvi",
      "desc": "Azərbaycanca qısa təsvir"
    }}
  ],
  "momentum": [
    {{ "min": {max(1, start_sec // 60 + 2)}, "valA": 55, "valB": 45, "event": null }}
  ]
}}

Rules:
- `outcome` must be one of: "goal", "saved", "miss", "post", "blocked".
- `commentary.type` must be one of: "goal", "save", "shot", "card_yellow", "card_red", "sub", "foul".
- Log EVERY visible shot attempt in this clip (usually 4 to 10 shots per 4-minute 5v5 segment), NOT just goals."""


def analyze_youtube_chunked(
    youtube_url: str,
    team_a: str,
    team_b: str,
    duration_min: int,
    chunk_min: int,
    model: str,
    api_key: str,
    score_a: int | None,
    score_b: int | None,
) -> dict:
    """Scan a YouTube match in focused N-minute windows and deterministically aggregate Sofascore stats."""
    total_sec = duration_min * 60
    chunk_sec = chunk_min * 60
    windows = [(s, min(total_sec, s + chunk_sec)) for s in range(0, total_sec, chunk_sec)]
    print(f"[2/3] Precision Chunked Scan: {len(windows)} windows x {chunk_min}m ({duration_min}m total)...")

    all_shots, all_comm, all_mom = [], [], []
    poss_samples = []
    corners = [0, 0]
    fouls = [0, 0]
    yellows = [0, 0]
    reds = [0, 0]

    for s, e in windows:
        cp = build_chunk_prompt(team_a, team_b, s, e)
        res = call_gemini(None, cp, model, api_key, youtube_url=youtube_url, start_sec=s, end_sec=e)
        all_shots.extend(res.get("shots", []))
        all_comm.extend(res.get("commentary", []))
        all_mom.extend(res.get("momentum", []))
        p = res.get("possession")
        if isinstance(p, list) and len(p) == 2:
            poss_samples.append((float(p[0]), float(p[1])))
        for arr, target in [(res.get("corners"), corners), (res.get("fouls"), fouls), (res.get("yellowCards"), yellows), (res.get("redCards"), reds)]:
            if isinstance(arr, list) and len(arr) == 2:
                target[0] += int(arr[0] or 0)
                target[1] += int(arr[1] or 0)

    # Deterministically compute exact shot/save/xG totals from logged shots
    for idx, sh in enumerate(all_shots, 1):
        sh["id"] = f"s{idx}"

    def count_team(t_name: str):
        ts = [sh for sh in all_shots if sh.get("team") == t_name]
        goals = sum(1 for sh in ts if sh.get("outcome") == "goal")
        saved = sum(1 for sh in ts if sh.get("outcome") == "saved")
        miss = sum(1 for sh in ts if sh.get("outcome") in ("miss", "post"))
        blocked = sum(1 for sh in ts if sh.get("outcome") == "blocked")
        xg = round(sum(float(sh.get("xg") or 0.12) for sh in ts), 2)
        big = sum(1 for sh in ts if float(sh.get("xg") or 0) >= 0.30 or sh.get("outcome") == "goal")
        big_missed = max(0, big - goals)
        return {
            "total": len(ts),
            "onTarget": goals + saved,
            "offTarget": miss,
            "blocked": blocked,
            "savedByOpp": saved,
            "xg": xg,
            "big": big,
            "bigMissed": big_missed,
            "goals": goals,
        }

    ca, cb = count_team(team_a), count_team(team_b)
    poss_a = int(round(sum(p[0] for p in poss_samples) / len(poss_samples))) if poss_samples else 50
    poss_b = 100 - poss_a

    return {
        "scoreA": score_a if score_a is not None else ca["goals"],
        "scoreB": score_b if score_b is not None else cb["goals"],
        "tacticalSummary": f"{team_a} ({ca['total']} zərbə, {ca['xg']} xG) və {team_b} ({cb['total']} zərbə, {cb['xg']} xG) arasında {len(windows)} mərhələli video analiz əsasında hazırlanmış tam Sofascore hesabatı.",
        "teamRatings": {
            "teamA": round(min(9.5, max(5.2, 6.6 + (ca["xg"] - cb["xg"]) * 0.35)), 1),
            "teamB": round(min(9.5, max(5.2, 6.6 + (cb["xg"] - ca["xg"]) * 0.35)), 1),
        },
        "stats": {
            "possession": [poss_a, poss_b],
            "xg": [ca["xg"], cb["xg"]],
            "totalShots": [ca["total"], cb["total"]],
            "shotsOnTarget": [ca["onTarget"], cb["onTarget"]],
            "shotsOffTarget": [ca["offTarget"], cb["offTarget"]],
            "blockedShots": [ca["blocked"], cb["blocked"]],
            "bigChances": [ca["big"], cb["big"]],
            "bigChancesMissed": [ca["bigMissed"], cb["bigMissed"]],
            "saves": [cb["savedByOpp"], ca["savedByOpp"]],
            "corners": corners,
            "fouls": fouls,
            "yellowCards": yellows,
            "redCards": reds,
        },
        "shots": all_shots,
        "commentary": all_comm,
        "momentum": all_mom,
    }


def call_deepseek(sheets: list[tuple[str, str]], prompt: str, model: str, api_key: str, base_url: str) -> dict:
    url = f"{base_url.rstrip('/')}/chat/completions"
    content = [{"type": "text", "text": prompt}]
    for label, b64 in sheets:
        content.append({"type": "text", "text": f"Storyboard {label}:"})
        content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}})

    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "user", "content": content}],
    }
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    print(f"[3/4] Sending {len(sheets)} storyboards to DeepSeek ({model})...")
    resp = requests.post(url, headers=headers, json=payload, timeout=300)
    resp.raise_for_status()
    data = resp.json()
    text = data["choices"][0]["message"]["content"]
    return extract_json_object(text)


# ─────────────────────────────────────────────────────────────────────────────
# 3. HYBRID CV ENGINE: YOLO11 + BYTETRACK + JERSEY K-MEANS + HOMOGRAPHY HEATMAP
#    (Inspired by roboflow/sports & supervision football tracking architecture)
# ─────────────────────────────────────────────────────────────────────────────
def run_optional_bytetrack_heatmap(
    video_path: str,
    sample_fps: float = 2.0,
    yolo_model: str = "yolo11n.pt",
    team_a: str = "Team A",
    team_b: str = "Team B",
    pitch_points: Optional[str] = None,
) -> dict:
    """
    Runs YOLO11/YOLOv8 + ByteTrack multi-object tracking on a match video:
      1. Tracks players (class 0) & ball (class 32) with persistent ByteTrack IDs.
      2. Filters green pitch pixels out of torso crops before K-Means team clustering.
      3. Projects foot coordinates onto a 100x100 tactical pitch via OpenCV Homography.
      4. Outputs Team A/B heatmaps, per-track-ID player heatmaps, average positions,
         and CV-estimated ball possession %.
    """
    try:
        import cv2
        import numpy as np
        from sklearn.cluster import KMeans
        from ultralytics import YOLO
    except ImportError as exc:
        raise RuntimeError(
            f"Missing CV dependency ({exc}). Install with:\n"
            "  pip install -r tools/requirements-analytics.txt"
        ) from exc

    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, int(round(fps / max(0.5, sample_fps))))
    ret, first_frame = cap.read()
    if not ret:
        cap.release()
        raise RuntimeError("Could not read first frame for ByteTrack heatmap.")

    h, w = first_frame.shape[:2]
    if pitch_points:
        # Expected format: "x1,y1;x2,y2;x3,y3;x4,y4" (TL, TR, BR, BL in normalized 0..1 or pixels)
        pts = []
        for pair in pitch_points.split(";"):
            px_s, py_s = pair.strip().split(",")
            px_f, py_f = float(px_s), float(py_s)
            if px_f <= 1.0 and py_f <= 1.0:
                px_f, py_f = px_f * w, py_f * h
            pts.append([px_f, py_f])
        src = np.array(pts[:4], dtype=np.float32)
    else:
        # Default perspective trapezoid for elevated school minifootball sideline camera
        src = np.array(
            [[w * 0.05, h * 0.16], [w * 0.95, h * 0.16], [w * 0.98, h * 0.95], [w * 0.02, h * 0.95]],
            dtype=np.float32,
        )
    dst = np.array([[0, 0], [100, 0], [100, 100], [0, 100]], dtype=np.float32)
    homography, _ = cv2.findHomography(src, dst)

    print(f"[ByteTrack] Running {yolo_model} + ByteTrack @ {sample_fps} FPS ({total_frames} total frames)...")
    model = YOLO(yolo_model)

    detections = []  # (frame_idx, track_id, px, py, hsv_vec)
    ball_frames = {}  # frame_idx -> (bx, by)
    frame_idx = 0
    sampled = 0
    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % step == 0:
            sampled += 1
            res = model.track(
                frame,
                classes=[0, 32],
                persist=True,
                tracker="bytetrack.yaml",
                conf=0.28,
                verbose=False,
            )
            if res and res[0].boxes is not None and len(res[0].boxes) > 0:
                boxes_xyxy = res[0].boxes.xyxy.cpu().numpy()
                classes = res[0].boxes.cls.cpu().numpy().astype(int)
                track_ids = (
                    res[0].boxes.id.cpu().numpy().astype(int)
                    if res[0].boxes.id is not None
                    else np.arange(len(boxes_xyxy))
                )
                for box, cls_id, tid in zip(boxes_xyxy, classes, track_ids):
                    x1, y1, x2, y2 = [int(v) for v in box]
                    cx, foot_y = (x1 + x2) / 2.0, float(y2)
                    pt = cv2.perspectiveTransform(np.array([[[cx, foot_y]]], dtype=np.float32), homography)[0][0]
                    px, py = float(pt[0]), float(pt[1])
                    if not (0 <= px <= 100 and 0 <= py <= 100):
                        continue
                    if cls_id == 32:
                        ball_frames[frame_idx] = (px, py)
                        continue
                    crop = frame[max(0, y1):min(h, y2), max(0, x1):min(w, x2)]
                    if crop.size == 0 or crop.shape[0] < 14 or crop.shape[1] < 8:
                        continue
                    torso = crop[
                        int(crop.shape[0] * 0.18):int(crop.shape[0] * 0.52),
                        int(crop.shape[1] * 0.22):int(crop.shape[1] * 0.78),
                    ]
                    if torso.size == 0:
                        continue
                    hsv_img = cv2.cvtColor(torso, cv2.COLOR_BGR2HSV).reshape(-1, 3)
                    # Mask out green pitch background (H in [35, 85] & S > 45)
                    non_green = hsv_img[~((hsv_img[:, 0] >= 35) & (hsv_img[:, 0] <= 85) & (hsv_img[:, 1] > 45))]
                    sample_pixels = non_green if len(non_green) >= 8 else hsv_img
                    jersey_hsv = np.median(sample_pixels, axis=0)
                    detections.append((frame_idx, int(tid), px, py, jersey_hsv))
            if sampled % 60 == 0:
                print(f"  [ByteTrack] Processed {sampled} sampled frames ({len(detections)} player tracks)...")
        frame_idx += 1
    cap.release()

    if len(detections) < 12:
        return {"teamA": [], "teamB": [], "playerHeatmaps": {}, "ballPossession": None}

    # Team clustering via K-Means on non-green jersey HSV
    hsv_matrix = np.array([d[4] for d in detections], dtype=np.float32)
    raw_labels = KMeans(n_clusters=2, n_init=10, random_state=42).fit(hsv_matrix).labels_

    # Majority-vote team assignment per persistent ByteTrack track_id for temporal stability
    tid_votes: Dict[int, list] = {}
    for (_, tid, _, _, _), lb in zip(detections, raw_labels):
        tid_votes.setdefault(tid, []).append(int(lb))
    tid_team = {tid: (1 if sum(v) >= len(v) / 2.0 else 0) for tid, v in tid_votes.items()}

    # Ensure Team A = left side average X, Team B = right side average X
    xs_0 = [d[2] for d in detections if tid_team[d[1]] == 0]
    xs_1 = [d[2] for d in detections if tid_team[d[1]] == 1]
    swap = (np.mean(xs_0) if xs_0 else 50.0) > (np.mean(xs_1) if xs_1 else 50.0)

    def resolve_team(tid: int) -> int:
        lb = tid_team[tid]
        return (1 - lb) if swap else lb

    def to_grid(pts, gx=12, gy=8):
        bins: Dict[Tuple[int, int], int] = {}
        for px, py in pts:
            bx = min(gx - 1, max(0, int(px / (100.0 / gx))))
            by = min(gy - 1, max(0, int(py / (100.0 / gy))))
            bins[(bx, by)] = bins.get((bx, by), 0) + 1
        mx = max(bins.values(), default=1)
        return [
            {
                "x": round((bx + 0.5) * (100.0 / gx), 1),
                "y": round((by + 0.5) * (100.0 / gy), 1),
                "v": round(c / mx, 3),
            }
            for (bx, by), c in bins.items()
            if c / mx >= 0.08
        ]

    pts_a, pts_b = [], []
    by_track: Dict[int, list] = {}
    frame_players: Dict[int, list] = {}
    for fidx, tid, px, py, _ in detections:
        team_idx = resolve_team(tid)
        if team_idx == 0:
            pts_a.append((px, py))
        else:
            pts_b.append((px, py))
        by_track.setdefault(tid, []).append((px, py))
        frame_players.setdefault(fidx, []).append((team_idx, px, py))

    # Top 5 most-tracked persistent players per team -> playerHeatmaps
    player_heatmaps = {}
    for team_idx, t_name in [(0, team_a), (1, team_b)]:
        t_tracks = sorted(
            [(tid, pts) for tid, pts in by_track.items() if resolve_team(tid) == team_idx and len(pts) >= 10],
            key=lambda kv: len(kv[1]),
            reverse=True,
        )[:5]
        for slot, (tid, pts) in enumerate(t_tracks, start=1):
            player_heatmaps[f"{t_name} #{slot} (ID {tid})"] = to_grid(pts, gx=10, gy=6)

    # CV Ball Possession Estimation (nearest player to ball per frame)
    poss_a = 0
    poss_b = 0
    for fidx, (bx, by) in ball_frames.items():
        players_in_f = frame_players.get(fidx, [])
        if not players_in_f:
            continue
        nearest_team = min(players_in_f, key=lambda p: (p[1] - bx) ** 2 + (p[2] - by) ** 2)[0]
        if nearest_team == 0:
            poss_a += 1
        else:
            poss_b += 1

    ball_possession = None
    if poss_a + poss_b >= 10:
        pct_a = int(round(100.0 * poss_a / (poss_a + poss_b)))
        ball_possession = [pct_a, 100 - pct_a]

    print(
        f"[ByteTrack] Complete! Team A points: {len(pts_a)} | Team B points: {len(pts_b)} | "
        f"Tracked Players: {len(player_heatmaps)} | Ball frames: {len(ball_frames)}"
    )
    return {
        "teamA": to_grid(pts_a),
        "teamB": to_grid(pts_b),
        "playerHeatmaps": player_heatmaps,
        "ballPossession": ball_possession,
        "meta": {
            "engine": f"{yolo_model}+ByteTrack+Homography",
            "sampledFrames": sampled,
            "ballFrames": len(ball_frames),
        },
    }


# ─────────────────────────────────────────────────────────────────────────────
# 4. CLI ENTRYPOINT & MERGE INTO data/match-analytics.json
# ─────────────────────────────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="TDV BTL Sofascore 5v5 Match Video Analyzer")
    parser.add_argument("--match-id", required=True, help="Match ID in data/match-analytics.json (e.g. m_22_17)")
    parser.add_argument("--youtube", help="YouTube video URL")
    parser.add_argument("--video", help="Local MP4 video path")
    parser.add_argument("--team-a", required=True, help="Team A class name (e.g. 10F)")
    parser.add_argument("--team-b", required=True, help="Team B class name (e.g. 11A)")
    parser.add_argument("--score-a", type=int, default=None, help="Optional known final score for Team A")
    parser.add_argument("--score-b", type=int, default=None, help="Optional known final score for Team B")
    parser.add_argument("--provider", choices=["gemini", "deepseek"], default="gemini", help="Multimodal AI provider")
    parser.add_argument("--model", default=None, help="Override model name (default: gemini-4-hydrogen or deepseek-v4.1-flash-1214)")
    parser.add_argument("--api-key", default=None, help="API key (or set GEMINI_API_KEY / DEEPSEEK_API_KEY env var)")
    parser.add_argument("--deepseek-base-url", default="https://api.deepseek.com/v1", help="OpenAI-compatible DeepSeek endpoint")
    parser.add_argument("--interval", type=float, default=4.0, help="Seconds between sampled frames (default: 4.0)")
    parser.add_argument("--max-sheets", type=int, default=45, help="Max 3x2 storyboard sheets to send (default: 45)")
    parser.add_argument("--chunk-minutes", type=int, default=4, help="Window size in minutes for chunked YouTube precision scan (0 = single pass)")
    parser.add_argument("--duration-minutes", type=int, default=20, help="Total video duration in minutes for chunked scan (default: 20)")
    parser.add_argument("--with-heatmap", action="store_true", help="Also run YOLO11+ByteTrack heatmap & possession extraction")
    parser.add_argument("--heatmap-only", action="store_true", help="Run ONLY YOLO11+ByteTrack CV heatmap pass (no AI API call)")
    parser.add_argument("--track-fps", type=float, default=2.0, help="Sampling FPS for ByteTrack CV pass (default: 2.0)")
    parser.add_argument("--yolo-model", default="yolo11n.pt", help="YOLO weights for ByteTrack pass (default: yolo11n.pt)")
    parser.add_argument("--pitch-points", default=None, help="Optional 4 pitch corners 'x1,y1;x2,y2;x3,y3;x4,y4' for homography")
    args = parser.parse_args()

    if not args.youtube and not args.video:
        parser.error("Provide either --youtube URL or --video path.")

    api_key = args.api_key or (os.environ.get("GEMINI_API_KEY") if args.provider == "gemini" else os.environ.get("DEEPSEEK_API_KEY"))
    if not args.heatmap_only and not api_key:
        env_var = "GEMINI_API_KEY" if args.provider == "gemini" else "DEEPSEEK_API_KEY"
        parser.error(f"Missing API key. Set {env_var} environment variable or pass --api-key.")

    model = args.model or ("gemini-4-hydrogen" if args.provider == "gemini" else "deepseek-v4.1-flash-1214")
    repo_root = Path(__file__).resolve().parent.parent
    analytics_path = repo_root / "data" / "match-analytics.json"

    prompt = build_sofascore_prompt(args.team_a, args.team_b, args.score_a, args.score_b)
    parsed = {}
    heatmap_data = None

    # 1. Multimodal AI Pass (Gemini 4 Hydrogen native YouTube OR local storyboard fallback)
    if not args.heatmap_only:
        if args.provider == "gemini" and args.youtube and not args.video:
            if args.chunk_minutes > 0:
                parsed = analyze_youtube_chunked(
                    args.youtube, args.team_a, args.team_b,
                    args.duration_minutes, args.chunk_minutes,
                    model, api_key, args.score_a, args.score_b,
                )
            else:
                parsed = call_gemini(None, prompt, model, api_key, youtube_url=args.youtube)
        else:
            with tempfile.TemporaryDirectory() as tmpdir:
                video_path = args.video or download_youtube(args.youtube, tmpdir)
                sheets = build_storyboards(video_path, interval_sec=args.interval, max_sheets=args.max_sheets)
                if args.provider == "gemini":
                    parsed = call_gemini(sheets, prompt, model, api_key)
                else:
                    parsed = call_deepseek(sheets, prompt, model, api_key, args.deepseek_base_url)

    # 2. Hybrid YOLO11 + ByteTrack + Homography CV Heatmap Pass
    if args.with_heatmap or args.heatmap_only:
        with tempfile.TemporaryDirectory() as tmpdir:
            video_path = args.video or download_youtube(args.youtube, tmpdir)
            heatmap_data = run_optional_bytetrack_heatmap(
                video_path,
                sample_fps=args.track_fps,
                yolo_model=args.yolo_model,
                team_a=args.team_a,
                team_b=args.team_b,
                pitch_points=args.pitch_points,
            )

    print(f"[4/4] Merging Sofascore + ByteTrack analytics into {analytics_path} for '{args.match_id}'...")
    data = json.loads(analytics_path.read_text(encoding="utf-8")) if analytics_path.exists() else {}
    entry = data.get(args.match_id, {"matchId": args.match_id})
    if not args.heatmap_only:
        entry.update({
            "matchId": args.match_id,
            "teamA": args.team_a,
            "teamB": args.team_b,
            "scoreA": args.score_a if args.score_a is not None else parsed.get("scoreA", entry.get("scoreA", 0)),
            "scoreB": args.score_b if args.score_b is not None else parsed.get("scoreB", entry.get("scoreB", 0)),
            "isRealAnalytics": True,
            "analyticsProvider": f"{args.provider}:{model}" + ("+bytetrack" if heatmap_data else ""),
            "tacticalSummary": parsed.get("tacticalSummary", entry.get("tacticalSummary", "")),
            "teamRatings": parsed.get("teamRatings", entry.get("teamRatings", {})),
            "stats": parsed.get("stats", entry.get("stats", {})),
            "shots": parsed.get("shots", entry.get("shots", [])),
            "commentary": parsed.get("commentary", entry.get("commentary", [])),
            "momentum": parsed.get("momentum", entry.get("momentum", [])),
            "lineupA": parsed.get("lineupA", entry.get("lineupA", [])),
            "lineupB": parsed.get("lineupB", entry.get("lineupB", [])),
        })
    if args.youtube:
        entry["videoUrl"] = args.youtube
    if heatmap_data is not None:
        entry["heatmapData"] = heatmap_data
        if heatmap_data.get("ballPossession"):
            entry.setdefault("stats", {})["possession"] = heatmap_data["ballPossession"]

    data[args.match_id] = entry
    analytics_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    print(
        f"DONE! {args.team_a} {entry['scoreA']}-{entry['scoreB']} {args.team_b} | "
        f"Shots: {len(entry['shots'])} | Events: {len(entry['commentary'])} | "
        f"Saves: {entry['stats'].get('saves', [0, 0])}"
    )


if __name__ == "__main__":
    main()
