import { appState } from '../core/state.js';
import { getSettings, isReducedMotionActive } from '../core/settings.js';
import { getCachedAppData } from '../core/appData.js';
import { initHome3DShowcase } from './homeShowcase3D.js';
import { initHomeCrossBg } from './homeCrossBg.js';
import { initProjectsModal } from './projectsModal.js';

export function initHomeController() {
  const { actions } = appState;

  const viewHome = document.getElementById('view-home');
  const topbar = document.getElementById('topbar');
  const brandRow = viewHome?.querySelector('.landing-title-wrap, .landing-brand-row');
  const bootGreeting = document.getElementById('homeBootGreeting');
  const bootUsername = document.getElementById('homeBootUsername');
  const progressWrap = document.getElementById('homeBootProgressWrap');
  const barFill = document.getElementById('homeBootBarFill');
  const stepLabel = document.getElementById('homeBootStepLabel');
  const percentEl = document.getElementById('homeBootPercent');
  const continueBtn = document.getElementById('homeBootContinueBtn');

  function initHomeBootSequence() {
    const s = getSettings();
    const cachedSession = getCachedAppData('session');
    const resumingNonHome =
      s.restoreSession &&
      s.startupPageMode !== 'always_home' &&
      cachedSession?.lastView &&
      cachedSession.lastView !== 'home';

    const skipIntro = Boolean(s.skipIntro) || Boolean(resumingNonHome);
    if (skipIntro || !viewHome || !brandRow || !progressWrap || !continueBtn) {
      viewHome?.classList.remove('is-boot-intro', 'is-boot-revealing');
      viewHome?.classList.add('has-visited');
      topbar?.classList.remove('is-boot-intro');
      brandRow?.style.removeProperty('--boot-dy');
      if (s.skipIntro && !resumingNonHome) {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'entered' } }));
        }, 280);
      }
      return;
    }

    const IGNORED_KEYS = new Set([
      'Shift',
      'Control',
      'Alt',
      'Meta',
      'CapsLock',
      'NumLock',
      'ScrollLock',
      'F1',
      'F2',
      'F3',
      'F4',
      'F5',
      'F6',
      'F7',
      'F8',
      'F9',
      'F10',
      'F11',
      'F12',
      'Backquote',
    ]);

    const bootStart = performance.now();
    const MIN_BOOT_MS = 850;
    let userDone = Boolean(window.__dfBootSteps?.user);
    let previewDone = false;
    let currentPct = 0;
    let promptReady = false;
    let hasEntered = false;
    let barCompleteTimer = 0;
    let safetyTimer = 0;
    let revealDoneTimer = 0;

    if (userDone && bootUsername) {
      bootUsername.textContent = window.__dfBootSteps.user;
    }

    function updateBootCenterOffset() {
      if (!viewHome.classList.contains('is-boot-intro')) return;
      const prevTransition = brandRow.style.transition;
      brandRow.style.transition = 'none';
      brandRow.style.setProperty('--boot-dy', '0px');
      const rect = brandRow.getBoundingClientRect();
      const targetTop = Math.max(48, Math.round(window.innerHeight * 0.5 - rect.height - 8));
      const dy = Math.round(targetTop - rect.top);
      brandRow.style.setProperty('--boot-dy', `${dy}px`);
      void brandRow.offsetHeight;
      brandRow.style.transition = prevTransition;
    }

    function setProgress(pct, label) {
      const clamped = Math.max(currentPct, Math.min(100, Math.round(pct)));
      currentPct = clamped;
      if (barFill) barFill.style.width = `${clamped}%`;
      if (percentEl) percentEl.textContent = `${clamped}%`;
      if (stepLabel && label) stepLabel.textContent = label;
    }

    function showContinuePrompt() {
      if (promptReady || hasEntered) return;
      promptReady = true;
      clearTimeout(safetyTimer);

      const userLabel = bootUsername?.textContent?.trim() || 'Builder';
      if (bootGreeting) {
        bootGreeting.innerHTML = `
          <span>Welcome,</span>
          <strong>${userLabel.replace(/[<>&"]/g, '')}</strong>
          <span class="meta-sep">·</span>
          <span class="boot-author">BreadBox by ebowluh</span>
        `;
      }

      progressWrap.classList.add('is-done');
      setTimeout(() => {
        if (hasEntered) return;
        continueBtn.classList.add('is-visible');
        continueBtn.tabIndex = 0;
        window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'prompt' } }));
      }, 180);
    }

    function tryFinishProgress() {
      if (promptReady || hasEntered) return;
      if (userDone && previewDone) {
        setProgress(100, 'Workbench ready');
        const elapsed = performance.now() - bootStart;
        const waitMs = Math.max(240, MIN_BOOT_MS - elapsed);
        clearTimeout(barCompleteTimer);
        barCompleteTimer = setTimeout(showContinuePrompt, waitMs);
      } else if (userDone) {
        setProgress(64, 'Loading 3D preview...');
      } else if (previewDone) {
        setProgress(78, 'Verifying session...');
      }
    }

    function enterHomeFromBoot() {
      if (hasEntered || !promptReady) return;
      hasEntered = true;

      window.removeEventListener('keydown', onBootKeyDown, true);
      window.removeEventListener('resize', updateBootCenterOffset);
      viewHome.removeEventListener('pointerdown', onBootPointerDown);
      window.removeEventListener('df:boot-step', onBootStep);
      clearTimeout(barCompleteTimer);
      clearTimeout(safetyTimer);

      viewHome.scrollTop = 0;
      viewHome.classList.remove('is-boot-intro');

      if (isReducedMotionActive()) {
        viewHome.classList.remove('is-boot-revealing');
        viewHome.classList.add('has-visited');
        topbar?.classList.remove('is-boot-intro');
        brandRow.style.removeProperty('--boot-dy');
        window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'entered' } }));
        return;
      }

      viewHome.classList.add('is-boot-revealing', 'has-visited');
      topbar?.classList.remove('is-boot-intro');

      clearTimeout(revealDoneTimer);
      revealDoneTimer = setTimeout(() => {
        viewHome.classList.remove('is-boot-revealing');
        brandRow.style.removeProperty('--boot-dy');
        window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'entered' } }));
      }, 1780);
    }

    function onBootStep(e) {
      const step = e?.detail?.step;
      if (step === 'user') {
        userDone = true;
        if (e.detail.username && bootUsername) {
          bootUsername.textContent = e.detail.username;
        }
        tryFinishProgress();
      } else if (step === 'preview') {
        previewDone = true;
        tryFinishProgress();
      }
    }

    function onBootKeyDown(e) {
      if (!promptReady || hasEntered) return;
      if (e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (IGNORED_KEYS.has(e.key) || IGNORED_KEYS.has(e.code)) return;
      e.preventDefault();
      e.stopPropagation();
      enterHomeFromBoot();
    }

    function onBootPointerDown(e) {
      if (!promptReady || hasEntered) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      enterHomeFromBoot();
    }

    updateBootCenterOffset();
    document.fonts?.ready?.then(updateBootCenterOffset);
    window.addEventListener('resize', updateBootCenterOffset);
    window.addEventListener('df:boot-step', onBootStep);
    window.addEventListener('keydown', onBootKeyDown, true);
    viewHome.addEventListener('pointerdown', onBootPointerDown);
    continueBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      enterHomeFromBoot();
    });

    setProgress(24, 'Starting core modules...');
    setTimeout(() => {
      if (!promptReady && currentPct < 44) {
        setProgress(44, userDone ? 'Loading 3D preview...' : 'Checking device user...');
      }
    }, 240);

    safetyTimer = setTimeout(() => {
      userDone = true;
      previewDone = true;
      tryFinishProgress();
    }, 2800);
  }

  initHomeBootSequence();

  const btnHomeGoWorkbench = document.getElementById('btnHomeGoWorkbench');
  const btnHomeOpenShop = document.getElementById('btnHomeOpenShop');
  const btnHomeSwipeShop = document.getElementById('btnHomeSwipeShop');
  const btnHomeSwipeWorkbench = document.getElementById('btnHomeSwipeWorkbench');
  const btnHomeScrollGuide = document.getElementById('btnHomeScrollGuide');
  const scrollCueLabel = btnHomeScrollGuide?.querySelector('.scroll-cue-label');
  const homeGuideSection = document.getElementById('homeGuideSection');

  const SCROLL_FLIP_THRESHOLD = 180;
  let isScrollCueFlipped = false;
  let pendingScrollTarget = null;
  let pendingScrollTimer = 0;

  function setScrollCueFlipped(flipped) {
    if (!btnHomeScrollGuide || isScrollCueFlipped === flipped) return;
    isScrollCueFlipped = flipped;
    btnHomeScrollGuide.classList.toggle('is-flipped', flipped);
    if (scrollCueLabel) {
      scrollCueLabel.textContent = flipped ? 'Back' : 'Guide & FAQ';
    }
    btnHomeScrollGuide.title = flipped ? 'Back to top' : 'Scroll down for Guide & FAQ';
    btnHomeScrollGuide.setAttribute(
      'aria-label',
      flipped ? 'Back to top' : 'Scroll down for Guide and FAQ'
    );
  }

  function syncScrollCueState() {
    if (!viewHome) return;
    const scrollY = viewHome.scrollTop;
    if (pendingScrollTarget === 'guide') {
      if (scrollY >= SCROLL_FLIP_THRESHOLD) {
        pendingScrollTarget = null;
        clearTimeout(pendingScrollTimer);
      }
      return;
    }
    if (pendingScrollTarget === 'top') {
      if (scrollY < SCROLL_FLIP_THRESHOLD) {
        pendingScrollTarget = null;
        clearTimeout(pendingScrollTimer);
      }
      return;
    }
    setScrollCueFlipped(scrollY >= SCROLL_FLIP_THRESHOLD);
  }

  btnHomeGoWorkbench?.addEventListener('click', () => {
    actions.setAppView?.('workbench', { direction: 'right' });
  });

  btnHomeOpenShop?.addEventListener('click', () => {
    actions.setAppView?.('shop', { direction: 'left' });
  });

  btnHomeSwipeShop?.addEventListener('click', () => {
    actions.setAppView?.('shop', { direction: 'left' });
  });

  btnHomeSwipeWorkbench?.addEventListener('click', () => {
    actions.setAppView?.('workbench', { direction: 'right' });
  });

  btnHomeScrollGuide?.addEventListener('click', () => {
    clearTimeout(pendingScrollTimer);
    const behavior = isReducedMotionActive() ? 'auto' : 'smooth';
    if (isScrollCueFlipped) {
      pendingScrollTarget = 'top';
      setScrollCueFlipped(false);
      viewHome?.scrollTo({ top: 0, behavior });
    } else {
      pendingScrollTarget = 'guide';
      setScrollCueFlipped(true);
      homeGuideSection?.scrollIntoView({ behavior, block: 'start' });
    }
    pendingScrollTimer = setTimeout(() => {
      pendingScrollTarget = null;
      syncScrollCueState();
    }, 950);
  });

  viewHome?.addEventListener(
    'scroll',
    () => {
      syncScrollCueState();
      if (appState.currentView === 'home') {
        actions.scheduleSessionSave?.(450);
      }
    },
    { passive: true }
  );
  syncScrollCueState();

  const homeCueTargets = [
    { btn: btnHomeSwipeShop, arrow: btnHomeSwipeShop?.querySelector('.home-side-cue-arrow') },
    { btn: btnHomeSwipeWorkbench, arrow: btnHomeSwipeWorkbench?.querySelector('.home-side-cue-arrow') },
    { btn: btnHomeScrollGuide, arrow: btnHomeScrollGuide?.querySelector('.scroll-cue-arrow') },
  ].filter((item) => item.btn && item.arrow);

  const PROXIMITY_PX = 115;

  function distToRect(x, y, rect) {
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    return Math.hypot(dx, dy);
  }

  function updateArrowProximity(clientX, clientY) {
    if (appState.currentView !== 'home' || viewHome?.classList.contains('is-boot-intro')) {
      homeCueTargets.forEach(({ btn }) => btn.classList.remove('is-near'));
      return;
    }
    homeCueTargets.forEach(({ btn, arrow }) => {
      const arrowRect = arrow.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      if (arrowRect.width === 0 && arrowRect.height === 0) {
        btn.classList.remove('is-near');
        return;
      }
      const nearArrow = distToRect(clientX, clientY, arrowRect) <= PROXIMITY_PX;
      const insideCue = distToRect(clientX, clientY, btnRect) <= 12;
      btn.classList.toggle('is-near', nearArrow || insideCue);
    });
  }

  window.addEventListener('pointermove', (e) => {
    updateArrowProximity(e.clientX, e.clientY);
  });
  document.addEventListener('mouseleave', () => {
    homeCueTargets.forEach(({ btn }) => btn.classList.remove('is-near'));
  });

  const showcaseFrame = document.getElementById('homeShowcaseFrame');
  const showcaseChrome = showcaseFrame?.querySelector('.showcase-chrome');
  const showcaseSidebar = document.getElementById('homeShowcaseSidebar');
  const btnToggleHomeOutliner = document.getElementById('btnToggleHomeOutliner');
  const btnHomeShowcaseClose = document.getElementById('btnHomeShowcaseClose');

  btnToggleHomeOutliner?.addEventListener('click', () => {
    if (!showcaseFrame) return;
    const isOpen = showcaseFrame.classList.toggle('is-outliner-open');
    btnToggleHomeOutliner.setAttribute('aria-expanded', String(isOpen));
    btnToggleHomeOutliner.title = isOpen ? 'Hide Outliner' : 'Show Outliner';
    showcaseSidebar?.setAttribute('aria-hidden', String(!isOpen));
    actions.scheduleSessionSave?.();
  });

  const CLOSE_EASTER_EGGS = [
    {
      title: 'Nice try',
      message: "You can't close a built-in part of the home page—this cyberdeck is bolted to the frame.",
      tone: 'rose',
    },
    {
      title: 'Still bolted down',
      message: 'That red X is purely decorative hardware. It is not wired to any GPIO pin.',
      tone: 'peach',
    },
    {
      title: 'Warranty check',
      message: 'Attempting to unplug the landing preview voids your imaginary warranty.',
      tone: 'sand',
    },
    {
      title: 'Soldered to the DOM',
      message: 'Okay fine, you found the easter egg. Look at you, testing every button in the UI.',
      tone: 'lavender',
    },
  ];
  let closeEggIndex = 0;

  btnHomeShowcaseClose?.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = CLOSE_EASTER_EGGS[closeEggIndex % CLOSE_EASTER_EGGS.length];
    closeEggIndex++;
    actions.showNotification?.({
      id: 'home-close-easter-egg',
      tone: item.tone,
      title: item.title,
      message: item.message,
      duration: 7000,
    });
  });

  // Tethered magnetic drag on the showcase top bar
  if (showcaseFrame && showcaseChrome) {
    const MAX_PULL = 46;
    const PULL_CURVE = 88;
    const SPRING_K = 320;
    const SPRING_C = 28;

    let isDragging = false;
    let activePointerId = null;
    let startClientX = 0;
    let startClientY = 0;
    let originRawX = 0;
    let originRawY = 0;
    let pullX = 0;
    let pullY = 0;
    let velX = 0;
    let velY = 0;
    let springRaf = 0;
    let lastSpringTime = 0;

    function applyFrameTransform() {
      if (Math.abs(pullX) < 0.05 && Math.abs(pullY) < 0.05) {
        showcaseFrame.style.transform = '';
      } else {
        showcaseFrame.style.transform = `translate3d(${pullX.toFixed(2)}px, ${pullY.toFixed(2)}px, 0)`;
      }
    }

    function stepSpring(now) {
      springRaf = 0;
      if (isDragging) return;

      const dt = lastSpringTime ? Math.min(0.04, Math.max(0.001, (now - lastSpringTime) / 1000)) : 0.016;
      lastSpringTime = now;

      const ax = -SPRING_K * pullX - SPRING_C * velX;
      const ay = -SPRING_K * pullY - SPRING_C * velY;
      velX += ax * dt;
      velY += ay * dt;
      pullX += velX * dt;
      pullY += velY * dt;

      if (Math.hypot(pullX, pullY) < 0.14 && Math.hypot(velX, velY) < 1.2) {
        pullX = 0;
        pullY = 0;
        velX = 0;
        velY = 0;
        applyFrameTransform();
        return;
      }

      applyFrameTransform();
      springRaf = requestAnimationFrame(stepSpring);
    }

    function startSpringBack() {
      if (isReducedMotionActive()) {
        pullX = 0;
        pullY = 0;
        velX = 0;
        velY = 0;
        applyFrameTransform();
        return;
      }
      if (!springRaf) {
        lastSpringTime = 0;
        springRaf = requestAnimationFrame(stepSpring);
      }
    }

    showcaseChrome.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.showcase-close-btn, button, a, input, select')) return;

      showcaseFrame.style.animation = 'none';
      if (springRaf) {
        cancelAnimationFrame(springRaf);
        springRaf = 0;
      }

      isDragging = true;
      activePointerId = e.pointerId;
      startClientX = e.clientX;
      startClientY = e.clientY;
      velX = 0;
      velY = 0;

      const currDist = Math.hypot(pullX, pullY);
      if (currDist > 0.1) {
        const rawDist = (currDist * PULL_CURVE) / Math.max(1, MAX_PULL - currDist);
        originRawX = (pullX / currDist) * rawDist;
        originRawY = (pullY / currDist) * rawDist;
      } else {
        originRawX = 0;
        originRawY = 0;
      }

      showcaseFrame.classList.add('is-dragging');
      showcaseChrome.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const rawX = originRawX + (e.clientX - startClientX);
      const rawY = originRawY + (e.clientY - startClientY);
      const dist = Math.hypot(rawX, rawY);

      if (dist > 0.01) {
        const resisted = MAX_PULL * (dist / (dist + PULL_CURVE));
        pullX = (rawX / dist) * resisted;
        pullY = (rawY / dist) * resisted;
      } else {
        pullX = 0;
        pullY = 0;
      }

      applyFrameTransform();
    });

    const releaseDrag = (e) => {
      if (!isDragging) return;
      if (e?.pointerId !== undefined && activePointerId !== null && e.pointerId !== activePointerId) {
        return;
      }
      isDragging = false;
      activePointerId = null;
      showcaseFrame.classList.remove('is-dragging');
      startSpringBack();
    };

    window.addEventListener('pointerup', releaseDrag);
    window.addEventListener('pointercancel', releaseDrag);
    window.addEventListener('blur', () => releaseDrag());
  }

  initHomeCrossBg();

  try {
    initHome3DShowcase();
  } catch (err) {
    console.error('Home 3D showcase initialization failed:', err);
    document.getElementById('homePreviewLoader')?.classList.add('is-hidden');
    window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'preview' } }));
  }

  initProjectsModal();
}