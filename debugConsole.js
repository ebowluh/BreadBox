(function () {
  const TOGGLE_KEY = 'F9';
  const AUTO_SCAN_DELAY_MS = 1400;

  const logs = [];
  let isOpen = false;
  let activeFilter = 'all';
  let uiMounted = false;
  let scanRunning = false;

  let rootEl, listEl, badgeEl, countEl, statusEl;

  function nowTime() {
    const d = new Date();
    return d.toTimeString().slice(0, 8);
  }

  function formatArg(arg) {
    if (arg instanceof Error) {
      return arg.stack || `${arg.name}: ${arg.message}`;
    }
    if (typeof arg === 'object' && arg !== null) {
      try {
        return JSON.stringify(arg, null, 2);
      } catch {
        return String(arg);
      }
    }
    return String(arg);
  }

  function addEntry(level, source, message, detail = '') {
    const entry = {
      id: logs.length + 1,
      time: nowTime(),
      level,
      source,
      message: String(message || ''),
      detail: String(detail || ''),
    };
    logs.push(entry);
    if (uiMounted) {
      renderLogs();
      updateBadge();
    }
    return entry;
  }

  function updateBadge() {
    if (!badgeEl) return;
    const errCount = logs.filter((l) => l.level === 'error').length;
    const warnCount = logs.filter((l) => l.level === 'warn').length;
    if (errCount > 0) {
      badgeEl.textContent = `Debug: ${errCount} Error${errCount > 1 ? 's' : ''} (${TOGGLE_KEY})`;
      badgeEl.classList.add('dbg-has-err');
      badgeEl.classList.remove('dbg-has-warn');
    } else if (warnCount > 0) {
      badgeEl.textContent = `Debug: ${warnCount} Warn (${TOGGLE_KEY})`;
      badgeEl.classList.add('dbg-has-warn');
      badgeEl.classList.remove('dbg-has-err');
    } else {
      badgeEl.textContent = `Debug (${TOGGLE_KEY})`;
      badgeEl.classList.remove('dbg-has-err', 'dbg-has-warn');
    }
  }

  function renderLogs() {
    if (!listEl) return;
    const filtered = logs.filter((item) => {
      if (activeFilter === 'errors') return item.level === 'error';
      if (activeFilter === 'warns') return item.level === 'warn';
      if (activeFilter === 'files') return item.source === 'FILES' || item.source === 'IMPORT' || item.source === 'NET';
      return true;
    });

    if (countEl) {
      const errs = logs.filter((l) => l.level === 'error').length;
      const warns = logs.filter((l) => l.level === 'warn').length;
      countEl.textContent = `${logs.length} entries (${errs} errors, ${warns} warnings)`;
    }

    listEl.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'dbg-empty';
      empty.textContent = 'No log entries in this filter.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = document.createElement('div');
      row.className = `dbg-row dbg-lvl-${item.level}`;

      const head = document.createElement('div');
      head.className = 'dbg-row-head';

      const tag = document.createElement('span');
      tag.className = `dbg-tag dbg-tag-${item.level}`;
      tag.textContent = item.level.toUpperCase();

      const src = document.createElement('span');
      src.className = 'dbg-src';
      src.textContent = `[${item.source}]`;

      const time = document.createElement('span');
      time.className = 'dbg-time';
      time.textContent = item.time;

      const msg = document.createElement('span');
      msg.className = 'dbg-msg';
      msg.textContent = item.message;

      head.append(tag, src, time, msg);
      row.appendChild(head);

      if (item.detail) {
        const pre = document.createElement('pre');
        pre.className = 'dbg-detail';
        pre.textContent = item.detail;
        row.appendChild(pre);
      }

      listEl.appendChild(row);
    });

    listEl.scrollTop = listEl.scrollHeight;
  }

  function setOpen(open) {
    isOpen = open;
    if (!rootEl) return;
    rootEl.classList.toggle('dbg-hidden', !isOpen);
  }

  function toggleOpen() {
    setOpen(!isOpen);
  }

  window.addEventListener(
    'error',
    (e) => {
      const target = e.target;
      if (target && target !== window && (target.src || target.href)) {
        const url = target.src || target.href;
        addEntry(
          'error',
          'FILES',
          `Failed to load <${target.tagName.toLowerCase()}>: ${url}`,
          'Check that the file path exists and is spelled identically.'
        );
        return;
      }

      const loc = e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '';
      const stack = e.error && e.error.stack ? e.error.stack : loc;
      addEntry('error', 'RUNTIME', e.message || 'Uncaught Error', stack);
    },
    true
  );

  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    const msg = reason instanceof Error ? reason.message : formatArg(reason);
    const detail = reason instanceof Error && reason.stack ? reason.stack : '';
    addEntry('error', 'PROMISE', `Unhandled Rejection: ${msg}`, detail);
  });

  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);

  console.error = function (...args) {
    addEntry('error', 'CONSOLE', args.map(formatArg).join(' '));
    origError(...args);
  };

  console.warn = function (...args) {
    addEntry('warn', 'CONSOLE', args.map(formatArg).join(' '));
    origWarn(...args);
  };

  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      if (init && init.__dbgInternal) {
        return origFetch(input, init);
      }
      const url = typeof input === 'string' ? input : input?.url || String(input);
      try {
        const res = await origFetch(input, init);
        if (!res.ok && !url.includes('/api/saves')) {
          addEntry('error', 'NET', `HTTP ${res.status} ${res.statusText}: ${url}`);
        }
        return res;
      } catch (err) {
        if (!url.includes('/api/saves')) {
          addEntry('error', 'NET', `Fetch failed: ${url}`, formatArg(err));
        }
        throw err;
      }
    };
  }

  function stripCommentsPreserveLines(code) {
    return code.replace(
      /(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1|\/\/.*$|\/\*[\s\S]*?\*\//gm,
      (match, quote) => {
        if (quote) return match;
        return match.replace(/[^\n]/g, ' ');
      }
    );
  }

  function extractImports(code) {
    const cleaned = stripCommentsPreserveLines(code);
    const results = [];
    const patterns = [
      /(?:^|[;\s{}])(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?(['"])([^'"]+)\1/gm,
      /(?:^|[;\s])import\s*\(\s*(['"])([^'"]+)\1\s*\)/gm,
    ];

    patterns.forEach((re) => {
      let m;
      while ((m = re.exec(cleaned)) !== null) {
        const spec = m[2];
        const line = cleaned.slice(0, m.index).split('\n').length;
        results.push({ spec, line });
      }
    });

    return results;
  }

  async function scanProjectFiles() {
    if (scanRunning) return;
    scanRunning = true;
    if (statusEl) statusEl.textContent = 'Scanning files & imports...';

    try {
      if (window.location.protocol === 'file:') {
        addEntry(
          'error',
          'FILES',
          'Running from file:// protocol — ES Modules are blocked by browser CORS.',
          'Launch via LAUNCH.bat or a local HTTP server (e.g. http://localhost:8123).'
        );
        return;
      }

      let foundProblems = 0;

      const links = Array.from(document.querySelectorAll('link[rel="stylesheet"][href]'));
      for (const link of links) {
        const url = new URL(link.getAttribute('href'), window.location.href).href;
        try {
          const res = await window.fetch(url, { cache: 'no-store', __dbgInternal: true });
          if (!res.ok) {
            foundProblems++;
            addEntry('error', 'FILES', `Missing stylesheet (${res.status}): ${link.getAttribute('href')}`, url);
          }
        } catch (err) {
          foundProblems++;
          addEntry('error', 'FILES', `Could not fetch stylesheet: ${link.getAttribute('href')}`, formatArg(err));
        }
      }

      const moduleScripts = Array.from(document.querySelectorAll('script[type="module"][src]'));
      if (moduleScripts.length === 0) {
        addEntry('warn', 'FILES', 'No <script type="module" src="..."> found in index.html.');
      }

      const visited = new Set();
      const queue = moduleScripts.map((s) => ({
        url: new URL(s.getAttribute('src'), window.location.href).href,
        importedBy: 'index.html',
        line: null,
      }));

      while (queue.length > 0) {
        const item = queue.shift();
        if (visited.has(item.url)) continue;
        visited.add(item.url);

        const shortPath = item.url.replace(window.location.origin, '');
        let res;
        try {
          res = await window.fetch(item.url, { cache: 'no-store', __dbgInternal: true });
        } catch (err) {
          foundProblems++;
          addEntry(
            'error',
            'FILES',
            `Network error loading ${shortPath}`,
            `Imported by: ${item.importedBy}${item.line ? ` (line ${item.line})` : ''}\n${formatArg(err)}`
          );
          continue;
        }

        if (!res.ok) {
          foundProblems++;
          addEntry(
            'error',
            'FILES',
            `Missing file (${res.status} Not Found): ${shortPath}`,
            `Imported by: ${item.importedBy}${item.line ? ` (line ${item.line})` : ''}`
          );
          continue;
        }

        const code = await res.text();
        const imports = extractImports(code);
        for (const imp of imports) {
          if (
            imp.spec.startsWith('./') ||
            imp.spec.startsWith('../') ||
            imp.spec.startsWith('/')
          ) {
            const resolved = new URL(imp.spec, item.url).href;
            if (!visited.has(resolved)) {
              queue.push({
                url: resolved,
                importedBy: shortPath,
                line: imp.line,
              });
            }
          }
        }
      }

      for (const s of moduleScripts) {
        const entryUrl = new URL(s.getAttribute('src'), window.location.href).href;
        try {
          await import(entryUrl);
        } catch (err) {
          foundProblems++;
          addEntry(
            'error',
            'IMPORT',
            `Module failed to load/link: ${s.getAttribute('src')}`,
            formatArg(err)
          );

          // Pinpoint exact submodule file if it is a SyntaxError
          if (err && err.name === 'SyntaxError') {
            const reverseUrls = Array.from(visited).reverse();
            for (const subUrl of reverseUrls) {
              if (subUrl === entryUrl) continue;
              try {
                await import(subUrl);
              } catch (subErr) {
                if (subErr && subErr.name === 'SyntaxError') {
                  const shortSub = subUrl.replace(window.location.origin, '');
                  addEntry(
                    'error',
                    'IMPORT',
                    `Syntax error is inside: ${shortSub}`,
                    formatArg(subErr)
                  );
                  break;
                }
              }
            }
          }
        }
      }

      if (foundProblems === 0) {
        addEntry(
          'ok',
          'FILES',
          `File scan passed (${visited.size} JS module files verified, 0 missing/broken imports).`
        );
      } else {
        addEntry(
          'warn',
          'FILES',
          `File scan finished with ${foundProblems} problem(s) across ${visited.size} checked files.`
        );
      }
    } finally {
      scanRunning = false;
      if (statusEl) statusEl.textContent = 'Ready';
    }
  }

  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #dbg-badge {
        position: fixed;
        bottom: 10px;
        right: 12px;
        z-index: 99998;
        background: rgba(24, 26, 32, 0.88);
        color: #9ba3b4;
        border: 1px solid #303440;
        border-radius: 6px;
        padding: 4px 10px;
        font: 600 10.5px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        cursor: pointer;
        box-shadow: 0 3px 10px rgba(0,0,0,0.35);
      }
      #dbg-badge:hover { border-color: #8aaec4; color: #eceef2; }
      #dbg-badge.dbg-has-err {
        background: rgba(95, 34, 34, 0.94);
        border-color: #c98b8b;
        color: #fce7e7;
      }
      #dbg-badge.dbg-has-warn {
        background: rgba(88, 69, 32, 0.94);
        border-color: #cfc08e;
        color: #faf3dc;
      }
      #dbg-overlay {
        position: fixed;
        left: 20px;
        right: 20px;
        bottom: 42px;
        height: 44vh;
        min-height: 220px;
        max-height: 520px;
        z-index: 99999;
        background: rgba(20, 22, 27, 0.97);
        backdrop-filter: blur(10px);
        border: 1px solid #323642;
        border-radius: 10px;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.7);
        display: flex;
        flex-direction: column;
        color: #e4e7ee;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
      }
      #dbg-overlay.dbg-hidden { display: none; }
      .dbg-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        background: #1b1d24;
        border-bottom: 1px solid #2c303b;
        border-radius: 10px 10px 0 0;
        flex-wrap: wrap;
      }
      .dbg-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .dbg-title {
        font-weight: 700;
        color: #94b8d0;
        font-size: 12px;
      }
      .dbg-count, .dbg-status {
        font-size: 11px;
        color: #8f98a8;
      }
      .dbg-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
      }
      .dbg-btn {
        background: #252832;
        color: #e2e8f0;
        border: 1px solid #353a47;
        border-radius: 5px;
        padding: 4px 8px;
        font: 600 11px/1.2 inherit;
        cursor: pointer;
      }
      .dbg-btn:hover { border-color: #94b8d0; background: #2d313d; }
      .dbg-btn.dbg-active {
        background: rgba(148, 184, 208, 0.2);
        border-color: #94b8d0;
        color: #e6eff5;
      }
      .dbg-btn-scan {
        background: rgba(143, 185, 150, 0.16);
        border-color: rgba(143, 185, 150, 0.5);
        color: #d6ead9;
      }
      .dbg-list {
        flex: 1;
        overflow-y: auto;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .dbg-empty { color: #717a8a; padding: 12px 4px; }
      .dbg-row {
        padding: 6px 8px;
        border-radius: 6px;
        border: 1px solid #282c36;
        background: #171920;
      }
      .dbg-lvl-error { border-color: rgba(201, 139, 139, 0.45); background: rgba(100, 40, 40, 0.22); }
      .dbg-lvl-warn { border-color: rgba(207, 192, 142, 0.4); background: rgba(95, 80, 35, 0.2); }
      .dbg-lvl-ok { border-color: rgba(143, 185, 150, 0.4); background: rgba(38, 70, 46, 0.2); }
      .dbg-row-head { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; }
      .dbg-tag { font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px; }
      .dbg-tag-error { background: #a85555; color: #fff; }
      .dbg-tag-warn { background: #9c8646; color: #fff; }
      .dbg-tag-ok { background: #52825d; color: #fff; }
      .dbg-tag-info { background: #547991; color: #fff; }
      .dbg-src { color: #94b8d0; font-size: 11px; }
      .dbg-time { color: #6e7787; font-size: 10px; }
      .dbg-msg { color: #eceef3; word-break: break-word; }
      .dbg-detail {
        margin-top: 5px;
        padding: 6px 8px;
        background: rgba(0, 0, 0, 0.35);
        border-radius: 4px;
        color: #c5ccd8;
        font-size: 11px;
        white-space: pre-wrap;
        word-break: break-word;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function mountUI() {
    if (uiMounted || !document.body) return;
    uiMounted = true;
    injectStyles();

    badgeEl = document.createElement('button');
    badgeEl.id = 'dbg-badge';
    badgeEl.title = `Toggle Debug Console (${TOGGLE_KEY} or \`)`;
    badgeEl.addEventListener('click', toggleOpen);
    document.body.appendChild(badgeEl);

    rootEl = document.createElement('div');
    rootEl.id = 'dbg-overlay';
    rootEl.className = 'dbg-hidden';
    rootEl.innerHTML = `
      <div class="dbg-toolbar">
        <div class="dbg-title-wrap">
          <span class="dbg-title">DEBUG CONSOLE (${TOGGLE_KEY} / \`)</span>
          <span id="dbg-count" class="dbg-count">0 entries</span>
          <span id="dbg-status" class="dbg-status">Ready</span>
        </div>
        <div class="dbg-actions">
          <button class="dbg-btn dbg-active" data-filter="all">All</button>
          <button class="dbg-btn" data-filter="errors">Errors</button>
          <button class="dbg-btn" data-filter="warns">Warnings</button>
          <button class="dbg-btn" data-filter="files">Files/Imports</button>
          <button id="dbg-btn-scan" class="dbg-btn dbg-btn-scan">Scan Files &amp; Imports</button>
          <button id="dbg-btn-copy" class="dbg-btn">Copy Log</button>
          <button id="dbg-btn-clear" class="dbg-btn">Clear</button>
          <button id="dbg-btn-close" class="dbg-btn">Close</button>
        </div>
      </div>
      <div id="dbg-list" class="dbg-list"></div>
    `;
    document.body.appendChild(rootEl);

    listEl = rootEl.querySelector('#dbg-list');
    countEl = rootEl.querySelector('#dbg-count');
    statusEl = rootEl.querySelector('#dbg-status');

    rootEl.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        rootEl.querySelectorAll('[data-filter]').forEach((b) =>
          b.classList.toggle('dbg-active', b === btn)
        );
        renderLogs();
      });
    });

    rootEl.querySelector('#dbg-btn-scan').addEventListener('click', scanProjectFiles);
    rootEl.querySelector('#dbg-btn-clear').addEventListener('click', () => {
      logs.length = 0;
      renderLogs();
      updateBadge();
    });
    rootEl.querySelector('#dbg-btn-close').addEventListener('click', () => setOpen(false));
    rootEl.querySelector('#dbg-btn-copy').addEventListener('click', async () => {
      const text = logs
        .map((l) => `[${l.time}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}${l.detail ? '\n' + l.detail : ''}`)
        .join('\n\n');
      try {
        await navigator.clipboard.writeText(text || 'No logs.');
        statusEl.textContent = 'Copied to clipboard!';
        setTimeout(() => (statusEl.textContent = 'Ready'), 1500);
      } catch {
        statusEl.textContent = 'Clipboard blocked';
      }
    });

    renderLogs();
    updateBadge();

    setTimeout(() => {
      const hasCanvas = Boolean(document.querySelector('#viewport canvas'));
      const hasErrors = logs.some((l) => l.level === 'error');
      if (!hasCanvas || hasErrors) {
        if (!hasCanvas) {
          addEntry(
            'warn',
            'BOOT',
            'App did not finish booting (no 3D canvas found). Running automatic file scan...'
          );
          setOpen(true);
        }
        scanProjectFiles();
      }
    }, AUTO_SCAN_DELAY_MS);
  }

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === TOGGLE_KEY || (!isTyping && e.key === '`')) {
      e.preventDefault();
      toggleOpen();
    }
  });

  if (document.body) {
    mountUI();
  } else {
    window.addEventListener('DOMContentLoaded', mountUI);
  }

  window.__cyberDebug = {
    log: (msg, detail) => addEntry('info', 'APP', msg, detail),
    warn: (msg, detail) => addEntry('warn', 'APP', msg, detail),
    error: (msg, detail) => addEntry('error', 'APP', msg, detail),
    scan: scanProjectFiles,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: toggleOpen,
  };
})();