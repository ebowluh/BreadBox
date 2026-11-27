const LOCAL_INDEX_KEY = 'deckforge_local_saves_v1';
const AUTOSAVE_FILENAME = '_autosave.json';

class SaveManager {
  constructor() {
    this.backendMode = 'checking'; // 'server' | 'folder' | 'local'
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
    this.backendMode = this.dirHandle ? 'folder' : 'local';
    return this.backendMode;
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

  slugifyFilename(name) {
    const clean = String(name || 'untitled-cyberdeck')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const base = clean || 'untitled-cyberdeck';
    return base.endsWith('.json') ? base : `${base}.json`;
  }

  _readLocalMap() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_INDEX_KEY) || '{}');
    } catch {
      return {};
    }
  }

  _writeLocalMap(map) {
    try {
      localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(map));
    } catch (err) {
      console.warn('LocalStorage quota exceeded:', err);
    }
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

    const map = this._readLocalMap();
    const list = Object.entries(map).map(([filename, data]) => this._extractMeta(filename, data));
    list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    return list;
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

    const map = this._readLocalMap();
    if (!map[filename]) throw new Error('Save not found in browser storage');
    return map[filename];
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
    } else if (this.backendMode === 'folder' && this.dirHandle) {
      const fh = await this.dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(JSON.stringify(payload, null, 2));
      await writable.close();
    }

    // Always mirror into localStorage as an instant backup
    const map = this._readLocalMap();
    map[filename] = payload;
    this._writeLocalMap(map);
  }

  async deleteSave(filename) {
    if (this.backendMode === 'server') {
      await fetch(`/api/saves/${encodeURIComponent(filename)}`, { method: 'DELETE' });
    } else if (this.backendMode === 'folder' && this.dirHandle) {
      await this.dirHandle.removeEntry(filename);
    }

    const map = this._readLocalMap();
    delete map[filename];
    this._writeLocalMap(map);
  }
}

export const saveManager = new SaveManager();
export { AUTOSAVE_FILENAME };