// src/controllers/pinnedBar.js
import { appState } from '../core/state.js';
import { getCachedAppData, scheduleAppDataWrite } from '../core/appData.js';
import { getSettings, updateSettings } from '../core/settings.js';
import { recordHistory } from '../core/history.js';
import { isBreadboardPart } from './breadboardController.js';

export const MAX_PINNED_OPTIONS = 8;

const LOCK_ICON_SVG = `
  <svg class="pinned-lock-icon" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2.2" y="5.4" width="7.6" height="5" rx="1.1" />
    <path d="M4 5.4V3.8a2 2 0 1 1 4 0v1.6" />
  </svg>
`;

function loadSavedPins(validIds) {
  const prefs = getCachedAppData('preferences');
  const parsed = prefs?.pinnedOptions;
  if (!Array.isArray(parsed)) return [];
  const seen = new Set();
  const clean = [];
  for (const id of parsed) {
    if (typeof id === 'string' && validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
      if (clean.length >= MAX_PINNED_OPTIONS) break;
    }
  }
  return clean;
}

function savePins(list) {
  const prev = getCachedAppData('preferences') || {};
  scheduleAppDataWrite('preferences', { ...prev, pinnedOptions: list }, 120);
}

export function initPinnedBar() {
  const { actions, cableManager } = appState;
  const barEl = document.getElementById('wbPinnedOptionsBar');
  const itemsEl = document.getElementById('wbPinnedItems');
  const excavateSepEl = document.getElementById('wbPinnedExcavateSep');

  function getSelectedCable() {
    if (!cableManager?.selectedCableId) return null;
    return cableManager.cables.find((c) => c.id === cableManager.selectedCableId) || null;
  }

  function hasMovablePartSelection() {
    if (appState.selectedParts.length > 1) {
      return appState.selectedParts.some((p) => !p.isLocked && !p.dims?.bbMount);
    }
    const p = appState.selectedPart;
    return Boolean(p && !p.isLocked && !p.dims?.bbMount);
  }

  const PIN_DEFINITIONS = {
    part_rename: {
      label: 'Rename Selected',
      buildControl: (wrap) => {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'pinned-input';
        input.maxLength = 64;
        input.placeholder = 'Rename';
        input.setAttribute('aria-label', 'Rename Selected Object');

        input.addEventListener('input', () => {
          const part = appState.selectedPart;
          if (part && appState.selectedParts.length <= 1 && !part.isLocked) {
            part.name = input.value;
            const partNameInput = document.getElementById('partNameInput');
            if (partNameInput) partNameInput.value = input.value;
            const hwTitle = document.getElementById('hwPartTitle');
            if (hwTitle) hwTitle.textContent = input.value;
            if (part.isCasePart) {
              const lbl = document.getElementById('outlinerCaseLabel');
              const cp = document.getElementById('casePanelTitle');
              if (lbl) lbl.textContent = input.value;
              if (cp) cp.textContent = input.value;
            }
            actions.renderPartsList?.();
            actions.renderCablesList?.();
            actions.updateStatusBar?.();
            return;
          }

          const cable = getSelectedCable();
          if (cable) {
            cable.label = input.value;
            const cableNameInput = document.getElementById('cableNameInput');
            if (cableNameInput) cableNameInput.value = input.value;
            actions.renderCablesList?.();
            actions.updateStatusBar?.();
          }
        });

        input.addEventListener('change', () => {
          const part = appState.selectedPart;
          const cable = getSelectedCable();
          if ((part && appState.selectedParts.length <= 1 && !part.isLocked) || cable) {
            recordHistory();
            actions.scheduleSessionSave?.();
          }
        });

        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            input.blur();
          }
        });

        wrap.appendChild(input);
      },
      syncControl: (wrap) => {
        const input = wrap.querySelector('.pinned-input');
        if (!input) return;
        const part = appState.selectedPart;
        const canRenamePart = Boolean(part && appState.selectedParts.length <= 1 && !part.isLocked);
        const cable = !part ? getSelectedCable() : null;
        const unlocked = canRenamePart || Boolean(cable);

        wrap.classList.toggle('is-locked', !unlocked);
        input.disabled = !unlocked;
        if (!unlocked) {
          input.value = '';
          input.placeholder = 'Rename';
          wrap.title = 'Locked: Select a single unlocked part or cable to rename';
          return;
        }

        wrap.title = canRenamePart ? `Rename ${part.name}` : `Rename Cable #${cable.id}`;
        input.placeholder = canRenamePart ? 'Part name...' : 'Cable label...';
        if (document.activeElement !== input) {
          input.value = canRenamePart ? part.name || '' : cable.label || '';
        }
      },
    },

    part_reset_rot: {
      label: 'Reset Rotation 0°',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Rot 0°';
        btn.addEventListener('click', () => {
          actions.resetSelectedRotation?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const unlocked = hasMovablePartSelection();
        wrap.classList.toggle('is-locked', !unlocked);
        if (btn) btn.disabled = !unlocked;
        wrap.title = unlocked
          ? 'Reset Selected Part Rotation to 0°'
          : 'Locked: Select an unlocked, non-socketed part';
      },
    },

    part_drop_floor: {
      label: 'Drop to Floor',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Drop Floor';
        btn.addEventListener('click', () => {
          if (appState.selectedParts.length > 1) {
            actions.alignSelectedParts?.('dropFloor');
            return;
          }
          const part = appState.selectedPart;
          if (!part || part.isLocked || part.dims?.bbMount) return;
          part.group.position.y = part.isCasePart ? 0 : actions.getFloorYForMount(part.mountTarget);
          if (isBreadboardPart(part)) {
            actions.syncPluggedPartsForBreadboard?.(part);
          }
          actions.updateInspectorValues?.();
          appState.cablesDirty = true;
          recordHistory();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const unlocked = hasMovablePartSelection();
        wrap.classList.toggle('is-locked', !unlocked);
        if (btn) btn.disabled = !unlocked;
        wrap.title = unlocked
          ? 'Drop Selected Part(s) to Mount Floor'
          : 'Locked: Select an unlocked, non-socketed part';
      },
    },

    part_center_xz: {
      label: 'Center X/Z',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Center X/Z';
        btn.addEventListener('click', () => {
          const part = appState.selectedPart;
          if (!part || appState.selectedParts.length > 1 || part.isLocked || part.dims?.bbMount) return;
          part.group.position.x = 0;
          part.group.position.z =
            part.mountTarget === 'lid' && appState.cyberCase
              ? appState.cyberCase.getOuterDepth() / 2
              : 0;
          if (isBreadboardPart(part)) {
            actions.syncPluggedPartsForBreadboard?.(part);
          }
          actions.updateInspectorValues?.();
          appState.cablesDirty = true;
          recordHistory();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const p = appState.selectedPart;
        const unlocked = Boolean(p && appState.selectedParts.length <= 1 && !p.isLocked && !p.dims?.bbMount);
        wrap.classList.toggle('is-locked', !unlocked);
        if (btn) btn.disabled = !unlocked;
        wrap.title = unlocked
          ? 'Center Selected Part on X/Z'
          : 'Locked: Select a single unlocked, non-socketed part';
      },
    },

    part_duplicate: {
      label: 'Duplicate Part',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Duplicate';
        btn.addEventListener('click', () => {
          const part = appState.selectedPart;
          if (!part || appState.selectedParts.length > 1) return;
          const data = part.serialize();
          delete data.id;
          if (data.dims?.bbMount) delete data.dims.bbMount;
          if (data.dims?.pinLift) data.dims.pinLift = 0;
          data.name = `${data.name} Copy`;
          data.position[0] += 10;
          actions.spawnPart?.(data.type, data);
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const unlocked = Boolean(appState.selectedPart && appState.selectedParts.length <= 1);
        wrap.classList.toggle('is-locked', !unlocked);
        if (btn) btn.disabled = !unlocked;
        wrap.title = unlocked ? 'Duplicate Selected Part' : 'Locked: Select a single part to duplicate';
      },
    },

    part_delete: {
      label: 'Delete Selected',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn pinned-btn-danger';
        btn.textContent = 'Delete';
        btn.addEventListener('click', () => {
          if (appState.selectedPart || appState.selectedParts.length > 0) {
            actions.deleteSelectedPart?.();
          } else if (cableManager?.selectedCableId) {
            cableManager.removeCable(cableManager.selectedCableId);
            actions.selectCable?.(null);
            actions.renderCablesList?.();
            recordHistory();
          }
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const unlocked = Boolean(
          appState.selectedPart || appState.selectedParts.length > 0 || cableManager?.selectedCableId
        );
        wrap.classList.toggle('is-locked', !unlocked);
        if (btn) btn.disabled = !unlocked;
        wrap.title = unlocked
          ? 'Delete Selected Part(s) or Cable'
          : 'Locked: Select a part or cable to delete';
      },
    },

    case_lid: {
      label: 'Open / Close Lid',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Close Lid';
        btn.addEventListener('click', () => {
          if (!appState.cyberCase) return;
          const targetDeg = (appState.cyberCase.config.lidAngleDeg ?? 95) > 5 ? 0 : 95;
          actions.animateLidTo?.(targetDeg);
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const hasCase = Boolean(appState.cyberCase);
        wrap.classList.toggle('is-locked', !hasCase);
        if (!btn) return;
        btn.disabled = !hasCase;
        if (!hasCase) {
          btn.textContent = 'Lid';
          btn.classList.remove('is-active');
          wrap.title = 'Locked: Add an enclosure to open or close its lid';
          return;
        }
        const lidDeg = appState.cyberCase.config.lidAngleDeg ?? 95;
        const isOpen = lidDeg > 5;
        btn.textContent = isOpen ? 'Close Lid' : 'Open Lid';
        btn.classList.toggle('is-active', isOpen);
        wrap.title = 'Open or Close Case Lid';
      },
    },

    case_shading: {
      label: 'Shell Shading',
      buildControl: (wrap) => {
        const sel = document.createElement('select');
        sel.className = 'pinned-select';
        sel.innerHTML = `
          <option value="clear">Shell: Clear</option>
          <option value="clear-no-outline">Shell: Clean</option>
          <option value="xray">Shell: X-Ray</option>
          <option value="wire">Shell: Wire</option>
        `;
        sel.addEventListener('change', (e) => {
          if (!appState.cyberCase) return;
          appState.cyberCase.setViewMode(e.target.value);
          const inspSel = document.getElementById('viewModeSelect');
          if (inspSel) inspSel.value = e.target.value;
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(sel);
      },
      syncControl: (wrap) => {
        const sel = wrap.querySelector('.pinned-select');
        const hasCase = Boolean(appState.cyberCase);
        wrap.classList.toggle('is-locked', !hasCase);
        if (!sel) return;
        sel.disabled = !hasCase;
        if (hasCase) {
          sel.value = appState.cyberCase.config.viewMode || 'clear';
          wrap.title = 'Case Shell Shading';
        } else {
          wrap.title = 'Locked: Add an enclosure to change shell shading';
        }
      },
    },

    case_liner: {
      label: 'Protective Rubber Liner',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Liner';
        btn.addEventListener('click', () => {
          const cCase = appState.cyberCase;
          if (!cCase) return;
          const next = !cCase.config.showLiner;
          cCase.setShowLiner(next);
          const chk = document.getElementById('chkRubberLiner');
          if (chk) chk.checked = next;
          actions.updateReadout?.();
          recordHistory();
          syncPinnedBar();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const cCase = appState.cyberCase;
        const c = cCase?.config;
        const unlocked = Boolean(cCase && c && c.linerThickness > 0.2 && c.caseStyle !== 'open_frame');
        wrap.classList.toggle('is-locked', !unlocked);
        if (!btn) return;
        btn.disabled = !unlocked;
        btn.classList.toggle('is-active', Boolean(unlocked && c.showLiner));
        wrap.title = unlocked
          ? 'Toggle Protective Rubber Liner'
          : 'Locked: Requires a lined enclosure';
      },
    },

    case_clearance: {
      label: 'Usable Interior Bounds',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Bounds';
        btn.addEventListener('click', () => {
          const cCase = appState.cyberCase;
          if (!cCase) return;
          const next = !cCase.config.showClearanceBox;
          cCase.setShowClearanceBox(next);
          const chk = document.getElementById('chkClearanceBox');
          if (chk) chk.checked = next;
          syncPinnedBar();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        const cCase = appState.cyberCase;
        const unlocked = Boolean(cCase);
        wrap.classList.toggle('is-locked', !unlocked);
        if (!btn) return;
        btn.disabled = !unlocked;
        btn.classList.toggle('is-active', Boolean(unlocked && cCase.config.showClearanceBox));
        wrap.title = unlocked
          ? 'Show Usable Interior Bounds'
          : 'Locked: Add an enclosure to preview usable bounds';
      },
    },

    scene_env: {
      label: 'Environment Backdrop',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          const nextEnv = appState.envMode === 'desk' ? 'void' : 'desk';
          actions.setEnvironmentMode?.(nextEnv);
          actions.syncSceneSettingsUi?.();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const isDesk = appState.envMode === 'desk';
        btn.textContent = isDesk ? 'Env: Desk' : 'Env: Void';
        btn.classList.toggle('is-active', isDesk);
        wrap.title = 'Toggle Dark Void / Realistic Desk Backdrop';
      },
    },

    scene_grid: {
      label: '10mm / 100mm Grid',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'Grid';
        btn.addEventListener('click', () => {
          actions.setGridVisible?.(!(appState.gridVisible !== false));
          actions.syncSceneSettingsUi?.();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        btn.classList.toggle('is-active', appState.gridVisible !== false);
        wrap.title = 'Toggle 10mm / 100mm Reference Grid';
      },
    },

    scene_colored_pins: {
      label: 'Header Pin Colors',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          const nextColored = !Boolean(getSettings()?.coloredPins);
          const next = updateSettings({ coloredPins: nextColored }, { immediate: true });
          appState.settings = next;
          actions.rebuildAllPartVisuals?.();
          actions.applyHomeShowcaseSettings?.();
          actions.refreshSettingsPage?.();
          actions.syncSceneSettingsUi?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const isColored = Boolean(getSettings()?.coloredPins);
        btn.textContent = isColored ? 'Pins: Color' : 'Pins: Silver';
        btn.classList.toggle('is-active', isColored);
        wrap.title = 'Toggle Realistic Silver Pins / Signal-Colored Header Pins';
      },
    },

    sim_power: {
      label: 'Live Power Simulation',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          actions.setSimPowerEnabled?.(!appState.simPowerEnabled);
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const on = Boolean(appState.simPowerEnabled);
        btn.textContent = on ? 'Power: ON' : 'Power: OFF';
        btn.classList.toggle('is-active', on);
        wrap.title = 'Toggle Live DC Circuit Simulation';
      },
    },

    sim_xray: {
      label: 'X-Ray Electricity Flow',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          actions.setSimXrayEnabled?.(!appState.simXrayEnabled);
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const on = Boolean(appState.simPowerEnabled && appState.simXrayEnabled);
        btn.textContent = on ? 'X-Ray: ON' : 'X-Ray: OFF';
        btn.classList.toggle('is-active', on);
        wrap.title = 'Toggle Fiber-Optic X-Ray Wire & Copper Rail Flow';
      },
    },

    scene_space: {
      label: 'Orientation Space',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          actions.toggleGizmoSpace?.();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const gizmoSpaceSelect = document.getElementById('gizmoSpaceSelect');
        const isWorld = gizmoSpaceSelect?.value === 'world';
        btn.textContent = isWorld ? 'Space: World' : 'Space: Local';
        btn.classList.toggle('is-active', isWorld);
        wrap.title = 'Toggle Local / Global Orientation Space (X)';
      },
    },

    scene_snap: {
      label: 'Snap Increment',
      buildControl: (wrap) => {
        const sel = document.createElement('select');
        sel.className = 'pinned-select';
        sel.innerHTML = `
          <option value="1">Snap: 1 mm</option>
          <option value="2.54">Snap: 2.54 mm</option>
          <option value="5">Snap: 5 mm</option>
          <option value="0">Snap: Off</option>
        `;
        sel.addEventListener('change', (e) => {
          actions.applyGizmoSnap?.(e.target.value);
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(sel);
      },
      syncControl: (wrap) => {
        const sel = wrap.querySelector('.pinned-select');
        const gizmoSnapSelect = document.getElementById('gizmoSnapSelect');
        if (sel && gizmoSnapSelect) {
          sel.value = gizmoSnapSelect.value;
        }
        wrap.title = 'Transform Gizmo Snap Increment';
      },
    },

    scene_light_mode: {
      label: 'Lighting Mode',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          const nextLight = appState.lightMode === 'source' ? 'full' : 'source';
          actions.setLightingMode?.(nextLight);
          actions.syncSceneSettingsUi?.();
          actions.scheduleSessionSave?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const isSource = appState.lightMode === 'source';
        btn.textContent = isSource ? 'Light: Source' : 'Light: Full';
        btn.classList.toggle('is-active', isSource);
        wrap.title = 'Toggle Studio Multi-Light / Overhead Source Lamp';
      },
    },

    scene_cam_mode: {
      label: 'Camera Navigation',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.addEventListener('click', () => {
          actions.setCameraMode?.(appState.cameraMode === 'fly' ? 'orbit' : 'fly');
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        const btn = wrap.querySelector('.pinned-btn');
        if (!btn) return;
        const isFly = appState.cameraMode === 'fly';
        btn.textContent = isFly ? 'Cam: Fly' : 'Cam: Orbit';
        btn.classList.toggle('is-active', isFly);
        wrap.title = 'Toggle Orbit / WASD Fly Mode (F)';
      },
    },

    tools_fit_check: {
      label: 'Run Fit & Circuit Check',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn pinned-btn-sage';
        btn.textContent = 'Fit & Circuit Check';
        btn.addEventListener('click', () => {
          actions.setInspectorOpen?.(true);
          actions.switchRightTab?.('inspector-tools');
          actions.setToolsSubTab?.('fit');
          actions.runFitCheck?.();
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        wrap.title = 'Open Fit & Circuit Check tab and run build check';
      },
    },

    tools_bom_csv: {
      label: 'Export BOM (.csv)',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'BOM .csv';
        btn.addEventListener('click', () => {
          actions.exportBom?.('csv');
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        wrap.title = 'Export Bill of Materials as .csv';
      },
    },

    tools_bom_txt: {
      label: 'Export BOM (.txt)',
      buildControl: (wrap) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pinned-btn';
        btn.textContent = 'BOM .txt';
        btn.addEventListener('click', () => {
          actions.exportBom?.('txt');
        });
        wrap.appendChild(btn);
      },
      syncControl: (wrap) => {
        wrap.title = 'Export Bill of Materials as .txt';
      },
    },
  };

  const validIds = new Set(Object.keys(PIN_DEFINITIONS));
  appState.pinnedOptions = loadSavedPins(validIds);

  function isOptionPinned(pinId) {
    return appState.pinnedOptions.includes(pinId);
  }

  function syncInspectorPinButtons() {
    document.querySelectorAll('.pin-opt-btn[data-pin-id]').forEach((btn) => {
      const id = btn.dataset.pinId;
      const pinned = isOptionPinned(id);
      btn.classList.toggle('is-pinned', pinned);
      btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
      btn.title = pinned
        ? 'Unpin from Top Bar'
        : appState.pinnedOptions.length >= MAX_PINNED_OPTIONS
          ? `Pinned bar full (${MAX_PINNED_OPTIONS}/${MAX_PINNED_OPTIONS})`
          : 'Pin to Top Bar';
    });
  }

  function renderPinnedBar() {
    if (!itemsEl) return;
    itemsEl.innerHTML = '';

    const hasItems = appState.pinnedOptions.length > 0;
    const wasHidden = barEl?.classList.contains('hidden');
    barEl?.classList.toggle('has-pinned-items', hasItems);
    barEl?.classList.toggle('hidden', !hasItems);
    excavateSepEl?.classList.toggle('hidden', !hasItems);
    if (Boolean(wasHidden) === hasItems) {
      requestAnimationFrame(() => actions.resizeViewport?.());
    }

    appState.pinnedOptions.forEach((pinId) => {
      const def = PIN_DEFINITIONS[pinId];
      if (!def) return;

      const wrap = document.createElement('div');
      wrap.className = 'wb-pinned-item';
      wrap.dataset.pinId = pinId;

      const lockBadge = document.createElement('span');
      lockBadge.className = 'pinned-lock-badge';
      lockBadge.innerHTML = LOCK_ICON_SVG;
      wrap.appendChild(lockBadge);

      def.buildControl(wrap);

      const unpinBtn = document.createElement('button');
      unpinBtn.type = 'button';
      unpinBtn.className = 'pinned-unpin-btn';
      unpinBtn.title = `Unpin ${def.label}`;
      unpinBtn.setAttribute('aria-label', `Unpin ${def.label}`);
      unpinBtn.textContent = '×';
      unpinBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        unpinOption(pinId);
      });
      wrap.appendChild(unpinBtn);

      wrap.addEventListener('contextmenu', (e) => {
        if (itemsEl.classList.contains('is-reordering')) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        unpinOption(pinId);
      });

      attachPinLongPressDrag(wrap);
      itemsEl.appendChild(wrap);
    });

    syncPinnedBar();
    syncInspectorPinButtons();
  }

  let suppressPinClickUntil = 0;

  if (itemsEl && !itemsEl.dataset.dragClickGuard) {
    itemsEl.dataset.dragClickGuard = '1';
    itemsEl.addEventListener(
      'click',
      (e) => {
        if (performance.now() < suppressPinClickUntil) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation?.();
        }
      },
      true
    );
  }

  function attachPinLongPressDrag(wrap) {
    const HOLD_MS = 420;
    const PRIME_MS = 110;
    const MOVE_CANCEL_PX = 6;

    let primeTimer = 0;
    let holdTimer = 0;
    let pointerId = null;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastMoveTime = 0;
    let isDragging = false;
    let dragState = null;

    function clearTimers() {
      clearTimeout(primeTimer);
      clearTimeout(holdTimer);
      primeTimer = 0;
      holdTimer = 0;
      wrap.classList.remove('is-hold-priming');
    }

    function detachWindowListeners() {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
    }

    function applyTransforms(clientX, clientY) {
      if (!dragState) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTime);
      const vx = ((clientX - lastX) / dt) * 16;
      lastX = clientX;
      lastMoveTime = now;

      const dx = clientX - downX;
      const rawDy = (clientY - downY) * 0.35;
      const clampedDy = Math.max(-9, Math.min(9, rawDy));
      const dragCenter = dragState.dragLeft + dragState.dragWidth * 0.5 + dx;

      // Pick nearest candidate slot with subtle hysteresis to prevent border jitter
      let bestIdx = dragState.targetIdx;
      let bestDist = Math.abs(dragCenter - dragState.layouts[bestIdx].dragCenter) - 4;
      for (let k = 0; k < dragState.layouts.length; k++) {
        const d = Math.abs(dragCenter - dragState.layouts[k].dragCenter);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = k;
        }
      }

      if (bestIdx !== dragState.targetIdx) {
        dragState.targetIdx = bestIdx;
        const activeLayout = dragState.layouts[bestIdx];
        dragState.wraps.forEach((sib, idx) => {
          if (idx === dragState.dragIdx) return;
          const shiftX = activeLayout.lefts[idx] - dragState.rects[idx].left;
          sib.style.transform = Math.abs(shiftX) > 0.25 ? `translate3d(${shiftX.toFixed(1)}px, 0, 0)` : '';
        });
      }

      const leanDeg = Math.max(-3.5, Math.min(3.5, vx * 0.28));
      const tiltDeg = -2.4 + leanDeg;
      wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${clampedDy.toFixed(1)}px, 0) scale(1.09) rotate(${tiltDeg.toFixed(2)}deg)`;
    }

    function startDrag() {
      clearTimers();
      if (!itemsEl || !itemsEl.contains(wrap)) return;
      const wraps = Array.from(itemsEl.querySelectorAll('.wb-pinned-item[data-pin-id]'));
      if (wraps.length < 2) {
        detachWindowListeners();
        return;
      }

      const active = document.activeElement;
      if (active && wrap.contains(active) && typeof active.blur === 'function') {
        active.blur();
      }

      const rects = wraps.map((el) => el.getBoundingClientRect());
      const dragIdx = wraps.indexOf(wrap);
      if (dragIdx === -1) return;

      const widths = rects.map((r) => r.width);
      const baseLeft = rects[0].left;
      const gap = rects.length > 1 ? Math.max(0, rects[1].left - rects[0].right) : 6;

      const layouts = [];
      for (let k = 0; k < wraps.length; k++) {
        const others = [];
        for (let i = 0; i < wraps.length; i++) {
          if (i !== dragIdx) others.push(i);
        }
        const ordered = [...others.slice(0, k), dragIdx, ...others.slice(k)];
        let cursor = baseLeft;
        const lefts = new Array(wraps.length);
        for (const origIdx of ordered) {
          lefts[origIdx] = cursor;
          cursor += widths[origIdx] + gap;
        }
        layouts.push({
          ordered,
          lefts,
          dragLeft: lefts[dragIdx],
          dragCenter: lefts[dragIdx] + widths[dragIdx] * 0.5,
        });
      }

      isDragging = true;
      suppressPinClickUntil = performance.now() + 60000;
      dragState = {
        wraps,
        rects,
        dragIdx,
        dragLeft: rects[dragIdx].left,
        dragWidth: widths[dragIdx],
        targetIdx: dragIdx,
        layouts,
      };

      barEl?.classList.add('is-reordering');
      itemsEl.classList.add('is-reordering');
      wrap.classList.add('is-drag-lifted');
      wrap.style.transform = 'translate3d(0, -1px, 0) scale(1.09) rotate(-2.4deg)';
    }

    function onWindowMove(e) {
      if (e.pointerId !== pointerId) return;
      if (!isDragging) {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > MOVE_CANCEL_PX) {
          clearTimers();
          detachWindowListeners();
        }
        return;
      }
      e.preventDefault();
      applyTransforms(e.clientX, e.clientY);
    }

    function onWindowUp(e) {
      if (e.pointerId !== pointerId) return;
      clearTimers();
      detachWindowListeners();
      if (!isDragging || !dragState) return;

      isDragging = false;
      suppressPinClickUntil = performance.now() + 320;
      const finalLayout = dragState.layouts[dragState.targetIdx];
      const settleX = finalLayout.dragLeft - dragState.dragLeft;
      const changed = dragState.targetIdx !== dragState.dragIdx;
      const nextOrder = finalLayout.ordered.map((idx) => dragState.wraps[idx].dataset.pinId).filter(Boolean);

      wrap.classList.add('is-drag-settling');
      wrap.style.transform = `translate3d(${settleX.toFixed(1)}px, 0, 0) scale(1) rotate(0deg)`;

      dragState = null;
      setTimeout(() => {
        barEl?.classList.remove('is-reordering');
        itemsEl?.classList.remove('is-reordering');
        wrap.classList.remove('is-drag-lifted', 'is-drag-settling');
        if (changed && nextOrder.length === appState.pinnedOptions.length) {
          appState.pinnedOptions = nextOrder;
          savePins(appState.pinnedOptions);
        }
        renderPinnedBar();
      }, 185);
    }

    wrap.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('.pinned-unpin-btn')) return;
      if (e.target.tagName === 'INPUT' && document.activeElement === e.target) return;
      if (appState.pinnedOptions.length < 2) return;

      clearTimers();
      detachWindowListeners();

      pointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastMoveTime = performance.now();
      isDragging = false;

      primeTimer = setTimeout(() => {
        wrap.classList.add('is-hold-priming');
      }, PRIME_MS);

      holdTimer = setTimeout(() => {
        startDrag();
      }, HOLD_MS);

      window.addEventListener('pointermove', onWindowMove);
      window.addEventListener('pointerup', onWindowUp);
      window.addEventListener('pointercancel', onWindowUp);
    });
  }

  function syncPinnedBar() {
    if (!itemsEl) return;
    itemsEl.querySelectorAll('.wb-pinned-item[data-pin-id]').forEach((wrap) => {
      const def = PIN_DEFINITIONS[wrap.dataset.pinId];
      def?.syncControl?.(wrap);
    });
  }

  function unpinOption(pinId) {
    if (!isOptionPinned(pinId)) return;
    appState.pinnedOptions = appState.pinnedOptions.filter((id) => id !== pinId);
    savePins(appState.pinnedOptions);
    renderPinnedBar();
  }

  function togglePinOption(pinId) {
    if (!PIN_DEFINITIONS[pinId]) return;
    if (isOptionPinned(pinId)) {
      unpinOption(pinId);
      return;
    }

    if (appState.pinnedOptions.length >= MAX_PINNED_OPTIONS) {
      actions.showNotification?.({
        id: 'pinned-bar-limit',
        tone: 'sand',
        title: 'Pinned Bar Full',
        message: `You can pin up to ${MAX_PINNED_OPTIONS} options. Unpin an item to add "${PIN_DEFINITIONS[pinId].label}".`,
        duration: 3600,
      });
      return;
    }

    appState.pinnedOptions = [...appState.pinnedOptions, pinId];
    savePins(appState.pinnedOptions);
    renderPinnedBar();
  }

  document.querySelectorAll('.pin-opt-btn[data-pin-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePinOption(btn.dataset.pinId);
    });
  });

  renderPinnedBar();

  Object.assign(actions, {
    syncPinnedBar,
    renderPinnedBar,
    togglePinOption,
    unpinOption,
  });
}