// src/controllers/contextMenuController.js
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';
import { isBreadboardPart, isBreadboardPluggable } from './breadboardController.js';

export function initContextMenuController() {
  const { actions, cableManager, partsById, scene } = appState;
  const menuEl = document.getElementById('contextMenu');
  let hideTimer = null;

  function hideContextMenu() {
    if (!menuEl) return;
    menuEl.classList.add('hidden');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (menuEl.classList.contains('hidden')) {
        menuEl.innerHTML = '';
      }
    }, 160);
  }

  function openContextMenu(clientX, clientY, headerText, entries) {
    if (!menuEl) return;
    clearTimeout(hideTimer);
    menuEl.innerHTML = '';
    if (headerText) {
      const h = document.createElement('div');
      h.className = 'ctx-header';
      h.textContent = headerText;
      menuEl.appendChild(h);
    }

    entries.forEach((entry) => {
      if (entry === 'sep') {
        const sep = document.createElement('div');
        sep.className = 'ctx-sep';
        menuEl.appendChild(sep);
        return;
      }
      const btn = document.createElement('button');
      btn.className = `ctx-item ${entry.danger ? 'ctx-danger' : ''}`;
      btn.innerHTML = `
        <span>${entry.label}</span>
        ${entry.shortcut ? `<span class="ctx-shortcut">${entry.shortcut}</span>` : ''}
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideContextMenu();
        entry.onClick();
      });
      menuEl.appendChild(btn);
    });

    menuEl.classList.remove('hidden');
    const mw = menuEl.offsetWidth || 225;
    const mh = menuEl.offsetHeight || 220;
    let left = clientX;
    let top = clientY;
    if (left + mw > window.innerWidth - 10) left = Math.max(10, window.innerWidth - mw - 10);
    if (top + mh > window.innerHeight - 10) top = Math.max(10, window.innerHeight - mh - 10);
    menuEl.style.left = `${left}px`;
    menuEl.style.top = `${top}px`;
  }

  function showPartContextMenu(part, x, y) {
    actions.selectPart(part);

    const items = [];
    const isPlugged = Boolean(part.dims.bbMount);

    if (isPlugged) {
      items.push(
        {
          label: 'Move / Re-plug on Breadboard...',
          onClick: () => actions.startBreadboardPlugMode(part),
        },
        {
          label: 'Unplug from Breadboard',
          onClick: () => actions.unplugPartFromBreadboard(part, 8, true),
        },
        'sep'
      );
    } else if (isBreadboardPluggable(part)) {
      items.push(
        {
          label: 'Plug Pins Into Breadboard...',
          onClick: () => actions.startBreadboardPlugMode(part),
        },
        'sep'
      );
    }

    if (isBreadboardPart(part)) {
      items.push(
        { label: 'Run Red Jumper Wire (+)', onClick: () => actions.startBreadboardWireMode('dupont_red') },
        { label: 'Run Black Jumper Wire (-)', onClick: () => actions.startBreadboardWireMode('dupont_blk') },
        { label: 'Run Yellow Jumper Wire', onClick: () => actions.startBreadboardWireMode('dupont_yel') },
        { label: 'Run Green Jumper Wire', onClick: () => actions.startBreadboardWireMode('dupont_grn') },
        'sep'
      );
    }

    if (part.isCasePart) {
      items.push(
        { label: 'Move Case', shortcut: 'W', onClick: () => actions.setGizmoMode('translate') },
        { label: 'Rotate Case', shortcut: 'E', onClick: () => actions.setGizmoMode('rotate') },
        { label: 'Focus Camera', shortcut: '.', onClick: () => actions.focusCameraOnSelection?.() },
        'sep',
        {
          label: part.caseInstance.config.lidAngleDeg > 5 ? 'Close Lid (0°)' : 'Open Lid (95°)',
          onClick: () => {
            const targetDeg = part.caseInstance.config.lidAngleDeg > 5 ? 0 : 95;
            actions.animateLidTo?.(targetDeg);
          },
        },
        {
          label: 'Case Shading, Liner & Cutouts...',
          onClick: () => actions.switchRightTab('inspector-hardware'),
        },
        {
          label: 'Cut Hole in Case...',
          onClick: () => actions.setHoleMode(true, 'case'),
        },
        { label: 'Switch Case Preset...', onClick: () => actions.openCaseModal() },
        { label: 'Drop to Floor (Y=0)', onClick: () => document.getElementById('btnDropFloor').click() },
        { label: 'Center X / Z', onClick: () => document.getElementById('btnCenterXZ').click() }
      );
    } else if (!isPlugged) {
      items.push(
        { label: 'Move Mode', shortcut: 'W', onClick: () => actions.setGizmoMode('translate') },
        { label: 'Rotate Mode', shortcut: 'E', onClick: () => actions.setGizmoMode('rotate') },
        { label: 'Focus Camera', shortcut: '.', onClick: () => actions.focusCameraOnSelection?.() },
        { label: 'Hardware Options & Ports...', onClick: () => actions.switchRightTab('inspector-hardware') }
      );

      if (appState.cyberCase) {
        const nextTarget = part.mountTarget === 'lid' ? 'base' : 'lid';
        items.push('sep', {
          label: nextTarget === 'base' ? 'Move to Case Base' : 'Attach to Case Lid',
          onClick: () => {
            part.mountTarget = nextTarget;
            actions.getMountGroup(part.mountTarget).attach(part.group);
            if (isBreadboardPart(part)) actions.syncPluggedPartsForBreadboard?.(part);
            actions.updateInspectorValues();
            actions.renderPartsList();
            appState.cablesDirty = true;
            recordHistory();
          },
        });
        if (part.mountTarget !== 'world') {
          items.push({
            label: 'Detach to World Floor',
            onClick: () => {
              part.mountTarget = 'world';
              actions.getMountGroup('world').attach(part.group);
              if (isBreadboardPart(part)) actions.syncPluggedPartsForBreadboard?.(part);
              actions.updateInspectorValues();
              actions.renderPartsList();
              appState.cablesDirty = true;
              recordHistory();
            },
          });
        }
      }

      items.push(
        'sep',
        { label: 'Stack on Surface Below', onClick: () => document.getElementById('btnStackBelow').click() },
        { label: 'Drop to Floor', onClick: () => document.getElementById('btnDropFloor').click() },
        { label: 'Center X / Z', onClick: () => document.getElementById('btnCenterXZ').click() }
      );
    }

    if (part.type === 'heatsink') {
      items.push('sep', {
        label: 'Snap onto Pi 4B',
        onClick: () => document.getElementById('btnSnapHeatsinkPi').click(),
      }, {
        label: 'Wire Fan to Pi GPIO',
        onClick: () => document.getElementById('btnWireHeatsinkPi').click(),
      });
    } else if (part.type === 'acrylic') {
      items.push('sep', {
        label: 'Cut Rectangular Hole...',
        onClick: () => actions.setHoleMode(true, 'acrylic'),
      }, {
        label: 'Snap onto Standoffs',
        onClick: () => document.getElementById('btnSnapAcrylicStandoffs').click(),
      });
    } else if (part.type === 'battery') {
      items.push('sep', {
        label: part.dims.coverOpen ? 'Put Rubber Port Cover On' : 'Remove Rubber Port Cover',
        onClick: () => document.getElementById('btnToggleBatteryCover').click(),
      });
    } else if (part.type === 'aa2_holder' || part.type === 'aa4_holder') {
      const isOn = part.dims.poweredOn !== false;
      const volts = part.type === 'aa2_holder' ? '3.0V' : '5.0V';
      items.push('sep', {
        label: isOn ? 'Turn Power Switch OFF (0V)' : `Turn Power Switch ON (${volts})`,
        onClick: () => document.getElementById('btnToggleAaPower').click(),
      });
    } else if (part.type === 'dongle' || part.type === 'alfa') {
      items.push('sep', {
        label: 'Plug into USB-C Port in 3D',
        onClick: () => actions.startPlugPick3D('usbc'),
      }, {
        label: 'Plug into USB-A Port in 3D',
        onClick: () => actions.startPlugPick3D('usba'),
      });
    } else if (part.type.startsWith('antenna24g')) {
      items.push('sep', {
        label: 'Screw onto SMA Port in 3D',
        onClick: () => actions.startPlugPick3D('sma', part),
      });
    } else if (part.type === 'nrf24') {
      items.push('sep', {
        label: 'Seat into nRF24 Socket in 3D',
        onClick: () => actions.startPlugPick3D('header_2x4', part),
      });
    }

    items.push(
      'sep',
      { label: 'Copy Part', shortcut: 'Ctrl+C', onClick: () => actions.copySelectedPart() },
      { label: 'Duplicate Part', onClick: () => document.getElementById('btnDuplicatePart').click() },
      { label: 'Delete Part', shortcut: 'Del', danger: true, onClick: () => actions.deleteSelectedPart() }
    );

    openContextMenu(x, y, `${part.isCasePart ? 'Case' : 'Part'}: ${part.name}`, items);
  }

  function showPortContextMenu(portData, x, y) {
    const { partId, portId, portLabel, portKind } = portData;
    openContextMenu(x, y, portLabel, [
      {
        label: 'Route Cable / Wire From Here...',
        onClick: () => actions.openPortPopup(partId, portId, portLabel, portKind, x, y),
      },
      {
        label: 'Inspect Parent Part',
        onClick: () => {
          const p = partsById.get(partId);
          if (p) actions.selectPart(p);
        },
      },
    ]);
  }

  function showCableContextMenu(cableId, waypointIdx, isFreeEnd, x, y) {
    actions.selectCable(cableId, waypointIdx, isFreeEnd ? 'freeEnd' : 'waypoint');
    const cable = cableManager.cables.find((c) => c.id === cableId);
    if (!cable) return;

    const items = [
      { label: '+ Insert Bend Before', onClick: () => document.getElementById('btnAddBendBefore')?.click() },
      { label: '+ Insert Bend After', onClick: () => document.getElementById('btnAddBendAfter')?.click() },
    ];

    if (cable.waypoints.length > 1) {
      items.push({
        label: '- Remove Selected Bend',
        onClick: () => document.getElementById('btnRemoveBendPt')?.click(),
      });
    }

    items.push(
      'sep',
      { label: 'Tighter Curve', onClick: () => document.getElementById('btnShortenCable').click() },
      { label: 'Longer (+Slack Loop)', onClick: () => document.getElementById('btnLengthenCable').click() },
      'sep'
    );

    if (cable.freeEndGroup) {
      items.push({
        label: 'Move / Rotate Floating Plug',
        onClick: () => actions.selectCable(cableId, 0, 'freeEnd'),
      }, {
        label: 'Plug Floating End Into Port...',
        onClick: () => actions.startAttachFreeEnd(cableId),
      });
    } else {
      if (cableManager.canDetachEndA(cable)) {
        items.push({
          label: 'Unplug End A (Make Floating)',
          onClick: () => {
            scene.updateMatrixWorld(true);
            if (cableManager.detachEndAToFreeEnd(cableId, partsById)) {
              cableManager.updateAll(partsById);
              actions.selectCable(cableId, 0, 'freeEnd');
              actions.renderCablesList();
              recordHistory();
            }
          },
        });
      }
      items.push({
        label: 'Unplug End B (Make Floating)',
        onClick: () => {
          scene.updateMatrixWorld(true);
          if (cableManager.detachToPortToFreeEnd(cableId, partsById)) {
            cableManager.updateAll(partsById);
            actions.selectCable(cableId, 0, 'freeEnd');
            actions.renderCablesList();
            recordHistory();
          }
        },
      });
    }

    items.push('sep', {
      label: 'Delete Wire',
      shortcut: 'Del',
      danger: true,
      onClick: () => {
        cableManager.removeCable(cableId);
        actions.selectCable(null);
        actions.renderCablesList();
        recordHistory();
      },
    });

    if (cable.harnessId) {
      items.push({
        label: 'Delete Entire 4-Pin Harness',
        danger: true,
        onClick: () => {
          cableManager.removeHarness(cable.harnessId);
          actions.selectCable(null);
          actions.renderCablesList();
          recordHistory();
        },
      });
    }

    const headerTitle = cable.label || (cable.branchLabel ? `Wire: ${cable.branchLabel}` : 'Cable Options');
    openContextMenu(x, y, headerTitle, items);
  }

  function showViewportContextMenu(x, y) {
    const items = [];

    if (appState.clipboardPartData) {
      items.push({
        label: `Paste "${appState.clipboardPartData.name}"`,
        shortcut: 'Ctrl+V',
        onClick: () => actions.pasteCopiedPart(),
      }, 'sep');
    }

    if (appState.placedParts.some(isBreadboardPart)) {
      items.push({
        label: 'Run Breadboard Jumper Wire...',
        onClick: () => actions.startBreadboardWireMode('dupont_red'),
      });
    }

    items.push(
      {
        label: appState.holeMode ? 'Exit Cut Hole Mode' : 'Cut Hole in Case / Acrylic',
        shortcut: 'H',
        onClick: () => actions.setHoleMode(!appState.holeMode),
      },
      {
        label: appState.measureMode ? 'Exit Measure Mode' : 'Measure 3D Distance',
        shortcut: 'M',
        onClick: () => actions.setMeasureMode?.(!appState.measureMode),
      }
    );

    if (appState.cyberCase) {
      items.push(
        {
          label: appState.cyberCase.config.lidAngleDeg > 5 ? 'Close Case Lid (0°)' : 'Open Case Lid (95°)',
          onClick: () => {
            const targetDeg = appState.cyberCase.config.lidAngleDeg > 5 ? 0 : 95;
            actions.animateLidTo?.(targetDeg);
          },
        },
        { label: 'Switch Enclosure / Case...', onClick: () => actions.openCaseModal() }
      );
    } else {
      items.push({ label: 'Add Enclosure / Case...', onClick: () => actions.openCaseModal() });
    }

    items.push(
      { label: 'Open Parts Storage...', onClick: () => actions.setAppView('shop') },
      'sep',
      { label: 'Focus Build', shortcut: '.', onClick: () => actions.focusCameraOnSelection?.() },
      { label: 'Camera: Isometric', onClick: () => document.getElementById('btnCamIso').click() },
      { label: 'Camera: Top', onClick: () => document.getElementById('btnCamTop').click() },
      { label: 'Camera: Front', onClick: () => document.getElementById('btnCamFront').click() },
      { label: 'Camera: Side', onClick: () => document.getElementById('btnCamSide').click() },
      'sep',
      {
        label: 'Scene & Lighting Settings',
        onClick: () => actions.switchRightTab('inspector-scene'),
      }
    );

    openContextMenu(x, y, 'Workbench Menu', items);
  }

  window.addEventListener('pointerdown', (e) => {
    if (menuEl && !menuEl.classList.contains('hidden') && !menuEl.contains(e.target)) {
      hideContextMenu();
    }
  });
  window.addEventListener('resize', hideContextMenu);

  Object.assign(actions, {
    hideContextMenu,
    showPartContextMenu,
    showPortContextMenu,
    showCableContextMenu,
    showViewportContextMenu,
  });
}