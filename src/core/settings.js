// src/core/settings.js
import { getCachedAppData, scheduleAppDataWrite, writeAppDataImmediate } from './appData.js';

export const APP_VERSION = '0.0.9';
export const APP_SCHEMA_VERSION = 9;
export const DEFAULT_UPDATE_REPO = 'ebowluh/BreadBox';

export const THEME_PRESETS = {
  warm_charcoal: {
    id: 'warm_charcoal',
    label: 'Warm Charcoal',
    desc: 'Default BreadBox neutral dark palette',
    vars: {
      '--bg': '#131312',
      '--surface': '#1a1a18',
      '--panel': '#22221f',
      '--panel-alt': '#171715',
      '--border': '#2e2d29',
      '--border-light': '#3e3c37',
      '--text': '#edece8',
      '--muted': '#9a968c',
    },
  },
  obsidian_mono: {
    id: 'obsidian_mono',
    label: 'Obsidian Mono',
    desc: 'Deeper matte black studio surfaces',
    vars: {
      '--bg': '#0d0d0c',
      '--surface': '#141413',
      '--panel': '#1c1c1a',
      '--panel-alt': '#111110',
      '--border': '#272724',
      '--border-light': '#383834',
      '--text': '#f0efe9',
      '--muted': '#8f8d85',
    },
  },
  workshop_olive: {
    id: 'workshop_olive',
    label: 'Workshop Olive',
    desc: 'Subtle dark olive hardware bench tone',
    vars: {
      '--bg': '#111310',
      '--surface': '#181b16',
      '--panel': '#20241d',
      '--panel-alt': '#151813',
      '--border': '#2c3128',
      '--border-light': '#3d4337',
      '--text': '#eceee9',
      '--muted': '#93998c',
    },
  },
  espresso_ink: {
    id: 'espresso_ink',
    label: 'Espresso Ink',
    desc: 'Warm roasted umber surfaces',
    vars: {
      '--bg': '#141110',
      '--surface': '#1c1816',
      '--panel': '#25201d',
      '--panel-alt': '#181413',
      '--border': '#332c28',
      '--border-light': '#453c37',
      '--text': '#f0ece8',
      '--muted': '#a1958d',
    },
  },
  high_contrast: {
    id: 'high_contrast',
    label: 'High Contrast',
    desc: 'Crisp borders and brighter foreground text',
    vars: {
      '--bg': '#090908',
      '--surface': '#121210',
      '--panel': '#1a1a17',
      '--panel-alt': '#0e0e0c',
      '--border': '#3a3832',
      '--border-light': '#545148',
      '--text': '#f7f5ef',
      '--muted': '#b3aea3',
    },
  },
};

export const ACCENT_PRESETS = {
  sand: { id: 'sand', label: 'Warm Sand (Default)', hex: '#d8c48a' },
  sage: { id: 'sage', label: 'Sage', hex: '#9ec4a6' },
  peach: { id: 'peach', label: 'Peach', hex: '#dfa88e' },
  lavender: { id: 'lavender', label: 'Lavender', hex: '#c2b0e0' },
  mauve: { id: 'mauve', label: 'Mauve', hex: '#d4a6c2' },
  rose: { id: 'rose', label: 'Rose', hex: '#d49696' },
  custom: { id: 'custom', label: 'Custom Hex', hex: '#d8c48a' },
};

export const BACKGROUND_MODES = [
  {
    id: 'crosses',
    label: 'Cross Field (+)',
    enabled: true,
    desc: 'Interactive waving + grid with cursor repulsion',
  },
  { id: 'dots', label: 'Blueprint Dots — Coming Soon', enabled: false, desc: 'Coming soon' },
  { id: 'traces', label: 'PCB Traces — Coming Soon', enabled: false, desc: 'Coming soon' },
  { id: 'isometric', label: 'Isometric Grid — Coming Soon', enabled: false, desc: 'Coming soon' },
  { id: 'solid', label: 'Clean Solid — Coming Soon', enabled: false, desc: 'Coming soon' },
];

export const GRAPHICS_PRESETS = {
  low: {
    id: 'low',
    label: 'Low (Performance)',
    renderScale: 0.75,
    shadowsEnabled: false,
    shadowQuality: 'standard',
    homePreviewEnabled: false,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    renderScale: 1.0,
    shadowsEnabled: true,
    shadowQuality: 'standard',
    homePreviewEnabled: true,
  },
  high: {
    id: 'high',
    label: 'High (Default)',
    renderScale: 1.5,
    shadowsEnabled: true,
    shadowQuality: 'soft',
    homePreviewEnabled: true,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    renderScale: 2.0,
    shadowsEnabled: true,
    shadowQuality: 'soft',
    homePreviewEnabled: true,
  },
};

export const AUTOSAVE_OPTIONS = [
  { value: 1800, label: '1.8 seconds (Default)' },
  { value: 3000, label: '3 seconds' },
  { value: 5000, label: '5 seconds' },
  { value: 15000, label: '15 seconds' },
  { value: 30000, label: '30 seconds' },
  { value: 60000, label: '60 seconds' },
  { value: 0, label: 'Off (Manual Save Only)' },
];

export const KEYBIND_DEFINITIONS = [
  {
    id: 'openSettings',
    group: 'General',
    label: 'Open Settings',
    desc: 'Switch to the Settings page from anywhere',
    defaultBind: 'ctrl+,',
    context: 'global',
  },
  {
    id: 'saveProject',
    group: 'General',
    label: 'Save Project',
    desc: 'Save current Workbench build to ./saves/',
    defaultBind: 'ctrl+s',
    context: 'workbench',
  },
  {
    id: 'undo',
    group: 'General',
    label: 'Undo',
    desc: 'Undo last scene change',
    defaultBind: 'ctrl+z',
    context: 'workbench',
  },
  {
    id: 'redo',
    group: 'General',
    label: 'Redo',
    desc: 'Redo last undone scene change',
    defaultBind: 'ctrl+y',
    context: 'workbench',
  },
  {
    id: 'copyPart',
    group: 'General',
    label: 'Copy Part',
    desc: 'Copy selected part to clipboard',
    defaultBind: 'ctrl+c',
    context: 'workbench',
  },
  {
    id: 'pastePart',
    group: 'General',
    label: 'Paste Part',
    desc: 'Paste copied part into Workbench',
    defaultBind: 'ctrl+v',
    context: 'workbench',
  },
  {
    id: 'gizmoMove',
    group: 'Workbench Tools',
    label: 'Move Tool',
    desc: 'Switch transform gizmo to Translate',
    defaultBind: 'w',
    context: 'workbench',
  },
  {
    id: 'gizmoRotate',
    group: 'Workbench Tools',
    label: 'Rotate Tool',
    desc: 'Switch transform gizmo to Rotate',
    defaultBind: 'e',
    context: 'workbench',
  },
  {
    id: 'gizmoSpace',
    group: 'Workbench Tools',
    label: 'Toggle Local / World Space',
    desc: 'Flip gizmo coordinate space',
    defaultBind: 'x',
    context: 'workbench',
  },
  {
    id: 'toggleHoleMode',
    group: 'Workbench Tools',
    label: 'Cut Hole Mode',
    desc: 'Toggle acrylic/case cutout drag mode',
    defaultBind: 'h',
    context: 'workbench',
  },
  {
    id: 'toggleMeasure',
    group: 'Workbench Tools',
    label: '3D Measure Tool',
    desc: 'Toggle point-to-point distance measurement',
    defaultBind: 'm',
    context: 'workbench',
  },
  {
    id: 'focusSelection',
    group: 'Workbench Tools',
    label: 'Focus Camera',
    desc: 'Frame selected part or full build',
    defaultBind: '.',
    context: 'workbench',
  },
  {
    id: 'rotateBbDraft',
    group: 'Workbench Tools',
    label: 'Rotate Breadboard Draft',
    desc: 'Rotate/flip part during breadboard plug mode',
    defaultBind: 'r',
    context: 'workbench',
  },
  {
    id: 'deleteSelection',
    group: 'Workbench Tools',
    label: 'Delete Selection',
    desc: 'Delete selected part(s) or cable',
    defaultBind: 'delete',
    context: 'workbench',
  },
  {
    id: 'toggleFly',
    group: 'Camera & Fly Mode',
    label: 'Toggle Orbit / Fly Mode',
    desc: 'Switch between Orbit and WASD Fly navigation',
    defaultBind: 'f',
    context: 'workbench',
  },
  {
    id: 'flyForward',
    group: 'Camera & Fly Mode',
    label: 'Fly Forward',
    desc: 'Move forward while in Fly Mode or holding RMB',
    defaultBind: 'w',
    context: 'fly',
  },
  {
    id: 'flyBackward',
    group: 'Camera & Fly Mode',
    label: 'Fly Backward',
    desc: 'Move backward while in Fly Mode or holding RMB',
    defaultBind: 's',
    context: 'fly',
  },
  {
    id: 'flyLeft',
    group: 'Camera & Fly Mode',
    label: 'Fly Left',
    desc: 'Strafe left while in Fly Mode or holding RMB',
    defaultBind: 'a',
    context: 'fly',
  },
  {
    id: 'flyRight',
    group: 'Camera & Fly Mode',
    label: 'Fly Right',
    desc: 'Strafe right while in Fly Mode or holding RMB',
    defaultBind: 'd',
    context: 'fly',
  },
  {
    id: 'flyUp',
    group: 'Camera & Fly Mode',
    label: 'Fly Up',
    desc: 'Ascend vertically while in Fly Mode or holding RMB',
    defaultBind: 'space',
    context: 'fly',
  },
  {
    id: 'flyDown',
    group: 'Camera & Fly Mode',
    label: 'Fly Down',
    desc: 'Descend vertically while in Fly Mode or holding RMB',
    defaultBind: 'c',
    context: 'fly',
  },
];

export function createDefaultKeybinds() {
  const map = {};
  KEYBIND_DEFINITIONS.forEach((def) => {
    map[def.id] = def.defaultBind;
  });
  return map;
}

export function createDefaultSettings() {
  return {
    skipIntro: false,
    reducedMotion: false,
    pinTopbar: true,
    themePreset: 'warm_charcoal',
    accentPreset: 'sand',
    customAccentHex: '#d8c48a',
    backgroundType: 'crosses',
    backgroundMotion: 'animated',
    backgroundIntensity: 1.0,
    graphicsQuality: 'high',
    renderScale: 1.5,
    shadowsEnabled: true,
    shadowQuality: 'soft',
    homePreviewEnabled: true,
    coloredPins: false,
    autosaveIntervalMs: 1800,
    preferredPort: 8123,
    restoreSession: true,
    startupPageMode: 'last_page', // 'last_page' | 'always_home'
    restoreCamera: true,
    restoreTray: true,
    restoreUiState: true,
    updateRepo: DEFAULT_UPDATE_REPO,
    keybinds: createDefaultKeybinds(),
  };
}

function sanitizeHexColor(hex, fallback = '#d8c48a') {
  const s = String(hex || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

export function sanitizeSettings(raw) {
  const defaults = createDefaultSettings();
  const src = raw && typeof raw === 'object' ? raw : {};

  const themePreset = THEME_PRESETS[src.themePreset] ? src.themePreset : defaults.themePreset;
  const accentPreset = ACCENT_PRESETS[src.accentPreset] ? src.accentPreset : defaults.accentPreset;
  const enabledBg = BACKGROUND_MODES.some((b) => b.enabled && b.id === src.backgroundType);
  const backgroundType = enabledBg ? src.backgroundType : defaults.backgroundType;
  const backgroundMotion = src.backgroundMotion === 'static' ? 'static' : 'animated';
  const backgroundIntensity = Math.max(0.3, Math.min(1.6, Number(src.backgroundIntensity) || 1.0));

  const validQuality = ['low', 'balanced', 'high', 'ultra', 'custom'].includes(src.graphicsQuality);
  const graphicsQuality = validQuality ? src.graphicsQuality : defaults.graphicsQuality;
  const renderScale = Math.max(0.75, Math.min(2.5, Number(src.renderScale) || defaults.renderScale));
  const shadowsEnabled =
    src.shadowsEnabled !== undefined ? Boolean(src.shadowsEnabled) : defaults.shadowsEnabled;
  const shadowQuality = src.shadowQuality === 'standard' ? 'standard' : 'soft';
  const homePreviewEnabled =
    src.homePreviewEnabled !== undefined ? Boolean(src.homePreviewEnabled) : defaults.homePreviewEnabled;
  const coloredPins =
    src.coloredPins !== undefined ? Boolean(src.coloredPins) : defaults.coloredPins;

  const rawAutosave = Number(src.autosaveIntervalMs);
  const autosaveIntervalMs =
    Number.isFinite(rawAutosave) && rawAutosave >= 0
      ? Math.min(300000, Math.round(rawAutosave))
      : defaults.autosaveIntervalMs;

  const rawPort = Number(src.preferredPort);
  const preferredPort =
    Number.isInteger(rawPort) && rawPort >= 1024 && rawPort <= 65535 ? rawPort : defaults.preferredPort;

  const restoreSession =
    src.restoreSession !== undefined ? Boolean(src.restoreSession) : defaults.restoreSession;
  const startupPageMode = src.startupPageMode === 'always_home' ? 'always_home' : 'last_page';
  const restoreCamera =
    src.restoreCamera !== undefined ? Boolean(src.restoreCamera) : defaults.restoreCamera;
  const restoreTray = src.restoreTray !== undefined ? Boolean(src.restoreTray) : defaults.restoreTray;
  const restoreUiState =
    src.restoreUiState !== undefined ? Boolean(src.restoreUiState) : defaults.restoreUiState;

  const updateRepo = String(src.updateRepo || defaults.updateRepo).trim() || defaults.updateRepo;

  const keybinds = createDefaultKeybinds();
  if (src.keybinds && typeof src.keybinds === 'object') {
    for (const def of KEYBIND_DEFINITIONS) {
      if (typeof src.keybinds[def.id] === 'string' && src.keybinds[def.id].trim()) {
        keybinds[def.id] = normalizeKeybindString(src.keybinds[def.id]);
      }
    }
  }

  return {
    skipIntro: Boolean(src.skipIntro),
    reducedMotion: Boolean(src.reducedMotion),
    pinTopbar: src.pinTopbar !== undefined ? Boolean(src.pinTopbar) : defaults.pinTopbar,
    themePreset,
    accentPreset,
    customAccentHex: sanitizeHexColor(src.customAccentHex, defaults.customAccentHex),
    backgroundType,
    backgroundMotion,
    backgroundIntensity,
    graphicsQuality,
    renderScale,
    shadowsEnabled,
    shadowQuality,
    homePreviewEnabled,
    coloredPins,
    autosaveIntervalMs,
    preferredPort,
    restoreSession,
    startupPageMode,
    restoreCamera,
    restoreTray,
    restoreUiState,
    updateRepo,
    keybinds,
  };
}

let currentSettings = createDefaultSettings();
const listeners = new Set();

export function hydrateSettingsFromDisk() {
  const cached = getCachedAppData('settings');
  currentSettings = sanitizeSettings(cached);
  applyThemeAndMotionToDom(currentSettings);
  return currentSettings;
}

export function getSettings() {
  return currentSettings;
}

export function saveSettings(nextSettings, { immediate = false } = {}) {
  currentSettings = sanitizeSettings(nextSettings);
  if (immediate) {
    writeAppDataImmediate('settings', currentSettings);
  } else {
    scheduleAppDataWrite('settings', currentSettings, 120);
  }
  applyThemeAndMotionToDom(currentSettings);
  listeners.forEach((fn) => {
    try {
      fn(currentSettings);
    } catch (err) {
      console.error('Settings listener error:', err);
    }
  });
  return currentSettings;
}

export function updateSettings(patch, opts = {}) {
  return saveSettings(
    {
      ...currentSettings,
      ...(patch || {}),
      keybinds: patch?.keybinds
        ? { ...currentSettings.keybinds, ...patch.keybinds }
        : currentSettings.keybinds,
    },
    opts
  );
}

export function resetAllSettings() {
  return saveSettings(createDefaultSettings(), { immediate: true });
}

export function subscribeSettings(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function hexToRgbTuple(hex) {
  const clean = sanitizeHexColor(hex, '#d8c48a').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

export function getActiveAccentHex(settings = currentSettings) {
  if (settings.accentPreset === 'custom') {
    return sanitizeHexColor(settings.customAccentHex, '#d8c48a');
  }
  return ACCENT_PRESETS[settings.accentPreset]?.hex || '#d8c48a';
}

export function applyThemeAndMotionToDom(settings = currentSettings) {
  const root = document.documentElement;
  const theme = THEME_PRESETS[settings.themePreset] || THEME_PRESETS.warm_charcoal;
  Object.entries(theme.vars).forEach(([k, v]) => {
    root.style.setProperty(k, v);
  });

  const accentHex = getActiveAccentHex(settings);
  const [ar, ag, ab] = hexToRgbTuple(accentHex);
  root.style.setProperty('--accent', accentHex);
  root.style.setProperty('--accent-rgb', `${ar}, ${ag}, ${ab}`);
  root.style.setProperty('--accent-soft', `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
  root.style.setProperty('--accent-border', `rgba(${ar}, ${ag}, ${ab}, 0.45)`);

  document.body?.classList.toggle('is-reduced-motion', Boolean(settings.reducedMotion));
  document.body?.classList.toggle('is-topbar-pinned', Boolean(settings.pinTopbar));
  document.documentElement.dataset.theme = theme.id;
}

export function isReducedMotionActive() {
  if (currentSettings.reducedMotion) return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

// --- KEYBINDING HELPERS ---
const KEY_ALIASES = {
  ' ': 'space',
  spacebar: 'space',
  del: 'delete',
  esc: 'escape',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
};

export function normalizeSingleKey(rawKey) {
  const lower = String(rawKey || '').toLowerCase();
  return KEY_ALIASES[lower] || lower;
}

export function normalizeKeybindString(str) {
  const parts = String(str || '')
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return '';
  let ctrl = false;
  let shift = false;
  let alt = false;
  let key = '';
  for (const p of parts) {
    if (p === 'ctrl' || p === 'control' || p === 'cmd' || p === 'meta') ctrl = true;
    else if (p === 'shift') shift = true;
    else if (p === 'alt') alt = true;
    else key = normalizeSingleKey(p);
  }
  if (!key) return '';
  const out = [];
  if (ctrl) out.push('ctrl');
  if (alt) out.push('alt');
  if (shift) out.push('shift');
  out.push(key);
  return out.join('+');
}

export function eventToKeybind(e) {
  const raw = normalizeSingleKey(e.key);
  if (!raw || ['control', 'ctrl', 'shift', 'alt', 'meta'].includes(raw)) return null;
  const out = [];
  if (e.ctrlKey || e.metaKey) out.push('ctrl');
  if (e.altKey) out.push('alt');
  if (e.shiftKey) out.push('shift');
  out.push(raw);
  return out.join('+');
}

export function getActiveKeybind(actionId) {
  const def = KEYBIND_DEFINITIONS.find((d) => d.id === actionId);
  const raw = currentSettings.keybinds?.[actionId] || def?.defaultBind || '';
  return normalizeKeybindString(raw);
}

export function matchesKeybind(e, actionId) {
  const target = getActiveKeybind(actionId);
  if (!target) return false;
  const pressed = eventToKeybind(e);
  return pressed === target;
}

export function matchesFlyKey(rawKey, actionId) {
  const bind = getActiveKeybind(actionId);
  if (!bind || bind.includes('+')) return false;
  return normalizeSingleKey(rawKey) === bind;
}

export function formatKeybindLabel(bindStr) {
  const norm = normalizeKeybindString(bindStr);
  if (!norm) return 'Unbound';
  return norm
    .split('+')
    .map((part) => {
      if (part === 'ctrl') return 'Ctrl';
      if (part === 'shift') return 'Shift';
      if (part === 'alt') return 'Alt';
      if (part === 'space') return 'Space';
      if (part === 'delete') return 'Del';
      if (part === 'backspace') return 'Backspace';
      if (part.length === 1) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join('+');
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}