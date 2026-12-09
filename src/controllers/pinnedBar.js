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
          const rightDock = document.getElementById('right-dock');
          const btnExpandRight = document.getElementById('btnExpandRight');
          if (rightDock?.classList.contains('collapsed')) {
            rightDock.classList.remove('collapsed');
            btnExpandRight?.classList.add('hidden');
            actions.resizeViewport?.();
          }
          actions.switchRightTab?.('inspector-tools');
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
    barEl?.classList.toggle('has-pinned-items', hasItems);
    excavateSepEl?.classList.toggle('hidden', !hasItems);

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
        e.preventDefault();
        unpinOption(pinId);
      });

      itemsEl.appendChild(wrap);
    });

    syncPinnedBar();
    syncInspectorPinButtons();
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