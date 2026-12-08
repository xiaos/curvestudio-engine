#!/usr/bin/env python3
"""
CurveStudio Engine — Standalone JSON-to-MP4 CLI Exporter (MIT)

Renders any CurveStudio JSON Scene DSL file into a crisp 1080x1920 30fps H.264 MP4
using HTML5 Canvas 2D + parallel headless Playwright CDP + FFmpeg.
Zero Sora, zero paid video APIs, zero manual timeline dragging.

Usage:
    python export_mp4.py examples/grid_law.json -o output.mp4
    python export_mp4.py examples/grid_law.json --cover-only -o cover.png
    python export_mp4.py examples/grid_law.json --qa-frames qa_dir/
"""

import argparse
import base64
from concurrent.futures import ProcessPoolExecutor, as_completed
import json
import math
import shutil
import struct
import subprocess
import tempfile
import time
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML_PATH = ROOT / "engine" / "render_canvas.html"
SAMPLE_RATE = 48000


def launch_browser(pw):
    return pw.chromium.launch(
        headless=True,
        args=[
            "--use-gl=angle",
            "--use-angle=swiftshader-webgl",
            "--enable-webgl",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--no-sandbox",
        ],
    )


def synthesize_ambient_bed(out_wav: Path, total_dur: float, impact_times: list):
    """Synthesize a clean, royalty-free procedural sub-bass & chord bed with FFmpeg loudness normalization."""
    n_samples = int(math.ceil(total_dur * SAMPLE_RATE))
    two_pi = 2.0 * math.pi
    chords = [
        (55.00, [110.00, 164.81, 220.00, 261.63]),
        (43.65, [87.31, 130.81, 174.61, 220.00]),
        (49.00, [98.00, 146.83, 196.00, 246.94]),
    ]
    chord_len = max(4.0, total_dur / len(chords))
    fade_len = 1.0
    raw_wav = out_wav.with_name(out_wav.stem + "_raw.wav")
    buf = bytearray(n_samples * 4)

    def eval_chord(ch, t):
        bf, notes = ch
        pulse = 0.76 + 0.24 * math.sin(two_pi * 2.5 * t)
        b = (0.28 * math.sin(two_pi * bf * t) + 0.12 * math.sin(two_pi * bf * 2.0 * t)) * pulse
        pl, pr = 0.0, 0.0
        for k, f in enumerate(notes):
            pl += 0.042 * math.sin(two_pi * f * (1.0 + (k - 1.5) * 0.0014) * t + k)
            pr += 0.042 * math.sin(two_pi * f * (1.0 - (k - 1.5) * 0.0014) * t + k * 1.3)
        return b + pl, b + pr

    for i in range(n_samples):
        t = i / SAMPLE_RATE
        env = 1.0
        if t < 0.25:
            env = 0.5 - 0.5 * math.cos(math.pi * (t / 0.25))
        elif t > total_dur - 0.85:
            env = 0.5 - 0.5 * math.cos(math.pi * max(0.0, (total_dur - t) / 0.85))

        cp = t / chord_len
        ci = int(cp) % len(chords)
        cl = t - int(cp) * chord_len
        ni = (ci + 1) % len(chords)
        l1, r1 = eval_chord(chords[ci], t)
        if cl > chord_len - fade_len:
            u = (cl - (chord_len - fade_len)) / fade_len
            w1, w2 = math.cos(u * math.pi * 0.5), math.sin(u * math.pi * 0.5)
            l2, r2 = eval_chord(chords[ni], t)
            pl, pr = l1 * w1 + l2 * w2, r1 * w1 + r2 * w2
        else:
            pl, pr = l1, r1

        hit = 0.0
        for ht in impact_times:
            dt = t - ht
            if 0.0 <= dt <= 0.85:
                atk = 0.5 - 0.5 * math.cos(math.pi * min(1.0, dt / 0.04))
                hit += 0.32 * atk * math.exp(-dt * 3.5) * math.sin(two_pi * 48.0 * dt)

        sl = max(-32767, min(32767, int((pl + hit) * env * 0.48 * 32767)))
        sr = max(-32767, min(32767, int((pr + hit) * env * 0.48 * 32767)))
        struct.pack_into("<hh", buf, i * 4, sl, sr)

    with wave.open(str(raw_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(buf))

    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(raw_wav),
            "-af", "lowpass=f=2400,highpass=f=32,loudnorm=I=-16:TP=-1.5:LRA=9",
            "-ar", str(SAMPLE_RATE), "-ac", "2", str(out_wav),
        ],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    raw_wav.unlink(missing_ok=True)


def capture_qa_and_cover(proj: dict, qa_dir: Path = None, cover_out: Path = None):
    tl = proj["timeline"]
    cuts, total_dur = tl["cuts"], tl["total_duration"]
    with sync_playwright() as pw:
        b = launch_browser(pw)
        page = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto(HTML_PATH.resolve().as_uri())
        page.evaluate("p => window.loadProject(p)", proj)
        page.evaluate("m => window.preloadPlates(m)", {})
        cdp = page.context.new_cdp_session(page)

        if qa_dir:
            qa_dir.mkdir(parents=True, exist_ok=True)
            for i, st in enumerate(cuts):
                en = cuts[i + 1] if i < len(cuts) - 1 else total_dur
                gt = st + min(1.8, (en - st) * 0.55)
                page.evaluate("t => window.renderAt(t)", gt)
                raw = base64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"])
                out_png = qa_dir / f"scene_{i+1:02d}.png"
                out_png.write_bytes(raw)
                print(f"QA frame -> {out_png}")

        if cover_out:
            cover_out.parent.mkdir(parents=True, exist_ok=True)
            page.evaluate("() => window.renderCoverNow()")
            raw = base64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"])
            cover_out.write_bytes(raw)
            print(f"Cover PNG -> {cover_out}")
        b.close()


def render_chunk(args):
    proj, tmp_dir_str, chunk_idx, f_start, f_end = args
    fps = int(proj["timeline"].get("fps", 30))
    clip_path = Path(tmp_dir_str) / f"chunk_{chunk_idx:02d}.mp4"

    with sync_playwright() as pw:
        b = launch_browser(pw)
        page = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto(HTML_PATH.resolve().as_uri())
        page.evaluate("p => window.loadProject(p)", proj)
        page.evaluate("m => window.preloadPlates(m)", {})
        cdp = page.context.new_cdp_session(page)

        proc = subprocess.Popen(
            [
                "ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
                "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(fps),
                str(clip_path),
            ],
            stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        t0 = time.time()
        n_f = f_end - f_start
        for f in range(f_start, f_end):
            page.evaluate("t => window.renderAt(t)", f / fps)
            raw = base64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png", "fromSurface": True})["data"])
            proc.stdin.write(raw)
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError(f"FFmpeg encode failed on chunk {chunk_idx}")
        b.close()
        dt = time.time() - t0
        print(f"  Worker {chunk_idx+1} | frames {f_start}..{f_end-1} | {n_f/dt:.1f} fps | {dt:.1f}s", flush=True)
    return chunk_idx, clip_path


def render_mp4(proj: dict, out_mp4: Path, workers: int = 3, audio_path: Path = None):
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg not found in PATH. Install via `brew install ffmpeg` or your OS package manager.")

    t0 = time.time()
    tl = proj["timeline"]
    fps = int(tl.get("fps", 30))
    total_dur = float(tl["total_duration"])
    total_frames = int(round(total_dur * fps))
    workers = max(1, min(workers, total_frames))

    with tempfile.TemporaryDirectory(prefix="curvestudio_") as tmp_dir:
        tmp = Path(tmp_dir)
        step = (total_frames + workers - 1) // workers
        tasks = [
            (proj, tmp_dir, i, i * step, min(total_frames, (i + 1) * step))
            for i in range(workers)
            if i * step < total_frames
        ]

        cmap = {}
        with ProcessPoolExecutor(max_workers=workers) as ex:
            for fut in as_completed([ex.submit(render_chunk, tk) for tk in tasks]):
                ci, path = fut.result()
                cmap[ci] = path

        concat_txt = tmp / "concat.txt"
        concat_txt.write_text("\n".join(f"file '{cmap[i].resolve()}'" for i in sorted(cmap)), encoding="utf-8")

        if audio_path is None:
            audio_path = tmp / "ambient_bed.wav"
            print("Synthesizing procedural ambient audio bed...", flush=True)
            synthesize_ambient_bed(audio_path, total_dur, tl.get("cuts", [0.0]))

        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt),
                "-i", str(audio_path),
                "-map", "0:v", "-map", "1:a",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "4200k", "-bufsize", "8400k",
                "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                "-movflags", "+faststart", "-shortest",
                str(out_mp4),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )

    mb = out_mp4.stat().st_size / (1024 * 1024)
    print(f"DONE -> {out_mp4} ({mb:.2f} MB, {total_dur:.1f}s @ {fps}fps) in {time.time()-t0:.1f}s")


def main():
    ap = argparse.ArgumentParser(description="Render CurveStudio JSON Scene DSL to 1080x1920 MP4")
    ap.add_argument("storyboard", type=Path, help="Path to JSON storyboard file")
    ap.add_argument("-o", "--output", type=Path, default=Path("output.mp4"), help="Output MP4 (or PNG with --cover-only)")
    ap.add_argument("--workers", type=int, default=3, help="Parallel Playwright CDP workers (default: 3)")
    ap.add_argument("--audio", type=Path, default=None, help="Optional custom WAV/MP3 audio track")
    ap.add_argument("--qa-frames", type=Path, default=None, help="Capture 1 QA PNG per scene into this directory")
    ap.add_argument("--cover-only", action="store_true", help="Render only the 9:16 cover PNG to --output")
    args = ap.parse_args()

    proj = json.loads(args.storyboard.read_text(encoding="utf-8"))
    if args.cover_only:
        capture_qa_and_cover(proj, cover_out=args.output)
        return
    if args.qa_frames:
        capture_qa_and_cover(proj, qa_dir=args.qa_frames)
    render_mp4(proj, args.output, workers=args.workers, audio_path=args.audio)


if __name__ == "__main__":
    main()
