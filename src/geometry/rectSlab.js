import * as THREE from 'three';

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function uniqueSorted(arr, eps = 1e-4) {
  const sorted = [...arr].sort((a, b) => a - b);
  const out = [];
  for (const val of sorted) {
    if (out.length === 0 || val - out[out.length - 1] > eps) {
      out.push(val);
    }
  }
  return out;
}

export function pushQuad(positions, normals, p0, p1, p2, p3, nx, ny, nz) {
  positions.push(
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p0[0], p0[1], p0[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2]
  );
  for (let i = 0; i < 6; i++) {
    normals.push(nx, ny, nz);
  }
}

export function makeGeometry(positions, normals) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds an axis-aligned rectangular slab in local (u=X, v=Y, t=Z) coordinates
 * with any number of rectangular holes (including overlapping holes or edge notches).
 */
export function buildRectSlabWithHoles({
  uMin,
  uMax,
  vMin,
  vMax,
  tMin,
  tMax,
  holes = [],
  skipBoundary = {},
}) {
  if (uMax - uMin <= 1e-4 || vMax - vMin <= 1e-4 || tMax - tMin <= 1e-4) {
    return makeGeometry([], []);
  }

  const uVals = [uMin, uMax];
  const vVals = [vMin, vMax];
  const activeHoles = [];

  for (const h of holes) {
    const hu0 = clamp(Math.min(h.uMin, h.uMax), uMin, uMax);
    const hu1 = clamp(Math.max(h.uMin, h.uMax), uMin, uMax);
    const hv0 = clamp(Math.min(h.vMin, h.vMax), vMin, vMax);
    const hv1 = clamp(Math.max(h.vMin, h.vMax), vMin, vMax);
    if (hu1 - hu0 > 0.05 && hv1 - hv0 > 0.05) {
      uVals.push(hu0, hu1);
      vVals.push(hv0, hv1);
      activeHoles.push({ uMin: hu0, uMax: hu1, vMin: hv0, vMax: hv1 });
    }
  }

  const U = uniqueSorted(uVals);
  const V = uniqueSorted(vVals);
  const nu = U.length - 1;
  const nv = V.length - 1;

  const solid = Array.from({ length: nu }, (_, i) => {
    const uc = (U[i] + U[i + 1]) * 0.5;
    return Array.from({ length: nv }, (_, j) => {
      const vc = (V[j] + V[j + 1]) * 0.5;
      for (const h of activeHoles) {
        if (uc > h.uMin && uc < h.uMax && vc > h.vMin && vc < h.vMax) {
          return false;
        }
      }
      return true;
    });
  });

  const positions = [];
  const normals = [];

  for (let i = 0; i < nu; i++) {
    const u0 = U[i];
    const u1 = U[i + 1];
    for (let j = 0; j < nv; j++) {
      if (!solid[i][j]) continue;
      const v0 = V[j];
      const v1 = V[j + 1];

      pushQuad(positions, normals, [u0, v0, tMax], [u1, v0, tMax], [u1, v1, tMax], [u0, v1, tMax], 0, 0, 1);
      pushQuad(positions, normals, [u1, v0, tMin], [u0, v0, tMin], [u0, v1, tMin], [u1, v1, tMin], 0, 0, -1);

      if ((i === 0 && !skipBoundary.uMin) || (i > 0 && !solid[i - 1][j])) {
        pushQuad(positions, normals, [u0, v0, tMin], [u0, v0, tMax], [u0, v1, tMax], [u0, v1, tMin], -1, 0, 0);
      }
      if ((i === nu - 1 && !skipBoundary.uMax) || (i < nu - 1 && !solid[i + 1][j])) {
        pushQuad(positions, normals, [u1, v0, tMax], [u1, v0, tMin], [u1, v1, tMin], [u1, v1, tMax], 1, 0, 0);
      }
      if ((j === 0 && !skipBoundary.vMin) || (j > 0 && !solid[i][j - 1])) {
        pushQuad(positions, normals, [u0, v0, tMin], [u1, v0, tMin], [u1, v0, tMax], [u0, v0, tMax], 0, -1, 0);
      }
      if ((j === nv - 1 && !skipBoundary.vMax) || (j < nv - 1 && !solid[i][j + 1])) {
        pushQuad(positions, normals, [u0, v1, tMax], [u1, v1, tMax], [u1, v1, tMin], [u0, v1, tMin], 0, 1, 0);
      }
    }
  }

  return makeGeometry(positions, normals);
}

/**
 * Builds a single vertical quarter-annulus corner wall (no flat end caps)
 * connecting adjacent flat walls seamlessly.
 */
export function buildCornerWallArc({
  cx,
  cz,
  rIn,
  rOut,
  yMin,
  yMax,
  angleStart,
  angleEnd,
  segments = 12,
}) {
  const positions = [];
  const normals = [];

  for (let s = 0; s < segments; s++) {
    const a0 = angleStart + ((angleEnd - angleStart) * s) / segments;
    const a1 = angleStart + ((angleEnd - angleStart) * (s + 1)) / segments;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const ox0 = cx + rOut * c0;
    const oz0 = cz + rOut * s0;
    const ox1 = cx + rOut * c1;
    const oz1 = cz + rOut * s1;

    const ix0 = cx + rIn * c0;
    const iz0 = cz + rIn * s0;
    const ix1 = cx + rIn * c1;
    const iz1 = cz + rIn * s1;

    const am = (a0 + a1) * 0.5;
    const nx = Math.cos(am);
    const nz = Math.sin(am);

    pushQuad(positions, normals, [ox0, yMin, oz0], [ox0, yMax, oz0], [ox1, yMax, oz1], [ox1, yMin, oz1], nx, 0, nz);
    pushQuad(positions, normals, [ix1, yMin, iz1], [ix1, yMax, iz1], [ix0, yMax, iz0], [ix0, yMin, iz0], -nx, 0, -nz);
    pushQuad(positions, normals, [ix0, yMax, iz0], [ox0, yMax, oz0], [ox1, yMax, oz1], [ix1, yMax, iz1], 0, 1, 0);
    pushQuad(positions, normals, [ox0, yMin, oz0], [ix0, yMin, iz0], [ix1, yMin, iz1], [ox1, yMin, oz1], 0, -1, 0);
  }

  return makeGeometry(positions, normals);
}