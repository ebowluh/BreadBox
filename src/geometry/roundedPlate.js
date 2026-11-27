import { clamp, uniqueSorted, pushQuad, makeGeometry } from './rectSlab.js';

function clipPolygonHalfPlane(poly, isInside, intersect) {
  if (poly.length === 0) return [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const curIn = isInside(cur);
    const prevIn = isInside(prev);
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur));
      out.push(cur);
    } else if (prevIn) {
      out.push(intersect(prev, cur));
    }
  }
  return out;
}

function clipPolygonToRect(poly, u0, u1, v0, v1) {
  let p = poly;
  p = clipPolygonHalfPlane(
    p,
    (pt) => pt.x >= u0 - 1e-6,
    (a, b) => {
      const t = (u0 - a.x) / (b.x - a.x);
      return { x: u0, z: a.z + t * (b.z - a.z) };
    }
  );
  p = clipPolygonHalfPlane(
    p,
    (pt) => pt.x <= u1 + 1e-6,
    (a, b) => {
      const t = (u1 - a.x) / (b.x - a.x);
      return { x: u1, z: a.z + t * (b.z - a.z) };
    }
  );
  p = clipPolygonHalfPlane(
    p,
    (pt) => pt.z >= v0 - 1e-6,
    (a, b) => {
      const t = (v0 - a.z) / (b.z - a.z);
      return { x: a.x + t * (b.x - a.x), z: v0 };
    }
  );
  p = clipPolygonHalfPlane(
    p,
    (pt) => pt.z <= v1 + 1e-6,
    (a, b) => {
      const t = (v1 - a.z) / (b.z - a.z);
      return { x: a.x + t * (b.x - a.x), z: v1 };
    }
  );

  const clean = [];
  for (const pt of p) {
    if (clean.length === 0 || Math.hypot(pt.x - clean[clean.length - 1].x, pt.z - clean[clean.length - 1].z) > 1e-4) {
      clean.push(pt);
    }
  }
  if (clean.length > 1 && Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].z - clean[clean.length - 1].z) <= 1e-4) {
    clean.pop();
  }
  return clean;
}

function polygonAreaXZ(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.z - b.x * a.z;
  }
  return Math.abs(area) * 0.5;
}

function makeQuarterDiscCCW(cx, cz, r, angleStart, angleEnd, segs = 12) {
  const pts = [{ x: cx, z: cz }];
  for (let s = segs; s >= 0; s--) {
    const a = angleStart + ((angleEnd - angleStart) * s) / segs;
    pts.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) });
  }
  return pts;
}

/**
 * Builds a horizontal rounded-corner plate centered at (0, *, 0) spanning
 * x ∈ [-width/2, width/2], z ∈ [-depth/2, depth/2], y ∈ [yMin, yMax],
 * with any number of rectangular holes [{ uMin, uMax, vMin, vMax }].
 */
export function buildRoundedPlateWithHoles({
  width,
  depth,
  yMin,
  yMax,
  radius = 0,
  holes = [],
  curveSegments = 12,
}) {
  const hx = width * 0.5;
  const hz = depth * 0.5;
  const r = Math.max(0, Math.min(radius, hx - 0.2, hz - 0.2));

  const uVals = [-hx, hx];
  const vVals = [-hz, hz];
  if (r > 0.25) {
    uVals.push(-hx + r, hx - r);
    vVals.push(-hz + r, hz - r);
  }

  const activeHoles = [];
  for (const h of holes) {
    const hu0 = clamp(Math.min(h.uMin, h.uMax), -hx, hx);
    const hu1 = clamp(Math.max(h.uMin, h.uMax), -hx, hx);
    const hv0 = clamp(Math.min(h.vMin, h.vMax), -hz, hz);
    const hv1 = clamp(Math.max(h.vMin, h.vMax), -hz, hz);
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

  const cx = hx - r;
  const cz = hz - r;

  const cornerPolys =
    r > 0.25
      ? {
          pp: makeQuarterDiscCCW(cx, cz, r, 0, Math.PI * 0.5, curveSegments),
          np: makeQuarterDiscCCW(-cx, cz, r, Math.PI * 0.5, Math.PI, curveSegments),
          nn: makeQuarterDiscCCW(-cx, -cz, r, Math.PI, Math.PI * 1.5, curveSegments),
          pn: makeQuarterDiscCCW(cx, -cz, r, Math.PI * 1.5, Math.PI * 2, curveSegments),
        }
      : null;

  const cells = Array.from({ length: nu }, (_, i) => {
    const u0 = U[i];
    const u1 = U[i + 1];
    const uc = (u0 + u1) * 0.5;
    return Array.from({ length: nv }, (_, j) => {
      const v0 = V[j];
      const v1 = V[j + 1];
      const vc = (v0 + v1) * 0.5;

      for (const h of activeHoles) {
        if (uc > h.uMin && uc < h.uMax && vc > h.vMin && vc < h.vMax) {
          return null;
        }
      }

      if (cornerPolys) {
        let baseCorner = null;
        if (u0 >= cx - 1e-5 && v0 >= cz - 1e-5) baseCorner = cornerPolys.pp;
        else if (u1 <= -cx + 1e-5 && v0 >= cz - 1e-5) baseCorner = cornerPolys.np;
        else if (u1 <= -cx + 1e-5 && v1 <= -cz + 1e-5) baseCorner = cornerPolys.nn;
        else if (u0 >= cx - 1e-5 && v1 <= -cz + 1e-5) baseCorner = cornerPolys.pn;

        if (baseCorner) {
          const clipped = clipPolygonToRect(baseCorner, u0, u1, v0, v1);
          if (clipped.length < 3 || polygonAreaXZ(clipped) < 1e-5) return null;
          return clipped;
        }
      }

      return [
        { x: u0, z: v0 },
        { x: u0, z: v1 },
        { x: u1, z: v1 },
        { x: u1, z: v0 },
      ];
    });
  });

  const positions = [];
  const normals = [];

  for (let i = 0; i < nu; i++) {
    const u0 = U[i];
    const u1 = U[i + 1];
    for (let j = 0; j < nv; j++) {
      const poly = cells[i][j];
      if (!poly || poly.length < 3) continue;
      const v0 = V[j];
      const v1 = V[j + 1];

      const p0 = poly[0];
      for (let k = 1; k < poly.length - 1; k++) {
        const p1 = poly[k];
        const p2 = poly[k + 1];
        positions.push(p0.x, yMax, p0.z, p1.x, yMax, p1.z, p2.x, yMax, p2.z);
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);

        positions.push(p0.x, yMin, p0.z, p2.x, yMin, p2.z, p1.x, yMin, p1.z);
        normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
      }

      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 1e-5) continue;

        const onU0 = Math.abs(a.x - u0) < 1e-4 && Math.abs(b.x - u0) < 1e-4;
        const onU1 = Math.abs(a.x - u1) < 1e-4 && Math.abs(b.x - u1) < 1e-4;
        const onV0 = Math.abs(a.z - v0) < 1e-4 && Math.abs(b.z - v0) < 1e-4;
        const onV1 = Math.abs(a.z - v1) < 1e-4 && Math.abs(b.z - v1) < 1e-4;

        if (onU0 && i > 0 && cells[i - 1][j]) continue;
        if (onU1 && i < nu - 1 && cells[i + 1][j]) continue;
        if (onV0 && j > 0 && cells[i][j - 1]) continue;
        if (onV1 && j < nv - 1 && cells[i][j + 1]) continue;

        const nx = -dz / len;
        const nz = dx / len;
        pushQuad(positions, normals, [a.x, yMin, a.z], [b.x, yMin, b.z], [b.x, yMax, b.z], [a.x, yMax, a.z], nx, 0, nz);
      }
    }
  }

  return makeGeometry(positions, normals);
}