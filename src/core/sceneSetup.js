import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { appState } from './state.js';

export function resizeViewport() {
  const { container, camera, renderer } = appState;
  if (!container || !camera || !renderer) return;
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (w <= 0 || h <= 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

export function initSceneSetup() {
  const container = document.getElementById('viewport');
  const initW = container.clientWidth || window.innerWidth || 1280;
  const initH = container.clientHeight || window.innerHeight || 720;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(initW, initH);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101216);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.5, 3000);
  camera.position.set(220, 210, 260);

  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.07;
  orbitControls.target.set(0, 50, 0);

  const transformControls = new TransformControls(camera, renderer.domElement);
  transformControls.setSize(0.75);
  transformControls.setSpace('local');
  transformControls.setTranslationSnap(1);
  transformControls.setRotationSnap(THREE.MathUtils.degToRad(15));
  scene.add(transformControls.getHelper());

  const freeMountGroup = new THREE.Group();
  scene.add(freeMountGroup);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.85));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
  dirLight.position.set(160, 300, 200);
  scene.add(dirLight);
  const rimLight = new THREE.DirectionalLight(0xbcd4e6, 0.55);
  rimLight.position.set(-200, 120, -180);
  scene.add(rimLight);

  const gridGroup = new THREE.Group();
  const grid10mm = new THREE.GridHelper(500, 50, 0x323744, 0x1e212a);
  const grid100mm = new THREE.GridHelper(500, 5, 0x484f60, 0x323744);
  grid100mm.position.y = 0.05;
  gridGroup.add(grid10mm, grid100mm);
  scene.add(gridGroup);

  window.addEventListener('resize', resizeViewport);

  appState.container = container;
  appState.renderer = renderer;
  appState.scene = scene;
  appState.camera = camera;
  appState.orbitControls = orbitControls;
  appState.transformControls = transformControls;
  appState.gridGroup = gridGroup;
  appState.freeMountGroup = freeMountGroup;
  appState.actions.resizeViewport = resizeViewport;
}