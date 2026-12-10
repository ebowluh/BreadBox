// src/controllers/measureController.js
import * as THREE from 'three';
import { appState } from '../core/state.js';

export function initMeasureController() {
  const { scene, renderer, transformControls, actions } = appState;

  const btnRailMeasure = document.getElementById('btnRailMeasure');
  const measureBanner = document.getElementById('measureBanner');
  const measureBannerText = document.getElementById('measureBannerText');
  const measureUnitSelect = document.getElementById('measureUnitSelect');
  const btnClearMeasure = document.getElementById('btnClearMeasure');

  const measureGroup = new THREE.Group();
  measureGroup.renderOrder = 999;
  scene.add(measureGroup);

  const dotGeo = new THREE.SphereGeometry(1.4, 14, 14);
  const hoverMat = new THREE.MeshBasicMaterial({ color: 0xd8c48a, depthTest: false, transparent: true, opacity: 0.75 });
  const ptAMat = new THREE.MeshBasicMaterial({ color: 0xd8c48a, depthTest: false });
  const ptBMat = new THREE.MeshBasicMaterial({ color: 0x9ec4a6, depthTest: false });

  const hoverDot = new THREE.Mesh(dotGeo, hoverMat);
  const dotA = new THREE.Mesh(dotGeo, ptAMat);
  const dotB = new THREE.Mesh(dotGeo, ptBMat);
  hoverDot.visible = false;
  dotA.visible = false;
  dotB.visible = false;
  hoverDot.renderOrder = 1000;
  dotA.renderOrder = 1000;
  dotB.renderOrder = 1000;

  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(),
    new THREE.Vector3(),
  ]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xd8c48a, depthTest: false });
  const measureLine = new THREE.Line(lineGeo, lineMat);
  measureLine.visible = false;
  measureLine.renderOrder = 999;

  measureGroup.add(hoverDot, dotA, dotB, measureLine);

  let pointA = null;
  let pointB = null;
  let lastPreviewPt = null;

  function formatReadout(a, b, locked) {
    const dist = a.distanceTo(b);
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const dz = Math.abs(b.z - a.z);
    const unit = measureUnitSelect?.value || 'all';
    const suffix = locked ? ' (Click to measure again)' : '';

    if (unit === 'mm') {
      return `Dist: ${dist.toFixed(1)} mm · ΔX ${dx.toFixed(1)} · ΔY ${dy.toFixed(1)} · ΔZ ${dz.toFixed(1)} mm${suffix}`;
    }
    if (unit === 'cm') {
      return `Dist: ${(dist / 10).toFixed(2)} cm · ΔX ${(dx / 10).toFixed(2)} · ΔY ${(dy / 10).toFixed(2)} · ΔZ ${(dz / 10).toFixed(2)} cm${suffix}`;
    }
    if (unit === 'in') {
      return `Dist: ${(dist / 25.4).toFixed(3)} in · ΔX ${(dx / 25.4).toFixed(2)} · ΔY ${(dy / 25.4).toFixed(2)} · ΔZ ${(dz / 25.4).toFixed(2)} in${suffix}`;
    }
    return `Dist: ${dist.toFixed(1)} mm (${(dist / 10).toFixed(2)} cm · ${(dist / 25.4).toFixed(2)}") · Δ ${dx.toFixed(1)}/${dy.toFixed(1)}/${dz.toFixed(1)} mm${suffix}`;
  }

  function updateLineVisual(a, b) {
    const posAttr = lineGeo.attributes.position;
    posAttr.setXYZ(0, a.x, a.y, a.z);
    posAttr.setXYZ(1, b.x, b.y, b.z);
    posAttr.needsUpdate = true;
    lineGeo.computeBoundingSphere();
    measureLine.visible = true;
  }

  function resetMeasurePoints() {
    pointA = null;
    pointB = null;
    lastPreviewPt = null;
    dotA.visible = false;
    dotB.visible = false;
    hoverDot.visible = false;
    measureLine.visible = false;
    if (measureBannerText) {
      measureBannerText.textContent = 'Measure: Click first point in 3D';
    }
  }

  function setMeasureMode(active) {
    const next = Boolean(active);
    appState.measureMode = next;
    btnRailMeasure?.classList.toggle('btn-active', next);

    if (next) {
      actions.setHoleMode?.(false);
      actions.closePortPopup?.();
      actions.cancelCablePick?.();
      actions.cancelPlugPick?.();
      actions.cancelBreadboardPlugMode?.({ restore: true });
      actions.cancelBreadboardWireMode?.();
      transformControls.detach();
      resetMeasurePoints();
      measureBanner?.classList.remove('hidden');
      renderer.domElement.style.cursor = 'crosshair';
    } else {
      resetMeasurePoints();
      measureBanner?.classList.add('hidden');
      renderer.domElement.style.cursor = 'default';
      if (appState.selectedPart && !appState.holeMode) {
        actions.selectPart?.(appState.selectedPart);
      } else if (appState.cableManager.selectedCableId && !appState.holeMode) {
        actions.selectCable?.(
          appState.cableManager.selectedCableId,
          appState.cableManager.selectedWaypointIdx,
          appState.cableGizmoTarget
        );
      }
    }
    actions.syncViewportHud?.();
  }

  function pickMeasurePoint(raycaster) {
    const nonCaseRoots = appState.placedParts
      .filter((p) => !p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (nonCaseRoots.length > 0) {
      const hits = raycaster.intersectObjects(nonCaseRoots, true);
      if (hits.length > 0) return hits[0].point.clone();
    }

    const caseRoots = appState.placedParts
      .filter((p) => p.isCasePart && !p.isHidden)
      .map((p) => p.visualGroup);
    if (caseRoots.length > 0) {
      const hits = raycaster.intersectObjects(caseRoots, true);
      if (hits.length > 0) return hits[0].point.clone();
    }

    const floorY = appState.cyberCase ? appState.cyberCase.getInnerFloorY() : 0;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, pt)) {
      return pt;
    }
    return null;
  }

  function handleMeasurePointerMove(raycaster) {
    if (!appState.measureMode) return false;
    const pt = pickMeasurePoint(raycaster);
    if (!pt) {
      hoverDot.visible = false;
      return true;
    }

    hoverDot.position.copy(pt);
    hoverDot.visible = true;
    renderer.domElement.style.cursor = 'crosshair';

    if (pointA && !pointB) {
      lastPreviewPt = pt;
      updateLineVisual(pointA, pt);
      if (measureBannerText) {
        measureBannerText.textContent = formatReadout(pointA, pt, false);
      }
    }
    return true;
  }

  function handleMeasurePointerClick(raycaster) {
    if (!appState.measureMode) return false;
    const pt = pickMeasurePoint(raycaster);
    if (!pt) return true;

    if (!pointA || (pointA && pointB)) {
      pointA = pt;
      pointB = null;
      lastPreviewPt = null;
      dotA.position.copy(pointA);
      dotA.visible = true;
      dotB.visible = false;
      measureLine.visible = false;
      if (measureBannerText) {
        measureBannerText.textContent = 'Measure: Move & click second point in 3D';
      }
    } else {
      pointB = pt;
      dotB.position.copy(pointB);
      dotB.visible = true;
      updateLineVisual(pointA, pointB);
      if (measureBannerText) {
        measureBannerText.textContent = formatReadout(pointA, pointB, true);
      }
    }
    return true;
  }

  measureUnitSelect?.addEventListener('change', () => {
    if (!measureBannerText) return;
    if (pointA && pointB) {
      measureBannerText.textContent = formatReadout(pointA, pointB, true);
    } else if (pointA && lastPreviewPt) {
      measureBannerText.textContent = formatReadout(pointA, lastPreviewPt, false);
    }
  });

  btnRailMeasure?.addEventListener('click', () => setMeasureMode(!appState.measureMode));
  btnClearMeasure?.addEventListener('click', () => setMeasureMode(false));

  Object.assign(actions, {
    setMeasureMode,
    handleMeasurePointerMove,
    handleMeasurePointerClick,
  });
}