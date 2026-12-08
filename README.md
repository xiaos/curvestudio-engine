# CurveStudio Engine

**Programmatic JSON Scene DSL -> HTML5 Canvas 2D -> 1080x1920 30fps Motion-Graphics Video.**

Zero Sora text melting. Zero CapCut dragging. Built in Singapore by [@jerry_230925](https://x.com/jerry_230925).

**[Live Interactive Browser Playground ->](https://xiaos.github.io/curvestudio-engine/)**

## Why HTML5 Canvas 2D instead of diffusion video?

When rendering finance, macro, SaaS metrics, or technical explainers:
- Diffusion models scramble numbers (`$377.4B`), tickers, and axis labels.
- Deterministic Canvas 2D keeps every chart curve, typography stroke, and synced caption pixel-sharp at `1080x1920 30fps`.
- **$0.00 video API cost** in pure-vector mode — a 16-second 1080p clip renders in ~36 seconds locally on a `$600` Mac mini using 3x parallel Playwright CDP workers piped into FFmpeg.

## Included in this repo

- `engine/scene_engine.js` — Universal 30/60fps Canvas 2D renderer with 8 reusable broadcast scene templates (`hero_stat`, `vs_comparison`, `flow_chain`, `diverging_chart`, `data_cards`, `tug_of_war`, `insight_callout`, `poll_cta`) + 9:16 cover generator.
- `engine/render_canvas.html` — Minimal headless rendering harness (`window.loadProject`, `window.renderAt`, `window.renderCoverNow`).
- `index.html` — Live interactive browser playground (edit JSON live and preview at 30fps).

## Quick local preview

```bash
python3 -m http.server 8080
# Open http://localhost:8080
```

## License

MIT — see `LICENSE`.
