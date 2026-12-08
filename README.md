# CurveStudio Engine

**Programmatic JSON Scene DSL -> HTML5 Canvas 2D -> 1080x1920 30fps Motion-Graphics Video.**

Zero Sora text melting. Zero CapCut dragging. Zero paid video APIs. Built in Singapore by [@jerry_230925](https://x.com/jerry_230925).

**[Try the Live Interactive Browser Playground ->](https://xiaos.github.io/curvestudio-engine/)**

<p align="center">
  <a href="https://xiaos.github.io/curvestudio-engine/">
    <img src="./assets/demo_preview.gif" alt="CurveStudio Engine 1080x1920 JSON to Canvas 2D live motion graphics demo" width="300" />
  </a>
</p>

---

## Quick Start: JSON -> 1080p MP4 in 30 Seconds

Requires Python 3.9+ and `ffmpeg` (`brew install ffmpeg` on macOS).

```bash
git clone https://github.com/xiaos/curvestudio-engine.git
cd curvestudio-engine
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# Render the included 16-second 1080x1920 30fps sample (with procedural ambient audio)
python export_mp4.py examples/grid_law.json -o grid_law.mp4

# Optional: capture 1 QA PNG per scene before encoding, or export a 9:16 cover
python export_mp4.py examples/grid_law.json --qa-frames qa_preview/ -o grid_law.mp4
python export_mp4.py examples/grid_law.json --cover-only -o cover.png

# Optional: bring your own TTS / mastered audio track
python export_mp4.py examples/grid_law.json --audio my_voiceover.wav -o grid_law.mp4
```

On an Apple Silicon Mac mini, a 16-second 1080p 30fps clip renders in ~35 seconds across 3 parallel Playwright CDP workers.

---

## Why HTML5 Canvas 2D instead of diffusion video?

When rendering finance, macro, SaaS metrics, or technical explainers:
- Diffusion models still scramble numbers (`$377.4B`), charts, and CJK/English typography.
- Deterministic Canvas 2D keeps every chart curve, stroke, ticker, and synced caption pixel-sharp at `1080x1920 30fps`.
- **$0.00 video API cost** — ideal for AI agents (Claude Code, Gemini, Codex) generating structured JSON instead of brittle GUI timeline edits.

---

## Repo Structure

- `export_mp4.py` — Standalone multi-worker Playwright CDP -> FFmpeg CLI exporter (includes built-in procedural ambient audio bed + `--qa-frames` + `--cover-only`).
- `engine/scene_engine.js` — Universal 30/60fps Canvas 2D renderer with 8 reusable broadcast templates (`hero_stat`, `vs_comparison`, `flow_chain`, `diverging_chart`, `data_cards`, `tug_of_war`, `insight_callout`, `poll_cta`) + 9:16 cover generator.
- `engine/render_canvas.html` — Headless rendering harness (`window.loadProject`, `window.renderAt`, `window.renderCoverNow`).
- `examples/grid_law.json` — Ready-to-render 16-second 3-scene English sample.
- `index.html` — Live interactive browser playground hosted on GitHub Pages.

## Local Browser Playground

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

## License

MIT — see `LICENSE`.
