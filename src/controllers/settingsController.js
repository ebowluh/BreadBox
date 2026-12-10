// src/controllers/settingsController.js
import { appState } from '../core/state.js';
import { saveManager } from '../core/saveManager.js';
import { isAppDataOnline, getDataDirLabel, deleteAppDataFile } from '../core/appData.js';
import {
  APP_VERSION,
  APP_SCHEMA_VERSION,
  THEME_PRESETS,
  ACCENT_PRESETS,
  BACKGROUND_MODES,
  GRAPHICS_PRESETS,
  AUTOSAVE_OPTIONS,
  KEYBIND_DEFINITIONS,
  createDefaultKeybinds,
  getSettings,
  updateSettings,
  resetAllSettings,
  applyThemeAndMotionToDom,
  eventToKeybind,
  formatKeybindLabel,
  compareSemver,
} from '../core/settings.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initSettingsController() {
  const { actions } = appState;

  const viewSettings = document.getElementById('view-settings');
  if (!viewSettings) return;

  const searchInput = document.getElementById('settingsSearchInput');
  const saveBadge = document.getElementById('settingsSaveBadge');
  const btnResetAll = document.getElementById('btnResetAllSettings');
  const sidebarVersion = document.getElementById('settingsSidebarVersion');

  const skipIntroChk = document.getElementById('setSkipIntro');
  const reducedMotionChk = document.getElementById('setReducedMotion');
  const pinTopbarChk = document.getElementById('setPinTopbar');
  const themeGrid = document.getElementById('setThemeGrid');
  const accentRow = document.getElementById('setAccentRow');
  const customAccentInput = document.getElementById('setCustomAccentHex');
  const bgTypeSelect = document.getElementById('setBgType');
  const bgMotionSelect = document.getElementById('setBgMotion');
  const bgIntensityRange = document.getElementById('setBgIntensity');
  const bgIntensityVal = document.getElementById('setBgIntensityVal');

  const gfxPresetSelect = document.getElementById('setGraphicsPreset');
  const gfxSummaryEl = document.getElementById('setGfxSummary');
  const renderScaleSelect = document.getElementById('setRenderScale');
  const shadowsChk = document.getElementById('setShadowsEnabled');
  const shadowQualitySelect = document.getElementById('setShadowQuality');
  const homePreviewChk = document.getElementById('setHomePreviewEnabled');
  const coloredPinsChk = document.getElementById('setColoredPins');

  const restoreSessionChk = document.getElementById('setRestoreSession');
  const startupPageModeSelect = document.getElementById('setStartupPageMode');
  const restoreCameraChk = document.getElementById('setRestoreCamera');
  const restoreTrayChk = document.getElementById('setRestoreTray');
  const restoreUiStateChk = document.getElementById('setRestoreUiState');
  const dataFolderNote = document.getElementById('setDataFolderNote');
  const btnSaveSessionNow = document.getElementById('btnSaveSessionNow');
  const btnClearSessionData = document.getElementById('btnClearSessionData');

  const autosaveSelect = document.getElementById('setAutosaveInterval');
  const serverPortInput = document.getElementById('setServerPort');
  const btnSaveServerPort = document.getElementById('btnSaveServerPort');
  const portStatusNote = document.getElementById('setPortStatusNote');

  const keybindsContainer = document.getElementById('setKeybindsContainer');
  const btnResetKeybinds = document.getElementById('btnResetAllKeybinds');

  const updateRepoInput = document.getElementById('setUpdateRepo');
  const btnInstallUpdate = document.getElementById('btnInstallUpdate');
  const btnCheckUpdates = document.getElementById('btnCheckUpdates');
  const btnOpenRelease = document.getElementById('btnOpenReleasePage');
  const updateStatusText = document.getElementById('setUpdateStatusText');
  const appInfoGrid = document.getElementById('setAppInfoGrid');

  let activeCategory = 'all';
  let listeningActionId = null;
  let saveFlashTimer = 0;
  let hasCheckedUpdates = false;
  let pendingUpdate = null;
  let serverConfigState = {
    online: false,
    activePort: Number(window.location.port) || 8123,
    configuredPort: null,
    restartRequired: false,
  };

  if (sidebarVersion) sidebarVersion.textContent = `v${APP_VERSION}`;
  if (updateStatusText) {
    updateStatusText.innerHTML = `Running BreadBox <strong class="mono">v${escapeHtml(APP_VERSION)}</strong>. Click Check Latest Version to compare against the latest release.`;
  }

  function flashSavedBadge(text = null) {
    if (!saveBadge) return;
    const online = isAppDataOnline();
    saveBadge.textContent = text || (online ? 'Saved to ./breadbox_data/' : 'Server Offline (Not Saved)');
    saveBadge.classList.toggle('is-saved', online);
    clearTimeout(saveFlashTimer);
    saveFlashTimer = setTimeout(() => {
      saveBadge.classList.remove('is-saved');
      saveBadge.textContent = isAppDataOnline() ? 'Saved on device' : 'Server Offline';
    }, 1700);
  }

  function applyPatch(patch, { graphics = false, background = false, rebuildParts = false, immediate = false } = {}) {
    const next = updateSettings(patch, { immediate });
    appState.settings = next;
    flashSavedBadge();
    if (rebuildParts) {
      actions.rebuildAllPartVisuals?.();
      actions.syncSceneSettingsUi?.();
    }
    if (graphics) {
      actions.applyGraphicsSettings?.();
      actions.applyHomeShowcaseSettings?.();
    }
    if (background) {
      actions.refreshHomeBackgroundSettings?.();
    }
    syncFormFromSettings();
    return next;
  }

  // --- POPULATE STATIC SELECT OPTIONS ---
  if (bgTypeSelect) {
    bgTypeSelect.innerHTML = BACKGROUND_MODES.map(
      (m) =>
        `<option value="${escapeHtml(m.id)}" ${m.enabled ? '' : 'disabled'}>${escapeHtml(m.label)}</option>`
    ).join('');
  }

  if (autosaveSelect) {
    autosaveSelect.innerHTML = AUTOSAVE_OPTIONS.map(
      (opt) => `<option value="${opt.value}">${escapeHtml(opt.label)}</option>`
    ).join('');
  }

  // --- RENDER THEME SWATCHES & ACCENTS ---
  function renderThemeControls(settings) {
    if (themeGrid) {
      themeGrid.innerHTML = '';
      Object.values(THEME_PRESETS).forEach((preset) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `theme-swatch-card ${settings.themePreset === preset.id ? 'active' : ''}`;
        btn.title = preset.desc;
        btn.innerHTML = `
          <div class="theme-swatch-bar">
            <span style="background:${preset.vars['--bg']}"></span>
            <span style="background:${preset.vars['--surface']}"></span>
            <span style="background:${preset.vars['--panel']}"></span>
            <span style="background:${preset.vars['--border-light']}"></span>
          </div>
          <div class="theme-swatch-name">${escapeHtml(preset.label)}</div>
        `;
        btn.addEventListener('click', () => applyPatch({ themePreset: preset.id }, { immediate: true }));
        themeGrid.appendChild(btn);
      });
    }

    if (accentRow) {
      accentRow.innerHTML = '';
      Object.values(ACCENT_PRESETS).forEach((acc) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `accent-dot-btn ${settings.accentPreset === acc.id ? 'active' : ''}`;
        const swatchColor = acc.id === 'custom' ? settings.customAccentHex : acc.hex;
        btn.innerHTML = `
          <span class="accent-dot-swatch" style="background:${escapeHtml(swatchColor)}"></span>
          <span>${escapeHtml(acc.label)}</span>
        `;
        btn.addEventListener('click', () => {
          applyPatch({ accentPreset: acc.id }, { background: true, immediate: true });
        });
        accentRow.appendChild(btn);
      });
    }

    if (customAccentInput) {
      customAccentInput.value = settings.customAccentHex;
    }
  }

  // --- RENDER KEYBINDINGS ---
  function getKeybindConflicts(keybinds) {
    const conflicts = new Set();
    const byCtxKey = new Map();
    KEYBIND_DEFINITIONS.forEach((def) => {
      const bind = keybinds[def.id] || def.defaultBind;
      if (!bind) return;
      const ctxKey = `${def.context}:${bind}`;
      if (byCtxKey.has(ctxKey)) {
        conflicts.add(def.id);
        conflicts.add(byCtxKey.get(ctxKey));
      } else {
        byCtxKey.set(ctxKey, def.id);
      }
    });
    return conflicts;
  }

  function renderKeybinds(settings) {
    if (!keybindsContainer) return;
    const conflicts = getKeybindConflicts(settings.keybinds || {});
    const groups = new Map();
    KEYBIND_DEFINITIONS.forEach((def) => {
      if (!groups.has(def.group)) groups.set(def.group, []);
      groups.get(def.group).push(def);
    });

    keybindsContainer.innerHTML = '';
    const query = (searchInput?.value || '').trim().toLowerCase();

    for (const [groupName, items] of groups.entries()) {
      const visibleItems = items.filter((item) => {
        if (!query) return true;
        const hay = `${groupName} ${item.label} ${item.desc} ${settings.keybinds[item.id] || ''}`.toLowerCase();
        return hay.includes(query);
      });
      if (visibleItems.length === 0) continue;

      const groupEl = document.createElement('div');
      const titleEl = document.createElement('div');
      titleEl.className = 'keybind-group-title';
      titleEl.textContent = groupName;
      groupEl.appendChild(titleEl);

      visibleItems.forEach((def) => {
        const bindVal = settings.keybinds?.[def.id] || def.defaultBind;
        const isListening = listeningActionId === def.id;
        const isConflict = conflicts.has(def.id);

        const row = document.createElement('div');
        row.className = `keybind-row ${isConflict ? 'is-conflict' : ''}`;
        row.innerHTML = `
          <div class="keybind-meta">
            <div class="keybind-label">${escapeHtml(def.label)}${isConflict ? ' <span class="part-tag tag-rose">Conflict</span>' : ''}</div>
            <div class="keybind-desc">${escapeHtml(def.desc)}</div>
          </div>
          <div class="keybind-actions">
            <button type="button" class="keybind-capture-btn ${isListening ? 'is-listening' : ''}" data-action-id="${escapeHtml(def.id)}">
              ${isListening ? 'Press key...' : escapeHtml(formatKeybindLabel(bindVal))}
            </button>
            <button type="button" class="mini-btn" data-reset-bind="${escapeHtml(def.id)}" title="Reset to ${escapeHtml(formatKeybindLabel(def.defaultBind))}" ${bindVal === def.defaultBind ? 'disabled' : ''}>↺</button>
          </div>
        `;

        row.querySelector('[data-action-id]')?.addEventListener('click', () => {
          listeningActionId = listeningActionId === def.id ? null : def.id;
          renderKeybinds(getSettings());
        });

        row.querySelector('[data-reset-bind]')?.addEventListener('click', () => {
          listeningActionId = null;
          applyPatch({ keybinds: { [def.id]: def.defaultBind } }, { immediate: true });
        });

        groupEl.appendChild(row);
      });

      keybindsContainer.appendChild(groupEl);
    }
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (!listeningActionId) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        listeningActionId = null;
        renderKeybinds(getSettings());
        return;
      }

      const combo = eventToKeybind(e);
      if (!combo) return;

      const targetId = listeningActionId;
      listeningActionId = null;
      applyPatch({ keybinds: { [targetId]: combo } }, { immediate: true });
    },
    true
  );

  // --- SERVER CONFIG & APP INFO ---
  async function refreshServerPortConfig() {
    const settings = getSettings();
    try {
      const res = await fetch('/api/server-config', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      serverConfigState = {
        online: true,
        activePort: Number(data.activePort) || 8123,
        configuredPort: Number(data.configuredPort) || 8123,
        restartRequired: Boolean(data.restartRequired),
      };
      if (serverPortInput) {
        serverPortInput.value = String(serverConfigState.configuredPort);
      }
      if (portStatusNote) {
        portStatusNote.innerHTML = serverConfigState.restartRequired
          ? `Active port: <strong class="mono">${serverConfigState.activePort}</strong> · Configured port: <strong class="mono">${serverConfigState.configuredPort}</strong> (restart <code>server.py</code> / <code>_server.bat</code> to apply).`
          : `Active &amp; configured port: <strong class="mono">${serverConfigState.activePort}</strong> (stored in <code>./breadbox_data/server_config.json</code>).`;
      }
    } catch {
      serverConfigState = {
        online: false,
        activePort: Number(window.location.port) || 8123,
        configuredPort: settings.preferredPort,
        restartRequired: false,
      };
      if (serverPortInput) {
        serverPortInput.value = String(settings.preferredPort);
      }
      if (portStatusNote) {
        portStatusNote.textContent =
          'Local Python server is offline. Run server.py or _server.bat to persist settings & session on disk.';
      }
    }
    if (dataFolderNote) {
      dataFolderNote.innerHTML = isAppDataOnline()
        ? `Continuously saved on disk at <code class="mono">${escapeHtml(getDataDirLabel())}</code> (zero browser cache).`
        : 'Server offline — start <code>_server.bat</code> or <code>server.py</code> to save to <code>./breadbox_data/</code>.';
    }
    renderAppInfoCards();
  }

  function getGpuRendererLabel() {
    try {
      const gl = appState.renderer?.getContext?.();
      if (!gl) return 'WebGL2';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const name = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (name) return String(name);
      }
      return String(gl.getParameter(gl.RENDERER) || 'WebGL');
    } catch {
      return 'WebGL';
    }
  }

  function renderAppInfoCards() {
    if (!appInfoGrid) return;
    const storageDesc = saveManager.getStorageDescription?.() || './saves/';
    const items = [
      { label: 'App Version', value: `BreadBox v${APP_VERSION}` },
      { label: 'Save Schema', value: `Version ${APP_SCHEMA_VERSION} (.json)` },
      {
        label: 'Local Server',
        value: serverConfigState.online
          ? `Online · 127.0.0.1:${serverConfigState.activePort}`
          : 'Offline (Static Mode)',
      },
      { label: 'Device Data Folder', value: getDataDirLabel() },
      { label: 'Projects Folder', value: storageDesc },
      { label: '3D Renderer', value: getGpuRendererLabel() },
      { label: 'Platform', value: navigator.platform || navigator.userAgentData?.platform || 'Web Browser' },
    ];
    appInfoGrid.innerHTML = items
      .map(
        (it) => `
      <div class="info-kv-card">
        <span class="info-kv-label">${escapeHtml(it.label)}</span>
        <span class="info-kv-value mono">${escapeHtml(it.value)}</span>
      </div>
    `
      )
      .join('');
  }

  // --- SYNC FORM FROM SETTINGS ---
  function syncFormFromSettings() {
    const s = getSettings();
    if (skipIntroChk) skipIntroChk.checked = s.skipIntro;
    if (reducedMotionChk) reducedMotionChk.checked = s.reducedMotion;
    if (pinTopbarChk) pinTopbarChk.checked = Boolean(s.pinTopbar);
    if (bgTypeSelect) bgTypeSelect.value = s.backgroundType;
    if (bgMotionSelect) bgMotionSelect.value = s.backgroundMotion;
    if (bgIntensityRange) bgIntensityRange.value = String(s.backgroundIntensity);
    if (bgIntensityVal) bgIntensityVal.textContent = `${Math.round(s.backgroundIntensity * 100)}%`;

    if (gfxPresetSelect) gfxPresetSelect.value = s.graphicsQuality;
    if (renderScaleSelect) renderScaleSelect.value = String(Number(s.renderScale));
    if (shadowsChk) shadowsChk.checked = s.shadowsEnabled;
    if (shadowQualitySelect) {
      shadowQualitySelect.value = s.shadowQuality;
      shadowQualitySelect.disabled = !s.shadowsEnabled;
    }
    if (homePreviewChk) homePreviewChk.checked = s.homePreviewEnabled;
    if (coloredPinsChk) coloredPinsChk.checked = Boolean(s.coloredPins);

    if (gfxSummaryEl) {
      const shadTxt = s.shadowsEnabled ? `${s.shadowQuality === 'standard' ? 'Standard' : 'Soft'} Shadows` : 'Shadows Off';
      const prevTxt = s.homePreviewEnabled ? 'Home 3D On' : 'Home 3D Off';
      gfxSummaryEl.textContent = `Active: ${Number(s.renderScale)}× Render Scale · ${shadTxt} · ${prevTxt}`;
    }

    if (restoreSessionChk) restoreSessionChk.checked = s.restoreSession;
    if (startupPageModeSelect) {
      startupPageModeSelect.value = s.startupPageMode;
      startupPageModeSelect.disabled = !s.restoreSession;
    }
    if (restoreCameraChk) {
      restoreCameraChk.checked = s.restoreCamera;
      restoreCameraChk.disabled = !s.restoreSession;
    }
    if (restoreTrayChk) {
      restoreTrayChk.checked = s.restoreTray;
      restoreTrayChk.disabled = !s.restoreSession;
    }
    if (restoreUiStateChk) {
      restoreUiStateChk.checked = s.restoreUiState;
      restoreUiStateChk.disabled = !s.restoreSession;
    }

    if (autosaveSelect) {
      const hasOpt = Array.from(autosaveSelect.options).some(
        (o) => Number(o.value) === Number(s.autosaveIntervalMs)
      );
      if (!hasOpt) {
        const extra = document.createElement('option');
        extra.value = String(s.autosaveIntervalMs);
        extra.textContent = `${(s.autosaveIntervalMs / 1000).toFixed(1)} seconds`;
        autosaveSelect.appendChild(extra);
      }
      autosaveSelect.value = String(s.autosaveIntervalMs);
    }

    if (updateRepoInput && document.activeElement !== updateRepoInput) {
      updateRepoInput.value = s.updateRepo;
    }

    if (updateStatusText && !hasCheckedUpdates) {
      updateStatusText.innerHTML = `Running BreadBox <strong class="mono">v${escapeHtml(APP_VERSION)}</strong>. Click Check Latest Version to compare against the latest release.`;
    }

    if (saveBadge && !saveFlashTimer) {
      saveBadge.textContent = isAppDataOnline() ? 'Saved on device' : 'Server Offline';
    }

    renderThemeControls(s);
    renderKeybinds(s);
    applySectionAndSearchFilter();
  }

  // --- CATEGORY & SEARCH FILTERING ---
  function applySectionAndSearchFilter() {
    const query = (searchInput?.value || '').trim().toLowerCase();

    viewSettings.querySelectorAll('.settings-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.settingsCat === activeCategory);
    });

    viewSettings.querySelectorAll('[data-settings-section]').forEach((sec) => {
      const cat = sec.dataset.settingsSection;
      const catMatches = query ? true : activeCategory === 'all' || cat === activeCategory;
      if (!catMatches) {
        sec.classList.add('hidden');
        return;
      }

      if (!query) {
        sec.classList.remove('hidden');
        sec.querySelectorAll('.settings-row').forEach((r) => r.classList.remove('is-filtered-out'));
        return;
      }

      if (cat === 'keybinds') {
        const hasKeyRows = sec.querySelectorAll('.keybind-row').length > 0;
        const headHit = 'shortcuts custom keybindings'.includes(query);
        sec.classList.toggle('hidden', !hasKeyRows && !headHit);
        return;
      }

      if (cat === 'about') {
        const aboutText = (sec.textContent || '').toLowerCase();
        sec.classList.toggle('hidden', !aboutText.includes(query));
        return;
      }

      let visibleCount = 0;
      sec.querySelectorAll('.settings-row').forEach((row) => {
        const hay = `${row.dataset.search || ''} ${row.textContent || ''}`.toLowerCase();
        const hit = hay.includes(query);
        row.classList.toggle('is-filtered-out', !hit);
        if (hit) visibleCount++;
      });
      sec.classList.toggle('hidden', visibleCount === 0);
    });
  }

  viewSettings.querySelectorAll('.settings-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.settingsCat || 'all';
      if (searchInput && searchInput.value) {
        searchInput.value = '';
        renderKeybinds(getSettings());
      }
      applySectionAndSearchFilter();
    });
  });

  searchInput?.addEventListener('input', () => {
    renderKeybinds(getSettings());
    applySectionAndSearchFilter();
  });

  // --- BIND CONTROL EVENTS ---
  skipIntroChk?.addEventListener('change', (e) => {
    applyPatch({ skipIntro: e.target.checked }, { immediate: true });
  });

  reducedMotionChk?.addEventListener('change', (e) => {
    applyPatch({ reducedMotion: e.target.checked }, { background: true, immediate: true });
  });

  pinTopbarChk?.addEventListener('change', (e) => {
    applyPatch({ pinTopbar: e.target.checked }, { immediate: true });
    actions.syncTopbarPinState?.();
  });

  customAccentInput?.addEventListener('input', (e) => {
    applyPatch({ accentPreset: 'custom', customAccentHex: e.target.value }, { background: true });
  });

  bgTypeSelect?.addEventListener('change', (e) => {
    applyPatch({ backgroundType: e.target.value }, { background: true, immediate: true });
  });

  bgMotionSelect?.addEventListener('change', (e) => {
    applyPatch({ backgroundMotion: e.target.value }, { background: true, immediate: true });
  });

  bgIntensityRange?.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value) || 1.0;
    if (bgIntensityVal) bgIntensityVal.textContent = `${Math.round(val * 100)}%`;
    applyPatch({ backgroundIntensity: val }, { background: true });
  });

  gfxPresetSelect?.addEventListener('change', (e) => {
    const presetKey = e.target.value;
    const preset = GRAPHICS_PRESETS[presetKey];
    if (preset) {
      applyPatch(
        {
          graphicsQuality: preset.id,
          renderScale: preset.renderScale,
          shadowsEnabled: preset.shadowsEnabled,
          shadowQuality: preset.shadowQuality,
          homePreviewEnabled: preset.homePreviewEnabled,
        },
        { graphics: true, immediate: true }
      );
    } else {
      applyPatch({ graphicsQuality: 'custom' }, { graphics: true, immediate: true });
    }
  });

  renderScaleSelect?.addEventListener('change', (e) => {
    applyPatch(
      { graphicsQuality: 'custom', renderScale: parseFloat(e.target.value) || 1.5 },
      { graphics: true, immediate: true }
    );
  });

  shadowsChk?.addEventListener('change', (e) => {
    applyPatch(
      { graphicsQuality: 'custom', shadowsEnabled: e.target.checked },
      { graphics: true, immediate: true }
    );
  });

  shadowQualitySelect?.addEventListener('change', (e) => {
    applyPatch(
      { graphicsQuality: 'custom', shadowQuality: e.target.value },
      { graphics: true, immediate: true }
    );
  });

  homePreviewChk?.addEventListener('change', (e) => {
    applyPatch(
      { graphicsQuality: 'custom', homePreviewEnabled: e.target.checked },
      { graphics: true, immediate: true }
    );
  });

  coloredPinsChk?.addEventListener('change', (e) => {
    applyPatch(
      { coloredPins: e.target.checked },
      { graphics: true, rebuildParts: true, immediate: true }
    );
  });

  restoreSessionChk?.addEventListener('change', (e) => {
    applyPatch({ restoreSession: e.target.checked }, { immediate: true });
    actions.scheduleSessionSave?.();
  });

  startupPageModeSelect?.addEventListener('change', (e) => {
    applyPatch({ startupPageMode: e.target.value }, { immediate: true });
  });

  restoreCameraChk?.addEventListener('change', (e) => {
    applyPatch({ restoreCamera: e.target.checked }, { immediate: true });
    actions.scheduleSessionSave?.();
  });

  restoreTrayChk?.addEventListener('change', (e) => {
    applyPatch({ restoreTray: e.target.checked }, { immediate: true });
    actions.scheduleSessionSave?.();
  });

  restoreUiStateChk?.addEventListener('change', (e) => {
    applyPatch({ restoreUiState: e.target.checked }, { immediate: true });
    actions.scheduleSessionSave?.();
  });

  btnSaveSessionNow?.addEventListener('click', async () => {
    const ok = await actions.saveSessionNow?.();
    actions.showNotification?.({
      id: 'session-saved-now',
      tone: ok ? 'sage' : 'rose',
      title: ok ? 'Session Saved' : 'Server Offline',
      message: ok
        ? 'Saved live build, camera, tray, and active page to ./breadbox_data/session.json.'
        : 'Could not reach server.py. Run _server.bat to persist to ./breadbox_data/.',
      duration: 3600,
    });
  });

  btnClearSessionData?.addEventListener('click', async () => {
    const ok = await actions.showConfirmDialog?.({
      title: 'Clear Saved Session?',
      message:
        'Deletes ./breadbox_data/session.json so next startup begins with a blank Workbench. Your named projects in ./saves/ and Settings are untouched.',
      confirmLabel: 'Clear Session',
      confirmTone: 'rose',
    });
    if (!ok) return;
    await deleteAppDataFile('session');
    actions.showNotification?.({
      id: 'session-cleared',
      tone: 'peach',
      title: 'Session Cleared',
      message: 'Removed ./breadbox_data/session.json.',
      duration: 3600,
    });
  });

  autosaveSelect?.addEventListener('change', (e) => {
    const ms = Number(e.target.value);
    applyPatch({ autosaveIntervalMs: ms }, { immediate: true });
    actions.syncAutosaveInterval?.();
  });

  btnSaveServerPort?.addEventListener('click', async () => {
    const port = Math.round(Number(serverPortInput?.value));
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      actions.showNotification?.({
        id: 'port-invalid',
        tone: 'rose',
        title: 'Invalid Port',
        message: 'Enter a valid TCP port between 1024 and 65535.',
        duration: 4500,
      });
      return;
    }

    applyPatch({ preferredPort: port }, { immediate: true });

    try {
      const res = await fetch('/api/server-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      await refreshServerPortConfig();
      actions.showNotification?.({
        id: 'port-updated',
        tone: data.restartRequired ? 'sand' : 'sage',
        title: 'Server Port Saved',
        message: data.restartRequired
          ? `Configured port ${port} in ./breadbox_data/server_config.json. Restart server.py / _server.bat to switch from port ${data.activePort}.`
          : `Server is already running on port ${port}.`,
        duration: 6000,
      });
    } catch (err) {
      actions.showNotification?.({
        id: 'port-save-offline',
        tone: 'peach',
        title: 'Server Offline',
        message: `Could not reach server.py (${err.message}). Start server.py to write ./breadbox_data/server_config.json.`,
        duration: 5500,
      });
    }
  });

  btnResetKeybinds?.addEventListener('click', async () => {
    const ok = await actions.showConfirmDialog?.({
      title: 'Reset Keybindings?',
      message: 'Restore all Workbench and Fly camera shortcuts to their factory defaults?',
      confirmLabel: 'Reset Keybinds',
      confirmTone: 'sand',
    });
    if (!ok) return;
    listeningActionId = null;
    applyPatch({ keybinds: createDefaultKeybinds() }, { immediate: true });
  });

  updateRepoInput?.addEventListener('change', (e) => {
    applyPatch({ updateRepo: e.target.value.trim() }, { immediate: true });
  });

  btnCheckUpdates?.addEventListener('click', async () => {
    const repo = (updateRepoInput?.value || getSettings().updateRepo || '').trim();
    if (!repo || !/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo)) {
      actions.showNotification?.({
        id: 'update-bad-repo',
        tone: 'rose',
        title: 'Invalid Repository',
        message: 'Enter a valid GitHub repository slug in owner/repo format.',
        duration: 4500,
      });
      return;
    }

    hasCheckedUpdates = true;
    pendingUpdate = null;
    btnCheckUpdates.disabled = true;
    btnCheckUpdates.textContent = 'Checking...';
    btnInstallUpdate?.classList.add('hidden');
    btnOpenRelease?.classList.add('hidden');
    if (updateStatusText) {
      updateStatusText.innerHTML = `Checking <strong class="mono">${escapeHtml(repo)}</strong> for latest release...`;
    }

    try {
      let latestTag = null;
      let releaseUrl = `https://github.com/${repo}/releases`;
      let sourceKind = 'release';
      let apiErrorStatus = null;

      const relRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json' },
      });

      if (relRes.ok) {
        const rel = await relRes.json();
        latestTag = rel.tag_name || rel.name || null;
        if (rel.html_url) releaseUrl = rel.html_url;
      } else if (relRes.status === 404) {
        const allRelRes = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=20`, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (allRelRes.ok) {
          const releases = await allRelRes.json();
          if (Array.isArray(releases)) {
            for (const r of releases) {
              if (!r || r.draft) continue;
              const name = r.tag_name || r.name;
              if (!name || !/^v?\d+(\.\d+)+/i.test(name)) continue;
              if (!latestTag || compareSemver(name, latestTag) > 0) {
                latestTag = name;
                if (r.html_url) releaseUrl = r.html_url;
              }
            }
          }
        } else if (allRelRes.status !== 404) {
          apiErrorStatus = allRelRes.status;
        }

        if (!latestTag) {
          const tagRes = await fetch(`https://api.github.com/repos/${repo}/tags?per_page=20`, {
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (tagRes.ok) {
            const tags = await tagRes.json();
            if (Array.isArray(tags)) {
              for (const t of tags) {
                const name = t?.name;
                if (!name || !/^v?\d+(\.\d+)+/i.test(name)) continue;
                if (!latestTag || compareSemver(name, latestTag) > 0) {
                  latestTag = name;
                  sourceKind = 'tag';
                  releaseUrl = `https://github.com/${repo}/releases/tag/${encodeURIComponent(latestTag)}`;
                }
              }
            }
          } else if (tagRes.status !== 404 && !apiErrorStatus) {
            apiErrorStatus = tagRes.status;
          }
        }
      } else {
        apiErrorStatus = relRes.status;
      }

      if (!latestTag && apiErrorStatus) {
        throw new Error(`GitHub API HTTP ${apiErrorStatus}`);
      }

      if (!latestTag) {
        if (updateStatusText) {
          updateStatusText.innerHTML = `No published releases or version tags found on <strong class="mono">${escapeHtml(repo)}</strong> yet. Current build is <strong class="mono">v${escapeHtml(APP_VERSION)}</strong>.`;
        }
      } else {
        const cmp = compareSemver(latestTag, APP_VERSION);
        const srcLabel = sourceKind === 'tag' ? 'latest tag' : 'latest release';
        if (cmp > 0) {
          pendingUpdate = { repo, tag: latestTag, releaseUrl };
          if (updateStatusText) {
            updateStatusText.innerHTML = `Update available on <strong class="mono">${escapeHtml(repo)}</strong>: <strong class="mono" style="color:var(--pastel-sage)">${escapeHtml(latestTag)}</strong> (${srcLabel}; you are on <strong class="mono">v${escapeHtml(APP_VERSION)}</strong>).`;
          }
          if (btnInstallUpdate) {
            btnInstallUpdate.textContent = `Update to ${latestTag}`;
            btnInstallUpdate.disabled = false;
            btnInstallUpdate.classList.remove('hidden');
          }
          if (btnOpenRelease) {
            btnOpenRelease.href = releaseUrl;
            btnOpenRelease.classList.remove('hidden');
          }
          actions.showNotification?.({
            id: 'update-available',
            tone: 'sage',
            title: 'Update Available',
            message: `BreadBox ${latestTag} is available on ${repo} (current: v${APP_VERSION}).`,
            duration: 6500,
          });
        } else {
          if (updateStatusText) {
            updateStatusText.innerHTML = `You are up to date on <strong class="mono">v${escapeHtml(APP_VERSION)}</strong> (${srcLabel} on <strong class="mono">${escapeHtml(repo)}</strong>: <strong class="mono">${escapeHtml(latestTag)}</strong>).`;
          }
          actions.showNotification?.({
            id: 'update-current',
            tone: 'sage',
            title: 'Up to Date',
            message: `BreadBox v${APP_VERSION} is the latest version on ${repo}.`,
            duration: 3800,
          });
        }
      }
    } catch (err) {
      if (updateStatusText) {
        updateStatusText.innerHTML = `Could not check updates (${escapeHtml(err.message)}). Running <strong class="mono">v${escapeHtml(APP_VERSION)}</strong>.`;
      }
      actions.showNotification?.({
        id: 'update-check-error',
        tone: 'peach',
        title: 'Update Check Offline',
        message: `Unable to reach GitHub (${err.message}).`,
        duration: 4500,
      });
    } finally {
      btnCheckUpdates.disabled = false;
      btnCheckUpdates.textContent = 'Check Latest Version';
    }
  });

  btnInstallUpdate?.addEventListener('click', async () => {
    if (!pendingUpdate) return;
    const { repo, tag } = pendingUpdate;

    const ok = await actions.showConfirmDialog?.({
      title: `Install BreadBox ${tag}?`,
      message: `Downloads and applies ${tag} from ${repo}. Your settings in ./breadbox_data/ and project files in ./saves/ will be preserved, then BreadBox will reload.`,
      confirmLabel: 'Install & Reload',
      confirmTone: 'sage',
    });
    if (!ok) return;

    btnInstallUpdate.disabled = true;
    btnInstallUpdate.textContent = 'Installing...';
    if (btnCheckUpdates) btnCheckUpdates.disabled = true;
    if (updateStatusText) {
      updateStatusText.innerHTML = `Installing <strong class="mono">${escapeHtml(tag)}</strong> from <strong class="mono">${escapeHtml(repo)}</strong>...`;
    }

    try {
      await actions.saveSessionNow?.();
      const res = await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo, tag }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.updated === false) {
        throw new Error(data.detail || 'No newer files or commits were applied.');
      }

      if (updateStatusText) {
        updateStatusText.innerHTML = `Updated to <strong class="mono" style="color:var(--pastel-sage)">${escapeHtml(tag)}</strong>. Reloading BreadBox...`;
      }
      actions.showNotification?.({
        id: 'update-installed',
        tone: 'sage',
        title: 'Update Installed',
        message: `BreadBox updated to ${tag}. Reloading...`,
        duration: 3000,
      });
      setTimeout(() => {
        window.location.reload();
      }, 1100);
    } catch (err) {
      if (updateStatusText) {
        updateStatusText.innerHTML = `Update failed (${escapeHtml(err.message)}).`;
      }
      actions.showNotification?.({
        id: 'update-install-error',
        tone: 'rose',
        title: 'Update Failed',
        message: err.message,
        duration: 6000,
      });
      btnInstallUpdate.disabled = false;
      btnInstallUpdate.textContent = `Update to ${tag}`;
      if (btnCheckUpdates) btnCheckUpdates.disabled = false;
    }
  });

  btnResetAll?.addEventListener('click', async () => {
    const ok = await actions.showConfirmDialog?.({
      title: 'Reset All Settings to Defaults?',
      message:
        'This restores theme colors, backgrounds, graphics quality, session restore rules, auto-save interval, localhost port preference, and all custom keybindings to factory defaults.',
      confirmLabel: 'Reset All Settings',
      confirmTone: 'rose',
      cancelLabel: 'Keep Current',
    });
    if (!ok) return;

    listeningActionId = null;
    const next = resetAllSettings();
    appState.settings = next;
    syncFormFromSettings();
    actions.rebuildAllPartVisuals?.();
    actions.syncSceneSettingsUi?.();
    actions.applyGraphicsSettings?.();
    actions.applyHomeShowcaseSettings?.();
    actions.refreshHomeBackgroundSettings?.();
    actions.syncAutosaveInterval?.();
    actions.syncTopbarPinState?.();
    flashSavedBadge('Defaults restored');
    actions.showNotification?.({
      id: 'settings-reset',
      tone: 'sand',
      title: 'Settings Reset',
      message: 'All application settings in ./breadbox_data/settings.json have been restored to defaults.',
      duration: 4000,
    });
  });

  function refreshSettingsPage() {
    syncFormFromSettings();
    refreshServerPortConfig();
  }

  const initial = getSettings();
  appState.settings = initial;
  applyThemeAndMotionToDom(initial);
  syncFormFromSettings();
  refreshServerPortConfig();

  Object.assign(actions, {
    refreshSettingsPage,
    openSettings: () => actions.setAppView?.('settings'),
  });
}