// src/controllers/partsOutliner.js
import { appState } from '../core/state.js';

const EYE_OPEN_SVG = `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z"/><circle cx="8" cy="8" r="1.8"/></svg>`;
const EYE_OFF_SVG = `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 2l12 12M6.2 4.3A6.5 6.5 0 0 1 14.5 8s-.9 1.6-2.5 2.7M4.1 5.6C2.5 6.6 1.5 8 1.5 8s2.4 4 6.5 4c1.1 0 2.1-.2 3-.6"/></svg>`;
const LOCK_OPEN_SVG = `<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3.5" y="7.5" width="9" height="6" rx="1"/><path d="M5.5 7.5V5.3a2.5 2.5 0 0 1 4.7-1.2"/></svg>`;
const LOCK_CLOSED_SVG = `<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3.5" y="7.5" width="9" height="6" rx="1"/><path d="M5.5 7.5V5.3a2.5 2.5 0 0 1 5 0v2.2"/></svg>`;

export function initPartsOutliner() {
  const { placedParts, transformControls, actions } = appState;
  const outlinerSearchInput = document.getElementById('outlinerSearchInput');
  const outlinerHardwareWrap = document.getElementById('outlinerHardwareWrap');
  const outlinerCablesWrap = document.getElementById('outlinerCablesWrap');

  let outlinerFilterMode = 'parts';
  function setOutlinerFilter(mode) {
    outlinerFilterMode = mode === 'cables' ? 'cables' : 'parts';
    document.querySelectorAll('[data-outliner-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.outlinerFilter === outlinerFilterMode);
    });
    if (outlinerSearchInput) {
      outlinerSearchInput.placeholder =
        outlinerFilterMode === 'cables' ? 'Search cables...' : 'Search parts...';
    }
    outlinerHardwareWrap?.classList.toggle('hidden', outlinerFilterMode === 'cables');
    outlinerCablesWrap?.classList.toggle('hidden', outlinerFilterMode === 'parts');
  }

  document.querySelectorAll('[data-outliner-filter]').forEach((btn) => {
    btn.addEventListener('click', () => setOutlinerFilter(btn.dataset.outlinerFilter));
  });
  setOutlinerFilter('parts');

  function applyPartVisibility(part) {
    part.visualGroup.visible = !part.isHidden;
    if (part.isHidden) {
      part.ports.forEach((pt) => {
        if (pt.mesh) pt.mesh.visible = false;
      });
    } else {
      actions.refreshPortVisuals?.();
    }
  }

  function isPartSelected(part) {
    return appState.selectedParts.includes(part) || appState.selectedPart === part;
  }

  function buildPartRow(p, isBbChild = false) {
    const row = document.createElement('div');
    const selected = isPartSelected(p);
    const isPrimary = selected && appState.selectedPart === p;
    row.className = `part-item ${selected ? 'selected' : ''} ${isPrimary ? 'is-primary-selected' : ''} ${p.isHidden ? 'is-hidden-part' : ''} ${isBbChild ? 'is-bb-child' : ''}`;
    const isPlugged = Boolean(p.dims.bbMount);
    const tagClass = p.isCasePart
      ? 'tag-sky'
      : isPlugged
        ? 'tag-peach'
        : p.mountTarget === 'lid'
          ? 'tag-lavender'
          : p.mountTarget === 'world'
            ? 'tag-sand'
            : 'tag-sage';
    const tagText = p.isCasePart ? 'CASE' : isPlugged ? 'SOCKET' : p.mountTarget.toUpperCase();

    row.innerHTML = `
      <span class="part-item-name">${isBbChild ? '↳ ' : ''}${p.name}</span>
      <span class="part-item-controls">
        <span class="part-tag ${tagClass}">${tagText}</span>
        <button class="outliner-icon-btn ${p.isHidden ? 'is-active' : ''}" data-act="eye" title="${p.isHidden ? 'Show in Viewport' : 'Hide in Viewport'}">
          ${p.isHidden ? EYE_OFF_SVG : EYE_OPEN_SVG}
        </button>
        <button class="outliner-icon-btn ${p.isLocked ? 'is-active' : ''}" data-act="lock" title="${p.isLocked ? 'Unlock Part' : 'Lock Part (Prevent Moves)'}">
          ${p.isLocked ? LOCK_CLOSED_SVG : LOCK_OPEN_SVG}
        </button>
      </span>
    `;

    row.addEventListener('click', (e) => {
      if (e.target.closest('.outliner-icon-btn')) return;
      actions.selectPart(p, { additive: e.shiftKey });
    });

    row.querySelector('[data-act="eye"]').addEventListener('click', (e) => {
      e.stopPropagation();
      p.isHidden = !p.isHidden;
      applyPartVisibility(p);
      if (appState.selectedPart === p) {
        if (p.isHidden) transformControls.detach();
        else actions.selectPart(p);
      }
      renderPartsList();
    });

    row.querySelector('[data-act="lock"]').addEventListener('click', (e) => {
      e.stopPropagation();
      p.isLocked = !p.isLocked;
      if (appState.selectedPart === p) {
        actions.selectPart(p);
      } else {
        renderPartsList();
      }
    });

    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      actions.showPartContextMenu?.(p, e.clientX, e.clientY);
    });

    return row;
  }

  function renderCaseOutlinerItem() {
    const caseSection = document.getElementById('outlinerCaseSection');
    const caseItem = document.getElementById('outlinerCaseItem');
    const caseLabel = document.getElementById('outlinerCaseLabel');
    const caseControls = document.getElementById('outlinerCaseControls');
    const casePart = appState.activeCasePart;

    if (!caseSection || !caseItem || !caseControls) return;
    if (!casePart) {
      caseSection.classList.add('hidden');
      return;
    }

    const selected = isPartSelected(casePart);
    const isPrimary = selected && appState.selectedPart === casePart;
    caseSection.classList.remove('hidden');
    caseItem.classList.toggle('selected', selected);
    caseItem.classList.toggle('is-primary-selected', isPrimary);
    caseItem.classList.toggle('is-hidden-part', Boolean(casePart.isHidden));
    if (caseLabel) caseLabel.textContent = casePart.name;

    caseControls.innerHTML = `
      <span class="part-tag tag-sky">CASE</span>
      <button class="outliner-icon-btn ${casePart.isHidden ? 'is-active' : ''}" data-act="case-eye" title="${casePart.isHidden ? 'Show Case' : 'Hide Case'}">
        ${casePart.isHidden ? EYE_OFF_SVG : EYE_OPEN_SVG}
      </button>
      <button class="outliner-icon-btn ${casePart.isLocked ? 'is-active' : ''}" data-act="case-lock" title="${casePart.isLocked ? 'Unlock Case' : 'Lock Case'}">
        ${casePart.isLocked ? LOCK_CLOSED_SVG : LOCK_OPEN_SVG}
      </button>
    `;

    caseControls.querySelector('[data-act="case-eye"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      casePart.isHidden = !casePart.isHidden;
      applyPartVisibility(casePart);
      if (appState.selectedPart === casePart) {
        if (casePart.isHidden) transformControls.detach();
        else actions.selectPart(casePart);
      }
      renderPartsList();
    });

    caseControls.querySelector('[data-act="case-lock"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      casePart.isLocked = !casePart.isLocked;
      if (appState.selectedPart === casePart) {
        actions.selectPart(casePart);
      } else {
        renderPartsList();
      }
    });

    caseItem.oncontextmenu = (e) => {
      e.preventDefault();
      actions.showPartContextMenu?.(casePart, e.clientX, e.clientY);
    };
  }

  function renderPartsList() {
    const list = document.getElementById('scenePartsList');
    document.getElementById('partCount').textContent = placedParts.length;
    const partsTabCount = document.getElementById('outlinerPartsTabCount');
    if (partsTabCount) partsTabCount.textContent = placedParts.length;
    list.innerHTML = '';

    renderCaseOutlinerItem();

    const q = (outlinerSearchInput?.value || '').trim().toLowerCase();
    const hardwareParts = placedParts.filter((p) => !p.isCasePart);

    if (hardwareParts.length === 0) {
      list.innerHTML = '<div class="empty-msg">No hardware parts placed yet.</div>';
      actions.updateStatusBar?.();
      return;
    }

    const matchesQuery = (p) =>
      !q || p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q);

    // Organize breadboard-seated children under their parent breadboard
    const bbChildrenByParent = new Map();
    hardwareParts.forEach((p) => {
      const bbId = p.dims.bbMount?.breadboardId;
      if (!bbId) return;
      if (!bbChildrenByParent.has(bbId)) bbChildrenByParent.set(bbId, []);
      bbChildrenByParent.get(bbId).push(p);
    });

    const groups = [
      { key: 'base', label: 'Base Mounted' },
      { key: 'lid', label: 'Lid Mounted' },
      { key: 'world', label: 'World / Free' },
    ];

    const showSubgroupHeaders = Boolean(appState.cyberCase) && !q;
    let rendered = 0;

    groups.forEach((grp) => {
      const topLevel = hardwareParts.filter((p) => {
        if (p.dims.bbMount?.breadboardId) return false;
        const target = appState.cyberCase ? p.mountTarget : 'world';
        return target === grp.key;
      });

      const visibleEntries = [];
      topLevel.forEach((p) => {
        const children = bbChildrenByParent.get(p.id) || [];
        const matchedChildren = children.filter(matchesQuery);
        if (matchesQuery(p) || matchedChildren.length > 0) {
          visibleEntries.push({ part: p, children: matchesQuery(p) ? children : matchedChildren });
        }
      });

      if (visibleEntries.length === 0) return;

      if (showSubgroupHeaders) {
        const sub = document.createElement('div');
        sub.className = 'outliner-subgroup-label';
        sub.textContent = grp.label;
        list.appendChild(sub);
      }

      visibleEntries.forEach(({ part, children }) => {
        list.appendChild(buildPartRow(part, false));
        rendered++;
        children.forEach((child) => {
          list.appendChild(buildPartRow(child, true));
          rendered++;
        });
      });
    });

    // Catch any orphaned breadboard children whose parent is missing
    hardwareParts.forEach((p) => {
      const bbId = p.dims.bbMount?.breadboardId;
      if (bbId && !appState.partsById.has(bbId) && matchesQuery(p)) {
        list.appendChild(buildPartRow(p, false));
        rendered++;
      }
    });

    if (rendered === 0) {
      list.innerHTML = '<div class="empty-msg">No parts match filter.</div>';
    }
    actions.updateStatusBar?.();
  }

  outlinerSearchInput?.addEventListener('input', () => {
    renderPartsList();
    actions.renderCablesList?.();
  });

  Object.assign(actions, {
    renderPartsList,
    setOutlinerFilter,
  });
}