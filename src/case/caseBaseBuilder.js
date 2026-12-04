import * as THREE from 'three';
import { buildRectSlabWithHoles, buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { CASE_SURFACE_LABELS } from './caseConfig.js';
import {
  buildRoundedProfileStack,
  buildWallRingCorners,
  buildSideCarryLoops,
} from './caseGeometry.js';

export function buildCaseBase(caseInst, params) {
  const {
    caseStyle,
    inW,
    inD,
    outW,
    outD,
    baseH,
    wall,
    rOut,
    rIn,
    flatHalfW,
    flatHalfD,
    splitY,
    hasBottomFillet,
    chamferH,
    chamferInset,
    botOutW,
    botOutD,
    rOutBot,
    filletSteps,
    wallMargin,
    fbRibPositions,
  } = params;

  const baseFloorGeo = buildRoundedPlateWithHoles({
    width: botOutW,
    depth: botOutD,
    yMin: 0,
    yMax: wall,
    radius: rOutBot,
    holes: caseInst._getHoles('base_floor'),
  });
  caseInst._addShellMesh(baseFloorGeo, caseInst.baseGroup, [0, 0, 0], 0, {
    kind: 'case',
    surfaceKey: 'base_floor',
    label: CASE_SURFACE_LABELS.base_floor,
    axis: 'y',
    uMin: -botOutW / 2,
    uMax: botOutW / 2,
    vMin: -botOutD / 2,
    vMax: botOutD / 2,
    tMin: 0,
    tMax: wall,
  });

  if (hasBottomFillet) {
    const baseFilletTiers = [];
    for (let k = 0; k <= filletSteps; k++) {
      const a = (k / filletSteps) * (Math.PI * 0.5);
      const inset = chamferInset * (1 - Math.sin(a));
      const y = wall + chamferH * (1 - Math.cos(a));
      baseFilletTiers.push({
        y,
        outW: outW - inset * 2,
        outD: outD - inset * 2,
        rOut: Math.max(4, rOut - inset),
        inW: inW - inset * 2,
        inD: inD - inset * 2,
        rIn: Math.max(2, rIn - inset),
      });
    }
    caseInst._addShellMesh(buildRoundedProfileStack(baseFilletTiers), caseInst.baseGroup);
  }

  const baseWallMinY = wall + chamferH;
  const baseWallDefs = [
    { key: 'base_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
    { key: 'base_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
    { key: 'base_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    { key: 'base_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
  ];

  if (caseStyle === 'open_frame') {
    const postGeo = new THREE.BoxGeometry(wall * 2.2, baseH, wall * 2.2);
    const railOffsetW = inW / 2 + wall * 0.5;
    const railOffsetD = inD / 2 + wall * 0.5;
    [
      [-railOffsetW, -railOffsetD],
      [railOffsetW, -railOffsetD],
      [-railOffsetW, railOffsetD],
      [railOffsetW, railOffsetD],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, caseInst.hardwareMaterial);
      post.position.set(px, wall + baseH / 2, pz);
      caseInst.baseGroup.add(post);
      caseInst.extraSolidMeshes.push(post);
    });
    postGeo.dispose();

    const railH = Math.min(10, baseH * 0.3);
    baseWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: splitY - railH,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: caseInst._getHoles(w.key),
      });
      caseInst._addShellMesh(geo, caseInst.baseGroup, [0, 0, 0], w.rotY, {
        kind: 'case',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: splitY - railH,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });
  } else {
    baseWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: baseWallMinY,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: caseInst._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      caseInst._addShellMesh(geo, caseInst.baseGroup, [0, 0, 0], w.rotY, {
        kind: 'case',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: baseWallMinY,
        vMax: splitY,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });

    buildWallRingCorners(
      rIn,
      rOut,
      flatHalfW,
      flatHalfD,
      baseWallMinY,
      splitY,
      caseInst.baseGroup,
      (geo, parent) => caseInst._addShellMesh(geo, parent)
    );
  }

  if (caseStyle === 'molded_twist' || caseStyle === 'dual_latch') {
    const collarH = Math.min(11.5, baseH * 0.25);
    const collarT = caseStyle === 'dual_latch' ? 3.8 : 3.2;
    const collarY0 = splitY - collarH;
    baseWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: collarY0,
        vMax: splitY,
        tMin: w.tMax,
        tMax: w.tMax + collarT,
        holes: caseInst._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      caseInst._addShellMesh(geo, caseInst.baseGroup, [0, 0, 0], w.rotY);
    });
    buildWallRingCorners(
      rOut,
      rOut + collarT,
      flatHalfW,
      flatHalfD,
      collarY0,
      splitY,
      caseInst.baseGroup,
      (geo, parent) => caseInst._addShellMesh(geo, parent)
    );

    const gasketY0 = splitY - 0.8;
    const gasketY1 = splitY + 1.4;
    const gasketDefs = [
      { key: 'base_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2 - 0.5, tMax: outD / 2 - 0.5 },
      { key: 'base_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2 - 0.5, tMax: outD / 2 - 0.5 },
      { key: 'base_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2 - 0.5, tMax: outW / 2 - 0.5 },
      { key: 'base_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2 - 0.5, tMax: outW / 2 - 0.5 },
    ];
    gasketDefs.forEach((g) => {
      const geo = buildRectSlabWithHoles({
        uMin: -g.halfU,
        uMax: g.halfU,
        vMin: gasketY0,
        vMax: gasketY1,
        tMin: g.tMin,
        tMax: g.tMax,
        holes: caseInst._getHoles(g.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      const m = new THREE.Mesh(geo, caseInst.gasketMaterial);
      m.rotation.y = g.rotY;
      caseInst.baseGroup.add(m);
      caseInst.extraSolidMeshes.push(m);
    });
    buildWallRingCorners(
      rIn - 0.5,
      rOut - 0.5,
      flatHalfW,
      flatHalfD,
      gasketY0,
      gasketY1,
      caseInst.baseGroup,
      (geo, parent) => {
        const m = new THREE.Mesh(geo, caseInst.gasketMaterial);
        parent.add(m);
        caseInst.extraSolidMeshes.push(m);
      }
    );

    const ribV0 = baseWallMinY - 1.0;
    const ribV1 = collarY0;
    if (ribV1 - ribV0 > 4) {
      fbRibPositions.forEach((rx) => {
        [
          { key: 'base_front', rotY: 0, u: rx },
          { key: 'base_back', rotY: Math.PI, u: -rx },
        ].forEach((side) => {
          const ribGeo = buildRectSlabWithHoles({
            uMin: side.u - 2.2,
            uMax: side.u + 2.2,
            vMin: ribV0,
            vMax: ribV1,
            tMin: outD / 2,
            tMax: outD / 2 + collarT,
            holes: caseInst._getHoles(side.key),
          });
          caseInst._addShellMesh(ribGeo, caseInst.baseGroup, [0, 0, 0], side.rotY);
        });
      });

      [-19.5, 19.5].forEach((rz) => {
        [
          { key: 'base_right', rotY: Math.PI / 2, u: -rz },
          { key: 'base_left', rotY: -Math.PI / 2, u: rz },
        ].forEach((side) => {
          const ribGeo = buildRectSlabWithHoles({
            uMin: side.u - 2.2,
            uMax: side.u + 2.2,
            vMin: ribV0,
            vMax: ribV1,
            tMin: outW / 2,
            tMax: outW / 2 + collarT,
            holes: caseInst._getHoles(side.key),
          });
          caseInst._addShellMesh(ribGeo, caseInst.baseGroup, [0, 0, 0], side.rotY);
        });
      });
    }

    if (caseStyle === 'molded_twist') {
      buildSideCarryLoops(caseInst, outW, splitY);
    }
  }

  caseInst.lidPivot.position.set(0, splitY, -outD / 2);
  const hingePinGeo = new THREE.CylinderGeometry(3.0, 3.0, 27, 16);
  hingePinGeo.rotateZ(Math.PI / 2);
  const hingeEarGeo = new THREE.BoxGeometry(6.5, 11.5, 10.5);
  const hingeGussetGeo = new THREE.BoxGeometry(6.5, 11.5, 5.5);
  [-inW * 0.27, inW * 0.27].forEach((hx) => {
    const pin = new THREE.Mesh(hingePinGeo, caseInst.hardwareMaterial);
    pin.position.set(hx, splitY, -outD / 2 - 4.2);
    caseInst.baseGroup.add(pin);
    caseInst.extraSolidMeshes.push(pin);

    [-10.0, 10.0].forEach((offset) => {
      caseInst._addShellMesh(
        hingeEarGeo.clone(),
        caseInst.baseGroup,
        [hx + offset, splitY - 5.75, -outD / 2 - 4.2],
        0,
        null,
        true
      );
      if (baseH > 26) {
        caseInst._addShellMesh(
          hingeGussetGeo.clone(),
          caseInst.baseGroup,
          [hx + offset, splitY - 15.5, -outD / 2 - 2.75],
          0,
          null,
          true
        );
      }
    });
  });
  hingePinGeo.dispose();
  hingeEarGeo.dispose();
  hingeGussetGeo.dispose();
}