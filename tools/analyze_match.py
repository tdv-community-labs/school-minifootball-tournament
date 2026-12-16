#!/usr/bin/env python3
"""
TDV BTL Minifutbol — Automatic 5v5 Video Analytics Pipeline
===========================================================
Extracts real Team A / Team B 2D Heatmaps, Possession %, and Territorial Control
from a YouTube URL or local MP4 match video using YOLO11 + ByteTrack + K-Means + OpenCV Homography,
and writes the result directly into `data/match-analytics.json`.

Usage:
  pip install -r tools/requirements.txt
  python tools/analyze_match.py --match-id m_22_17 --youtube "https://www.youtube.com/watch?v=m20xtzRdges" --team-a 10F --team-b 11A
  python tools/analyze_match.py --match-id m_22_17 --video ./match.mp4 --team-a 10F --team-b 11A --sample-fps 2
"""

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
from sklearn.cluster import KMeans
from ultralytics import YOLO


def download_youtube(url: str, out_dir: str) -> str:
    out_template = os.path.join(out_dir, "match.%(ext)s")
    cmd = [
        sys.executable, "-m", "yt_dlp",
        "-f", "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best",
        "-o", out_template,
        url,
    ]
    print(f"[1/5] Downloading video: {url}")
    subprocess.run(cmd, check=True)
    for f in os.listdir(out_dir):
        if f.startswith("match.") and f.endswith((".mp4", ".mkv", ".webm")):
            return os.path.join(out_dir, f)
    raise RuntimeError("Downloaded video file not found.")


def get_homography_interactive(frame: np.ndarray) -> np.ndarray:
    """Let user click the 4 pitch corners (TL -> TR -> BR -> BL) once, or press ESC for auto bounds."""
    pts = []
    display = frame.copy()

    def on_click(event, x, y, flags, param):
        if event == cv2.EVENT_LBUTTONDOWN and len(pts) < 4:
            pts.append([x, y])
            cv2.circle(display, (x, y), 6, (16, 185, 129), -1)
            cv2.putText(display, str(len(pts)), (x + 8, y - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
            cv2.imshow("Click 4 Pitch Corners (TL, TR, BR, BL) - ESC to auto", display)

    try:
        cv2.imshow("Click 4 Pitch Corners (TL, TR, BR, BL) - ESC to auto", display)
        cv2.setMouseCallback("Click 4 Pitch Corners (TL, TR, BR, BL) - ESC to auto", on_click)
        while len(pts) < 4:
            key = cv2.waitKey(50) & 0xFF
            if key == 27:  # ESC
                break
        cv2.destroyAllWindows()
    except Exception:
        pts = []

    h, w = frame.shape[:2]
    if len(pts) == 4:
        src = np.array(pts, dtype=np.float32)
    else:
        print("  -> Using automatic full-frame pitch projection (0..100).")
        src = np.array([[w * 0.05, h * 0.15], [w * 0.95, h * 0.15], [w * 0.98, h * 0.95], [w * 0.02, h * 0.95]], dtype=np.float32)

    dst = np.array([[0, 0], [100, 0], [100, 100], [0, 100]], dtype=np.float32)
    matrix, _ = cv2.findHomography(src, dst)
    return matrix


def extract_jersey_color(frame: np.ndarray, box) -> np.ndarray | None:
    x1, y1, x2, y2 = [int(v) for v in box]
    h, w = frame.shape[:2]
    x1, y1 = max(0, x1), max(0, y1)
    x2, y2 = min(w, x2), min(h, y2)
    crop = frame[y1:y2, x1:x2]
    if crop.size == 0 or crop.shape[0] < 12 or crop.shape[1] < 8:
        return None
    # Upper torso region (20%..55% height, center 50% width) to avoid grass & shorts
    ty1, ty2 = int(crop.shape[0] * 0.20), int(crop.shape[0] * 0.55)
    tx1, tx2 = int(crop.shape[1] * 0.25), int(crop.shape[1] * 0.75)
    torso = crop[ty1:ty2, tx1:tx2]
    if torso.size == 0:
        return None
    hsv = cv2.cvtColor(torso, cv2.COLOR_BGR2HSV)
    return hsv.reshape(-1, 3).mean(axis=0)


def project_point(matrix: np.ndarray, x: float, y: float) -> tuple[float, float] | None:
    pt = np.array([[[x, y]]], dtype=np.float32)
    out = cv2.perspectiveTransform(pt, matrix)[0][0]
    px, py = float(out[0]), float(out[1])
    if -5 <= px <= 105 and -5 <= py <= 105:
        return (round(max(0.0, min(100.0, px)), 1), round(max(0.0, min(100.0, py)), 1))
    return None


def downsample_heatmap(points: list[tuple[float, float]], grid_x: int = 12, grid_y: int = 8) -> list[dict]:
    """Aggregate raw 2D pitch coordinates into compact weighted heatmap nodes for frontend canvas."""
    if not points:
        return []
    bins: dict[tuple[int, int], int] = {}
    for px, py in points:
        bx = min(grid_x - 1, int(px / (100.0 / grid_x)))
        by = min(grid_y - 1, int(py / (100.0 / grid_y)))
        bins[(bx, by)] = bins.get((bx, by), 0) + 1
    max_count = max(bins.values())
    nodes = []
    for (bx, by), cnt in bins.items():
        cx = round((bx + 0.5) * (100.0 / grid_x), 1)
        cy = round((by + 0.5) * (100.0 / grid_y), 1)
        weight = round(cnt / max_count, 3)
        if weight >= 0.08:
            nodes.append({"x": cx, "y": cy, "v": weight})
    return nodes


def analyze_video(video_path: str, sample_fps: float, model_name: str, headless: bool) -> dict:
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Could not open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, int(round(fps / sample_fps)))

    ret, first_frame = cap.read()
    if not ret:
        raise RuntimeError("Could not read first frame.")

    print("[2/5] Calibrating 2D pitch homography...")
    if headless:
        h, w = first_frame.shape[:2]
        src = np.array([[w * 0.05, h * 0.15], [w * 0.95, h * 0.15], [w * 0.98, h * 0.95], [w * 0.02, h * 0.95]], dtype=np.float32)
        dst = np.array([[0, 0], [100, 0], [100, 100], [0, 100]], dtype=np.float32)
        homography, _ = cv2.findHomography(src, dst)
    else:
        homography = get_homography_interactive(first_frame)

    print(f"[3/5] Running {model_name} + ByteTrack (every {step} frames, ~{total_frames // step} samples)...")
    model = YOLO(model_name)

    detections = []  # list of (frame_idx, track_id, px, py, hsv_color)
    ball_points = []  # list of (frame_idx, px, py)

    frame_idx = 0
    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % step == 0:
            results = model.track(frame, classes=[0, 32], persist=True, tracker="bytetrack.yaml", verbose=False)
            if results and results[0].boxes is not None:
                boxes = results[0].boxes
                cls_list = boxes.cls.cpu().numpy()
                xyxy_list = boxes.xyxy.cpu().numpy()
                ids_list = boxes.id.cpu().numpy() if boxes.id is not None else [-1] * len(cls_list)

                for cls_id, box, tid in zip(cls_list, xyxy_list, ids_list):
                    cx = (box[0] + box[2]) / 2.0
                    foot_y = box[3]
                    proj = project_point(homography, cx, foot_y)
                    if proj is None:
                        continue
                    if int(cls_id) == 32:  # sports ball
                        ball_points.append((frame_idx, proj[0], proj[1]))
                    elif int(cls_id) == 0:  # person
                        color = extract_jersey_color(frame, box)
                        if color is not None:
                            detections.append((frame_idx, int(tid), proj[0], proj[1], color))
        frame_idx += 1
    cap.release()

    if len(detections) < 10:
        raise RuntimeError("Too few player detections to build heatmaps.")

    print(f"[4/5] Clustering {len(detections)} player samples into Team A vs Team B...")
    colors = np.array([d[4] for d in detections])
    km = KMeans(n_clusters=2, n_init=10, random_state=42).fit(colors)
    labels = km.labels_

    # Ensure Team A is the team with lower average X (left half)
    team0_x = np.mean([d[2] for d, lb in zip(detections, labels) if lb == 0])
    team1_x = np.mean([d[2] for d, lb in zip(detections, labels) if lb == 1])
    swap = team0_x > team1_x

    team_a_pts, team_b_pts = [], []
    frame_players: dict[int, list[tuple[int, float, float]]] = {}
    for (fidx, tid, px, py, _), lb in zip(detections, labels):
        team_idx = (1 - lb) if swap else lb
        if team_idx == 0:
            team_a_pts.append((px, py))
        else:
            team_b_pts.append((px, py))
        frame_players.setdefault(fidx, []).append((team_idx, px, py))

    # Estimate possession from nearest player to ball
    poss_a, poss_b = 0, 0
    for fidx, bx, by in ball_points:
        plist = frame_players.get(fidx)
        if not plist:
            continue
        nearest_team = min(plist, key=lambda p: (p[1] - bx) ** 2 + (p[2] - by) ** 2)[0]
        if nearest_team == 0:
            poss_a += 1
        else:
            poss_b += 1

    if poss_a + poss_b >= 10:
        poss_a_pct = int(round(100 * poss_a / (poss_a + poss_b)))
    else:
        # Fallback to territorial presence in opponent half
        att_a = sum(1 for x, _ in team_a_pts if x > 50)
        att_b = sum(1 for x, _ in team_b_pts if x < 50)
        total_att = max(1, att_a + att_b)
        poss_a_pct = int(round(100 * att_a / total_att))
    poss_b_pct = 100 - poss_a_pct

    return {
        "possession": [poss_a_pct, poss_b_pct],
        "heatmapData": {
            "teamA": downsample_heatmap(team_a_pts),
            "teamB": downsample_heatmap(team_b_pts),
            "playerHeatmaps": {},
        },
        "samplesProcessed": len(detections),
        "ballSamples": len(ball_points),
    }


def main():
    parser = argparse.ArgumentParser(description="Automatic TDV BTL 5v5 Match Video Analyzer")
    parser.add_argument("--match-id", required=True, help="Match ID in data/match-analytics.json (e.g. m_22_17)")
    parser.add_argument("--youtube", help="YouTube video URL")
    parser.add_argument("--video", help="Local MP4 video path")
    parser.add_argument("--team-a", default="Team A", help="Team A label")
    parser.add_argument("--team-b", default="Team B", help="Team B label")
    parser.add_argument("--sample-fps", type=float, default=1.5, help="Frames per second to analyze (default: 1.5)")
    parser.add_argument("--model", default="yolo11n.pt", help="Ultralytics YOLO model (default: yolo11n.pt)")
    parser.add_argument("--headless", action="store_true", help="Skip interactive 4-corner click")
    args = parser.parse_args()

    if not args.youtube and not args.video:
        parser.error("Provide either --youtube URL or --video path.")

    repo_root = Path(__file__).resolve().parent.parent
    analytics_path = repo_root / "data" / "match-analytics.json"

    with tempfile.TemporaryDirectory() as tmpdir:
        video_path = args.video or download_youtube(args.youtube, tmpdir)
        result = analyze_video(video_path, args.sample_fps, args.model, args.headless)

    print(f"[5/5] Writing real analytics into {analytics_path} for match '{args.match_id}'...")
    data = json.loads(analytics_path.read_text(encoding="utf-8")) if analytics_path.exists() else {}
    entry = data.get(args.match_id, {"matchId": args.match_id, "teamA": args.team_a, "teamB": args.team_b})
    entry["heatmapData"] = result["heatmapData"]
    entry["isRealTracking"] = True
    if args.youtube:
        entry["videoUrl"] = args.youtube
    entry.setdefault("stats", {})["possession"] = result["possession"]
    data[args.match_id] = entry

    analytics_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"DONE! Possession: {args.team_a} {result['possession'][0]}% - {result['possession'][1]}% {args.team_b} | Player samples: {result['samplesProcessed']}")


if __name__ == "__main__":
    main()
