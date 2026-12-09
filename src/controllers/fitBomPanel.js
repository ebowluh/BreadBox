// src/controllers/fitBomPanel.js
import * as THREE from 'three';
import { appState } from '../core/state.js';
import { runElectricalCheck } from './electricalCheck.js';
import { resetFriedParts } from '../core/circuitSim.js';

function getCleanPartBox(part) {
  const box = new THREE.Box3();
  if (!part?.visualGroup) return box;
  part.visualGroup.updateWorldMatrix(true, true);
  part.visualGroup.traverse((obj) => {
    if (obj === part.selectionOutline) return;
    if (obj.isMesh && obj.geometry) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox && !obj.geometry.boundingBox.isEmpty()) {
        const b = obj.geometry.boundingBox.clone();
        b.applyMatrix4(obj.matrixWorld);
        box.union(b);
      }
    }
  });
  return box;
}

export function initFitBomPanel() {
  const { cableManager, partsById, scene, actions } = appState;

  function renderFindings(findings) {
    const resultsEl = document.getElementById('fitCheckResults');
    if (!resultsEl) return;
    resultsEl.innerHTML = '';

    findings.forEach((f, idx) => {
      const row = document.createElement('div');
      const clickable = Boolean(f.part || f.parts?.length || f.cableId);
      row.className = `fit-row fit-${f.level} ${clickable ? 'is-clickable' : ''}`;
      row.style.animationDelay = `${idx * 30}ms`;
      row.innerHTML = `
        <span class="fit-row-title">${f.title}</span>
        <span class="fit-row-desc">${f.desc}</span>
      `;
      if (f.parts?.length >= 2) {
        row.addEventListener('click', () => {
          actions.selectPart(f.parts[0]);
          f.parts.slice(1).forEach((p) => actions.selectPart(p, { additive: true }));
        });
      } else if (f.parts?.length === 1) {
        row.addEventListener('click', () => actions.selectPart(f.parts[0]));
      } else if (f.part) {
        row.addEventListener('click', () => actions.selectPart(f.part));
      } else if (f.cableId) {
        row.addEventListener('click', () => actions.selectCable?.(f.cableId, 0, 'freeEnd'));
      }
      resultsEl.appendChild(row);
    });
  }

  function runFitCheck() {
    scene.updateMatrixWorld(true);

    const findings = [];
    const cCase = appState.cyberCase;
    const casePart = appState.activeCasePart;

    const hwParts = appState.placedParts.filter((p) => !p.isCasePart && !p.isHidden);
    const hwBoxes = hwParts.map((part) => ({ part, box: getCleanPartBox(part) }));

    if (!cCase || !casePart) {
      findings.push({
        level: 'warn',
        title: 'No Enclosure Placed',
        desc: 'Open-workbench build. Add an enclosure to check interior X/Z/lid clearances.',
      });
    } else {
      const u = cCase.getUsableDimensions();
      const floorY = cCase.getInnerFloorY();
      const halfW = u.width / 2;
      const halfD = u.depth / 2;
      const caseInv = new THREE.Matrix4().copy(casePart.group.matrixWorld).invert();

      let outCount = 0;
      hwBoxes.forEach(({ part: p, box: worldBox }) => {
        if (worldBox.isEmpty()) return;
        const box = worldBox.clone().applyMatrix4(caseInv);

        const issues = [];
        if (box.min.x < -halfW - 0.5) issues.push(`${(-halfW - box.min.x).toFixed(1)}mm past left wall`);
        if (box.max.x > halfW + 0.5) issues.push(`${(box.max.x - halfW).toFixed(1)}mm past right wall`);
        if (box.min.z < -halfD - 0.5) issues.push(`${(-halfD - box.min.z).toFixed(1)}mm past rear wall`);
        if (box.max.z > halfD + 0.5) issues.push(`${(box.max.z - halfD).toFixed(1)}mm past front wall`);

        if (p.mountTarget !== 'lid') {
          if (box.max.y > floorY + u.totalHeight + 0.5) {
            issues.push(`${(box.max.y - (floorY + u.totalHeight)).toFixed(1)}mm taller than closed lid`);
          } else if (box.max.y > floorY + u.baseHeight + 0.5) {
            issues.push(`${(box.max.y - (floorY + u.baseHeight)).toFixed(1)}mm into lid cavity`);
          }
        }

        if (issues.length > 0) {
          outCount++;
          findings.push({
            level: issues.some((s) => s.includes('wall') || s.includes('closed lid')) ? 'err' : 'warn',
            title: p.name,
            desc: issues.join(' · '),
            part: p,
          });
        }
      });

      if (outCount === 0) {
        findings.push({
          level: 'ok',
          title: 'Interior Clearances OK',
          desc: `All placed parts fit inside ${u.width.toFixed(0)} × ${u.depth.toFixed(0)} × ${u.totalHeight.toFixed(0)} mm usable volume.`,
        });
      }
    }

    let overlapCount = 0;
    const overlapSize = new THREE.Vector3();
    for (let i = 0; i < hwBoxes.length; i++) {
      const a = hwBoxes[i];
      if (a.box.isEmpty()) continue;
      for (let j = i + 1; j < hwBoxes.length; j++) {
        const b = hwBoxes[j];
        if (b.box.isEmpty()) continue;

        if (
          a.part.dims.bbMount?.breadboardId === b.part.id ||
          b.part.dims.bbMount?.breadboardId === a.part.id
        ) {
          continue;
        }
        if (
          (a.part.type === 'heatsink' && b.part.type === 'pi4') ||
          (a.part.type === 'pi4' && b.part.type === 'heatsink')
        ) {
          continue;
        }
        if (
          (a.part.type === 'pi5_cooler' && b.part.type === 'pi5') ||
          (a.part.type === 'pi5' && b.part.type === 'pi5_cooler')
        ) {
          continue;
        }

        const inter = a.box.clone().intersect(b.box);
        if (inter.isEmpty()) continue;
        inter.getSize(overlapSize);
        if (overlapSize.x < 1.0 || overlapSize.y < 1.0 || overlapSize.z < 1.0) {
          continue;
        }

        overlapCount++;
        findings.push({
          level: 'err',
          title: `${a.part.name} ↔ ${b.part.name} Overlap`,
          desc: `Intersecting by ${overlapSize.x.toFixed(1)} × ${overlapSize.y.toFixed(1)} × ${overlapSize.z.toFixed(1)} mm. Click to select both.`,
          parts: [a.part, b.part],
        });
      }
    }

    if (overlapCount === 0 && hwBoxes.length >= 2) {
      findings.push({
        level: 'ok',
        title: 'No Part-vs-Part Collisions',
        desc: `Checked ${hwBoxes.length} hardware parts for 3D bounding-box interference.`,
      });
    }

    findings.push(...runElectricalCheck());

    const floatingCables = cableManager.cables.filter((c) => Boolean(c.freeEndGroup));
    floatingCables.forEach((c) => {
      const pA = partsById.get(c.fromPartId);
      findings.push({
        level: 'warn',
        title: `Unplugged Cable End (${c.label || `#${c.id}`})`,
        desc: `${pA?.name || 'Part'} (${c.type.toUpperCase()}) has a floating termination.`,
        cableId: c.id,
      });
    });

    if (floatingCables.length === 0 && cableManager.cables.length > 0) {
      findings.push({
        level: 'ok',
        title: `All ${cableManager.cables.length} Cables Terminated`,
        desc: 'No floating or disconnected cable ends detected.',
      });
    }

    renderFindings(findings);
  }

  function updateSimDashboard() {
    const res = appState.simResult;
    const totalEl = document.getElementById('simTotalWattsReadout');
    const srcEl = document.getElementById('simActiveSourcesReadout');
    const faultEl = document.getElementById('simFaultSummaryReadout');
    const btnHeal = document.getElementById('btnResetFriedParts');

    if (!res || !appState.simPowerEnabled) {
      if (totalEl) totalEl.textContent = '0.00 W (Sim OFF)';
      if (srcEl) srcEl.textContent = '0 active';
      if (faultEl) faultEl.textContent = 'Standby';
      if (btnHeal) btnHeal.disabled = !appState.placedParts.some((p) => p._simFried);
      return;
    }

    if (totalEl) {
      totalEl.textContent = `${res.totalWatts.toFixed(2)} W (${Math.round(res.totalCurrentMa)} mA)`;
    }
    if (srcEl) {
      srcEl.textContent = `${res.activeSources} active`;
    }
    if (faultEl) {
      if (res.friedCount > 0 || res.brownoutCount > 0) {
        faultEl.textContent = `${res.friedCount} Fried · ${res.brownoutCount} Brownout`;
        faultEl.style.color = res.friedCount > 0 ? 'var(--pastel-rose)' : 'var(--pastel-sand)';
      } else {
        faultEl.textContent = 'Nominal (0 Faults)';
        faultEl.style.color = 'var(--pastel-sage)';
      }
    }
    if (btnHeal) {
      btnHeal.disabled = res.friedCount === 0;
    }
  }

  function exportBom(format) {
    const project = (appState.projectName || 'Untitled Cyberdeck').trim() || 'Untitled Cyberdeck';
    const parts = appState.placedParts;
    const cables = cableManager.cables;
    let content = '';

    if (format === 'csv') {
      const rows = [['Category', 'Name', 'Type', 'Mount', 'W_mm', 'D_mm', 'H_mm', 'Detail']];
      parts.forEach((p) => {
        rows.push([
          'Part',
          `"${String(p.name).replace(/"/g, '""')}"`,
          p.type,
          p.isCasePart ? 'case' : p.mountTarget,
          p.dims.w ?? '',
          p.dims.d ?? '',
          p.dims.h ?? '',
          p.dims.bbMount ? 'Breadboard Seated' : '',
        ]);
      });
      cables.forEach((c) => {
        const pA = partsById.get(c.fromPartId);
        const pB = c.toPartId ? partsById.get(c.toPartId) : null;
        const routeStr = `${pA?.name || '?'} -> ${pB?.name || 'Floating'}`;
        const cName = c.label ? `${c.label} (${routeStr})` : routeStr;
        rows.push([
          'Cable',
          `"${cName.replace(/"/g, '""')}"`,
          c.type,
          '',
          '',
          '',
          '',
          `${Math.round(c.totalLengthMm || 0)} mm`,
        ]);
      });
      content = rows.map((r) => r.join(',')).join('\n');
    } else {
      const lines = [
        `BREADBOX BILL OF MATERIALS — ${project}`,
        `Generated: ${new Date().toLocaleString()}`,
        `Parts: ${parts.length} | Cables: ${cables.length}`,
        '',
        '--- HARDWARE PARTS ---',
      ];
      if (parts.length === 0) lines.push('(None)');
      parts.forEach((p, idx) => {
        lines.push(
          `${idx + 1}. ${p.name} [${p.type}] — ${p.dims.w}×${p.dims.d}×${p.dims.h} mm (${p.isCasePart ? 'CASE' : p.mountTarget.toUpperCase()})`
        );
      });
      lines.push('', '--- CABLES & WIRING ---');
      if (cables.length === 0) lines.push('(None)');
      cables.forEach((c, idx) => {
        const pA = partsById.get(c.fromPartId);
        const pB = c.toPartId ? partsById.get(c.toPartId) : null;
        const labelPrefix = c.label ? `"${c.label}" — ` : '';
        lines.push(
          `${idx + 1}. ${labelPrefix}${pA?.name || '?'} (${c.fromPortId}) -> ${pB ? `${pB.name} (${c.toPortId})` : 'Floating'} [${c.type}] · ${Math.round(c.totalLengthMm || 0)} mm`
        );
      });
      content = lines.join('\n');
    }

    const slug = project.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'breadbox';
    const blob = new Blob([content], { type: format === 'csv' ? 'text/csv' : 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-bom.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById('btnRunFitCheck')?.addEventListener('click', runFitCheck);
  document.getElementById('btnExportBomCsv')?.addEventListener('click', () => exportBom('csv'));
  document.getElementById('btnExportBomTxt')?.addEventListener('click', () => exportBom('txt'));

  document.getElementById('btnResetFriedParts')?.addEventListener('click', () => {
    resetFriedParts();
    actions.updateSimTelemetryUi?.();
    actions.showNotification?.({
      id: 'sim-healed',
      tone: 'sage',
      title: 'Components Replaced',
      message: 'All fried components have been reset to healthy state.',
      duration: 2800,
    });
  });

  Object.assign(actions, {
    runFitCheck,
    exportBom,
    updateSimDashboard,
  });
}