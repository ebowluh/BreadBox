import * as THREE from 'three';
import { appState } from '../core/state.js';
import { recordHistory } from '../core/history.js';

export function initHoleCutController() {
  const { scene, camera, orbitControls, transformControls, renderer, container, actions } = appState;

  const btnToggleHoleMode = document.getElementById('btnToggleHoleMode');
  const holeTargetFilter = document.getElementById('holeTargetFilter');
  const holeStatusBanner = document.getElementById('holeStatusBanner');
  const btnExitHoleBanner = document.getElementById('btnExitHoleBanner');
  const portTooltip = document.getElementById('portTooltip');

  const holePreviewGroup = new THREE.Group();
  holePreviewGroup.visible = false;
  const holePreviewFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const holePreviewBorderGeo = new THREE.BufferGeometry();
  holePreviewBorderGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      3
    )
  );
  const holePreviewBorder = new THREE.LineLoop(
    holePreviewBorderGeo,
    new THREE.LineBasicMaterial({ color: 0xfacc15 })
  );
  holePreviewGroup.add(holePreviewFill, holePreviewBorder);
  scene.add(holePreviewGroup);

  function isObjVisible(obj) {
    let cur = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  function getCuttableMeshes() {
    const filter = holeTargetFilter.value;
    const list = [];

    if (filter === 'auto' || filter === 'acrylic') {
      appState.placedParts.forEach((p) => {
        if (p.type === 'acrylic' && p.cuttableMesh && isObjVisible(p.cuttableMesh)) {
          list.push(p.cuttableMesh);
        }
      });
    }

    if (filter !== 'acrylic') {
      appState.placedParts.forEach((p) => {
        if (p.isCasePart && p.caseInstance) {
          list.push(...p.caseInstance.getCuttableMeshes(filter));
        }
      });
    }

    return list;
  }

  function updateHolePreview() {
    if (!appState.holeDrag) {
      holePreviewGroup.visible = false;
      return;
    }

    const { mesh, meta, side, u0, v0, u1, v1 } = appState.holeDrag;
    const w = Math.max(0.2, Math.abs(u1 - u0));
    const h = Math.max(0.2, Math.abs(v1 - v0));
    const uc = (u0 + u1) * 0.5;
    const vc = (v0 + v1) * 0.5;
    const tOffset = side > 0 ? meta.tMax + 0.35 : meta.tMin - 0.35;

    mesh.updateWorldMatrix(true, false);
    const worldQuat = new THREE.Quaternion();
    mesh.getWorldQuaternion(worldQuat);

    if (meta.axis === 'y') {
      const worldCenter = mesh.localToWorld(new THREE.Vector3(uc, tOffset, vc));
      const rotX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      holePreviewGroup.position.copy(worldCenter);
      holePreviewGroup.quaternion.copy(worldQuat).multiply(rotX);
    } else {
      const worldCenter = mesh.localToWorld(new THREE.Vector3(uc, vc, tOffset));
      holePreviewGroup.position.copy(worldCenter);
      holePreviewGroup.quaternion.copy(worldQuat);
    }

    holePreviewGroup.scale.set(w, h, 1);
    holePreviewGroup.visible = true;
  }

  function cancelHoleDrag() {
    if (appState.holeDrag) {
      appState.holeDrag = null;
      orbitControls.enabled = true;
    }
    holePreviewGroup.visible = false;
    portTooltip.classList.add('hidden');
  }

  function setHoleMode(active, targetFilterValue = null) {
    if (targetFilterValue) {
      holeTargetFilter.value = targetFilterValue;
    }
    appState.holeMode = active;
    cancelHoleDrag();

    if (active) {
      actions.closePortPopup();
      actions.cancelCablePick();
      actions.cancelPlugPick();
      transformControls.detach();
      btnToggleHoleMode.textContent = 'Cutting Holes (Esc)';
      btnToggleHoleMode.classList.add('btn-active');
      holeStatusBanner.classList.remove('hidden');
    } else {
      btnToggleHoleMode.textContent = 'Cut Hole (H)';
      btnToggleHoleMode.classList.remove('btn-active');
      holeStatusBanner.classList.add('hidden');
      portTooltip.classList.add('hidden');
      renderer.domElement.style.cursor = 'default';

      if (appState.selectedPart) {
        actions.selectPart(appState.selectedPart);
      } else if (appState.cableManager.selectedCableId) {
        actions.selectCable(
          appState.cableManager.selectedCableId,
          appState.cableManager.selectedWaypointIdx,
          appState.cableGizmoTarget
        );
      }
    }
  }

  function getLocalUVFromWorld(mesh, meta, worldPt) {
    const localPt = mesh.worldToLocal(worldPt.clone());
    const rawU = localPt.x;
    const rawV = meta.axis === 'y' ? localPt.z : localPt.y;
    return {
      u: Math.max(meta.uMin, Math.min(meta.uMax, rawU)),
      v: Math.max(meta.vMin, Math.min(meta.vMax, rawV)),
    };
  }

  function handleHolePointerDown(e, raycaster) {
    if (!appState.holeMode || e.button !== 0) return false;
    const hits = raycaster.intersectObjects(getCuttableMeshes(), false);
    if (hits.length === 0) return false;

    const hit = hits[0];
    const mesh = hit.object;
    const meta = mesh.userData.cutSurface;
    if (!meta) return false;

    orbitControls.enabled = false;
    e.preventDefault();

    mesh.updateWorldMatrix(true, false);
    const camLocal = mesh.worldToLocal(camera.position.clone());
    const tMid = (meta.tMin + meta.tMax) * 0.5;
    const side = (meta.axis === 'y' ? camLocal.y : camLocal.z) >= tMid ? 1 : -1;
    const planeT = side > 0 ? meta.tMax : meta.tMin;

    const localOrigin =
      meta.axis === 'y' ? new THREE.Vector3(0, planeT, 0) : new THREE.Vector3(0, 0, planeT);
    const localNormal =
      meta.axis === 'y' ? new THREE.Vector3(0, side, 0) : new THREE.Vector3(0, 0, side);

    const worldOrigin = mesh.localToWorld(localOrigin);
    const worldQuat = new THREE.Quaternion();
    mesh.getWorldQuaternion(worldQuat);
    const worldNormal = localNormal.applyQuaternion(worldQuat).normalize();
    const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(worldNormal, worldOrigin);

    const planeHit = new THREE.Vector3();
    const gotPlaneHit = raycaster.ray.intersectPlane(dragPlane, planeHit);
    const startUV = getLocalUVFromWorld(mesh, meta, gotPlaneHit ? planeHit : hit.point);

    appState.holeDrag = {
      mesh,
      meta,
      side,
      dragPlane,
      u0: startUV.u,
      v0: startUV.v,
      u1: startUV.u,
      v1: startUV.v,
    };

    updateHolePreview();
    return true;
  }

  function handleHolePointerMove(e, raycaster) {
    if (appState.holeDrag) {
      const planeHit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(appState.holeDrag.dragPlane, planeHit)) {
        const { meta, mesh, u0, v0 } = appState.holeDrag;
        let { u, v } = getLocalUVFromWorld(mesh, meta, planeHit);

        if (e.shiftKey) {
          const du = u - u0;
          const dv = v - v0;
          const su = du >= 0 ? 1 : -1;
          const sv = dv >= 0 ? 1 : -1;
          const maxU = su > 0 ? meta.uMax - u0 : u0 - meta.uMin;
          const maxV = sv > 0 ? meta.vMax - v0 : v0 - meta.vMin;
          const sq = Math.min(Math.max(Math.abs(du), Math.abs(dv)), maxU, maxV);
          u = u0 + su * sq;
          v = v0 + sv * sq;
        }

        appState.holeDrag.u1 = u;
        appState.holeDrag.v1 = v;
        updateHolePreview();

        const wMm = Math.abs(u - u0).toFixed(1);
        const hMm = Math.abs(v - v0).toFixed(1);
        const rect = container.getBoundingClientRect();
        portTooltip.textContent = `${wMm} × ${hMm} mm${e.shiftKey ? ' (Square)' : ''}`;
        portTooltip.style.left = `${e.clientX - rect.left}px`;
        portTooltip.style.top = `${e.clientY - rect.top}px`;
        portTooltip.classList.remove('hidden');
      }
      return true;
    }

    if (appState.holeMode) {
      const hits = raycaster.intersectObjects(getCuttableMeshes(), false);
      if (hits.length > 0) {
        const label = hits[0].object.userData.cutSurface.label;
        const rect = container.getBoundingClientRect();
        portTooltip.textContent = `Cut Hole: ${label} (Click & Drag)`;
        portTooltip.style.left = `${e.clientX - rect.left}px`;
        portTooltip.style.top = `${e.clientY - rect.top}px`;
        portTooltip.classList.remove('hidden');
        renderer.domElement.style.cursor = 'crosshair';
      } else {
        portTooltip.classList.add('hidden');
        renderer.domElement.style.cursor = 'default';
      }
      return true;
    }

    return false;
  }

  function handleHolePointerUp(e) {
    if (!appState.holeDrag) return false;
    const { mesh, meta, u0, v0, u1, v1 } = appState.holeDrag;
    cancelHoleDrag();

    const round1 = (val) => Math.round(val * 10) / 10;
    const hole = {
      uMin: round1(Math.min(u0, u1)),
      uMax: round1(Math.max(u0, u1)),
      vMin: round1(Math.min(v0, v1)),
      vMax: round1(Math.max(v0, v1)),
    };

    if (hole.uMax - hole.uMin >= 1.5 && hole.vMax - hole.vMin >= 1.5) {
      if (meta.kind === 'acrylic') {
        const part = appState.partsById.get(meta.partId);
        if (part) {
          part.addHole(hole);
          if (appState.selectedPart === part) {
            part.setSelected(true);
            actions.updateInspectorValues();
          }
          recordHistory();
        }
      } else if (meta.kind === 'case' || meta.kind === 'liner') {
        const ownerPart = appState.placedParts.find(
          (p) => p.isCasePart && p.caseInstance?.cuttableMeshes.includes(mesh)
        );
        const targetCase = ownerPart?.caseInstance || appState.cyberCase;
        if (targetCase) {
          targetCase.addHole(meta.surfaceKey, hole);
          if (ownerPart && appState.selectedPart === ownerPart) {
            ownerPart.setSelected(true);
          }
          renderCaseHolesList();
          recordHistory();
        }
      }
    }

    e.stopPropagation();
    return true;
  }

  function renderAcrylicHolesList() {
    const list = document.getElementById('acrylicHolesList');
    const clearBtn = document.getElementById('btnClearAcrylicHoles');
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') {
      list.innerHTML = '';
      clearBtn.classList.add('hidden');
      return;
    }

    const holes = Array.isArray(part.dims.holes) ? part.dims.holes : [];
    clearBtn.classList.toggle('hidden', holes.length === 0);
    list.innerHTML = '';

    holes.forEach((h, idx) => {
      const w = Math.abs(h.uMax - h.uMin).toFixed(1);
      const d = Math.abs(h.vMax - h.vMin).toFixed(1);
      const row = document.createElement('div');
      row.className = 'hole-row';
      row.innerHTML = `<span>Hole #${idx + 1}: <span class="mono">${w} × ${d} mm</span></span>`;
      const delBtn = document.createElement('button');
      delBtn.className = 'hole-del-btn';
      delBtn.textContent = '×';
      delBtn.title = 'Remove this hole';
      delBtn.addEventListener('click', () => {
        part.removeHole(idx);
        part.setSelected(true);
        actions.updateInspectorValues();
        recordHistory();
      });
      row.appendChild(delBtn);
      list.appendChild(row);
    });
  }

  function renderCaseHolesList() {
    const list = document.getElementById('caseHolesList');
    const countEl = document.getElementById('caseHoleCount');
    const clearBtn = document.getElementById('btnClearCaseHoles');
    const cutBtn = document.getElementById('btnCutCaseHole');

    if (!appState.cyberCase) {
      countEl.textContent = '0';
      clearBtn.classList.add('hidden');
      if (cutBtn) cutBtn.disabled = true;
      list.innerHTML = '<div class="empty-msg">No enclosure in scene.</div>';
      return;
    }

    if (cutBtn) cutBtn.disabled = false;
    const items = appState.cyberCase.getAllHolesList();

    countEl.textContent = items.length;
    clearBtn.classList.toggle('hidden', items.length === 0);
    list.innerHTML = '';

    if (items.length === 0) {
      list.innerHTML = '<div class="empty-msg">No holes cut in case yet.</div>';
      return;
    }

    items.forEach(({ surfaceKey, label, index, hole }) => {
      const w = Math.abs(hole.uMax - hole.uMin).toFixed(1);
      const h = Math.abs(hole.vMax - hole.vMin).toFixed(1);
      const row = document.createElement('div');
      row.className = 'hole-row';
      row.innerHTML = `<span>${label} <span class="mono">(${w}×${h}mm)</span></span>`;
      const delBtn = document.createElement('button');
      delBtn.className = 'hole-del-btn';
      delBtn.textContent = '×';
      delBtn.title = 'Remove this cutout';
      delBtn.addEventListener('click', () => {
        appState.cyberCase?.removeHole(surfaceKey, index);
        renderCaseHolesList();
        recordHistory();
      });
      row.appendChild(delBtn);
      list.appendChild(row);
    });
  }

  btnToggleHoleMode.addEventListener('click', () => setHoleMode(!appState.holeMode));
  btnExitHoleBanner.addEventListener('click', () => setHoleMode(false));
  document.getElementById('btnCutAcrylicHole').addEventListener('click', () => setHoleMode(true, 'acrylic'));
  document.getElementById('btnClearAcrylicHoles').addEventListener('click', () => {
    const part = appState.selectedPart;
    if (!part || part.type !== 'acrylic') return;
    part.clearHoles();
    part.setSelected(true);
    actions.updateInspectorValues();
    recordHistory();
  });
  document.getElementById('btnCutCaseHole').addEventListener('click', () => {
    if (!appState.cyberCase) return;
    setHoleMode(true, 'case');
  });
  document.getElementById('btnClearCaseHoles').addEventListener('click', () => {
    if (!appState.cyberCase) return;
    appState.cyberCase.clearAllHoles();
    renderCaseHolesList();
    recordHistory();
  });

  Object.assign(actions, {
    setHoleMode,
    cancelHoleDrag,
    renderAcrylicHolesList,
    renderCaseHolesList,
    handleHolePointerDown,
    handleHolePointerMove,
    handleHolePointerUp,
  });
}