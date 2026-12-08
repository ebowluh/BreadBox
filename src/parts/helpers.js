import * as THREE from 'three';

const TEXTURE_SLOTS = ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'];

export function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m || m.userData?.shared) return;
        TEXTURE_SLOTS.forEach((slot) => {
          const tex = m[slot];
          if (tex && !tex.userData?.shared) tex.dispose();
        });
        m.dispose();
      });
    }
  });
}

export function addBox(parent, w, h, d, color, x = 0, y = 0, z = 0, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function normalizeExtrudeUVs(geo, uvScale = 0.085, swapUV = false) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) * uvScale;
    const v = uv.getY(i) * uvScale;
    if (swapUV) uv.setXY(i, v, u);
    else uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

export function createChamferedBoxGeometry(w, h, d, bevel = 0.14) {
  const bw = Math.min(bevel, w * 0.22, h * 0.28, d * 0.22);
  if (bw <= 0.01) return new THREE.BoxGeometry(w, h, d);

  const hw = Math.max(0.05, w * 0.5 - bw);
  const hd = Math.max(0.05, d * 0.5 - bw);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const innerH = Math.max(0.02, h - bw * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bw,
    bevelSize: bw,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -innerH * 0.5, 0);
  normalizeExtrudeUVs(geo, 1 / Math.max(w, d, h, 4));
  geo.computeVertexNormals();
  return geo;
}

export function mergeGeometryList(geometries) {
  if (!Array.isArray(geometries) || geometries.length === 0) return null;

  const prepared = [];
  let totalVerts = 0;

  for (let i = 0; i < geometries.length; i++) {
    const raw = geometries[i];
    if (!raw) continue;
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.position) {
      g.dispose();
      continue;
    }
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const count = g.attributes.position.count;
    if (count === 0) {
      g.dispose();
      continue;
    }
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    prepared.push(g);
    totalVerts += count;
    if (raw !== g) raw.dispose();
  }

  if (prepared.length === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset3 = 0;
  let offset2 = 0;
  for (let i = 0; i < prepared.length; i++) {
    const g = prepared[i];
    const posArr = g.attributes.position.array;
    const normArr = g.attributes.normal.array;
    const uvArr = g.attributes.uv.array;
    const count = g.attributes.position.count;

    positions.set(posArr.subarray(0, count * 3), offset3);
    normals.set(normArr.subarray(0, count * 3), offset3);
    uvs.set(uvArr.subarray(0, count * 2), offset2);

    offset3 += count * 3;
    offset2 += count * 2;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export function createGeoBucketStore() {
  return new Map();
}

export function pushGeoToBucket(buckets, matKey, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (!geo) return;
  if (rx !== 0 || ry !== 0 || rz !== 0) {
    const euler = new THREE.Euler(rx, ry, rz, 'XYZ');
    geo.applyQuaternion(new THREE.Quaternion().setFromEuler(euler));
  }
  if (x !== 0 || y !== 0 || z !== 0) {
    geo.translate(x, y, z);
  }
  let list = buckets.get(matKey);
  if (!list) {
    list = [];
    buckets.set(matKey, list);
  }
  list.push(geo);
}

export function flushGeoBuckets(parent, buckets, materialsMap) {
  for (const [matKey, geos] of buckets.entries()) {
    const mat = materialsMap[matKey];
    if (!mat || !geos || geos.length === 0) {
      geos?.forEach((g) => g?.dispose?.());
      continue;
    }
    const merged = mergeGeometryList(geos);
    if (merged) {
      parent.add(new THREE.Mesh(merged, mat));
    }
  }
  buckets.clear();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function buildRoundedSquareFaceWithHole(width, depth, radius, holeRadius, thickness) {
  const hx = width * 0.5;
  const hz = depth * 0.5;
  const r = Math.max(0.5, Math.min(radius, hx - 0.5, hz - 0.5));
  const shape = new THREE.Shape();

  shape.moveTo(-hx + r, -hz);
  shape.lineTo(hx - r, -hz);
  shape.quadraticCurveTo(hx, -hz, hx, -hz + r);
  shape.lineTo(hx, hz - r);
  shape.quadraticCurveTo(hx, hz, hx - r, hz);
  shape.lineTo(-hx + r, hz);
  shape.quadraticCurveTo(-hx, hz, -hx, hz - r);
  shape.lineTo(-hx, -hz + r);
  shape.quadraticCurveTo(-hx, -hz, -hx + r, -hz);

  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.min(holeRadius, hx - 1.5, hz - 1.5), 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildMountingEarGeometry(earW, earD, thickness, holeR, atFrontEdge) {
  const hw = earW * 0.5;
  const r = Math.min(hw, earD * 0.6);
  const shape = new THREE.Shape();

  if (atFrontEdge) {
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, -(earD - r));
    shape.absarc(0, -(earD - r), r, 0, Math.PI, true);
    shape.lineTo(-hw, 0);
  } else {
    shape.moveTo(-hw, 0);
    shape.lineTo(-hw, earD - r);
    shape.absarc(0, earD - r, r, Math.PI, 0, true);
    shape.lineTo(hw, 0);
    shape.lineTo(-hw, 0);
  }

  const holePath = new THREE.Path();
  const holeY = atFrontEdge ? -(earD - r) : earD - r;
  holePath.absarc(0, holeY, Math.min(holeR, r * 0.65), 0, Math.PI * 2, true);
  shape.holes.push(holePath);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  return { geo, holeZ: atFrontEdge ? earD - r : -(earD - r) };
}