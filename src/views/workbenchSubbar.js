// src/views/workbenchSubbar.js
(() => {
  const stage = document.getElementById('viewStage');
  if (!stage) return;

  stage.insertAdjacentHTML(
    'beforeend',
    `
    <main id="view-workbench" class="app-view">
      <div id="workbenchSubbar" class="wb-subbar hidden">
        <div class="wb-subbar-left">
          <div class="seg-group">
            <button id="btnUndo" class="tool-btn tool-btn-icon" title="Undo (Ctrl+Z)" aria-label="Undo">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M5 4L2 7l3 3" />
                <path d="M2 7h7a4 4 0 1 1 0 8H7" />
              </svg>
            </button>
            <button id="btnRedo" class="tool-btn tool-btn-icon" title="Redo (Ctrl+Y)" aria-label="Redo">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4l3 3-3 3" />
                <path d="M14 7H7a4 4 0 1 0 0 8h2" />
              </svg>
            </button>
          </div>

          <input
            id="projectTitleInput"
            class="project-title-input"
            type="text"
            value=""
            placeholder="Project name (auto-ID on save)..."
            title="Project Name (Saved to ./saves/ — leave blank for auto-ID)"
          />

          <button id="btnOpenCaseModal" class="topbar-case-btn" title="Add or Switch Enclosure / Case">
            <span class="case-btn-sub">Case</span>
            <span id="activeCaseNameBadge" class="case-btn-name">None (Add Case)</span>
            <span class="case-btn-caret">▾</span>
          </button>
        </div>

        <div class="wb-subbar-right">
          <div class="autosave-badge" title="Current project auto-save state">
            <span class="autosave-prefix">Autosave status:</span>
            <span id="autosaveStatus" class="autosave-status mono">Ready</span>
          </div>

          <div class="seg-group">
            <button id="btnOpenProjectsModal" class="tool-btn" title="Browse Saved Projects &amp; Templates">Projects</button>
            <button id="btnSaveProject" class="tool-btn tool-btn-save" title="Save to Saves Folder (Ctrl+S)">Save</button>
            <button id="btnSaveJson" class="tool-btn" title="Export .json download">Export</button>
            <button id="btnLoadJson" class="tool-btn" title="Import .json file">Import</button>
          </div>
        </div>
      </div>

      <div id="workspace"></div>

      <footer id="workbenchStatusBar" class="wb-statusbar mono">
        <div class="statusbar-left">
          <span>LMB: Select</span>
          <span>Shift+Click: Multi</span>
          <span>RMB: Menu</span>
          <span>W/E: Move/Rot</span>
          <span>H: Cut</span>
          <span>M: Measure</span>
          <span>F / RMB+WASD: Fly</span>
        </div>
        <div class="statusbar-right">
          <span id="statusSelectedLabel">No Selection</span>
          <span class="meta-sep">·</span>
          <span id="statusPartsCount">0 parts</span>
          <span class="meta-sep">·</span>
          <span id="statusCablesCount">0 cables</span>
        </div>
      </footer>
    </main>
    `
  );
})();