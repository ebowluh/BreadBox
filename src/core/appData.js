// src/core/appData.js
// Pure local-device persistence backed by ./breadbox_data/*.json via server.py (zero browser cache/localStorage).

const cache = {
  settings: null,
  preferences: null,
  session: null,
};

const dirtyTimers = new Map();
const pendingPayloads = new Map();

let serverOnline = false;
let dataDirLabel = './breadbox_data/';

export function isAppDataOnline() {
  return serverOnline;
}

export function getDataDirLabel() {
  return dataDirLabel;
}

export function getCachedAppData(key) {
  return cache[key] ?? null;
}

async function fetchAppDataFile(key) {
  const res = await fetch(`/api/appdata/${encodeURIComponent(key)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (body.dataDir) dataDirLabel = body.dataDir;
  serverOnline = true;
  cache[key] = body.exists ? body.data : null;
  return cache[key];
}

export async function loadAllAppData() {
  try {
    await Promise.all([
      fetchAppDataFile('settings'),
      fetchAppDataFile('preferences'),
      fetchAppDataFile('session'),
    ]);
    serverOnline = true;
  } catch {
    serverOnline = false;
  }
  return {
    online: serverOnline,
    dataDir: dataDirLabel,
    settings: cache.settings,
    preferences: cache.preferences,
    session: cache.session,
  };
}

export async function writeAppDataImmediate(key, data) {
  cache[key] = data;
  pendingPayloads.delete(key);
  if (dirtyTimers.has(key)) {
    clearTimeout(dirtyTimers.get(key));
    dirtyTimers.delete(key);
  }
  try {
    const res = await fetch(`/api/appdata/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      serverOnline = true;
      return true;
    }
  } catch {
    serverOnline = false;
  }
  return false;
}

export function scheduleAppDataWrite(key, data, delayMs = 260) {
  cache[key] = data;
  pendingPayloads.set(key, data);

  if (dirtyTimers.has(key)) {
    clearTimeout(dirtyTimers.get(key));
  }

  const timer = setTimeout(() => {
    dirtyTimers.delete(key);
    const payload = pendingPayloads.get(key);
    if (payload !== undefined) {
      writeAppDataImmediate(key, payload);
    }
  }, Math.max(0, delayMs));

  dirtyTimers.set(key, timer);
}

export async function deleteAppDataFile(key) {
  cache[key] = null;
  pendingPayloads.delete(key);
  if (dirtyTimers.has(key)) {
    clearTimeout(dirtyTimers.get(key));
    dirtyTimers.delete(key);
  }
  try {
    const res = await fetch(`/api/appdata/${encodeURIComponent(key)}`, { method: 'DELETE' });
    return res.ok;
  } catch {
    return false;
  }
}

export function flushPendingAppDataBeacon(extraBuilders = null) {
  if (typeof extraBuilders === 'function') {
    extraBuilders();
  }
  for (const [key, payload] of pendingPayloads.entries()) {
    const body = JSON.stringify(payload);
    let sent = false;
    if (typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([body], { type: 'application/json' });
        sent = navigator.sendBeacon(`/api/appdata/${encodeURIComponent(key)}`, blob);
      } catch {
        sent = false;
      }
    }
    if (!sent) {
      try {
        fetch(`/api/appdata/${encodeURIComponent(key)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {});
      } catch {}
    }
    pendingPayloads.delete(key);
  }
}