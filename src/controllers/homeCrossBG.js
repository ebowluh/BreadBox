// src/controllers/homeCrossBg.js
import { appState } from '../core/state.js';
import { getSettings, isReducedMotionActive, getActiveAccentHex } from '../core/settings.js';

function hexToRgb(hex) {
  const clean = String(hex || '#d8c48a').replace('#', '');
  if (clean.length !== 6) return [236, 174, 96];
  return [
    parseInt(clean.slice(0, 2), 16) || 236,
    parseInt(clean.slice(2, 4), 16) || 174,
    parseInt(clean.slice(4, 6), 16) || 96,
  ];
}

export function initHomeCrossBg() {
  const viewHome = document.getElementById('view-home');
  const canvas = document.getElementById('homeCrossCanvas');
  if (!viewHome || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const GRID_STEP = 38;
  const CROSS_HALF = 4.3;
  const BASE_ALPHA = 0.08;
  const MIN_UI_VISIBILITY = 0.3;
  const REPEL_RADIUS = 95;
  const REPEL_MAX_PUSH = 20;

  const UI_ZONE_SPECS = [
    { selector: '#homeBootStage', pad: 8, fade: 42, fixed: true },
    { selector: '.landing-title-wrap', pad: 6, fade: 46, fixed: false },
    { selector: '.landing-tagline', pad: 6, fade: 40, fixed: false },
    { selector: '.landing-subtitle', pad: 6, fade: 44, fixed: false },
    { selector: '.landing-cta-row', pad: 6, fade: 40, fixed: false },
    { selector: '.landing-meta-line', pad: 6, fade: 38, fixed: false },
    { selector: '#homeShowcaseFrame', pad: 4, fade: 38, fixed: false },
    { selector: '#btnHomeScrollGuide', pad: 6, fade: 36, fixed: true },
    { selector: '#btnHomeSwipeShop', pad: 6, fade: 36, fixed: true },
    { selector: '#btnHomeSwipeWorkbench', pad: 6, fade: 36, fixed: true },
    { selector: '.guide-header h3', pad: 6, fade: 42, fixed: false },
    { selector: '.guide-header p', pad: 6, fade: 42, fixed: false },
    { selector: '.guide-card', pad: 4, fade: 38, fixed: false },
    { selector: '.shortcut-list', pad: 4, fade: 38, fixed: false },
    { selector: '.faq-item', pad: 4, fade: 36, fixed: false },
    { selector: '.landing-footer > span', pad: 6, fade: 38, fixed: false },
  ];

  let viewWidth = 0;
  let viewHeight = 0;
  let dpr = 1;
  let rectsDirty = true;
  let cachedZones = [];
  let frameId = 0;
  let rafHandle = 0;
  let lastNow = 0;
  let simTime = 0;
  let outlinerTransitionTimer = 0;
  let bootRevealTimerA = 0;
  let bootRevealTimerB = 0;
  let bootRevealTimerC = 0;

  const cellStates = new Map();
  const pointer = { active: false, clientX: 0, clientY: 0, x: 0, y: 0 };

  function cellKey(col, row) {
    return (row + 256) * 2048 + (col + 1024);
  }

  function isViewVisible() {
    if (document.hidden) return false;
    return viewHome.classList.contains('active') || viewHome.classList.contains('is-swiping');
  }

  function isStaticMode() {
    const s = getSettings();
    return s.backgroundMotion === 'static' || isReducedMotionActive();
  }

  function resizeCanvas() {
    const w = viewHome.clientWidth;
    const h = viewHome.clientHeight;
    if (w <= 0 || h <= 0) return;

    const nextDpr = Math.min(window.devicePixelRatio || 1, 1.25);
    if (w === viewWidth && h === viewHeight && nextDpr === dpr) return;

    viewWidth = w;
    viewHeight = h;
    dpr = nextDpr;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    rectsDirty = true;
  }

  function refreshZones() {
    rectsDirty = false;
    const viewRect = viewHome.getBoundingClientRect();
    if (viewRect.width <= 0 || viewRect.height <= 0) {
      cachedZones = [];
      return;
    }

    const scrollY = viewHome.scrollTop;
    const zones = [];

    for (const spec of UI_ZONE_SPECS) {
      const nodes = viewHome.querySelectorAll(spec.selector);
      for (const el of nodes) {
        if (!spec.fixed && el.offsetParent === null) continue;
        const style = getComputedStyle(el);
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          parseFloat(style.opacity) < 0.15
        ) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        zones.push({
          left: r.left - viewRect.left,
          right: r.right - viewRect.left,
          top: spec.fixed ? r.top - viewRect.top : r.top - viewRect.top + scrollY,
          bottom: spec.fixed ? r.bottom - viewRect.top : r.bottom - viewRect.top + scrollY,
          pad: spec.pad,
          fade: spec.fade,
          fixed: spec.fixed,
        });
      }
    }

    cachedZones = zones;
  }

  function updatePointerLocal() {
    if (!pointer.active) return;
    const viewRect = viewHome.getBoundingClientRect();
    pointer.x = pointer.clientX - viewRect.left;
    pointer.y = pointer.clientY - viewRect.top;
  }

  function computeUiVisibility(x, y, activeZones) {
    let minNorm = 1;
    for (let i = 0; i < activeZones.length; i++) {
      const z = activeZones[i];
      const dx = Math.max(z.left - z.pad - x, 0, x - (z.right + z.pad));
      const dy = Math.max(z.top - z.pad - y, 0, y - (z.bottom + z.pad));
      if (dx === 0 && dy === 0) return 0;
      const dist = Math.hypot(dx, dy);
      if (dist < z.fade) {
        const norm = dist / z.fade;
        if (norm < minNorm) minNorm = norm;
      }
    }
    return minNorm * minNorm * (3 - 2 * minNorm);
  }

  function renderFrame(now) {
    rafHandle = 0;
    if (!isViewVisible()) return;

    resizeCanvas();
    if (viewWidth <= 0 || viewHeight <= 0) {
      if (!isStaticMode()) rafHandle = requestAnimationFrame(renderFrame);
      return;
    }

    if (rectsDirty) refreshZones();
    updatePointerLocal();

    const rawDt = lastNow ? (now - lastNow) / 1000 : 0.016;
    lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    const settings = getSettings();
    const animate = settings.backgroundMotion !== 'static' && !isReducedMotionActive();
    if (animate) {
      simTime += dt;
    }

    const intensity = Math.max(0.3, Math.min(1.6, Number(settings.backgroundIntensity) || 1.0));
    const accentRgb = hexToRgb(getActiveAccentHex(settings));

    frameId++;
    const scrollY = viewHome.scrollTop;

    const activeZones = [];
    for (let i = 0; i < cachedZones.length; i++) {
      const z = cachedZones[i];
      const top = z.fixed ? z.top : z.top - scrollY;
      const bottom = z.fixed ? z.bottom : z.bottom - scrollY;
      const margin = z.pad + z.fade;
      if (bottom + margin < -40 || top - margin > viewHeight + 40) continue;
      activeZones.push({
        left: z.left,
        right: z.right,
        top,
        bottom,
        pad: z.pad,
        fade: z.fade,
      });
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    ctx.lineCap = 'round';

    const centerX = viewWidth * 0.5;
    const colStart = Math.floor((-centerX - GRID_STEP * 2) / GRID_STEP);
    const colEnd = Math.ceil((viewWidth - centerX + GRID_STEP * 2) / GRID_STEP);
    const rowStart = Math.max(0, Math.floor((scrollY - GRID_STEP * 2) / GRID_STEP));
    const rowEnd = Math.ceil((scrollY + viewHeight + GRID_STEP * 2) / GRID_STEP);

    const repelRadiusSq = REPEL_RADIUS * REPEL_RADIUS;
    const pointerActive = pointer.active && animate;

    // Batch non-heated crosses into 5 opacity buckets (cuts ~95% of 2D canvas stroke() draw calls)
    const BUCKET_COUNT = 5;
    const buckets = Array.from({ length: BUCKET_COUNT }, () => []);
    const heated = [];

    for (let row = rowStart; row <= rowEnd; row++) {
      const baseScreenY = GRID_STEP * 0.5 + row * GRID_STEP - scrollY;

      for (let col = colStart; col <= colEnd; col++) {
        const baseScreenX = centerX + (col + 0.5) * GRID_STEP;

        let waveX = 0;
        let waveY = 0;
        let waveHeight = 0;
        if (animate) {
          const primaryWave = Math.sin(simTime * 0.9 + col * 0.38 + row * 0.28);
          const secondaryWave = Math.cos(simTime * 0.65 - col * 0.24 + row * 0.42);
          waveHeight = 0.68 * primaryWave + 0.32 * secondaryWave;
          waveX = Math.sin(simTime * 0.72 + col * 0.31 - row * 0.26) * 2.0;
          waveY = -waveHeight * 2.6;
        }

        const ax = baseScreenX + waveX;
        const ay = baseScreenY + waveY;

        let targetOx = 0;
        let targetOy = 0;
        let targetHeat = 0;

        if (pointerActive) {
          const dx = ax - pointer.x;
          const dy = ay - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < repelRadiusSq) {
            const dist = Math.sqrt(distSq);
            const t = 1 - dist / REPEL_RADIUS;
            const force = t * t * (3 - 2 * t);
            const pushMag = force * REPEL_MAX_PUSH;
            if (dist > 0.5) {
              targetOx = (dx / dist) * pushMag;
              targetOy = (dy / dist) * pushMag;
            } else {
              targetOx = 0;
              targetOy = -pushMag;
            }
            targetHeat = Math.pow(t, 1.05);
          }
        }

        const key = cellKey(col, row);
        let st = cellStates.get(key);
        if (!st && (targetOx !== 0 || targetOy !== 0 || targetHeat !== 0)) {
          st = { ox: 0, oy: 0, heat: 0, seen: frameId };
          cellStates.set(key, st);
        }

        let ox = 0;
        let oy = 0;
        let heat = 0;

        if (st && animate) {
          st.seen = frameId;
          const moveMagNext = Math.abs(targetOx) + Math.abs(targetOy);
          const moveMagCurr = Math.abs(st.ox) + Math.abs(st.oy);
          const moveRate = moveMagNext > moveMagCurr ? 14 : 7;
          const heatRate = targetHeat > st.heat ? 15 : 6;
          const kMove = 1 - Math.exp(-moveRate * dt);
          const kHeat = 1 - Math.exp(-heatRate * dt);

          st.ox += (targetOx - st.ox) * kMove;
          st.oy += (targetOy - st.oy) * kMove;
          st.heat += (targetHeat - st.heat) * kHeat;

          ox = st.ox;
          oy = st.oy;
          heat = st.heat;

          if (targetHeat === 0 && Math.abs(ox) < 0.03 && Math.abs(oy) < 0.03 && heat < 0.004) {
            cellStates.delete(key);
            ox = 0;
            oy = 0;
            heat = 0;
          }
        }

        const x = ax + ox;
        const y = ay + oy;
        if (x < -28 || x > viewWidth + 28 || y < -28 || y > viewHeight + 28) continue;

        const uiSmooth = computeUiVisibility(x, y, activeZones);
        const vis = MIN_UI_VISIBILITY + (1 - MIN_UI_VISIBILITY) * uiSmooth;
        const waveLight = 1 + waveHeight * 0.42;
        const arm = CROSS_HALF * (1 + waveHeight * 0.04 + heat * 0.16);

        if (heat > 0.015) {
          const uiTone = 0.8 + 0.2 * uiSmooth;
          const idleR = (128 + waveHeight * 34) * uiTone;
          const idleG = (123 + waveHeight * 33) * uiTone;
          const idleB = (115 + waveHeight * 30) * uiTone;

          const r = Math.round(idleR + (accentRgb[0] - idleR) * heat);
          const g = Math.round(idleG + (accentRgb[1] - idleG) * heat);
          const b = Math.round(idleB + (accentRgb[2] - idleB) * heat);
          const alpha = Math.min(0.85, (BASE_ALPHA * waveLight + heat * 0.5) * vis * intensity);
          heated.push(x, y, arm, r, g, b, alpha, 1.15 + heat * 0.4);
        } else {
          const alpha = Math.min(0.85, BASE_ALPHA * waveLight * vis * intensity);
          const bIdx = Math.min(BUCKET_COUNT - 1, Math.max(0, Math.floor((alpha / (0.18 * intensity)) * BUCKET_COUNT)));
          buckets[bIdx].push(x, y, arm);
        }
      }
    }

    ctx.lineWidth = 1.15;
    for (let bIdx = 0; bIdx < BUCKET_COUNT; bIdx++) {
      const list = buckets[bIdx];
      if (list.length === 0) continue;
      const bucketAlpha = Math.min(0.85, ((bIdx + 0.5) / BUCKET_COUNT) * 0.14 * intensity);
      ctx.strokeStyle = `rgba(134, 129, 121, ${bucketAlpha.toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 3) {
        const x = list[i];
        const y = list[i + 1];
        const arm = list[i + 2];
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
      }
      ctx.stroke();
    }

    for (let i = 0; i < heated.length; i += 8) {
      const x = heated[i];
      const y = heated[i + 1];
      const arm = heated[i + 2];
      ctx.strokeStyle = `rgba(${heated[i + 3]}, ${heated[i + 4]}, ${heated[i + 5]}, ${heated[i + 6].toFixed(3)})`;
      ctx.lineWidth = heated[i + 7];
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm);
      ctx.lineTo(x, y + arm);
      ctx.stroke();
    }

    if (cellStates.size > 900) {
      for (const [k, st] of cellStates) {
        if (st.seen !== frameId) {
          cellStates.delete(k);
        }
      }
    }

    if (animate) {
      rafHandle = requestAnimationFrame(renderFrame);
    }
  }

  function startLoop() {
    if (!isViewVisible()) return;
    if (isStaticMode()) {
      stopLoop();
      renderFrame(performance.now());
      return;
    }
    if (rafHandle) return;
    lastNow = 0;
    rafHandle = requestAnimationFrame(renderFrame);
  }

  function stopLoop() {
    if (rafHandle) {
      cancelAnimationFrame(rafHandle);
      rafHandle = 0;
    }
  }

  function markZonesDirty() {
    rectsDirty = true;
    if (isViewVisible() && isStaticMode()) {
      renderFrame(performance.now());
    }
  }

  function refreshHomeBackgroundSettings() {
    rectsDirty = true;
    stopLoop();
    document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isViewVisible()) {
      startLoop();
    }
  });

  if (isViewVisible()) {
      resizeCanvas();
      startLoop();
    }
  }

  Object.assign(appState.actions, {
    refreshHomeBackgroundSettings,
  });

  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.active = true;
      pointer.clientX = e.clientX;
      pointer.clientY = e.clientY;
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    pointer.active = false;
  });

  window.addEventListener('blur', () => {
    pointer.active = false;
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    markZonesDirty();
  });

  viewHome.addEventListener('scroll', markZonesDirty, { passive: true });

  const guideSection = document.getElementById('homeGuideSection');
  guideSection?.addEventListener('toggle', markZonesDirty, true);

  const btnHomeScrollGuide = document.getElementById('btnHomeScrollGuide');
  btnHomeScrollGuide?.addEventListener('click', markZonesDirty);

  const showcaseFrame = document.getElementById('homeShowcaseFrame');
  const btnToggleHomeOutliner = document.getElementById('btnToggleHomeOutliner');
  btnToggleHomeOutliner?.addEventListener('click', () => {
    markZonesDirty();
    clearTimeout(outlinerTransitionTimer);
    outlinerTransitionTimer = setTimeout(markZonesDirty, 320);
  });
  showcaseFrame?.addEventListener('transitionend', markZonesDirty);

  window.addEventListener('df:boot-step', markZonesDirty);

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      resizeCanvas();
      markZonesDirty();
    });
    ro.observe(viewHome);
    if (showcaseFrame) ro.observe(showcaseFrame);
  }

  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(() => {
      markZonesDirty();
      if (viewHome.classList.contains('is-boot-revealing')) {
        clearTimeout(bootRevealTimerA);
        clearTimeout(bootRevealTimerB);
        clearTimeout(bootRevealTimerC);
        bootRevealTimerA = setTimeout(markZonesDirty, 560);
        bootRevealTimerB = setTimeout(markZonesDirty, 1080);
        bootRevealTimerC = setTimeout(markZonesDirty, 1780);
      }
      document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isViewVisible()) {
      startLoop();
    }
  });

  if (isViewVisible()) {
        resizeCanvas();
        startLoop();
      } else {
        stopLoop();
      }
    });
    mo.observe(viewHome, { attributes: true, attributeFilter: ['class'] });
  }

  document.fonts?.ready?.then(() => {
    markZonesDirty();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isViewVisible()) {
      startLoop();
    }
  });

  if (isViewVisible()) {
    resizeCanvas();
    markZonesDirty();
    startLoop();
  }
}