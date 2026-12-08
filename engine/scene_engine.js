/**
 * CurveStudio Universal 30/60fps Broadcast Motion-Graphics Engine (Scene DSL v2.2)
 * Shared by:
 *   1. Live interactive Web SaaS preview (<canvas>)
 *   2. Headless Playwright + FFmpeg 1080x1920 30fps MP4 exporter
 *   3. 9:16 Broadcast Cover generator
 * V2.2 Upgrades: Frame-0 zero-fade instant hook slam + 2.5s pattern-interrupt spotlighting
 */
(function (global) {
  "use strict";

  const W = 1080;
  const H = 1920;
  const FONT = '"PingFang SC", "Noto Sans SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, "Microsoft YaHei", sans-serif';
  const MONO = '"SF Mono", Menlo, Monaco, Consolas, monospace';

  const ACCENTS = {
    gold: { stroke: "#FDE047", glow: "#F59E0B", bg: "rgba(48, 28, 6, 0.92)", soft: "#FEF08A" },
    emerald: { stroke: "#10B981", glow: "#10B981", bg: "rgba(6, 48, 36, 0.92)", soft: "#A7F3D0" },
    cyan: { stroke: "#38BDF8", glow: "#0EA5E9", bg: "rgba(8, 32, 56, 0.92)", soft: "#BAE6FD" },
    crimson: { stroke: "#F43F5E", glow: "#E11D48", bg: "rgba(68, 12, 24, 0.92)", soft: "#FECDD3" },
    violet: { stroke: "#A78BFA", glow: "#8B5CF6", bg: "rgba(32, 18, 64, 0.92)", soft: "#DDD6FE" },
  };

  const THEMES = {
    emerald_gold: {
      tickerBg: "rgba(6, 95, 70, 0.94)",
      grid: "rgba(16, 185, 129, 0.14)",
      orbA: "rgba(16, 185, 129, 0.28)",
      orbB: "rgba(245, 158, 11, 0.22)",
      progress: ["#10B981", "#FDE047"],
      primary: "#FDE047",
      secondary: "#10B981",
    },
    cyan_macro: {
      tickerBg: "rgba(12, 74, 110, 0.94)",
      grid: "rgba(56, 189, 248, 0.14)",
      orbA: "rgba(14, 165, 233, 0.30)",
      orbB: "rgba(250, 204, 21, 0.20)",
      progress: ["#38BDF8", "#FDE047"],
      primary: "#38BDF8",
      secondary: "#FDE047",
    },
    crimson_intel: {
      tickerBg: "rgba(185, 28, 28, 0.94)",
      grid: "rgba(244, 63, 94, 0.14)",
      orbA: "rgba(225, 29, 72, 0.28)",
      orbB: "rgba(16, 185, 129, 0.20)",
      progress: ["#F43F5E", "#FDE047"],
      primary: "#F43F5E",
      secondary: "#10B981",
    },
    amber_power: {
      tickerBg: "rgba(146, 64, 14, 0.94)",
      grid: "rgba(245, 158, 11, 0.14)",
      orbA: "rgba(245, 158, 11, 0.30)",
      orbB: "rgba(56, 189, 248, 0.22)",
      progress: ["#F59E0B", "#38BDF8"],
      primary: "#FDE047",
      secondary: "#38BDF8",
    },
  };

  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => clamp((v - a) / Math.max(0.0001, b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  function getAccent(name) {
    return ACCENTS[name] || ACCENTS.gold;
  }

  function getTheme(name) {
    return THEMES[name] || THEMES.cyan_macro;
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function fitFont(ctx, text, maxWidth, baseSize, minSize, weight = 900, family = FONT) {
    let size = baseSize;
    const str = String(text || "");
    while (size > minSize) {
      ctx.font = `${weight} ${size}px ${family}`;
      if (ctx.measureText(str).width <= maxWidth) break;
      size -= 2;
    }
    return `${weight} ${size}px ${family}`;
  }

  function drawStrokeText(ctx, text, x, y, font, fill, opts = {}) {
    const str = String(text || "");
    if (!str) return;
    ctx.save();
    ctx.font = font;
    ctx.textAlign = opts.align || "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = opts.strokeW || 14;
    ctx.strokeStyle = opts.stroke || "rgba(0,0,0,0.95)";
    ctx.strokeText(str, x, y);
    ctx.fillStyle = fill;
    if (opts.glow) {
      ctx.shadowColor = opts.glow;
      ctx.shadowBlur = opts.glowBlur || 24;
    }
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function drawFitText(ctx, text, x, y, maxW, baseSize, minSize, fill, opts = {}) {
    const family = opts.mono ? MONO : FONT;
    const font = fitFont(ctx, text, maxW, baseSize, minSize, opts.weight || 900, family);
    drawStrokeText(ctx, text, x, y, font, fill, opts);
  }

  function drawPill(ctx, cx, cy, text, opts = {}) {
    const str = String(text || "");
    if (!str) return;
    ctx.save();
    const maxW = opts.maxW || 920;
    const pad = opts.padX || 28;
    const font = fitFont(ctx, str, maxW - pad * 2, opts.baseSize || 30, 20, 900, opts.mono ? MONO : FONT);
    ctx.font = font;
    const tw = ctx.measureText(str).width;
    const h = opts.h || 56;
    const w = Math.min(maxW, tw + pad * 2);
    rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2);
    ctx.fillStyle = opts.fill || "rgba(14, 18, 30, 0.92)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = opts.stroke || "#FDE047";
    if (opts.glow) {
      ctx.shadowColor = opts.glow;
      ctx.shadowBlur = 18;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = opts.color || "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(str, cx, cy + 1);
    ctx.restore();
  }

  function drawFollowCTA(ctx, t, brand, tagline) {
    const pulse = 1.0 + 0.028 * Math.sin(t * 7.5);
    const label = `👉 关注「${brand || "曲线之外"}」· ${tagline || "每天看懂金融底层逻辑"}`;
    ctx.save();
    ctx.translate(W / 2, 1190);
    ctx.scale(pulse, pulse);
    drawPill(ctx, 0, 0, label, {
      baseSize: 30,
      fill: "rgba(185, 28, 28, 0.96)",
      stroke: "#FDE047",
      color: "#FFFFFF",
      glow: "#F43F5E",
      h: 64,
      padX: 30,
      maxW: 940,
    });
    ctx.restore();
  }

  function phaseEnvelope(t, start, end, isFirst, isLast) {
    const fadeIn = isFirst ? 1.0 : smooth(invLerp(start - 0.14, start + 0.34, t));
    const fadeOut = isLast ? 1.0 : 1.0 - smooth(invLerp(end - 0.32, end + 0.18, t));
    return {
      alpha: fadeIn * fadeOut,
      inP: fadeIn,
      outP: 1.0 - fadeOut,
      localT: Math.max(0, t - start),
      p: clamp((t - start) / Math.max(0.01, end - start)),
    };
  }

  function drawPlateCover(ctx, img, zoom, panX, panY, alpha = 1) {
    if (!img || !img.complete || img.naturalWidth === 0 || alpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const sc = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * sc;
    const dh = img.naturalHeight * sc;
    ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
    ctx.restore();
  }

  function drawBackdrop(ctx, t, totalDur, theme, plates, sceneIdx, numScenes) {
    // Deep obsidian base
    ctx.fillStyle = "#040711";
    ctx.fillRect(0, 0, W, H);

    const p1 = plates && plates.p1;
    const p2 = plates && plates.p2;
    const hasPlates = (p1 && p1.complete && p1.naturalWidth > 0) || (p2 && p2.complete && p2.naturalWidth > 0);

    if (hasPlates) {
      const mid = totalDur * 0.45;
      const w2 = p2 && p2.complete && p2.naturalWidth > 0 ? smooth(invLerp(mid - 0.8, mid + 0.8, t)) : 0;
      const w1 = 1.0 - w2;
      if (w1 > 0.005 && p1) {
        drawPlateCover(ctx, p1, 1.04 + 0.08 * Math.sin(t * 0.25), Math.sin(t * 0.3) * 18, Math.cos(t * 0.2) * 14, w1);
      }
      if (w2 > 0.005 && p2) {
        drawPlateCover(ctx, p2, 1.05 + 0.08 * Math.cos(t * 0.25), Math.cos(t * 0.28) * 18, Math.sin(t * 0.22) * 14, w2);
      }
    } else {
      // Procedural dark cinema volumetric nebula backdrop (zero-plate fallback)
      const ox1 = W * (0.30 + 0.16 * Math.sin(t * 0.35));
      const oy1 = H * (0.28 + 0.08 * Math.cos(t * 0.28));
      const g1 = ctx.createRadialGradient(ox1, oy1, 40, ox1, oy1, 780);
      g1.addColorStop(0, theme.orbA);
      g1.addColorStop(1, "rgba(4, 7, 17, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const ox2 = W * (0.72 + 0.14 * Math.cos(t * 0.31));
      const oy2 = H * (0.64 + 0.09 * Math.sin(t * 0.24));
      const g2 = ctx.createRadialGradient(ox2, oy2, 40, ox2, oy2, 740);
      g2.addColorStop(0, theme.orbB);
      g2.addColorStop(1, "rgba(4, 7, 17, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural rings
      ctx.save();
      ctx.translate(W / 2, H * 0.52);
      ctx.rotate(t * 0.06);
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 2;
      for (let r = 240; r <= 680; r += 110) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cinema vignette for ultra-crisp text contrast
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, "rgba(3, 6, 16, 0.84)");
    vg.addColorStop(0.28, "rgba(3, 6, 16, 0.56)");
    vg.addColorStop(0.65, "rgba(3, 6, 16, 0.60)");
    vg.addColorStop(0.84, "rgba(3, 6, 16, 0.86)");
    vg.addColorStop(1, "rgba(3, 6, 16, 0.96)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // Subtle perspective telemetry grid
    ctx.save();
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1.6;
    const sp = 115;
    const shift = (t * 28) % sp;
    for (let y = 180; y < H; y += sp) {
      ctx.beginPath();
      ctx.moveTo(0, y + shift * 0.4);
      ctx.lineTo(W, y + shift * 0.4);
      ctx.stroke();
    }
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + i * 110, 175);
      ctx.lineTo(W / 2 + i * 310, H);
      ctx.stroke();
    }
    // Floating ambient particles
    for (let i = 0; i < 24; i++) {
      const px = ((i * 197 + t * (16 + (i % 4) * 7)) % (W + 80)) - 40;
      const py = H - ((i * 233 + t * (32 + (i % 5) * 11)) % (H + 120)) + 60;
      const rad = 2.0 + (i % 3) * 1.4;
      ctx.fillStyle = i % 2 === 0 ? "rgba(253, 224, 71, 0.30)" : "rgba(56, 189, 248, 0.26)";
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLiveTicker(ctx, t, tickerText, theme) {
    const raw = (tickerText || "CURVESTUDIO · DEEP FINANCIAL & TECH INTELLIGENCE   •   ").trim();
    const txt = raw.endsWith("•") ? `${raw}   ` : `${raw}   •   `;
    ctx.save();
    ctx.fillStyle = theme.tickerBg;
    ctx.fillRect(0, 126, W, 46);
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(0, 170, W, 3);
    ctx.font = `900 23px ${MONO}`;
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const tw = Math.max(200, ctx.measureText(txt).width);
    const offset = -((t * 155) % tw);
    for (let x = offset; x < W + tw; x += tw) {
      ctx.fillText(txt, x, 149);
    }
    ctx.restore();
  }

  function drawProgress(ctx, t, totalDur, theme) {
    const p = clamp(t / Math.max(0.01, totalDur));
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, theme.progress[0]);
    g.addColorStop(1, theme.progress[1]);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, H - 10, W, 10);
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 10, W * p, 10);
  }

  function drawSubtitles(ctx, t, phrases) {
    if (!phrases || !phrases.length) return;
    let active = null;
    for (let i = 0; i < phrases.length; i++) {
      const ph = phrases[i];
      if (t >= ph.start - 0.04 && t <= ph.end + 0.08) {
        active = ph;
        break;
      }
    }
    if (!active) return;

    const text = String(active.text || "");
    const dur = Math.max(0.15, active.end - active.start);
    const prog = clamp((t - active.start) / dur);
    const chars = Array.from(text);
    const hiIdx = Math.floor(prog * chars.length);

    ctx.save();
    const font = fitFont(ctx, text, 940, 56, 36, 900, FONT);
    ctx.font = font;
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const totalW = ctx.measureText(text).width;
    let x = W / 2 - totalW / 2;
    const y = 1435;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cw = ctx.measureText(ch).width;
      const isHot = i >= hiIdx - 1 && i <= hiIdx;
      ctx.save();
      ctx.translate(x + cw / 2, y);
      if (isHot) ctx.scale(1.10, 1.10);
      ctx.lineWidth = 15;
      ctx.strokeStyle = "rgba(0,0,0,0.96)";
      ctx.textAlign = "center";
      ctx.strokeText(ch, 0, 0);
      ctx.fillStyle = isHot ? "#FDE047" : i < hiIdx ? "#FFFFFF" : "#D1D5DB";
      if (isHot) {
        ctx.shadowColor = "#F59E0B";
        ctx.shadowBlur = 20;
      }
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      x += cw;
    }
    ctx.restore();
  }

  // =========================================================================
  // 8 REUSABLE MOTION-GRAPHICS SCENE TEMPLATES
  // =========================================================================

  function renderHeroStat(ctx, scene, env, t) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const sc = lerp(1.0, 1.18, env.outP);
    ctx.translate(W / 2, H * 0.45);
    ctx.scale(sc, sc);
    ctx.translate(-W / 2, -H * 0.45);

    const acc = getAccent(scene.accent || "gold");
    // V2.2: Subtle kinetic spotlight behind hero stat from Frame 0 (zero cold dark start)
    const hookPulse = 0.88 + 0.12 * Math.sin(t * 3.4);
    const hg = ctx.createRadialGradient(W / 2, 535, 24, W / 2, 535, 360 * hookPulse);
    hg.addColorStop(0, acc.bg);
    hg.addColorStop(1, "rgba(4, 7, 17, 0)");
    ctx.fillStyle = hg;
    ctx.fillRect(W / 2 - 420, 220, 840, 620);

    if (scene.badge) {
      drawPill(ctx, W / 2, 260, scene.badge, {
        fill: acc.bg,
        stroke: acc.stroke,
        color: acc.soft,
        h: 54,
        baseSize: 28,
      });
    }
    if (scene.headline) {
      drawFitText(ctx, scene.headline, W / 2, 370, 940, 68, 42, "#FFFFFF", { strokeW: 16 });
    }

    // Animated big stat or numeric counter with Frame-0 instant impact slam (1.12 -> 1.00)
    const targetNum = typeof scene.stat_number === "number" ? scene.stat_number : null;
    let bigText = scene.big_stat || "";
    if (targetNum !== null) {
      const val = easeOutExpo(invLerp(0.0, 0.55, env.p)) * targetNum;
      const decimals = Number.isInteger(targetNum) ? 0 : 1;
      const formatted = val.toFixed(decimals);
      bigText = `${scene.stat_prefix || ""}${formatted}${scene.stat_suffix || ""}`;
    }
    if (bigText) {
      const slam = lerp(1.12, 1.0, easeOutExpo(invLerp(0.0, 0.28, env.localT)));
      const breath = 1.0 + 0.018 * Math.sin(t * 2.6);
      ctx.save();
      ctx.translate(W / 2, 535);
      ctx.scale(slam * breath, slam * breath);
      drawFitText(ctx, bigText, 0, 0, 960, 126, 62, acc.stroke, {
        strokeW: 20,
        glow: acc.glow,
        glowBlur: 32 + 10 * Math.sin(t * 3.4),
        mono: /^[0-9$¥€%.,+\-\s/A-Za-z]+$/.test(bigText),
      });
      ctx.restore();
    }

    if (scene.sub_headline) {
      drawFitText(ctx, scene.sub_headline, W / 2, 680, 940, 50, 32, acc.soft, { strokeW: 14 });
    }

    // V2.2: Metric cards visible immediately at Frame 0 (0.86 -> 1.0 snap) + 2.5s alternating spotlight
    if (scene.metric_cards && scene.metric_cards.length) {
      const cards = scene.metric_cards.slice(0, 2);
      const cw = cards.length === 1 ? 840 : 420;
      const activeIdx = cards.length > 1 ? Math.floor(env.localT / 2.5) % cards.length : 0;
      cards.forEach((mc, i) => {
        const cx = cards.length === 1 ? W / 2 : i === 0 ? W / 2 - 225 : W / 2 + 225;
        const enter = lerp(0.86, 1.0, easeOutExpo(invLerp(0.0 + i * 0.08, 0.26 + i * 0.08, env.localT)));
        const isHot = cards.length > 1 && env.localT > 0.6 && i === activeIdx;
        const spotScale = isHot ? 1.035 : (cards.length > 1 && env.localT > 0.6 ? 0.975 : 1.0);
        const mAcc = getAccent(mc.accent || (i === 0 ? "crimson" : "emerald"));
        ctx.save();
        ctx.translate(cx, 895);
        ctx.scale(enter * spotScale, enter * spotScale);
        rr(ctx, -cw / 2, -96, cw, 192, 26);
        ctx.fillStyle = mAcc.bg;
        ctx.fill();
        ctx.lineWidth = isHot ? 4.5 : 2.8;
        ctx.strokeStyle = mAcc.stroke;
        ctx.shadowColor = mAcc.glow;
        ctx.shadowBlur = isHot ? 32 : 14;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = mAcc.soft;
        ctx.font = fitFont(ctx, mc.label || "", cw - 40, 28, 20, 800);
        ctx.fillText(mc.label || "", 0, -44);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = fitFont(ctx, mc.value || "", cw - 40, 50, 30, 900);
        ctx.fillText(mc.value || "", 0, 14);
        ctx.fillStyle = "#CBD5E1";
        ctx.font = fitFont(ctx, mc.note || "", cw - 40, 24, 18, 700);
        ctx.fillText(mc.note || "", 0, 62);
        ctx.restore();
      });
    }

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: "rgba(12, 18, 34, 0.94)",
        stroke: acc.stroke,
        color: acc.stroke,
        glow: acc.glow,
        h: 58,
        baseSize: 28,
      });
    }
    ctx.restore();
  }

  function renderVsComparison(ctx, scene, env) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const zm = lerp(0.88, 1.0, env.inP) * lerp(1.0, 1.16, env.outP);
    ctx.translate(W / 2, H * 0.48);
    ctx.scale(zm, zm);
    ctx.translate(-W / 2, -H * 0.48);

    const acc = getAccent(scene.accent || "gold");
    drawFitText(ctx, scene.headline || "", W / 2, 265, 940, 62, 38, "#FFFFFF", { strokeW: 16 });
    if (scene.sub_headline) {
      drawFitText(ctx, scene.sub_headline, W / 2, 338, 920, 36, 24, acc.soft, { strokeW: 12 });
    }

    const rows = (scene.rows || []).slice(0, 3);
    const cardH = rows.length === 3 ? 202 : 246;
    const gap = rows.length === 3 ? 34 : 52;
    const startY = rows.length === 3 ? 495 : 550;

    rows.forEach((r, i) => {
      const rp = easeOutBack(invLerp(0.04 + i * 0.16, 0.28 + i * 0.16, env.p));
      if (rp <= 0.05) return;
      const rAcc = getAccent(r.accent || (i === 0 ? "cyan" : i === 1 ? "emerald" : "gold"));
      const cy = startY + i * (cardH + gap);
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(clamp(rp, 0.5, 1.03), clamp(rp, 0.5, 1.03));
      rr(ctx, -448, -cardH / 2, 896, cardH, 28);
      ctx.fillStyle = rAcc.bg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = rAcc.stroke;
      ctx.shadowColor = rAcc.glow;
      ctx.shadowBlur = 20;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = rAcc.stroke;
      ctx.font = fitFont(ctx, r.tag || "", 820, 40, 26, 900);
      ctx.fillText(r.tag || "", 0, -cardH * 0.27);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, r.title || "", 830, 38, 24, 900);
      ctx.fillText(r.title || "", 0, 4);

      ctx.fillStyle = "#CBD5E1";
      ctx.font = fitFont(ctx, r.subtitle || "", 830, 29, 20, 800);
      ctx.fillText(r.subtitle || "", 0, cardH * 0.29);
      ctx.restore();
    });

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: "rgba(38, 24, 6, 0.94)",
        stroke: "#FDE047",
        color: "#FDE047",
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderFlowChain(ctx, scene, env, t) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const zm = lerp(0.88, 1.0, env.inP) * lerp(1.0, 1.15, env.outP);
    ctx.translate(W / 2, H * 0.48);
    ctx.scale(zm, zm);
    ctx.translate(-W / 2, -H * 0.48);

    const acc = getAccent(scene.accent || "gold");
    drawFitText(ctx, scene.headline || "", W / 2, 265, 940, 60, 38, acc.stroke, { strokeW: 16, glow: acc.glow });

    const steps = (scene.steps || []).slice(0, 3);
    const ys = steps.length === 2 ? [540, 880] : [465, 725, 985];
    const hBox = 158;

    // Animated vertical glowing connectors
    for (let i = 0; i < steps.length - 1; i++) {
      const y1 = ys[i] + hBox / 2;
      const y2 = ys[i + 1] - hBox / 2;
      ctx.strokeStyle = "#FDE047";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(W / 2, y1);
      ctx.lineTo(W / 2, y2);
      ctx.stroke();

      const py = lerp(y1, y2, (t * 1.8 + i * 0.45) % 1.0);
      ctx.fillStyle = "#FDE047";
      ctx.shadowColor = "#F59E0B";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(W / 2, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    steps.forEach((st, i) => {
      const np = easeOutBack(invLerp(0.04 + i * 0.14, 0.26 + i * 0.14, env.p));
      if (np <= 0.05) return;
      const sAcc = getAccent(st.accent || (i === 0 ? "cyan" : i === 1 ? "gold" : "emerald"));
      ctx.save();
      ctx.translate(W / 2, ys[i]);
      ctx.scale(clamp(np, 0.5, 1.03), clamp(np, 0.5, 1.03));
      rr(ctx, -448, -hBox / 2, 896, hBox, 26);
      ctx.fillStyle = sAcc.bg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = sAcc.stroke;
      ctx.shadowColor = sAcc.glow;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const mainTitle = st.icon ? `${st.icon}  ${st.title || ""}` : st.title || "";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, mainTitle, 830, 38, 24, 900);
      ctx.fillText(mainTitle, 0, -24);

      ctx.fillStyle = sAcc.soft;
      ctx.font = fitFont(ctx, st.subtitle || "", 830, 29, 20, 800);
      ctx.fillText(st.subtitle || "", 0, 30);
      ctx.restore();
    });

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: "rgba(12, 18, 34, 0.94)",
        stroke: acc.stroke,
        color: acc.soft,
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderDivergingChart(ctx, scene, env) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const sc = lerp(1.0, 1.15, env.outP);
    ctx.translate(W / 2, H * 0.48);
    ctx.scale(sc, sc);
    ctx.translate(-W / 2, -H * 0.48);

    const acc = getAccent(scene.accent || "gold");
    if (scene.badge) {
      drawPill(ctx, W / 2, 245, scene.badge, {
        fill: acc.bg,
        stroke: acc.stroke,
        color: acc.soft,
        h: 52,
      });
    }
    drawFitText(ctx, scene.headline || "", W / 2, 345, 940, 62, 38, "#FFFFFF", { strokeW: 16 });
    if (scene.sub_headline) {
      drawFitText(ctx, scene.sub_headline, W / 2, 425, 940, 50, 30, acc.stroke, { strokeW: 14, glow: acc.glow });
    }

    // Chart frame
    const bx = 92, by = 495, bw = 896, bh = 540;
    rr(ctx, bx, by, bw, bh, 28);
    ctx.fillStyle = "rgba(7, 13, 26, 0.86)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.stroke();

    // Horizontal grid lines inside chart
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1.5;
    for (let g = 1; g <= 4; g++) {
      const gy = by + (bh * g) / 5;
      ctx.beginPath();
      ctx.moveTo(bx + 28, gy);
      ctx.lineTo(bx + bw - 28, gy);
      ctx.stroke();
    }

    const drawSeries = (ser, fallbackColor) => {
      if (!ser || !ser.values || ser.values.length < 2) return;
      const vals = ser.values;
      const col = getAccent(ser.accent || fallbackColor).stroke;
      const prog = easeOutExpo(invLerp(0.05, 0.72, env.p));
      const padX = 56, padY = 82;
      const innerW = bw - padX * 2;
      const innerH = bh - padY * 2;
      const pts = vals.map((v, idx) => ({
        x: bx + padX + (innerW * idx) / (vals.length - 1),
        y: by + bh - padY - innerH * clamp(v / 100, 0, 1),
      }));

      const maxSeg = prog * (pts.length - 1);
      const lastFull = Math.floor(maxSeg);
      const frac = maxSeg - lastFull;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = col;
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= lastFull && i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      let tipX = pts[Math.min(lastFull, pts.length - 1)].x;
      let tipY = pts[Math.min(lastFull, pts.length - 1)].y;
      if (lastFull < pts.length - 1) {
        tipX = lerp(pts[lastFull].x, pts[lastFull + 1].x, frac);
        tipY = lerp(pts[lastFull].y, pts[lastFull + 1].y, frac);
        ctx.lineTo(tipX, tipY);
      }
      ctx.stroke();

      // Glowing tip dot
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawSeries(scene.series_a, "crimson");
    drawSeries(scene.series_b, "emerald");

    // Legend pills inside top & bottom of chart
    if (scene.series_b && scene.series_b.label) {
      const bAcc = getAccent(scene.series_b.accent || "emerald");
      drawPill(ctx, bx + bw - 260, by + 54, scene.series_b.label, {
        fill: bAcc.bg,
        stroke: bAcc.stroke,
        color: bAcc.soft,
        h: 46,
        baseSize: 24,
        maxW: 480,
      });
    }
    if (scene.series_a && scene.series_a.label) {
      const aAcc = getAccent(scene.series_a.accent || "crimson");
      drawPill(ctx, bx + 260, by + bh - 52, scene.series_a.label, {
        fill: aAcc.bg,
        stroke: aAcc.stroke,
        color: aAcc.soft,
        h: 46,
        baseSize: 24,
        maxW: 480,
      });
    }

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1140, scene.bottom_pill, {
        fill: "rgba(12, 18, 34, 0.94)",
        stroke: acc.stroke,
        color: acc.stroke,
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderDataCards(ctx, scene, env) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const px = lerp(120, 0, env.inP) + lerp(0, -120, env.outP);
    ctx.translate(px, 0);

    const acc = getAccent(scene.accent || "cyan");
    drawFitText(ctx, scene.headline || "", W / 2, 265, 940, 60, 38, acc.stroke, { strokeW: 16, glow: acc.glow });
    if (scene.sub_headline) {
      drawFitText(ctx, scene.sub_headline, W / 2, 336, 920, 36, 24, "#E2E8F0", { strokeW: 12 });
    }

    const cards = (scene.cards || []).slice(0, 3);
    const cardH = cards.length === 2 ? 220 : 184;
    const gap = cards.length === 2 ? 50 : 38;
    const startY = cards.length === 2 ? 545 : 495;

    cards.forEach((c, i) => {
      const cp = easeOutBack(invLerp(0.04 + i * 0.14, 0.26 + i * 0.14, env.p));
      if (cp <= 0.05) return;
      const cAcc = getAccent(c.accent || scene.accent || "cyan");
      const cy = startY + i * (cardH + gap);
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(clamp(cp, 0.5, 1.03), clamp(cp, 0.5, 1.03));
      rr(ctx, -448, -cardH / 2, 896, cardH, 26);
      ctx.fillStyle = cAcc.bg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = cAcc.stroke;
      ctx.shadowColor = cAcc.glow;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const t1 = c.icon ? `${c.icon}  ${c.title || ""}` : c.title || "";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, t1, 830, 39, 24, 900);
      ctx.fillText(t1, 0, -26);

      ctx.fillStyle = cAcc.soft;
      ctx.font = fitFont(ctx, c.detail || "", 830, 29, 20, 800);
      ctx.fillText(c.detail || "", 0, 32);
      ctx.restore();
    });

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: "rgba(12, 18, 34, 0.94)",
        stroke: "#FDE047",
        color: "#FDE047",
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderTugOfWar(ctx, scene, env) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    ctx.translate(0, lerp(90, 0, env.inP));

    drawFitText(ctx, scene.headline || "", W / 2, 265, 940, 64, 38, "#FDE047", { strokeW: 16, glow: "#F59E0B" });
    if (scene.sub_headline) {
      drawFitText(ctx, scene.sub_headline, W / 2, 355, 940, 48, 30, "#FFFFFF", { strokeW: 14 });
    }

    const leftPct = clamp(typeof scene.left_pct === "number" ? scene.left_pct : 45, 15, 85);
    const animLeft = lerp(50, leftPct, easeOutExpo(invLerp(0.05, 0.55, env.p)));
    const bx = 92, by = 445, bw = 896, bh = 62;
    const splitW = bw * (animLeft / 100);

    rr(ctx, bx, by, bw, bh, 31);
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#E11D48";
    ctx.fillRect(bx, by, splitW, bh);
    ctx.fillStyle = "#059669";
    ctx.fillRect(bx + splitW, by, bw - splitW, bh);
    ctx.restore();
    rr(ctx, bx, by, bw, bh, 31);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#FDE047";
    ctx.stroke();

    // Glowing split orb
    ctx.fillStyle = "#FDE047";
    ctx.beginPath();
    ctx.arc(bx + splitW, by + bh / 2, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `900 28px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(scene.left_label || `A ${Math.round(animLeft)}%`, bx + 24, by + bh / 2);
    ctx.textAlign = "right";
    ctx.fillText(scene.right_label || `B ${Math.round(100 - animLeft)}%`, bx + bw - 24, by + bh / 2);

    const cards = (scene.cards || []).slice(0, 2);
    cards.forEach((c, i) => {
      const cp = easeOutBack(invLerp(0.10 + i * 0.14, 0.30 + i * 0.14, env.p));
      if (cp <= 0.05) return;
      const cAcc = getAccent(c.accent || (i === 0 ? "crimson" : "emerald"));
      const cy = 670 + i * 240;
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(clamp(cp, 0.5, 1.03), clamp(cp, 0.5, 1.03));
      rr(ctx, -448, -94, 896, 188, 26);
      ctx.fillStyle = cAcc.bg;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = cAcc.stroke;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const t1 = c.icon ? `${c.icon}  ${c.title || ""}` : c.title || "";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, t1, 830, 39, 24, 900);
      ctx.fillText(t1, 0, -24);
      ctx.fillStyle = cAcc.soft;
      ctx.font = fitFont(ctx, c.detail || "", 830, 29, 20, 800);
      ctx.fillText(c.detail || "", 0, 32);
      ctx.restore();
    });

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: "rgba(12, 18, 34, 0.94)",
        stroke: "#FDE047",
        color: "#FDE047",
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderInsightCallout(ctx, scene, env) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    const px = lerp(130, 0, env.inP) + lerp(0, -130, env.outP);
    ctx.translate(px, 0);

    const acc = getAccent(scene.accent || "gold");
    drawFitText(ctx, scene.headline || "", W / 2, 265, 940, 62, 38, acc.stroke, { strokeW: 16, glow: acc.glow });
    if (scene.big_metric) {
      drawFitText(ctx, scene.big_metric, W / 2, 395, 940, 82, 44, "#10B981", {
        strokeW: 18,
        glow: "#10B981",
        glowBlur: 28,
        mono: /^[0-9$¥€%.,+\-\s/A-Za-z]+$/.test(scene.big_metric),
      });
    }

    const boxY = scene.big_metric ? 510 : 395;
    const boxH = scene.big_metric ? 500 : 600;
    rr(ctx, 92, boxY, 896, boxH, 30);
    ctx.fillStyle = "rgba(8, 20, 28, 0.92)";
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = acc.stroke;
    ctx.shadowColor = acc.glow;
    ctx.shadowBlur = 20;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (scene.box_title) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, scene.box_title, 820, 42, 26, 900);
      ctx.fillText(scene.box_title, W / 2, boxY + 86);
    }

    const pts = (scene.points || []).slice(0, 3);
    pts.forEach((pt, idx) => {
      const py = boxY + 185 + idx * 92;
      ctx.fillStyle = idx === pts.length - 1 ? "#A7F3D0" : "#FDE047";
      ctx.font = fitFont(ctx, pt, 820, 36, 22, 900);
      ctx.fillText(pt, W / 2, py);
    });

    if (scene.bottom_pill) {
      drawPill(ctx, W / 2, 1145, scene.bottom_pill, {
        fill: acc.bg,
        stroke: acc.stroke,
        color: acc.soft,
        h: 58,
      });
    }
    ctx.restore();
  }

  function renderPollCta(ctx, scene, env, t, brand) {
    ctx.save();
    ctx.globalAlpha = env.alpha;
    ctx.translate(0, lerp(90, 0, env.inP));

    drawFitText(ctx, scene.headline || "", W / 2, 275, 940, 68, 40, "#FDE047", { strokeW: 16, glow: "#F59E0B" });
    if (scene.question) {
      drawFitText(ctx, scene.question, W / 2, 370, 940, 50, 30, "#FFFFFF", { strokeW: 15 });
    }

    const opts = (scene.options || []).slice(0, 3);
    const cardH = opts.length === 2 ? 168 : 144;
    const gap = opts.length === 2 ? 48 : 34;
    const startY = opts.length === 2 ? 600 : 570;

    opts.forEach((o, i) => {
      const op = easeOutBack(invLerp(0.04 + i * 0.12, 0.24 + i * 0.12, env.p));
      if (op <= 0.05) return;
      const oAcc = getAccent(o.accent || (i === 0 ? "crimson" : i === 1 ? "emerald" : "cyan"));
      const cy = startY + i * (cardH + gap);
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.scale(clamp(op, 0.5, 1.03), clamp(op, 0.5, 1.03));
      rr(ctx, -448, -cardH / 2, 896, cardH, 26);
      ctx.fillStyle = oAcc.bg;
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = oAcc.stroke;
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = fitFont(ctx, o.label || "", 830, 37, 24, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(o.label || "", 0, 0);
      ctx.restore();
    });

    drawFollowCTA(ctx, t, scene.cta_brand || brand || "曲线之外", scene.cta_tagline || "每天看懂金融底层逻辑");
    ctx.restore();
  }

  // =========================================================================
  // PUBLIC API: renderFrame & renderCover
  // =========================================================================

  function computeSceneCuts(project) {
    const scenes = project.scenes || [];
    const n = Math.max(1, scenes.length);
    const tl = project.timeline || {};
    const totalDur = tl.total_duration || project.target_duration || 48.0;

    if (tl.cuts && tl.cuts.length === n) {
      return { cuts: tl.cuts, totalDur };
    }
    // Proportional fallback based on phrase counts or equal split
    const weights = scenes.map((s) => Math.max(1, (s.phrases || []).length || 3));
    const sumW = weights.reduce((a, b) => a + b, 0);
    const cuts = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      cuts.push(Number(((acc / sumW) * totalDur).toFixed(3)));
      acc += weights[i];
    }
    return { cuts, totalDur };
  }

  function buildPreviewPhrases(project, cuts, totalDur) {
    const tl = project.timeline || {};
    if (tl.phrases && tl.phrases.length) return tl.phrases;
    // Synthesize evenly distributed preview phrases so users can scrub BEFORE generating TTS!
    const out = [];
    const scenes = project.scenes || [];
    scenes.forEach((s, idx) => {
      const sStart = cuts[idx] || 0;
      const sEnd = idx < cuts.length - 1 ? cuts[idx + 1] : totalDur;
      const list = s.phrases || [];
      if (!list.length) return;
      const seg = (sEnd - sStart) / list.length;
      list.forEach((txt, j) => {
        out.push({
          text: typeof txt === "string" ? txt : txt.display || txt.text || "",
          start: sStart + j * seg,
          end: sStart + (j + 1) * seg,
        });
      });
    });
    return out;
  }

  function renderFrame(ctx, project, t, plates) {
    if (!project) return;
    const theme = getTheme(project.theme);
    const scenes = project.scenes || [];
    const { cuts, totalDur } = computeSceneCuts(project);
    const phrases = buildPreviewPhrases(project, cuts, totalDur);

    let activeIdx = 0;
    for (let i = 0; i < cuts.length; i++) {
      if (t >= cuts[i]) activeIdx = i;
    }

    drawBackdrop(ctx, t, totalDur, theme, plates, activeIdx, scenes.length);
    drawLiveTicker(ctx, t, project.ticker, theme);

    for (let i = 0; i < scenes.length; i++) {
      const st = cuts[i];
      const en = i < cuts.length - 1 ? cuts[i + 1] : totalDur;
      const env = phaseEnvelope(t, st, en, i === 0, i === scenes.length - 1);
      if (env.alpha <= 0.01) continue;
      const sc = scenes[i];
      switch (sc.template) {
        case "hero_stat":
          renderHeroStat(ctx, sc, env, t);
          break;
        case "vs_comparison":
          renderVsComparison(ctx, sc, env);
          break;
        case "flow_chain":
          renderFlowChain(ctx, sc, env, t);
          break;
        case "diverging_chart":
          renderDivergingChart(ctx, sc, env);
          break;
        case "data_cards":
          renderDataCards(ctx, sc, env);
          break;
        case "tug_of_war":
          renderTugOfWar(ctx, sc, env);
          break;
        case "insight_callout":
          renderInsightCallout(ctx, sc, env);
          break;
        case "poll_cta":
          renderPollCta(ctx, sc, env, t, project.brand);
          break;
        default:
          renderDataCards(ctx, sc, env);
      }
    }

    drawSubtitles(ctx, t, phrases);
    drawProgress(ctx, t, totalDur, theme);
  }

  function renderCover(ctx, project, plates) {
    if (!project) return;
    const theme = getTheme(project.theme);
    const cover = project.cover || {};
    const { totalDur } = computeSceneCuts(project);

    drawBackdrop(ctx, 1.5, totalDur, theme, plates, 0, 1);

    // Extra dramatic top/bottom cover vignette
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(2, 6, 16, 0.72)");
    g.addColorStop(0.45, "rgba(2, 6, 16, 0.18)");
    g.addColorStop(1, "rgba(2, 6, 16, 0.88)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Top brand pill
    drawPill(ctx, W / 2, 235, cover.top_badge || `🔥 ${project.brand || "曲线之外"} · 深度拆解`, {
      fill: theme.tickerBg,
      stroke: "#FDE047",
      color: "#FFFFFF",
      h: 62,
      baseSize: 32,
      glow: theme.primary,
    });

    // Huge 2-line punchy cover headline
    drawFitText(ctx, cover.line1 || project.title || "", W / 2, 430, 960, 108, 56, "#FFFFFF", {
      strokeW: 22,
    });
    drawFitText(ctx, cover.line2 || "", W / 2, 565, 960, 114, 56, "#FDE047", {
      strokeW: 22,
      glow: "#F59E0B",
      glowBlur: 32,
    });

    if (cover.sub_pill) {
      drawPill(ctx, W / 2, 705, cover.sub_pill, {
        fill: "rgba(10, 18, 34, 0.94)",
        stroke: theme.secondary,
        color: "#E2E8F0",
        h: 60,
        baseSize: 30,
      });
    }

    // Optional centerpiece visual cards for bold zero-photo covers
    if (cover.hero_cards && cover.hero_cards.length === 2) {
      cover.hero_cards.forEach((hc, i) => {
        const cx = i === 0 ? W / 2 - 235 : W / 2 + 235;
        const acc = getAccent(hc.accent || (i === 0 ? "crimson" : "gold"));
        ctx.save();
        ctx.translate(cx, 1140);
        rr(ctx, -210, -170, 420, 340, 32);
        ctx.fillStyle = acc.bg;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = acc.stroke;
        ctx.shadowColor = acc.glow;
        ctx.shadowBlur = 28;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = acc.soft;
        ctx.font = fitFont(ctx, hc.tag || "", 370, 34, 22, 900);
        ctx.fillText(hc.tag || "", 0, -90);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = fitFont(ctx, hc.big || "", 370, 74, 38, 900);
        ctx.fillText(hc.big || "", 0, 6);
        ctx.fillStyle = "#CBD5E1";
        ctx.font = fitFont(ctx, hc.note || "", 370, 28, 20, 800);
        ctx.fillText(hc.note || "", 0, 96);
        ctx.restore();
      });
      // Center VS orb
      ctx.save();
      ctx.fillStyle = "#FDE047";
      ctx.shadowColor = "#F59E0B";
      ctx.shadowBlur = 26;
      ctx.beginPath();
      ctx.arc(W / 2, 1140, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#040711";
      ctx.font = `900 36px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("VS", W / 2, 1142);
      ctx.restore();
    }

    // Bottom duration + brand stamp
    const mm = Math.floor(totalDur / 60);
    const ss = Math.round(totalDur % 60);
    const durTag = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")} · 深度硬核`;
    drawPill(ctx, W / 2, 1690, `${project.brand || "曲线之外"}  |  ${durTag}`, {
      fill: "rgba(6, 10, 22, 0.92)",
      stroke: "rgba(253, 224, 71, 0.7)",
      color: "#FDE047",
      h: 56,
      baseSize: 28,
    });
  }

  global.CurveEngine = {
    W,
    H,
    THEMES,
    ACCENTS,
    computeSceneCuts,
    renderFrame,
    renderCover,
  };
})(window);
