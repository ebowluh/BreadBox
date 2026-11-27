import { appState } from '../core/state.js';
import { CASE_CATALOG, getCasePreset } from '../case/caseConfig.js';
import { saveManager, AUTOSAVE_FILENAME } from '../core/saveManager.js';

function formatRelativeDate(isoStr) {
  if (!isoStr) return 'Recently';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

export function initHomeController() {
  const { actions } = appState;

  const homeCaseQuickList = document.getElementById('homeCaseQuickList');
  const homeSavesGrid = document.getElementById('homeSavesGrid');
  const savesStorageDesc = document.getElementById('savesStorageDesc');
  const btnContinueAutosave = document.getElementById('btnHomeContinueAutosave');
  const btnConnectFolder = document.getElementById('btnConnectFolder');

  function renderQuickCaseList() {
    homeCaseQuickList.innerHTML = '';
    CASE_CATALOG.forEach((preset) => {
      const c = preset.config;
      const btn = document.createElement('button');
      btn.className = 'home-case-row';
      btn.innerHTML = `
        <span class="home-case-row-name">${preset.name}</span>
        <span class="home-case-row-dims">${c.innerWidth.toFixed(0)}×${c.innerDepth.toFixed(0)}×${(c.baseInnerHeight + c.lidInnerHeight).toFixed(0)} mm</span>
      `;
      btn.addEventListener('click', () => {
        actions.resetToNewBuild(preset.type, `${preset.name} Build`);
        actions.setAppView('workbench');
      });
      homeCaseQuickList.appendChild(btn);
    });
  }

  async function refreshHomeSaves() {
    await saveManager.detectBackend();
    if (saveManager.backendMode === 'server') {
      savesStorageDesc.textContent = `Reading & auto-saving projects in ${saveManager.savesDirLabel}`;
      btnConnectFolder.classList.add('hidden');
    } else if (saveManager.backendMode === 'folder') {
      savesStorageDesc.textContent = `Connected folder: ${saveManager.savesDirLabel}`;
      btnConnectFolder.classList.remove('hidden');
    } else {
      savesStorageDesc.textContent = 'Browser local storage (launch via LAUNCH.bat or connect a folder for ./saves/ files)';
      btnConnectFolder.classList.toggle('hidden', !saveManager.canUseFolderPicker());
    }

    let saves = [];
    try {
      saves = await saveManager.listSaves();
    } catch (err) {
      homeSavesGrid.innerHTML = `<div class="empty-msg">Could not list saves: ${err.message}</div>`;
      return;
    }

    const autosaveEntry = saves.find((s) => s.isAutosave);
    btnContinueAutosave.classList.toggle('hidden', !autosaveEntry);

    homeSavesGrid.innerHTML = '';
    if (saves.length === 0) {
      homeSavesGrid.innerHTML =
        '<div class="empty-msg">No saved cyberdecks yet. Start a new build or browse Parts Storage!</div>';
      return;
    }

    saves.forEach((item) => {
      const preset = item.caseType ? getCasePreset(item.caseType) : null;
      const card = document.createElement('div');
      card.className = `save-card ${item.isAutosave ? 'is-autosave' : ''}`;
      card.innerHTML = `
        <div>
          <div class="save-card-top">
            <div class="save-card-title">${item.name}</div>
            <span class="part-tag ${item.isAutosave ? 'tag-sand' : 'tag-sage'}">
              ${item.isAutosave ? 'AUTO-SAVE' : 'SAVED'}
            </span>
          </div>
          <div class="save-card-meta">
            <span class="part-tag tag-sky">${preset ? preset.name : 'Open Workbench'}</span>
            <span class="part-tag">${item.partsCount} parts</span>
            <span class="part-tag">${item.cablesCount} cables</span>
          </div>
          <div class="save-card-date">${item.filename} • ${formatRelativeDate(item.updatedAt)}</div>
        </div>
        <div class="save-card-actions">
          <button class="btn btn-sage" data-act="open">Open</button>
          <button class="btn" data-act="export">Export</button>
          <button class="btn btn-rose" data-act="delete" style="flex:0 0 auto;">Delete</button>
        </div>
      `;

      card.querySelector('[data-act="open"]').addEventListener('click', async () => {
        try {
          const data = await saveManager.loadSave(item.filename);
          actions.loadProjectPayload(data, item.filename);
          actions.setAppView('workbench');
        } catch (err) {
          alert('Failed to open save: ' + err.message);
        }
      });

      card.querySelector('[data-act="export"]').addEventListener('click', async () => {
        try {
          const data = await saveManager.loadSave(item.filename);
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = item.filename;
          a.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          alert('Failed to export save: ' + err.message);
        }
      });

      card.querySelector('[data-act="delete"]').addEventListener('click', async () => {
        if (!confirm(`Delete "${item.name}" (${item.filename})?`)) return;
        await saveManager.deleteSave(item.filename);
        refreshHomeSaves();
      });

      homeSavesGrid.appendChild(card);
    });
  }

  document.getElementById('btnHomeNewBuild').addEventListener('click', () => {
    actions.resetToNewBuild(null, 'Untitled Cyberdeck');
    actions.setAppView('workbench');
  });

  document.getElementById('btnHomeOpenShop').addEventListener('click', () => {
    actions.setAppView('shop');
  });

  btnContinueAutosave.addEventListener('click', async () => {
    try {
      const data = await saveManager.loadSave(AUTOSAVE_FILENAME);
      actions.loadProjectPayload(data, AUTOSAVE_FILENAME);
      actions.setAppView('workbench');
    } catch (err) {
      alert('Could not resume auto-save: ' + err.message);
    }
  });

  document.getElementById('btnHomeImportJson').addEventListener('click', () => {
    document.getElementById('fileInput').click();
  });

  document.getElementById('btnRefreshSaves').addEventListener('click', refreshHomeSaves);

  btnConnectFolder.addEventListener('click', async () => {
    try {
      await saveManager.connectLocalFolder();
      refreshHomeSaves();
    } catch (err) {
      if (err.name !== 'AbortError') alert(err.message);
    }
  });

  renderQuickCaseList();
  refreshHomeSaves();

  Object.assign(actions, {
    refreshHomeSaves,
  });
}