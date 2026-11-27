import * as THREE from 'three';

export function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        if (m.bumpMap) m.bumpMap.dispose();
        if (m.emissiveMap) m.emissiveMap.dispose();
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