import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PART_CATALOG } from '../parts/index.js';
import { PartInstance } from '../parts/PartInstance.js';
import { appState } from './state.js';

const thumbnailCache = new Map();
const priorityTypes = [];
let generationPromise = null;

export function getPartThumbnail(type) {
  return thumbnailCache.get(type) || null;
}

export function prioritizePartThumbnails(types = []) {
  for (let i = types.length - 1; i >= 0; i--) {
    const t = types[i];
    if (!t || thumbnailCache.has(t)) continue;
    const idx = priorityTypes.indexOf(t);
    if (idx !== -1) priorityTypes.splice(idx, 1);
    priorityTypes.unshift(t);
  }
}

function canvasToPngUrl(canvas) {
  if (typeof canvas.toBlob === 'function') {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL('image/png'));
        }
      }, 'image/png');
    });
  }
  return Promise.resolve(canvas.toDataURL('image/png'));
}

function yieldForUiFrame() {
  if (document.hidden) {
    return new Promise((resolve) => {
      const onVis = () => {
        if (!document.hidden) {
          document.removeEventListener('visibilitychange', onVis);
          resolve();
        }
      };
      document.addEventListener('visibilitychange', onVis);
    });
  }
  const isShopActive = appState.currentView === 'shop';
  if (isShopActive) {
    return new Promise((r) => requestAnimationFrame(() => r()));
  }
  // When prioritized Workbench Tray/Favorites thumbnails are pending, render them promptly
  if (priorityTypes.length > 0) {
    return new Promise((r) => setTimeout(r, 20));
  }
  // Otherwise back off smoothly while user works in 3D
  return new Promise((r) => setTimeout(r, 90));
}

function nextPendingCatalogItem(remainingQueue) {
  while (priorityTypes.length > 0) {
    const t = priorityTypes.shift();
    if (t && !thumbnailCache.has(t)) {
      const hit = PART_CATALOG.find((p) => p.type === t);
      if (hit) return hit;
    }
  }
  while (remainingQueue.length > 0) {
    const item = remainingQueue.shift();
    if (item && !thumbnailCache.has(item.type)) return item;
  }
  return null;
}

export async function generateAllPartThumbnails(onThumbnailReady = null) {
  if (generationPromise) return generationPromise;

  generationPromise = (async () => {
    const W = 256;
    const H = 180;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new RoomEnvironment();
    const envTex = pmrem.fromScene(env, 0.04).texture;
    scene.environment = envTex;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.95));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(140, 220, 160);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.6);
    fillLight.position.set(-160, 100, -140);
    scene.add(fillLight);

    const camera = new THREE.PerspectiveCamera(32, W / H, 0.5, 2000);
    const viewDir = new THREE.Vector3(0.72, 0.54, 0.82).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const camRight = new THREE.Vector3().crossVectors(worldUp, viewDir).normalize();
    const camUp = new THREE.Vector3().crossVectors(viewDir, camRight).normalize();

    const remainingQueue = [...PART_CATALOG];
    let item;
    while ((item = nextPendingCatalogItem(remainingQueue)) !== null) {
      if (appState.transformControls?.dragging || document.hidden) {
        await new Promise((r) => setTimeout(r, 140));
      }

      const part = new PartInstance({
        id: `thumb_${item.type}`,
        type: item.type,
        name: item.defaultName,
      });
      part.portsGroup.visible = false;

      scene.add(part.group);
      part.group.updateWorldMatrix(true, true);

      const box = new THREE.Box3().setFromObject(part.visualGroup);
      const center = new THREE.Vector3();
      box.getCenter(center);

      // Project bounding box corners onto camera basis so every part fills the frame cleanly
      const xs = [box.min.x - center.x, box.max.x - center.x];
      const ys = [box.min.y - center.y, box.max.y - center.y];
      const zs = [box.min.z - center.z, box.max.z - center.z];
      let halfW = 0;
      let halfH = 0;
      let halfD = 0;
      const corner = new THREE.Vector3();
      for (const x of xs) {
        for (const y of ys) {
          for (const z of zs) {
            corner.set(x, y, z);
            halfW = Math.max(halfW, Math.abs(corner.dot(camRight)));
            halfH = Math.max(halfH, Math.abs(corner.dot(camUp)));
            halfD = Math.max(halfD, Math.abs(corner.dot(viewDir)));
          }
        }
      }

      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
      const distV = Math.max(halfH, 3) / Math.tan(vFov / 2);
      const distH = Math.max(halfW, 3) / Math.tan(hFov / 2);
      const dist = Math.max(distV, distH) * 1.18 + halfD;

      camera.position.copy(center).addScaledVector(viewDir, dist);
      camera.lookAt(center);
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);
      const url = await canvasToPngUrl(renderer.domElement);
      thumbnailCache.set(item.type, url);

      scene.remove(part.group);
      part.dispose();

      if (onThumbnailReady) onThumbnailReady(item.type, url);

      await yieldForUiFrame();
    }

    envTex.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    return thumbnailCache;
  })();

  return generationPromise;
}