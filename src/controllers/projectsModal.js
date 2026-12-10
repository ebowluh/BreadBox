// src/controllers/projectsModal.js
import { appState } from '../core/state.js';
import { getCasePreset } from '../case/caseConfig.js';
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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initProjectsModal() {
  const { actions } = appState;

  const projectsModalOverlay = document.getElementById('projectsModalOverlay');
  const btnOpenProjectsModal = document.getElementById('btnOpenProjectsModal');
  const btnCloseProjectsModal = document.getElementById('btnCloseProjectsModal');
  const homeSavesGrid = document.getElementById('homeSavesGrid');
  const savesStorageDesc = document.getElementById('savesStorageDesc');
  const btnModalNewBuild = document.getElementById('btnModalNewBuild');
  const btnModalContinueAutosave = document.getElementById('btnModalContinueAutosave');
  const btnModalImportJson = document.getElementById('btnModalImportJson');
  const btnConnectFolder = document.getElementById('btnConnectFolder');
  const btnRefreshSaves = document.getElementById('btnRefreshSaves');

  function notifyError(title, err) {
    actions.showNotification?.({
      id: `projects-err-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      tone: 'rose',
      title,
      message: err?.message || String(err),
      duration: 5500,
    });
  }

  async function refreshHomeSaves() {
    if (!homeSavesGrid) return;
    await saveManager.detectBackend();

    if (savesStorageDesc) {
      if (saveManager.backendMode === 'server') {
        savesStorageDesc.textContent = saveManager.savesDirLabel;
        btnConnectFolder?.classList.add('hidden');
      } else if (saveManager.backendMode === 'folder') {
        savesStorageDesc.textContent = `Folder: ${saveManager.savesDirLabel}`;
        btnConnectFolder?.classList.remove('hidden');
      } else {
        savesStorageDesc.textContent =
          'Browser local storage (launch via _server.bat or connect a folder for ./saves/ files)';
        btnConnectFolder?.classList.toggle('hidden', !saveManager.canUseFolderPicker());
      }
    }

    let saves = [];
    try {
      saves = await saveManager.listSaves();
    } catch (err) {
      homeSavesGrid.innerHTML = `<div class="empty-msg">Could not list saves: ${escapeHtml(err.message)}</div>`;
      return;
    }

    const autosaveEntry = saves.find((s) => s.isAutosave);
    btnModalContinueAutosave?.classList.toggle('hidden', !autosaveEntry);

    homeSavesGrid.innerHTML = '';
    if (saves.length === 0) {
      homeSavesGrid.innerHTML =
        '<div class="empty-msg">No saved projects yet. Build in the workbench and click Save, or import a .json file.</div>';
      return;
    }

    saves.forEach((item) => {
      const preset = item.caseType ? getCasePreset(item.caseType) : null;
      const partsLabel = `${item.partsCount} ${item.partsCount === 1 ? 'part' : 'parts'}`;
      const cablesLabel = `${item.cablesCount} ${item.cablesCount === 1 ? 'cable' : 'cables'}`;

      const card = document.createElement('div');
      card.className = `save-card ${item.isAutosave ? 'is-autosave' : ''}`;
      card.innerHTML = `
        <div>
          <div class="save-card-top">
            <div class="save-card-title">${escapeHtml(item.name)}</div>
            <span class="save-card-status ${item.isAutosave ? 'is-autosave' : ''}">
              ${item.isAutosave ? 'AUTO-SAVE' : 'SAVED'}
            </span>
          </div>
          <div class="save-card-specs">
            <span>${escapeHtml(preset ? preset.name : 'Open Workbench')}</span>
            <span class="meta-sep">·</span>
            <span class="mono">${partsLabel}</span>
            <span class="meta-sep">·</span>
            <span class="mono">${cablesLabel}</span>
          </div>
          <div class="save-card-date mono">${escapeHtml(item.filename)} · ${formatRelativeDate(item.updatedAt)}</div>
        </div>
        <div class="save-card-actions">
          <button class="btn btn-sage" data-act="open">Open</button>
          ${item.isAutosave ? '' : '<button class="btn" data-act="rename">Rename</button>'}
          <button class="btn" data-act="export">Export</button>
          <button class="btn btn-ghost-danger" data-act="delete" style="flex:0 0 auto;">Delete</button>
        </div>
      `;

      card.querySelector('[data-act="open"]').addEventListener('click', async () => {
        try {
          const data = await saveManager.loadSave(item.filename);
          await (actions.loadProjectPayloadAsync
            ? actions.loadProjectPayloadAsync(data, item.filename)
            : actions.loadProjectPayload(data, item.filename));
          closeProjectsModal();
          actions.setAppView('workbench');
        } catch (err) {
          notifyError('Open Failed', err);
        }
      });

      card.querySelector('[data-act="rename"]')?.addEventListener('click', async () => {
        const entered = await actions.showPromptDialog?.({
          title: 'Rename Saved Project',
          message: `Current file: ${item.filename}. Leave blank to generate an 8-digit ID + date/time filename.`,
          defaultValue: item.name,
          placeholder: 'Enter new project name...',
          confirmLabel: 'Rename',
          confirmTone: 'sand',
        });
        if (entered === null) return;

        try {
          const trimmed = entered.trim();
          const nextName = trimmed || saveManager.generateDefaultSaveBase();
          const nextFilename = saveManager.slugifyFilename(nextName);
          const result = await saveManager.renameSave(item.filename, nextName, nextFilename);

          if (appState.projectFilename === item.filename) {
            appState.projectName = result.name;
            appState.projectFilename = result.filename;
            const titleInp = document.getElementById('projectTitleInput');
            if (titleInp) titleInp.value = result.name;
            actions.syncTopbarContext?.();
          }

          await refreshHomeSaves();
          actions.showNotification?.({
            id: 'project-renamed',
            tone: 'sage',
            title: 'Project Renamed',
            message: `Renamed to "${result.name}" (${result.filename}).`,
            duration: 3600,
          });
        } catch (err) {
          notifyError('Rename Failed', err);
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
          notifyError('Export Failed', err);
        }
      });

      card.querySelector('[data-act="delete"]').addEventListener('click', async () => {
        const confirmed = await actions.showConfirmDialog?.({
          title: 'Delete Saved Project?',
          message: `Permanently delete "${item.name}" (${item.filename})?`,
          confirmLabel: 'Delete',
          confirmTone: 'rose',
        });
        if (!confirmed) return;

        try {
          await saveManager.deleteSave(item.filename);
          if (appState.projectFilename === item.filename) {
            appState.projectFilename = null;
          }
          refreshHomeSaves();
        } catch (err) {
          notifyError('Delete Failed', err);
        }
      });

      homeSavesGrid.appendChild(card);
    });
  }

  function openProjectsModal() {
    refreshHomeSaves();
    projectsModalOverlay?.classList.remove('hidden');
  }

  function closeProjectsModal() {
    projectsModalOverlay?.classList.add('hidden');
  }

  btnOpenProjectsModal?.addEventListener('click', openProjectsModal);
  btnCloseProjectsModal?.addEventListener('click', closeProjectsModal);
  projectsModalOverlay?.addEventListener('click', (e) => {
    if (e.target === projectsModalOverlay) closeProjectsModal();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && projectsModalOverlay && !projectsModalOverlay.classList.contains('hidden')) {
      closeProjectsModal();
    }
  });

  async function loadExampleCyberdeck() {
    try {
      const res = await fetch('./home.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const copy = {
        ...data,
        projectName: data.projectName || 'Evergreen58 Example Cyberdeck',
      };
      await (actions.loadProjectPayloadAsync
        ? actions.loadProjectPayloadAsync(copy, null)
        : actions.loadProjectPayload(copy, null));
      appState.projectFilename = null;
      closeProjectsModal();
      actions.setAppView('workbench');
      requestAnimationFrame(() => actions.focusCameraOnSelection?.());
      actions.showNotification?.({
        id: 'example-loaded',
        tone: 'sage',
        title: 'Example Cyberdeck Loaded',
        message: 'Explore parts, click ports to inspect wiring, or toggle Power Sim on the left rail.',
        duration: 4500,
      });
    } catch (err) {
      notifyError('Example Load Failed', err);
    }
  }

  btnModalNewBuild?.addEventListener('click', () => {
    actions.resetToNewBuild(null, '');
    closeProjectsModal();
    actions.setAppView('workbench');
  });

  document.getElementById('btnModalLoadExample')?.addEventListener('click', loadExampleCyberdeck);

  btnModalContinueAutosave?.addEventListener('click', async () => {
    try {
      const data = await saveManager.loadSave(AUTOSAVE_FILENAME);
      await (actions.loadProjectPayloadAsync
        ? actions.loadProjectPayloadAsync(data, AUTOSAVE_FILENAME)
        : actions.loadProjectPayload(data, AUTOSAVE_FILENAME));
      closeProjectsModal();
      actions.setAppView('workbench');
    } catch (err) {
      notifyError('Auto-Save Load Failed', err);
    }
  });

  btnModalImportJson?.addEventListener('click', () => {
    closeProjectsModal();
    document.getElementById('fileInput')?.click();
  });

  btnRefreshSaves?.addEventListener('click', refreshHomeSaves);

  btnConnectFolder?.addEventListener('click', async () => {
    try {
      await saveManager.connectLocalFolder();
      refreshHomeSaves();
    } catch (err) {
      if (err.name !== 'AbortError') notifyError('Folder Access Error', err);
    }
  });

  refreshHomeSaves();

  Object.assign(actions, {
    refreshHomeSaves,
    openProjectsModal,
    closeProjectsModal,
    loadExampleCyberdeck,
  });
}