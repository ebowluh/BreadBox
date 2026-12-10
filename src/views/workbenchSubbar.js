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
            placeholder="Untitled Cyberdeck..."
            title="Project Name (Saved to ./saves/ — leave blank for auto-ID)"
          />
        </div>

        <div class="wb-subbar-right">
          <div id="autosaveBadge" class="autosave-badge" title="Current project auto-save state">
            <span id="autosaveDot" class="autosave-dot" aria-hidden="true"></span>
            <span id="autosaveStatus" class="autosave-status mono">Ready</span>
          </div>

          <div class="seg-group">
            <button id="btnOpenProjectsModal" class="tool-btn" title="Browse Saved Projects &amp; Templates">Projects</button>
            <button id="btnSaveProject" class="tool-btn tool-btn-save" title="Save to Saves Folder (Ctrl+S)">Save</button>
            <button id="btnSaveJson" class="tool-btn" title="Export .json download">Export</button>
            <button id="btnLoadJson" class="tool-btn" title="Import .json file">Import</button>
          </div>

          <button id="btnExcavateBuild" class="tool-btn tool-btn-danger" type="button" title="Clear all placed parts, enclosures, and cables from the workbench">Clear Build</button>
          <button id="btnWorkbenchShortcuts" class="tool-btn tool-btn-icon" type="button" title="Shortcuts &amp; Quick Guide (?)" aria-label="Shortcuts and Quick Guide">?</button>
        </div>
      </div>

      <div id="workspace"></div>
    </main>
    `
  );
})();