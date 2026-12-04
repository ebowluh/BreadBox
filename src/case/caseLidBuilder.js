import * as THREE from 'three';
import { buildRectSlabWithHoles, buildRoundedPlateWithHoles } from '../cutoutGeometry.js';
import { CASE_SURFACE_LABELS } from './caseConfig.js';
import {
  buildRoundedProfileStack,
  buildRoundedWireEnvelope,
  buildWallRingCorners,
  buildLidCrownRib,
  buildFrontTwistLatch,
  buildDualFrontLatches,
} from './caseGeometry.js';

export function buildCaseLid(caseInst, params) {
  const {
    caseStyle,
    inW,
    inD,
    outW,
    outD,
    lidH,
    wall,
    rOut,
    rIn,
    flatHalfW,
    flatHalfD,
    splitY,
    hasCrownShoulder,
    lidSkirtH,
    crownInset,
    roofOutW,
    roofOutD,
    rOutRoof,
    wallMargin,
    fbRibPositions,
  } = params;

  const lidShellGroup = new THREE.Group();
  lidShellGroup.position.set(0, 0, outD / 2);
  caseInst.lidContent.add(lidShellGroup);

  const lidWallDefs = [
    { key: 'lid_front', rotY: 0, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
    { key: 'lid_back', rotY: Math.PI, halfU: flatHalfW, tMin: inD / 2, tMax: outD / 2 },
    { key: 'lid_right', rotY: Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
    { key: 'lid_left', rotY: -Math.PI / 2, halfU: flatHalfD, tMin: inW / 2, tMax: outW / 2 },
  ];

  if (caseStyle !== 'open_frame') {
    lidWallDefs.forEach((w) => {
      const geo = buildRectSlabWithHoles({
        uMin: -w.halfU,
        uMax: w.halfU,
        vMin: 0,
        vMax: lidSkirtH,
        tMin: w.tMin,
        tMax: w.tMax,
        holes: caseInst._getHoles(w.key),
        skipBoundary: { uMin: true, uMax: true },
      });
      caseInst._addShellMesh(geo, lidShellGroup, [0, 0, 0], w.rotY, {
        kind: 'case',
        surfaceKey: w.key,
        label: CASE_SURFACE_LABELS[w.key],
        axis: 'z',
        uMin: -w.halfU + wallMargin,
        uMax: w.halfU - wallMargin,
        vMin: 0,
        vMax: lidSkirtH,
        tMin: w.tMin,
        tMax: w.tMax,
      });
    });

    buildWallRingCorners(
      rIn,
      rOut,
      flatHalfW,
      flatHalfD,
      0,
      lidSkirtH,
      lidShellGroup,
      (geo, parent) => caseInst._addShellMesh(geo, parent)
    );

    if (hasCrownShoulder) {
      const lidLipH = Math.min(5.0, lidSkirtH * 0.7);
      const lidLipT = 2.4;
      lidWallDefs.forEach((w) => {
        const lipGeo = buildRectSlabWithHoles({
          uMin: -w.halfU,
          uMax: w.halfU,
          vMin: 0,
          vMax: lidLipH,
          tMin: w.tMax,
          tMax: w.tMax + lidLipT,
          holes: caseInst._getHoles(w.key),
          skipBoundary: { uMin: true, uMax: true },
        });
        caseInst._addShellMesh(lipGeo, lidShellGroup, [0, 0, 0], w.rotY);
      });
      buildWallRingCorners(
        rOut,
        rOut + lidLipT,
        flatHalfW,
        flatHalfD,
        0,
        lidLipH,
        lidShellGroup,
        (geo, parent) => caseInst._addShellMesh(geo, parent)
      );

      const lidShoulderSteps = 5;
      const lidCrownTiers = [];
      for (let k = 0; k <= lidShoulderSteps; k++) {
        const a = (k / lidShoulderSteps) * (Math.PI * 0.5);
        const inset = crownInset * (1 - Math.cos(a));
        const y = lidSkirtH + (lidH - lidSkirtH) * Math.sin(a);
        lidCrownTiers.push({
          y,
          outW: outW - inset * 2,
          outD: outD - inset * 2,
          rOut: Math.max(4, rOut - inset),
          inW: inW - inset * 2,
          inD: inD - inset * 2,
          rIn: Math.max(2, rIn - inset),
        });
      }
      caseInst._addShellMesh(buildRoundedProfileStack(lidCrownTiers), lidShellGroup);
    }
  }

  const lidTopGeo = buildRoundedPlateWithHoles({
    width: roofOutW,
    depth: roofOutD,
    yMin: lidH,
    yMax: lidH + wall,
    radius: rOutRoof,
    holes: caseInst._getHoles('lid_top'),
  });
  caseInst._addShellMesh(lidTopGeo, lidShellGroup, [0, 0, 0], 0, {
    kind: 'case',
    surfaceKey: 'lid_top',
    label: CASE_SURFACE_LABELS.lid_top,
    axis: 'y',
    uMin: -roofOutW / 2,
    uMax: roofOutW / 2,
    vMin: -roofOutD / 2,
    vMax: roofOutD / 2,
    tMin: lidH,
    tMax: lidH + wall,
  });

  const lidKnuckleGeo = new THREE.BoxGeometry(12.5, 9.5, 10.0);
  [-inW * 0.27, inW * 0.27].forEach((hx) => {
    caseInst._addShellMesh(lidKnuckleGeo.clone(), lidShellGroup, [hx, 3.0, -outD / 2 - 4.2], 0, null, true);
  });
  lidKnuckleGeo.dispose();

  if (hasCrownShoulder && (caseStyle === 'molded_twist' || caseStyle === 'dual_latch')) {
    fbRibPositions.forEach((rx) => {
      [
        { key: 'lid_front', rotY: 0, u: rx },
        { key: 'lid_back', rotY: Math.PI, u: -rx },
      ].forEach((side) => {
        const ribGeo = buildRectSlabWithHoles({
          uMin: side.u - 2.2,
          uMax: side.u + 2.2,
          vMin: Math.min(5.0, lidSkirtH * 0.7),
          vMax: lidSkirtH,
          tMin: outD / 2,
          tMax: outD / 2 + 2.4,
          holes: caseInst._getHoles(side.key),
        });
        caseInst._addShellMesh(ribGeo, lidShellGroup, [0, 0, 0], side.rotY);
      });

      if (!caseInst._isBlockedByHole('lid_top', rx - 2.5, rx + 2.5, -roofOutD / 2, roofOutD / 2)) {
        const archGeo = buildLidCrownRib(rx, outD, lidSkirtH, lidH, wall, crownInset);
        caseInst._addShellMesh(archGeo, lidShellGroup, [0, 0, 0], 0, null, true);
      }
    });
  }

  if (caseStyle === 'molded_twist') {
    buildFrontTwistLatch(caseInst, lidShellGroup, outD, splitY);
  } else if (caseStyle === 'dual_latch') {
    buildDualFrontLatches(caseInst, lidShellGroup, outW, outD, splitY);
  }
}

export function updateCaseClearanceBox(caseInst) {
  caseInst._clearGroup(caseInst.baseClearanceGroup);
  caseInst._clearGroup(caseInst.lidClearanceGroup);

  const usable = caseInst.getUsableDimensions();
  const {
    innerWidth,
    innerDepth,
    wallThickness,
    cornerRadius,
    baseChamferHeight,
    baseChamferInset,
    lidSkirtHeight,
    lidCrownInset,
    lidInnerHeight,
    linerThickness,
    linerRibDepth = 2.2,
    showLiner,
  } = caseInst.config;
  const outD = caseInst.getOuterDepth();
  const rOut = Math.min(Math.max(cornerRadius, wallThickness + 1.5), outD / 2 - 2);
  const rIn = rOut - wallThickness;
  const hasBottomFillet = baseChamferHeight > 0.5 && baseChamferInset > 0.5;
  const chamferH = hasBottomFillet ? Math.min(Math.max(3, baseChamferHeight), caseInst.config.baseInnerHeight * 0.35) : 0;
  const chamferInset = hasBottomFillet ? Math.min(Math.max(2, baseChamferInset), rIn * 0.55) : 0;
  const activeLiner = showLiner && linerThickness > 0;
  const linerClearR = activeLiner ? Math.max(2.0, rIn - 0.4 - linerThickness - linerRibDepth) : rIn;

  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.65,
  });

  if (usable.width > 0 && usable.baseHeight > 0 && usable.depth > 0) {
    const floorY = caseInst.getInnerFloorY();
    const topY = floorY + usable.baseHeight;
    const baseTiers = [];
    if (hasBottomFillet) {
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * (Math.PI * 0.5);
        const inset = chamferInset * (1 - Math.sin(a));
        const y = Math.min(topY, floorY + chamferH * (1 - Math.cos(a)));
        baseTiers.push({
          y,
          width: Math.max(4, usable.width - inset * 2),
          depth: Math.max(4, usable.depth - inset * 2),
          radius: Math.max(2, linerClearR - inset),
        });
      }
    } else {
      baseTiers.push({
        y: floorY,
        width: usable.width,
        depth: usable.depth,
        radius: linerClearR,
      });
    }
    baseTiers.push({
      y: topY,
      width: usable.width,
      depth: usable.depth,
      radius: linerClearR,
    });

    const baseWire = new THREE.LineSegments(buildRoundedWireEnvelope(baseTiers), lineMat);
    baseWire.raycast = () => {};
    caseInst.baseClearanceGroup.add(baseWire);
  }

  if (innerWidth > 0 && lidInnerHeight > 0 && innerDepth > 0) {
    const hasCrown = lidCrownInset > 0.5;
    const lidSkirtH = hasCrown ? Math.min(Math.max(4, lidSkirtHeight), lidInnerHeight - 3) : lidInnerHeight;
    const crownInset = hasCrown ? Math.min(Math.max(2, lidCrownInset), rIn * 0.65) : 0;
    const lidTiers = [{ y: 0, width: innerWidth, depth: innerDepth, radius: rIn }];
    if (hasCrown) {
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * (Math.PI * 0.5);
        const inset = crownInset * (1 - Math.cos(a));
        const y = lidSkirtH + (lidInnerHeight - lidSkirtH) * Math.sin(a);
        lidTiers.push({
          y,
          width: Math.max(4, innerWidth - inset * 2),
          depth: Math.max(4, innerDepth - inset * 2),
          radius: Math.max(2, rIn - inset),
        });
      }
    } else {
      lidTiers.push({ y: lidInnerHeight, width: innerWidth, depth: innerDepth, radius: rIn });
    }

    const lidWire = new THREE.LineSegments(buildRoundedWireEnvelope(lidTiers), lineMat.clone());
    lidWire.raycast = () => {};
    lidWire.position.set(0, 0, outD / 2);
    caseInst.lidClearanceGroup.add(lidWire);
  }
}