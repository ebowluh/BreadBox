// src/views/topbarAndModals.js
(() => {
  const topbar = document.getElementById('topbar');
  if (topbar) {
    topbar.innerHTML = `
      <div class="topbar-left">
        <div id="btnBrandHome" class="brand" title="Back to Home">
          <div class="brand-logo-wrap">
            <img
              src="logo.png"
              alt="BreadBox Logo"
              class="brand-logo-img"
              onload="this.classList.add('is-loaded'); this.nextElementSibling.classList.add('hidden');"
              onerror="this.style.display='none'; this.nextElementSibling.classList.remove('hidden');"
            />
            <span class="brand-logo-fallback">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="14" rx="2"></rect>
                <path d="M7 18v2m10-2v2M7 9h6m2 0h2M7 13h10"></path>
              </svg>
            </span>
          </div>
          <div class="brand-title-clip">
            <h1 class="brand-title" aria-label="BreadBox"><span class="brand-title-bread" aria-hidden="true">Bread</span><span class="brand-title-box" aria-hidden="true">Box</span></h1>
          </div>
        </div>

        <nav class="main-nav" aria-label="Primary Navigation">
          <button class="nav-tab" data-app-view="shop" title="Parts Storage (Left)">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2" y="2.5" width="5" height="5" rx="1" />
              <rect x="9" y="2.5" width="5" height="5" rx="1" />
              <rect x="2" y="9.5" width="5" height="4" rx="1" />
              <rect x="9" y="9.5" width="5" height="4" rx="1" />
            </svg>
            <span>Parts Storage</span>
            <span id="navTrayBadge" class="nav-count hidden">0</span>
          </button>

          <button class="nav-tab active" data-app-view="home" title="Home Overview">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2.5 7.2L8 2.5l5.5 4.7" />
              <path d="M4 6.2V13.5h8V6.2" />
            </svg>
            <span>Home</span>
          </button>

          <button class="nav-tab" data-app-view="workbench" title="3D Workbench">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M8 2L13.5 5v6L8 14l-5.5-3V5L8 2z" />
              <path d="M2.5 5L8 8l5.5-3M8 8v6" />
            </svg>
            <span>Workbench</span>
          </button>

          <button class="nav-tab" data-app-view="settings" title="Application Settings (Ctrl+,)">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="8" cy="8" r="2.2" />
              <path d="M8 1.8v1.4M8 12.8v1.4M2.6 4.9l1.2.7M12.2 10.4l1.2.7M2.6 11.1l1.2-.7M12.2 5.6l1.2-.7" />
            </svg>
            <span>Settings</span>
          </button>
        </nav>
      </div>

      <div id="homeTopTools" class="topbar-center">
        <div id="homeWelcomePill" class="topbar-welcome-pill" title="BreadBox Hardware &amp; Cyberdeck Planner by ebowluh">
          <span class="welcome-muted">Welcome,</span>
          <strong id="homeWelcomeUser" class="welcome-user mono">Builder</strong>
          <span class="welcome-muted">to</span>
          <span class="welcome-brand">BreadBox</span>
          <span class="meta-sep">·</span>
          <span class="welcome-author">by ebowluh</span>
        </div>
      </div>

      <div class="topbar-right">
        <div id="homeRightTools" class="topbar-group">
          <div class="seg-group">
            <button id="btnHomeTopProjects" class="tool-btn" type="button" title="Browse Saved Projects in ./saves/">Projects</button>
            <button id="btnHomeTopImport" class="tool-btn" type="button" title="Import .json cyberdeck project">Import .json</button>
          </div>
          <button
            id="btnPinTopbar"
            class="tool-btn tool-btn-icon topbar-pin-btn"
            type="button"
            title="Pin / Auto-Hide Top Bar"
            aria-label="Pin or Auto-Hide Top Bar"
            aria-pressed="true"
          >
            <svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 2.2h4l-.8 3.2 1.8 1.8v1.1H4V7.2l1.8-1.8z" />
              <path d="M7 8.3v4" />
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  const app = document.getElementById('app');
  if (app) {
    app.insertAdjacentHTML(
      'beforeend',
      `
      <input id="fileInput" type="file" accept=".json" hidden />

      <div id="topbarHoverHint" class="topbar-hover-hint" aria-hidden="true"></div>

      <div id="contextMenu" class="context-menu hidden"></div>

      <div id="caseModalOverlay" class="modal-overlay hidden">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2>Select Cyberdeck Enclosure</h2>
              <p class="modal-sub">Choose a true-scale case preset for your Workbench build.</p>
            </div>
            <button id="btnCloseCaseModal" class="port-popup-close" title="Close">×</button>
          </div>
          <div id="caseCatalogGrid" class="case-catalog-grid"></div>
        </div>
      </div>

      <div id="projectsModalOverlay" class="modal-overlay hidden">
        <div class="modal-card projects-modal-card">
          <div class="modal-header">
            <div>
              <h2>Saved Projects</h2>
              <p id="savesStorageDesc" class="modal-sub">Loading storage location...</p>
            </div>
            <button id="btnCloseProjectsModal" class="port-popup-close" title="Close (Esc)">×</button>
          </div>

          <div class="projects-modal-bar">
            <div class="projects-bar-left">
              <button id="btnModalNewBuild" class="btn btn-sage">New Blank Build</button>
              <button id="btnModalLoadExample" class="btn btn-peach" title="Open an editable copy of the home.json cyberdeck example">Load Example Build</button>
              <button id="btnModalContinueAutosave" class="btn btn-sand hidden">Resume Auto-Save</button>
              <button id="btnModalImportJson" class="btn">Import .json</button>
            </div>
            <div class="projects-bar-right">
              <button id="btnConnectFolder" class="btn hidden" title="Connect a local folder in browser mode">Connect Folder</button>
              <button id="btnRefreshSaves" class="btn">Refresh</button>
            </div>
          </div>

          <div class="projects-modal-body">
            <div id="homeSavesGrid" class="saves-grid">
              <div class="empty-msg">Loading saved projects...</div>
            </div>
          </div>
        </div>
      </div>

      <div id="shortcutsModalOverlay" class="modal-overlay hidden" role="dialog" aria-modal="true" aria-labelledby="shortcutsModalTitle">
        <div class="modal-card shortcuts-modal-card">
          <div class="modal-header">
            <div>
              <h2 id="shortcutsModalTitle">Shortcuts &amp; Quick Controls</h2>
              <p class="modal-sub">Live mouse, camera, and keyboard shortcuts (customizable in Settings).</p>
            </div>
            <button id="btnCloseShortcutsModal" class="port-popup-close" type="button" title="Close (Esc)">×</button>
          </div>
          <div id="shortcutsModalBody" class="shortcuts-modal-body"></div>
          <div class="shortcuts-modal-footer">
            <button id="btnShortcutsOpenSettings" class="btn" type="button">Customize Keybinds in Settings</button>
            <button id="btnShortcutsDone" class="btn btn-sage" type="button">Got It</button>
          </div>
        </div>
      </div>

      <div id="appDialogOverlay" class="modal-overlay hidden" role="dialog" aria-modal="true" aria-labelledby="appDialogTitle">
        <div class="modal-card dialog-modal-card">
          <div class="modal-header">
            <div>
              <h2 id="appDialogTitle">Confirm Action</h2>
              <p id="appDialogMessage" class="modal-sub"></p>
            </div>
            <button id="btnCloseAppDialog" class="port-popup-close" type="button" title="Close (Esc)">×</button>
          </div>
          <div id="appDialogInputWrap" class="dialog-modal-input-wrap hidden">
            <input id="appDialogInput" class="dialog-modal-input" type="text" />
          </div>
          <div class="dialog-modal-footer">
            <button id="btnAppDialogCancel" class="btn" type="button">Cancel</button>
            <button id="btnAppDialogConfirm" class="btn btn-rose" type="button">Confirm</button>
          </div>
        </div>
      </div>
      `
    );
  }
})();