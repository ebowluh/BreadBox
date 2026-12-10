// src/controllers/uiPanels.js
import { appState } from '../core/state.js';
import { undo, redo, recordHistory, syncHistoryButtons } from '../core/history.js';
import {
  isReducedMotionActive,
  getSettings,
  updateSettings,
  KEYBIND_DEFINITIONS,
  getActiveKeybind,
  formatKeybindLabel,
} from '../core/settings.js';
import { CASE_CATALOG } from '../case/caseConfig.js';
import { initCableInspectorPanel } from './cableInspectorPanel.js';
import { initCaseSettingsPanel } from './caseSettingsPanel.js';
import { initFitBomPanel } from './fitBomPanel.js';
import { initPinnedBar } from './pinnedBar.js';
import { initNotifications } from './notifications.js';

function attachSmoothDetails(detailsEl) {
  if (!detailsEl || detailsEl.dataset.smoothBound) return;
  const summary = detailsEl.querySelector('summary');
  if (!summary) return;
  detailsEl.dataset.smoothBound = '1';

  let activeAnim = null;

  summary.addEventListener('click', (e) => {
    e.preventDefault();
    if (activeAnim) {
      activeAnim.cancel();
      activeAnim = null;
    }

    if (isReducedMotionActive()) {
      detailsEl.open = !detailsEl.open;
      return;
    }

    const cs = getComputedStyle(detailsEl);
    const padV =
      parseFloat(cs.paddingTop) +
      parseFloat(cs.paddingBottom) +
      parseFloat(cs.borderTopWidth) +
      parseFloat(cs.borderBottomWidth);

    if (detailsEl.open) {
      const startH = detailsEl.offsetHeight;
      const endH = Math.ceil(summary.offsetHeight + padV);
      detailsEl.style.overflow = 'hidden';

      activeAnim = detailsEl.animate(
        [{ height: `${startH}px` }, { height: `${endH}px` }],
        { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      activeAnim.onfinish = () => {
        detailsEl.open = false;
        detailsEl.style.height = '';
        detailsEl.style.overflow = '';
        activeAnim = null;
      };
      activeAnim.oncancel = () => {
        detailsEl.style.height = '';
        detailsEl.style.overflow = '';
        activeAnim = null;
      };
    } else {
      const startH = detailsEl.offsetHeight;
      detailsEl.style.overflow = 'hidden';
      detailsEl.open = true;
      const endH = detailsEl.offsetHeight;

      activeAnim = detailsEl.animate(
        [{ height: `${startH}px` }, { height: `${endH}px` }],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );

      Array.from(detailsEl.children).forEach((child) => {
        if (child === summary) return;
        child.animate(
          [
            { opacity: 0, transform: 'translateY(-4px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      });

      activeAnim.onfinish = () => {
        detailsEl.style.height = '';
        detailsEl.style.overflow = '';
        activeAnim = null;
      };
      activeAnim.oncancel = () => {
        detailsEl.style.height = '';
        detailsEl.style.overflow = '';
        activeAnim = null;
      };
    }
  });
}

export function initUiPanels() {
  const { cableManager, actions } = appState;

  const topbar = document.getElementById('topbar');
  const topbarHoverHint = document.getElementById('topbarHoverHint');
  const leftDock = document.getElementById('left-dock');
  const rightDock = document.getElementById('right-dock');
  const outlinerSlot = document.getElementById('rightOutlinerSlot');
  const inspectorSlot = document.getElementById('rightInspectorSlot');
  const rightDrawersSplitter = document.getElementById('rightDrawersSplitter');
  const bottomDock = document.getElementById('vpBottomDock');
  const viewportWrapEl = document.getElementById('viewport-wrap');
  const btnPopoutLeft = document.getElementById('btnPopoutLeft');
  const btnPopoutBottom = document.getElementById('btnPopoutBottom');
  const btnPopoutOutliner = document.getElementById('btnPopoutOutliner');
  const btnPopoutInspector = document.getElementById('btnPopoutInspector');
  const caseModalOverlay = document.getElementById('caseModalOverlay');
  const caseCatalogGrid = document.getElementById('caseCatalogGrid');
  const projectTitleInput = document.getElementById('projectTitleInput');
  const inspectorScroll = document.querySelector('.inspector-scroll');

  const appDialogOverlay = document.getElementById('appDialogOverlay');
  const appDialogTitle = document.getElementById('appDialogTitle');
  const appDialogMessage = document.getElementById('appDialogMessage');
  const appDialogInputWrap = document.getElementById('appDialogInputWrap');
  const appDialogInput = document.getElementById('appDialogInput');
  const btnAppDialogCancel = document.getElementById('btnAppDialogCancel');
  const btnAppDialogConfirm = document.getElementById('btnAppDialogConfirm');
  const btnCloseAppDialog = document.getElementById('btnCloseAppDialog');

  initNotifications();
  document.querySelectorAll('.faq-item').forEach(attachSmoothDetails);

  // --- REUSABLE IN-APP CONFIRM / ALERT / PROMPT MODAL ---
  let activeDialogResolve = null;
  let activeDialogMode = 'confirm';

  function closeAppDialog(accepted = false) {
    if (!appDialogOverlay) return;
    appDialogOverlay.classList.add('hidden');
    appDialogInputWrap?.classList.add('hidden');
    if (activeDialogResolve) {
      const resolve = activeDialogResolve;
      const mode = activeDialogMode;
      activeDialogResolve = null;
      activeDialogMode = 'confirm';
      if (mode === 'prompt') {
        resolve(accepted ? String(appDialogInput?.value ?? '') : null);
      } else {
        resolve(Boolean(accepted));
      }
    }
  }

  function showConfirmDialog({
    title = 'Confirm Action',
    message = '',
    confirmLabel = 'Confirm',
    confirmTone = 'rose',
    cancelLabel = 'Cancel',
    hideCancel = false,
  } = {}) {
    if (!appDialogOverlay) return Promise.resolve(false);
    if (activeDialogResolve) {
      closeAppDialog(false);
    }

    activeDialogMode = 'confirm';
    if (appDialogTitle) appDialogTitle.textContent = title;
    if (appDialogMessage) appDialogMessage.textContent = message;
    appDialogInputWrap?.classList.add('hidden');

    if (btnAppDialogCancel) {
      btnAppDialogCancel.textContent = cancelLabel;
      btnAppDialogCancel.classList.toggle('hidden', Boolean(hideCancel));
    }

    if (btnAppDialogConfirm) {
      btnAppDialogConfirm.textContent = confirmLabel;
      const toneClass = confirmTone ? `btn-${confirmTone}` : '';
      btnAppDialogConfirm.className = `btn ${toneClass}`.trim();
    }

    appDialogOverlay.classList.remove('hidden');
    setTimeout(() => {
      if (hideCancel) btnAppDialogConfirm?.focus();
      else btnAppDialogCancel?.focus();
    }, 10);

    return new Promise((resolve) => {
      activeDialogResolve = resolve;
    });
  }

  function showPromptDialog({
    title = 'Enter Value',
    message = '',
    defaultValue = '',
    placeholder = '',
    confirmLabel = 'Save',
    confirmTone = 'sage',
    cancelLabel = 'Cancel',
  } = {}) {
    if (!appDialogOverlay) return Promise.resolve(null);
    if (activeDialogResolve) {
      closeAppDialog(false);
    }

    activeDialogMode = 'prompt';
    if (appDialogTitle) appDialogTitle.textContent = title;
    if (appDialogMessage) appDialogMessage.textContent = message;

    if (appDialogInputWrap && appDialogInput) {
      appDialogInputWrap.classList.remove('hidden');
      appDialogInput.value = defaultValue ?? '';
      appDialogInput.placeholder = placeholder ?? '';
    }

    if (btnAppDialogCancel) {
      btnAppDialogCancel.textContent = cancelLabel;
      btnAppDialogCancel.classList.remove('hidden');
    }

    if (btnAppDialogConfirm) {
      btnAppDialogConfirm.textContent = confirmLabel;
      const toneClass = confirmTone ? `btn-${confirmTone}` : '';
      btnAppDialogConfirm.className = `btn ${toneClass}`.trim();
    }

    appDialogOverlay.classList.remove('hidden');
    setTimeout(() => {
      appDialogInput?.focus();
      appDialogInput?.select();
    }, 15);

    return new Promise((resolve) => {
      activeDialogResolve = resolve;
    });
  }

  function showAlertDialog({
    title = 'Notice',
    message = '',
    confirmLabel = 'OK',
    confirmTone = 'sand',
  } = {}) {
    return showConfirmDialog({
      title,
      message,
      confirmLabel,
      confirmTone,
      hideCancel: true,
    });
  }

  btnAppDialogCancel?.addEventListener('click', () => closeAppDialog(false));
  btnCloseAppDialog?.addEventListener('click', () => closeAppDialog(false));
  btnAppDialogConfirm?.addEventListener('click', () => closeAppDialog(true));
  appDialogInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      closeAppDialog(true);
    }
  });
  appDialogOverlay?.addEventListener('click', (e) => {
    if (e.target === appDialogOverlay) closeAppDialog(false);
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (!appDialogOverlay || appDialogOverlay.classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeAppDialog(false);
      }
    },
    true
  );

  document.getElementById('btnExcavateBuild')?.addEventListener('click', async () => {
    const hasAnything =
      appState.placedParts.length > 0 ||
      cableManager.cables.length > 0 ||
      Boolean(appState.cyberCase);

    if (!hasAnything) {
      actions.showNotification?.({
        id: 'excavate-empty',
        tone: 'neutral',
        title: 'Workbench Empty',
        message: 'There are no parts, enclosures, or cables to excavate.',
        duration: 2800,
      });
      return;
    }

    const confirmed = await showConfirmDialog({
      title: 'Excavate Workbench?',
      message:
        'This removes all placed parts, enclosures, and cables from the workspace. Your Parts Tray and saved files stay intact, and you can still Undo (Ctrl+Z).',
      confirmLabel: 'Excavate All',
      confirmTone: 'rose',
      cancelLabel: 'Keep Build',
    });
    if (!confirmed) return;

    actions.excavateBuild?.();
    actions.showNotification?.({
      id: 'workbench-excavated',
      tone: 'peach',
      title: 'Workbench Excavated',
      message: 'Cleared all parts, enclosures, and cables from the current build.',
      duration: 3800,
    });
  });

  // --- WINDOWS 11-STYLE AUTO-HIDE TOPBAR ON HOVER + STARTUP HINT BLINK ---
  const TOPBAR_NEAR_PX = 26;
  const TOPBAR_SUBBAR_EMPTY_PX = 34;
  const TOPBAR_KEEP_OPEN_PX = 62;
  const CLOSE_DELAY_MS = 120;
  const LEAVE_DELAY_MS = 220;
  const SUBBAR_CONTROL_PAD_X = 28;
  const SUBBAR_CONTROL_PAD_Y = 18;
  const SUBBAR_CONTROL_SELECTOR =
    'button, input, select, textarea, a, .seg-group, .subbar-label, .shop-count-label, .shop-search-wrap, .wb-subbar-group, .wb-subbar-left, .wb-subbar-right, .topbar-lid-box, .topbar-slider-box, .autosave-badge, .settings-search-wrap, .settings-saved-pill, .settings-subbar-left, .settings-subbar-right';

  let isTopbarOpen = false;
  let hasSeenTopbar = false;
  let closeDelayTimer = 0;
  let hintDelayTimer = 0;
  let lastPointerY = Infinity;
  let lastInputWasKeyboard = false;

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Tab') lastInputWasKeyboard = true;
    },
    true
  );
  window.addEventListener(
    'pointerdown',
    () => {
      lastInputWasKeyboard = false;
    },
    true
  );

  function isTopbarBootLocked() {
    return Boolean(topbar?.classList.contains('is-boot-intro'));
  }

  function hasPinnedTopbarFocus() {
    if (!topbar) return false;
    const active = document.activeElement;
    if (!active || !topbar.contains(active)) return false;
    const tag = active.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return lastInputWasKeyboard;
  }

  function getActiveFixedSubbar() {
    let subbar = null;
    if (appState.currentView === 'shop') {
      subbar = document.getElementById('storageSubbar');
    } else if (appState.currentView === 'workbench') {
      subbar = document.getElementById('workbenchSubbar');
    } else if (appState.currentView === 'settings') {
      subbar = document.getElementById('settingsSubbar');
    }
    if (!subbar || subbar.classList.contains('hidden')) return null;
    return subbar;
  }

  function isNearFixedSubbarControl(subbar, clientX, clientY) {
    if (!subbar) return false;
    const items = subbar.querySelectorAll(SUBBAR_CONTROL_SELECTOR);
    for (const el of items) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (
        clientX >= r.left - SUBBAR_CONTROL_PAD_X &&
        clientX <= r.right + SUBBAR_CONTROL_PAD_X &&
        clientY >= r.top - SUBBAR_CONTROL_PAD_Y &&
        clientY <= r.bottom + SUBBAR_CONTROL_PAD_Y
      ) {
        return true;
      }
    }
    return false;
  }

  function cancelCloseDelay() {
    if (closeDelayTimer) {
      clearTimeout(closeDelayTimer);
      closeDelayTimer = 0;
    }
  }

  function stopTopbarHint() {
    if (hintDelayTimer) {
      clearTimeout(hintDelayTimer);
      hintDelayTimer = 0;
    }
    if (topbarHoverHint) {
      topbarHoverHint.classList.remove('is-blinking');
      topbarHoverHint.style.removeProperty('--hint-count');
    }
  }

  function scheduleTopbarHint(blinkCount = 2, delayMs = 950) {
    stopTopbarHint();
    if (!topbarHoverHint || hasSeenTopbar || isTopbarOpen || getSettings().pinTopbar) return;
    hintDelayTimer = setTimeout(() => {
      hintDelayTimer = 0;
      if (hasSeenTopbar || appState.currentView !== 'home' || isTopbarBootLocked() || isTopbarOpen) {
        return;
      }
      topbarHoverHint.style.setProperty('--hint-count', String(Math.max(1, blinkCount)));
      void topbarHoverHint.offsetWidth;
      topbarHoverHint.classList.add('is-blinking');
    }, delayMs);
  }

  topbarHoverHint?.addEventListener('animationend', () => {
    topbarHoverHint.classList.remove('is-blinking');
    topbarHoverHint.style.removeProperty('--hint-count');
  });

  function setTopbarOpen(open) {
    if (getSettings().pinTopbar && !isTopbarBootLocked()) {
      hasSeenTopbar = true;
      stopTopbarHint();
      isTopbarOpen = false;
      topbar?.classList.remove('is-topbar-open');
      document.body.classList.remove('is-topbar-open');
      return;
    }
    const next = Boolean(open) && !isTopbarBootLocked();
    if (next) {
      hasSeenTopbar = true;
      stopTopbarHint();
    }
    if (isTopbarOpen === next) return;
    isTopbarOpen = next;
    topbar?.classList.toggle('is-topbar-open', next);
    document.body.classList.toggle('is-topbar-open', next);
  }

  function syncTopbarPinState() {
    const pinned = Boolean(getSettings().pinTopbar);
    const btnPin = document.getElementById('btnPinTopbar');
    if (btnPin) {
      btnPin.classList.toggle('active', pinned);
      btnPin.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      btnPin.title = pinned ? 'Top Bar Pinned (Click to Auto-Hide)' : 'Top Bar Auto-Hide (Click to Pin)';
    }
    if (pinned) {
      cancelCloseDelay();
      stopTopbarHint();
      isTopbarOpen = false;
      topbar?.classList.remove('is-topbar-open');
      document.body.classList.remove('is-topbar-open');
    }
    requestAnimationFrame(() => actions.resizeViewport?.());
  }

  document.getElementById('btnPinTopbar')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextPinned = !Boolean(getSettings().pinTopbar);
    updateSettings({ pinTopbar: nextPinned }, { immediate: true });
    appState.settings = getSettings();
    syncTopbarPinState();
    actions.refreshSettingsPage?.();
    actions.showNotification?.({
      id: 'topbar-pin-toggle',
      tone: 'neutral',
      title: nextPinned ? 'Top Bar Pinned' : 'Top Bar Auto-Hide Enabled',
      message: nextPinned
        ? 'Navigation bar will stay docked at the top.'
        : 'Move your cursor to the top edge anytime to reveal navigation.',
      duration: 2400,
    });
  });

  syncTopbarPinState();

  function scheduleTopbarClose(delayMs = CLOSE_DELAY_MS) {
    if (!isTopbarOpen || closeDelayTimer) return;
    closeDelayTimer = setTimeout(() => {
      closeDelayTimer = 0;
      if (hasPinnedTopbarFocus() || lastPointerY <= TOPBAR_KEEP_OPEN_PX) {
        return;
      }
      setTopbarOpen(false);
    }, delayMs);
  }

  if (topbar) {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        lastPointerY = e.clientY;

        if (isTopbarBootLocked()) {
          cancelCloseDelay();
          setTopbarOpen(false);
          return;
        }

        if (getSettings().pinTopbar) {
          cancelCloseDelay();
          return;
        }

        if (isTopbarOpen) {
          if (e.clientY <= TOPBAR_KEEP_OPEN_PX || topbar.matches(':hover') || hasPinnedTopbarFocus()) {
            cancelCloseDelay();
          } else {
            scheduleTopbarClose(CLOSE_DELAY_MS);
          }
          return;
        }

        if (e.buttons !== 0) return;

        const activeSubbar = getActiveFixedSubbar();
        if (activeSubbar) {
          if (
            e.clientY <= TOPBAR_SUBBAR_EMPTY_PX &&
            !isNearFixedSubbarControl(activeSubbar, e.clientX, e.clientY)
          ) {
            cancelCloseDelay();
            setTopbarOpen(true);
          }
          return;
        }

        if (e.clientY <= TOPBAR_NEAR_PX) {
          cancelCloseDelay();
          setTopbarOpen(true);
        }
      },
      { passive: true }
    );

    topbar.addEventListener('focusin', () => {
      if (isTopbarBootLocked() || !hasPinnedTopbarFocus()) return;
      cancelCloseDelay();
      setTopbarOpen(true);
    });

    topbar.addEventListener('focusout', () => {
      setTimeout(() => {
        if (!hasPinnedTopbarFocus() && lastPointerY > TOPBAR_KEEP_OPEN_PX && !topbar.matches(':hover')) {
          scheduleTopbarClose(CLOSE_DELAY_MS);
        }
      }, 0);
    });

    document.addEventListener('mouseleave', () => {
      lastPointerY = Infinity;
      if (isTopbarOpen && !hasPinnedTopbarFocus()) {
        scheduleTopbarClose(LEAVE_DELAY_MS);
      }
    });

    window.addEventListener('blur', () => {
      lastPointerY = Infinity;
      cancelCloseDelay();
      setTopbarOpen(false);
    });

    window.addEventListener('df:boot-step', (e) => {
      if (e?.detail?.step !== 'entered') return;
      if (getSettings().pinTopbar) {
        syncTopbarPinState();
      } else if (lastPointerY <= TOPBAR_NEAR_PX && !isTopbarBootLocked()) {
        setTopbarOpen(true);
      } else if (!hasSeenTopbar) {
        scheduleTopbarHint(2, 950);
      }
    });
  }

  async function loadDeviceUsername() {
    const userEl = document.getElementById('homeWelcomeUser');
    const bootUserEl = document.getElementById('homeBootUsername');
    let resolvedName = 'Builder';
    try {
      const res = await fetch('/api/system-user', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const name = String(data?.username || '').trim();
        if (name) {
          resolvedName = name;
          if (userEl) userEl.textContent = name;
          if (bootUserEl) bootUserEl.textContent = name;
        }
      }
    } catch {
      // Fallback username stays "Builder"
    } finally {
      window.__dfBootSteps = window.__dfBootSteps || {};
      window.__dfBootSteps.user = resolvedName;
      window.dispatchEvent(
        new CustomEvent('df:boot-step', { detail: { step: 'user', username: resolvedName } })
      );
    }
  }

  function syncTopbarContext() {
    // Compatibility hook
  }

  function syncLeftDrawerHandle() {
    const leftOpen = !leftDock?.classList.contains('collapsed');
    if (btnPopoutLeft) {
      btnPopoutLeft.setAttribute('aria-expanded', leftOpen ? 'true' : 'false');
      const arrow = btnPopoutLeft.querySelector('.popout-tab-arrow');
      if (arrow) arrow.textContent = leftOpen ? '◀' : '▶';
    }
  }

  function setLeftOpen(open = true, opts = {}) {
    if (!leftDock) return;
    leftDock.classList.toggle('collapsed', !open);
    syncLeftDrawerHandle();
    actions.resizeViewport?.();
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  function syncBottomDockHandle() {
    const bottomOpen = !bottomDock?.classList.contains('is-collapsed');
    if (btnPopoutBottom) {
      btnPopoutBottom.setAttribute('aria-expanded', bottomOpen ? 'true' : 'false');
      const arrow = btnPopoutBottom.querySelector('.popout-tab-arrow');
      if (arrow) arrow.textContent = bottomOpen ? '▼' : '▲';
    }
  }

  function setBottomControlsOpen(open = true, opts = {}) {
    if (!bottomDock) return;
    bottomDock.classList.toggle('is-collapsed', !open);
    syncBottomDockHandle();
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  function applyRightDrawerLayout() {
    if (!outlinerSlot || !inspectorSlot) return;
    const outOpen = !outlinerSlot.classList.contains('is-collapsed');
    const inspOpen = !inspectorSlot.classList.contains('is-collapsed');
    const ratio = Math.max(0.22, Math.min(0.78, Number(appState.rightSplitRatio) || 0.5));

    if (outOpen && inspOpen) {
      rightDrawersSplitter?.classList.remove('hidden');
      outlinerSlot.style.flex = `0 0 calc(${(ratio * 100).toFixed(2)}% - 5px)`;
      inspectorSlot.style.flex = '1 1 0%';
    } else if (outOpen && !inspOpen) {
      rightDrawersSplitter?.classList.add('hidden');
      outlinerSlot.style.flex = '1 1 0%';
      inspectorSlot.style.flex = '0 0 132px';
    } else if (!outOpen && inspOpen) {
      rightDrawersSplitter?.classList.add('hidden');
      outlinerSlot.style.flex = '0 0 152px';
      inspectorSlot.style.flex = '1 1 0%';
    } else {
      rightDrawersSplitter?.classList.add('hidden');
      outlinerSlot.style.flex = '0 0 152px';
      inspectorSlot.style.flex = '0 0 132px';
    }
  }

  function syncRightDrawerHandles() {
    const outOpen = !outlinerSlot?.classList.contains('is-collapsed');
    const inspOpen = !inspectorSlot?.classList.contains('is-collapsed');
    viewportWrapEl?.classList.toggle('has-outliner-open', outOpen);
    viewportWrapEl?.classList.toggle('has-inspector-open', inspOpen);
    if (btnPopoutOutliner) {
      btnPopoutOutliner.setAttribute('aria-expanded', outOpen ? 'true' : 'false');
      const arrow = btnPopoutOutliner.querySelector('.popout-tab-arrow');
      if (arrow) arrow.textContent = outOpen ? '▶' : '◀';
    }
    if (btnPopoutInspector) {
      btnPopoutInspector.setAttribute('aria-expanded', inspOpen ? 'true' : 'false');
      const arrow = btnPopoutInspector.querySelector('.popout-tab-arrow');
      if (arrow) arrow.textContent = inspOpen ? '▶' : '◀';
    }
    applyRightDrawerLayout();
  }

  function setOutlinerOpen(open = true, opts = {}) {
    if (!outlinerSlot) return;
    outlinerSlot.classList.toggle('is-collapsed', !open);
    syncRightDrawerHandles();
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  function setInspectorOpen(open = true, opts = {}) {
    if (!inspectorSlot) return;
    inspectorSlot.classList.toggle('is-collapsed', !open);
    syncRightDrawerHandles();
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  if (rightDrawersSplitter && rightDock) {
    let draggingRightSplit = false;
    rightDrawersSplitter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      draggingRightSplit = true;
      rightDrawersSplitter.classList.add('is-dragging');
      rightDrawersSplitter.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (!draggingRightSplit) return;
      const r = rightDock.getBoundingClientRect();
      if (r.height <= 40) return;
      const rawRatio = (e.clientY - r.top) / r.height;
      appState.rightSplitRatio = Math.max(0.22, Math.min(0.78, rawRatio));
      applyRightDrawerLayout();
    });
    const endRightSplit = () => {
      if (!draggingRightSplit) return;
      draggingRightSplit = false;
      rightDrawersSplitter.classList.remove('is-dragging');
      actions.scheduleSessionSave?.();
    };
    window.addEventListener('pointerup', endRightSplit);
    window.addEventListener('pointercancel', endRightSplit);
  }

  syncLeftDrawerHandle();
  syncBottomDockHandle();
  syncRightDrawerHandles();

  const VIEW_ORDER = { shop: 0, home: 1, workbench: 2, settings: 3 };
  const ALL_VIEWS = ['home', 'shop', 'workbench', 'settings'];
  let hasInitializedView = false;
  let cancelActiveSwipe = null;

  function setAppView(view, opts = {}) {
    const prevView = appState.currentView;
    if (hasInitializedView && prevView === view && !opts.force) {
      return;
    }

    if (cancelActiveSwipe) {
      cancelActiveSwipe();
      cancelActiveSwipe = null;
    }

    appState.currentView = view;

    try {
      actions.hideContextMenu?.();
      actions.hideHoverSpecs?.();
      actions.closeProjectsModal?.();
      closeCaseModal();
      closeShortcutsModal();
      closeAppDialog(false);
    } catch (err) {
      console.warn('View cleanup warning:', err);
    }

    document.querySelectorAll('[data-app-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.appView === view);
    });

    const isHome = view === 'home';
    const isShop = view === 'shop';
    const isWB = view === 'workbench';
    const isSettings = view === 'settings';

    topbar?.classList.toggle('is-home', isHome);
    topbar?.classList.toggle('is-workbench', isWB);
    if (!isHome) {
      topbar?.classList.remove('is-boot-intro');
      stopTopbarHint();
    }
    document.getElementById('workbenchSubbar')?.classList.toggle('hidden', !isWB);

    const prevEl = prevView ? document.getElementById(`view-${prevView}`) : null;
    const nextEl = document.getElementById(`view-${view}`);
    if (prevView === 'home' && view !== 'home') {
      prevEl?.classList.remove('is-boot-intro', 'is-boot-revealing');
      prevEl?.classList.add('has-visited');
    }
    if (isHome && nextEl && !opts.preserveScroll) {
      nextEl.scrollTop = 0;
    }

    const prefersReduced = isReducedMotionActive();
    const canSwipe =
      hasInitializedView &&
      !opts.instant &&
      !prefersReduced &&
      prevEl &&
      nextEl &&
      prevView !== view &&
      typeof nextEl.animate === 'function';

    if (canSwipe) {
      const dir =
        opts.direction === 'left' || opts.direction === 'right'
          ? opts.direction
          : (VIEW_ORDER[view] ?? 1) < (VIEW_ORDER[prevView] ?? 1)
            ? 'left'
            : 'right';

      ALL_VIEWS.forEach((v) => {
        const el = document.getElementById(`view-${v}`);
        if (!el) return;
        el.classList.remove('is-swiping', 'is-swiping-out', 'is-swiping-in');
        el.classList.toggle('active', v === view);
      });

      prevEl.classList.add('is-swiping', 'is-swiping-out');
      nextEl.classList.add('is-swiping', 'is-swiping-in');

      const outTarget = dir === 'left' ? 'translateX(42%)' : 'translateX(-42%)';
      const inStart = dir === 'left' ? 'translateX(-100%)' : 'translateX(100%)';
      const animOpts = {
        duration: 500,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
        fill: 'forwards',
      };

      const outAnim = prevEl.animate(
        [
          { transform: 'translateX(0)', opacity: 1 },
          { transform: outTarget, opacity: 0.25 },
        ],
        animOpts
      );
      const inAnim = nextEl.animate(
        [
          { transform: inStart, opacity: 0.92 },
          { transform: 'translateX(0)', opacity: 1 },
        ],
        animOpts
      );

      let cleaned = false;
      const cleanupSwipe = () => {
        if (cleaned) return;
        cleaned = true;
        try {
          outAnim.cancel();
          inAnim.cancel();
        } catch {}
        prevEl.classList.remove('is-swiping', 'is-swiping-out', 'is-swiping-in');
        nextEl.classList.remove('is-swiping', 'is-swiping-out', 'is-swiping-in');
        cancelActiveSwipe = null;
      };

      cancelActiveSwipe = cleanupSwipe;
      inAnim.onfinish = cleanupSwipe;
      inAnim.oncancel = cleanupSwipe;
    } else {
      ALL_VIEWS.forEach((v) => {
        const el = document.getElementById(`view-${v}`);
        if (!el) return;
        el.classList.remove('is-swiping', 'is-swiping-out', 'is-swiping-in');
        el.classList.toggle('active', v === view);
      });
    }

    hasInitializedView = true;

    try {
      if (isHome) {
        const homeEl = document.getElementById('view-home');
        if (homeEl && !opts.preserveScroll) homeEl.scrollTop = 0;
      } else if (isShop) {
        actions.ensureThumbnailsStarted?.();
        actions.renderTrayUIs?.();
      } else if (isWB) {
        appState.renderDirty = true;
        actions.ensureThumbnailsStarted?.();
        actions.renderTrayUIs?.();
        actions.renderFavoritesUIs?.();
        actions.syncSceneSettingsUi?.();
        const popoutCountEl = document.getElementById('popoutOutlinerCount');
    if (popoutCountEl) {
      popoutCountEl.textContent = `${appState.placedParts.length}P·${cableManager.cables.length}C`;
    }
    const popoutInspBadge = document.getElementById('popoutInspectorBadge');
    if (popoutInspBadge) {
      const hasAnySel = Boolean(appState.selectedPart || appState.selectedParts.length > 0 || cableManager.selectedCableId);
      popoutInspBadge.classList.toggle('hidden', !hasAnySel);
    }

    actions.syncTransformQuickBar?.();
        actions.syncPinnedBar?.();
        syncHistoryButtons();
        updateStatusBar();
        actions.resizeViewport?.();
      } else if (isSettings) {
        actions.refreshSettingsPage?.();
      }
      syncTopbarContext();
      if (!opts.skipSessionSave) {
        actions.scheduleSessionSave?.();
      }
    } catch (err) {
      console.error('Error initializing view:', view, err);
    }
  }

  document.querySelectorAll('[data-app-view]').forEach((btn) => {
    btn.addEventListener('click', () => setAppView(btn.dataset.appView));
  });
  document.getElementById('btnBrandHome')?.addEventListener('click', () => setAppView('home'));

  document.getElementById('btnHomeTopProjects')?.addEventListener('click', () => {
    actions.openProjectsModal?.();
  });
  document.getElementById('btnHomeTopImport')?.addEventListener('click', () => {
    document.getElementById('fileInput')?.click();
  });

  projectTitleInput?.addEventListener('input', (e) => {
    appState.projectName = e.target.value;
    syncTopbarContext();
  });
  projectTitleInput?.addEventListener('change', () => {
    appState.actions.scheduleAutosave?.();
  });
  projectTitleInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      projectTitleInput.blur();
    }
  });

  document.getElementById('btnCollapseLeft')?.addEventListener('click', () => {
    setLeftOpen(false);
  });
  btnPopoutLeft?.addEventListener('click', () => {
    setLeftOpen(leftDock?.classList.contains('collapsed'));
  });
  btnPopoutBottom?.addEventListener('click', () => {
    setBottomControlsOpen(bottomDock?.classList.contains('is-collapsed'));
  });

  document.getElementById('btnCollapseRight')?.addEventListener('click', () => {
    setOutlinerOpen(false);
  });
  btnPopoutOutliner?.addEventListener('click', () => {
    setOutlinerOpen(outlinerSlot?.classList.contains('is-collapsed'));
  });
  document.getElementById('btnCollapseInspectorDrawer')?.addEventListener('click', () => {
    setInspectorOpen(false);
  });
  btnPopoutInspector?.addEventListener('click', () => {
    setInspectorOpen(inspectorSlot?.classList.contains('is-collapsed'));
  });

  function switchLeftTab(tabId, opts = {}) {
    if (tabId === 'left-tab-outliner') {
      setOutlinerOpen(true);
      return;
    }
    const targetTab = tabId === 'left-tab-favorites' ? 'left-tab-favorites' : 'left-tab-tray';
    appState.activeLeftTab = targetTab;

    document.querySelectorAll('[data-left-tab]').forEach((btn) => {
      const active = btn.dataset.leftTab === targetTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('left-tab-tray')?.classList.toggle('active', targetTab === 'left-tab-tray');
    document.getElementById('left-tab-favorites')?.classList.toggle('active', targetTab === 'left-tab-favorites');

    if (opts.openDrawer !== false) {
      setLeftOpen(true, { skipSave: true });
    }
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  document.querySelectorAll('[data-left-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchLeftTab(btn.dataset.leftTab));
  });

  let activeSceneSub = 'env';
  let activeToolsSub = 'fit';

  function setSceneSubTab(subId) {
    activeSceneSub = ['env', 'light', 'cam'].includes(subId) ? subId : 'env';
    document.querySelectorAll('[data-scene-sub]').forEach((b) => {
      b.classList.toggle('active', b.dataset.sceneSub === activeSceneSub);
    });
    document.querySelectorAll('[data-scene-panel]').forEach((p) => {
      p.classList.toggle('hidden', p.dataset.scenePanel !== activeSceneSub);
    });
  }

  function setToolsSubTab(subId) {
    activeToolsSub = ['fit', 'power', 'bom'].includes(subId) ? subId : 'fit';
    document.querySelectorAll('[data-tools-sub]').forEach((b) => {
      b.classList.toggle('active', b.dataset.toolsSub === activeToolsSub);
    });
    document.querySelectorAll('[data-tools-panel]').forEach((p) => {
      p.classList.toggle('hidden', p.dataset.toolsPanel !== activeToolsSub);
    });
  }

  document.querySelectorAll('[data-scene-sub]').forEach((btn) => {
    btn.addEventListener('click', () => setSceneSubTab(btn.dataset.sceneSub));
  });
  document.querySelectorAll('[data-tools-sub]').forEach((btn) => {
    btn.addEventListener('click', () => setToolsSubTab(btn.dataset.toolsSub));
  });

  document.getElementById('btnEmptyPickCase')?.addEventListener('click', () => openCaseModal());
  document.getElementById('btnEmptyGoScene')?.addEventListener('click', () => switchRightTab('inspector-scene'));
  document.getElementById('btnEmptyGoCheck')?.addEventListener('click', () => {
    switchRightTab('inspector-tools');
    setToolsSubTab('fit');
    actions.runFitCheck?.();
  });

  function syncRightPanelVisibility() {
    const hasPart = Boolean(appState.selectedPart) || appState.selectedParts.length > 0;
    const hasMulti = appState.selectedParts.length > 1;
    const hasCable = Boolean(cableManager.selectedCableId);

    document.getElementById('railTabCables')?.classList.toggle('hidden', !hasCable);

    let tab = appState.activeRightTab || 'inspector-selection';
    if (tab === 'inspector-cables' && !hasCable) {
      tab = 'inspector-selection';
      appState.activeRightTab = tab;
    }

    const isSelectedGroup = tab === 'inspector-selection' || tab === 'inspector-hardware' || tab === 'inspector-cables';
    document.getElementById('topTabSelected')?.classList.toggle('active', isSelectedGroup);
    document.getElementById('topTabScene')?.classList.toggle('active', tab === 'inspector-scene');
    document.getElementById('topTabTools')?.classList.toggle('active', tab === 'inspector-tools');

    const topSelectedEl = document.getElementById('topTabSelected')?.querySelector('span');
    if (topSelectedEl) {
      topSelectedEl.textContent = hasCable ? 'Selected Cable' : hasPart ? 'Selected Part' : 'Selected';
    }

    const showSelectedSub = isSelectedGroup && Boolean(appState.selectedPart) && !hasMulti && !hasCable;
    document.getElementById('selectedSubTabs')?.classList.toggle('hidden', !showSelectedSub);
    document.getElementById('sceneSubTabs')?.classList.toggle('hidden', tab !== 'inspector-scene');
    document.getElementById('toolsSubTabs')?.classList.toggle('hidden', tab !== 'inspector-tools');

    document.querySelectorAll('#selectedSubTabs [data-right-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.rightTab === tab);
    });

    document
      .getElementById('inspectorPanel')
      ?.classList.toggle('hidden', tab !== 'inspector-selection' || !hasPart || hasMulti);
    document
      .getElementById('multiSelectPanel')
      ?.classList.toggle('hidden', tab !== 'inspector-selection' || !hasMulti);
    document
      .getElementById('selectionEmptyHint')
      ?.classList.toggle('hidden', tab !== 'inspector-selection' || hasPart || hasCable);

    document
      .getElementById('hardwarePanel')
      ?.classList.toggle('hidden', tab !== 'inspector-hardware' || !appState.selectedPart);
    document
      .getElementById('hardwareEmptyHint')
      ?.classList.toggle('hidden', tab !== 'inspector-hardware' || Boolean(appState.selectedPart));

    document.getElementById('cableInspectorPanel')?.classList.toggle('hidden', tab !== 'inspector-cables' || !hasCable);

    document.getElementById('sceneInspectorContainer')?.classList.toggle('hidden', tab !== 'inspector-scene');
    document.getElementById('toolsInspectorContainer')?.classList.toggle('hidden', tab !== 'inspector-tools');

    if (tab === 'inspector-scene') setSceneSubTab(activeSceneSub);
    if (tab === 'inspector-tools') setToolsSubTab(activeToolsSub);

    actions.syncPinnedBar?.();
  }

  function switchRightTab(tabId, opts = {}) {
    let resolved = tabId;
    if (resolved === 'inspector-case') {
      resolved = appState.activeCasePart ? 'inspector-hardware' : 'inspector-scene';
    }
    if (resolved === 'inspector-selection' && cableManager.selectedCableId && !appState.selectedPart) {
      resolved = 'inspector-cables';
    }
    if (resolved === 'inspector-cables' && !cableManager.selectedCableId) {
      resolved = 'inspector-selection';
    }
    if (opts.openDrawer !== false) {
      setInspectorOpen(true, { skipSave: true });
    }
    const changed = appState.activeRightTab !== resolved;
    appState.activeRightTab = resolved;
    syncRightPanelVisibility();
    if (changed && inspectorScroll) {
      inspectorScroll.classList.remove('is-tab-in');
      void inspectorScroll.offsetWidth;
      inspectorScroll.classList.add('is-tab-in');
    }
    if (!opts.skipSave) actions.scheduleSessionSave?.();
  }

  document.querySelectorAll('[data-right-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchRightTab(btn.dataset.rightTab));
  });

  document.getElementById('btnJumpHardwareTab')?.addEventListener('click', () => {
    switchRightTab('inspector-hardware');
  });

  function switchSidebarTab(tabId) {
    if (tabId === 'tab-case') {
      if (appState.activeCasePart) {
        actions.selectPart(appState.activeCasePart);
        switchRightTab('inspector-hardware');
      } else {
        switchRightTab('inspector-scene');
      }
    } else if (tabId === 'tab-cables') {
      switchRightTab('inspector-cables');
    } else if (tabId === 'tab-parts') {
      switchRightTab('inspector-selection');
    }
  }

  document.getElementById('btnUndo')?.addEventListener('click', () => undo());
  document.getElementById('btnRedo')?.addEventListener('click', () => redo());
  appState.transformControls?.addEventListener?.('dragging-changed', () => {
    syncHistoryButtons();
  });

  function syncEmptyQuickStart() {
    const card = document.getElementById('wbEmptyQuickStart');
    if (!card) return;
    const isEmpty = appState.placedParts.length === 0 && !appState.cyberCase;
    if (!isEmpty) {
      appState.emptyQuickStartDismissed = false;
    }
    const shouldShow = isEmpty && !appState.emptyQuickStartDismissed;
    card.classList.toggle('hidden', !shouldShow);
  }

  document.getElementById('btnQuickPickCase')?.addEventListener('click', () => {
    openCaseModal();
  });
  document.getElementById('btnQuickOpenShop')?.addEventListener('click', () => {
    setAppView('shop');
  });
  document.getElementById('btnQuickLoadExample')?.addEventListener('click', () => {
    actions.loadExampleCyberdeck?.();
  });
  document.getElementById('btnDismissEmptyQuickStart')?.addEventListener('click', () => {
    appState.emptyQuickStartDismissed = true;
    syncEmptyQuickStart();
  });

  function updateStatusBar() {
    const partsEl = document.getElementById('statusPartsCount');
    const cablesEl = document.getElementById('statusCablesCount');
    const selEl = document.getElementById('statusSelectedLabel');

    if (partsEl) {
      const n = appState.placedParts.length;
      partsEl.textContent = `${n} ${n === 1 ? 'part' : 'parts'}`;
    }
    if (cablesEl) {
      const c = cableManager.cables.length;
      cablesEl.textContent = `${c} ${c === 1 ? 'cable' : 'cables'}`;
    }
    if (selEl) {
      if (appState.selectedParts.length > 1) {
        selEl.textContent = `${appState.selectedParts.length} parts (${appState.selectedPart?.name || ''})`;
      } else if (appState.selectedPart) {
        selEl.textContent = appState.selectedPart.isLocked
          ? `${appState.selectedPart.name} (Locked)`
          : appState.selectedPart.name;
      } else if (cableManager.selectedCableId) {
        const cObj = cableManager.cables.find((c) => c.id === cableManager.selectedCableId);
        selEl.textContent = cObj?.label || `Cable #${cableManager.selectedCableId}`;
      } else {
        selEl.textContent = 'No Selection';
      }
    }

    const popoutCountEl = document.getElementById('popoutOutlinerCount');
    if (popoutCountEl) {
      popoutCountEl.textContent = `${appState.placedParts.length}P·${cableManager.cables.length}C`;
    }
    const popoutInspBadge = document.getElementById('popoutInspectorBadge');
    if (popoutInspBadge) {
      const hasAnySel = Boolean(appState.selectedPart || appState.selectedParts.length > 0 || cableManager.selectedCableId);
      popoutInspBadge.classList.toggle('hidden', !hasAnySel);
    }

    actions.syncTransformQuickBar?.();
    actions.syncPinnedBar?.();
    syncEmptyQuickStart();
    syncHistoryButtons();
    syncTopbarContext();
    actions.scheduleSessionSave?.();
  }

  function renderCaseCatalogModal() {
    caseCatalogGrid.innerHTML = '';
    const activeType = appState.cyberCase?.config.caseType || null;

    CASE_CATALOG.forEach((preset, idx) => {
      const c = preset.config;
      const card = document.createElement('button');
      card.className = `case-card ${preset.type === activeType ? 'active' : ''}`;
      card.style.setProperty('--stagger', `${Math.min(idx, 10) * 24}ms`);
      card.innerHTML = `
        <div class="case-card-top">
          <span class="case-card-title">${preset.name}</span>
          <span class="case-card-badge">${preset.badge}</span>
        </div>
        <div class="case-card-dims">${c.innerWidth.toFixed(0)} × ${c.innerDepth.toFixed(0)} × ${(c.baseInnerHeight + c.lidInnerHeight).toFixed(0)} mm</div>
        <div class="case-card-desc">${preset.description}</div>
      `;
      card.addEventListener('click', () => {
        if (appState.activeCasePart && appState.cyberCase) {
          appState.cyberCase.setCasePreset(preset.type);
          appState.activeCasePart.type = `case_${preset.type}`;
          appState.activeCasePart.name = preset.name;
          appState.activeCasePart.setSelected(appState.selectedPart === appState.activeCasePart);
          actions.syncUiFromConfig?.();
          actions.renderPartsList();
          actions.updateInspectorValues();
          syncTopbarContext();
          appState.cablesDirty = true;
          closeCaseModal();
          recordHistory();
        } else {
          closeCaseModal();
          actions.spawnPart(`case_${preset.type}`);
          syncTopbarContext();
        }
      });
      caseCatalogGrid.appendChild(card);
    });
  }

  function openCaseModal() {
    renderCaseCatalogModal();
    caseModalOverlay.classList.remove('hidden');
  }

  function closeCaseModal() {
    caseModalOverlay?.classList.add('hidden');
  }

  document.getElementById('btnOpenCaseModal')?.addEventListener('click', openCaseModal);
  document.getElementById('btnSwitchCasePanel')?.addEventListener('click', openCaseModal);
  document.getElementById('btnCloseCaseModal')?.addEventListener('click', closeCaseModal);
  caseModalOverlay.addEventListener('click', (e) => {
    if (e.target === caseModalOverlay) closeCaseModal();
  });

  document.getElementById('outlinerCaseItem')?.addEventListener('click', (e) => {
    if (e.target.closest('.outliner-icon-btn')) return;
    if (appState.activeCasePart) {
      actions.selectPart(appState.activeCasePart, { additive: e.shiftKey });
    } else {
      openCaseModal();
    }
  });

  document.getElementById('btnOutlinerAddCase')?.addEventListener('click', openCaseModal);

  // --- SHORTCUTS & QUICK TIPS MODAL ---
  const shortcutsModalOverlay = document.getElementById('shortcutsModalOverlay');
  const shortcutsModalBody = document.getElementById('shortcutsModalBody');

  function renderShortcutsModal() {
    if (!shortcutsModalBody) return;
    const esc = (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const mouseRows = [
      ['Left Click', 'Select part, cable, or click a port to wire'],
      ['Shift + Click', 'Multi-select parts to move or align together'],
      ['Right Click', 'Context menu (Snap, Duplicate, Delete, Wiring)'],
      ['Middle / LMB Drag', 'Orbit camera around build (Alt+Drag / Scroll zoom)'],
      ['Right Drag + WASD', 'Quick Fly navigation without toggling Fly mode'],
      ['1 – 6 Keys', 'Pick DuPont jumper wire color during wiring'],
      ['?', 'Open this Shortcuts & Quick Guide modal'],
    ];

    const groups = new Map();
    KEYBIND_DEFINITIONS.forEach((def) => {
      if (!groups.has(def.group)) groups.set(def.group, []);
      groups.get(def.group).push(def);
    });

    const sectionsHtml = [
      `<section class="shortcuts-group">
        <h3>Mouse &amp; 3D Navigation</h3>
        <div class="shortcuts-grid">
          ${mouseRows
            .map(
              ([k, d]) =>
                `<div class="shortcut-item"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`
            )
            .join('')}
        </div>
      </section>`,
    ];

    for (const [groupName, defs] of groups.entries()) {
      sectionsHtml.push(`
        <section class="shortcuts-group">
          <h3>${esc(groupName)}</h3>
          <div class="shortcuts-grid">
            ${defs
              .map(
                (def) =>
                  `<div class="shortcut-item"><kbd>${esc(formatKeybindLabel(getActiveKeybind(def.id)))}</kbd><span>${esc(def.label)}</span></div>`
              )
              .join('')}
          </div>
        </section>
      `);
    }

    shortcutsModalBody.innerHTML = sectionsHtml.join('');
  }

  function openShortcutsModal() {
    if (!shortcutsModalOverlay) return;
    renderShortcutsModal();
    shortcutsModalOverlay.classList.remove('hidden');
  }

  function closeShortcutsModal() {
    shortcutsModalOverlay?.classList.add('hidden');
  }

  document.getElementById('btnWorkbenchShortcuts')?.addEventListener('click', openShortcutsModal);
  document.getElementById('btnCloseShortcutsModal')?.addEventListener('click', closeShortcutsModal);
  document.getElementById('btnShortcutsDone')?.addEventListener('click', closeShortcutsModal);
  document.getElementById('btnShortcutsOpenSettings')?.addEventListener('click', () => {
    closeShortcutsModal();
    setAppView('settings');
  });
  shortcutsModalOverlay?.addEventListener('click', (e) => {
    if (e.target === shortcutsModalOverlay) closeShortcutsModal();
  });

  Object.assign(actions, {
    setAppView,
    setTopbarOpen,
    syncTopbarPinState,
    openShortcutsModal,
    closeShortcutsModal,
    switchLeftTab,
    switchRightTab,
    setLeftOpen,
    setBottomControlsOpen,
    setOutlinerOpen,
    setInspectorOpen,
    applyRightDrawerLayout,
    setSceneSubTab,
    setToolsSubTab,
    switchSidebarTab,
    syncRightPanelVisibility,
    syncTopbarContext,
    openCaseModal,
    closeCaseModal,
    updateStatusBar,
    showConfirmDialog,
    showPromptDialog,
    showAlertDialog,
  });

  loadDeviceUsername();
  syncTopbarContext();
  syncHistoryButtons();

  initCableInspectorPanel();
  initCaseSettingsPanel();
  initFitBomPanel();
  initPinnedBar();
}