// src/core/saveManager.js
// Pure local-device file storage via ./saves/ (server.py) or File System Access folder picker (zero browser localStorage).

const AUTOSAVE_FILENAME = '_autosave.json';

class SaveManager {
  constructor() {
    this.backendMode = 'checking'; // 'server' | 'folder' | 'offline'
    this.dirHandle = null;
    this.savesDirLabel = './saves/';
  }

  async detectBackend() {
    try {
      const res = await fetch('/api/saves', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        this.backendMode = 'server';
        this.savesDirLabel = data.savesDir || './saves/';
        return 'server';
      }
    } catch {
      // Fallback below
    }
    this.backendMode = this.dirHandle ? 'folder' : 'offline';
    return this.backendMode;
  }

  getStorageDescription() {
    if (this.backendMode === 'server') return this.savesDirLabel || './saves/';
    if (this.backendMode === 'folder') return `Folder: ${this.savesDirLabel}`;
    return 'Offline (Run LAUNCH.bat or server.py for ./saves/)';
  }

  canUseFolderPicker() {
    return typeof window.showDirectoryPicker === 'function';
  }

  async connectLocalFolder() {
    if (!this.canUseFolderPicker()) {
      throw new Error('Your browser does not support folder access. Launch via LAUNCH.bat to save to ./saves/.');
    }
    this.dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.backendMode = 'folder';
    this.savesDirLabel = `${this.dirHandle.name}/`;
    return this.savesDirLabel;
  }

  generateDefaultSaveBase() {
    const digits = String(Math.floor(10000000 + Math.random() * 90000000));
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const timePart = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    return `${digits}-${datePart}-${timePart}`;
  }

  slugifyFilename(name) {
    const raw = String(name ?? '').trim();
    if (!raw) {
      return `${this.generateDefaultSaveBase()}.json`;
    }
    const clean = raw
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const base = clean || this.generateDefaultSaveBase();
    return base.endsWith('.json') ? base : `${base}.json`;
  }

  _extractMeta(filename, data, fallbackUpdatedAt = null) {
    return {
      filename,
      name:
        data?.projectName ||
        (filename === AUTOSAVE_FILENAME ? 'Auto-Save Recovery' : filename.replace(/\.json$/i, '')),
      caseType: data?.caseConfig?.caseType || 'evergreen58',
      partsCount: Array.isArray(data?.parts) ? data.parts.length : 0,
      cablesCount: Array.isArray(data?.cables) ? data.cables.length : 0,
      updatedAt: data?.updatedAt || fallbackUpdatedAt || new Date().toISOString(),
      isAutosave: filename === AUTOSAVE_FILENAME,
    };
  }

  async listSaves() {
    if (this.backendMode === 'checking') {
      await this.detectBackend();
    }

    if (this.backendMode === 'server') {
      const res = await fetch('/api/saves', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        this.savesDirLabel = data.savesDir || './saves/';
        return data.saves || [];
      }
    }

    if (this.backendMode === 'folder' && this.dirHandle) {
      const list = [];
      for await (const [name, handle] of this.dirHandle.entries()) {
        if (handle.kind !== 'file' || !name.toLowerCase().endsWith('.json')) continue;
        try {
          const file = await handle.getFile();
          const parsed = JSON.parse(await file.text());
          list.push(this._extractMeta(name, parsed, new Date(file.lastModified).toISOString()));
        } catch {
          list.push(this._extractMeta(name, {}, new Date().toISOString()));
        }
      }
      list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      return list;
    }

    return [];
  }

  async loadSave(filename) {
    if (this.backendMode === 'checking') {
      await this.detectBackend();
    }

    if (this.backendMode === 'server') {
      const res = await fetch(`/api/saves/${encodeURIComponent(filename)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not read save file from ./saves/');
      return await res.json();
    }

    if (this.backendMode === 'folder' && this.dirHandle) {
      const fh = await this.dirHandle.getFileHandle(filename);
      const file = await fh.getFile();
      return JSON.parse(await file.text());
    }

    throw new Error('Local server is offline. Run LAUNCH.bat or connect a local folder.');
  }

  async writeSave(filename, payload) {
    if (this.backendMode === 'checking') {
      await this.detectBackend();
    }

    if (this.backendMode === 'server') {
      const res = await fetch(`/api/saves/${encodeURIComponent(filename)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to write save file to ./saves/');
      return;
    }

    if (this.backendMode === 'folder' && this.dirHandle) {
      const fh = await this.dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(JSON.stringify(payload, null, 2));
      await writable.close();
      return;
    }

    throw new Error('Local server is offline. Run LAUNCH.bat or connect a local folder to save.');
  }

  async renameSave(oldFilename, nextDisplayName, explicitFilename = null) {
    const cleanName = String(nextDisplayName || '').trim() || this.generateDefaultSaveBase();
    const nextFilename = explicitFilename || this.slugifyFilename(cleanName);
    const data = await this.loadSave(oldFilename);
    data.projectName = cleanName;
    data.updatedAt = new Date().toISOString();

    await this.writeSave(nextFilename, data);
    if (nextFilename !== oldFilename) {
      await this.deleteSave(oldFilename);
    }
    return { filename: nextFilename, name: cleanName, data };
  }

  async deleteSave(filename) {
    if (this.backendMode === 'server') {
      await fetch(`/api/saves/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      return;
    }
    if (this.backendMode === 'folder' && this.dirHandle) {
      await this.dirHandle.removeEntry(filename);
    }
  }
}

export const saveManager = new SaveManager();
export { AUTOSAVE_FILENAME };