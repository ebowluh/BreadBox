import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { appState } from '../core/state.js';
import { getSettings } from '../core/settings.js';
import { PartInstance } from '../parts/PartInstance.js';
import { CableManager } from '../cables/cableManager.js';
import { isCasePartType } from '../parts/casePart.js';
import {
  createGridGroup,
  createDeskEnvironment,
  createLightingRig,
  applyLightingToRig,
  syncShadowsOnVisualRoots,
} from '../core/sceneSetup.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getPartTagStyle(part) {
  if (part.isCasePart) return { text: 'CASE', cls: 'tag-lavender' };
  if (part.mountTarget === 'lid') return { text: 'LID', cls: 'tag-peach' };
  if (part.type.startsWith('breadboard')) return { text: 'BASE', cls: 'tag-sand' };
  if (part.type === 'battery' || part.type.includes('holder')) return { text: 'BASE', cls: 'tag-rose' };
  return { text: (part.mountTarget || 'base').toUpperCase(), cls: 'tag-sage' };
}

export function initHome3DShowcase() {
  const canvasHost = document.getElementById('homePreviewCanvasHost');
  const previewLoader = document.getElementById('homePreviewLoader');
  const loaderTextEl = previewLoader?.querySelector('.showcase-loader-text');
  const loaderSpinnerEl = previewLoader?.querySelector('.showcase-spinner');
  const outlinerContainer = document.getElementById('homeShowcaseOutliner');
  const scChromeFile = document.getElementById('scChromeFile');
  const scChromeSpecs = document.getElementById('scChromeSpecs');
  const viewHome = document.getElementById('view-home');

  if (!canvasHost) {
    window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'preview' } }));
    return;
  }

  function computeEffectiveDpr(clientW) {
    const scale = Math.max(0.75, Math.min(2.5, Number(getSettings().renderScale) || 1.5));
    const rectW = canvasHost.getBoundingClientRect().width;
    const zoomScale = clientW > 0 && rectW > 0 ? Math.max(1, rectW / clientW) : 1;
    return Math.min(scale * zoomScale, 2.5);
  }

  const initSettings = getSettings();
  let lastColoredPins = Boolean(initSettings.coloredPins);
  const initW = canvasHost.clientWidth || 930;
  const initH = canvasHost.clientHeight || 450;
  const initDpr = computeEffectiveDpr(initW);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(initDpr);
  renderer.setSize(initW, initH);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = Boolean(initSettings.shadowsEnabled);
  renderer.shadowMap.type =
    initSettings.shadowQuality === 'standard' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  canvasHost.appendChild(renderer.domElement);

  const previewScene = new THREE.Scene();
  const voidBgColor = new THREE.Color(0x111110);
  const deskBgColor = new THREE.Color(0x171513);
  const deskFog = new THREE.FogExp2(0x171513, 0.00052);
  previewScene.background = voidBgColor;

  const pmrem = new THREE.PMREMGenerator(renderer);
  previewScene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  previewScene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.5, 3000);
  camera.position.set(0, 284, 340);

  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enablePan = false;
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.08;
  orbitControls.minPolarAngle = 0.14;
  orbitControls.maxPolarAngle = Math.PI * 0.48;
  orbitControls.minDistance = 120;
  orbitControls.maxDistance = 680;
  orbitControls.target.set(0, 104, 0);

  let needsRender = true;
  orbitControls.addEventListener('change', () => {
    needsRender = true;
  });

  const rig = createLightingRig(previewScene);
  const gridGroup = createGridGroup();
  previewScene.add(gridGroup);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let deskAssets = null;
  function ensureHomeDeskAssets() {
    if (deskAssets) return deskAssets;
    deskAssets = createDeskEnvironment(maxAniso);
    deskAssets.deskGroup.visible = false;
    previewScene.add(deskAssets.deskGroup);
    return deskAssets;
  }

  const freeMountGroup = new THREE.Group();
  previewScene.add(freeMountGroup);

  const previewCableManager = new CableManager(previewScene);
  const previewParts = [];
  const previewPartsById = new Map();
  let selectedPreviewPart = null;
  let loadedEnvSettings = {
    envMode: 'void',
    lightMode: 'full',
    lightIntensity: 1.0,
    lightSourceTilt: 24,
    lightSourceAzimuth: 38,
    gridVisible: true,
  };
  let hasLoadedHomeJson = false;
  let isLoadingHomeJson = false;

  const maskWidth0 = Math.max(1, Math.floor(initW * initDpr));
  const maskHeight0 = Math.max(1, Math.floor(initH * initDpr));

  const maskTarget = new THREE.WebGLRenderTarget(maskWidth0, maskHeight0, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    samples: 0,
  });

  const maskOverrideMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: true,
  });

  const outlineScene = new THREE.Scene();
  const outlineCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const outlineMat = new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: false,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      tMask: { value: maskTarget.texture },
      uTexelSize: { value: new THREE.Vector2(1 / maskWidth0, 1 / maskHeight0) },
      uOutlineColor: { value: new THREE.Color(0xfde047) },
      uThickness: { value: 2.0 * initDpr },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tMask;
      uniform vec2 uTexelSize;
      uniform vec3 uOutlineColor;
      uniform float uThickness;
      varying vec2 vUv;

      void main() {
        float center = texture2D(tMask, vUv).r;
        float outsideFactor = 1.0 - smoothstep(0.18, 0.88, center);
        if (outsideFactor <= 0.005) discard;

        const float PI2 = 6.28318530718;
        float ring1Sum = 0.0;
        float ring2Sum = 0.0;
        float ring3Sum = 0.0;
        float maxHit = 0.0;

        for (int i = 0; i < 12; i++) {
          float ang = float(i) * (PI2 / 12.0);
          vec2 dir = vec2(cos(ang), sin(ang));

          float s1 = texture2D(tMask, vUv + dir * (uThickness * 0.45) * uTexelSize).r;
          float s2 = texture2D(tMask, vUv + dir * (uThickness * 0.95) * uTexelSize).r;

          ring1Sum += s1;
          ring2Sum += s2;
          maxHit = max(maxHit, max(s1, s2 * 0.72));
        }

        float avgHit = (ring1Sum * 0.62 + ring2Sum * 0.38) / 12.0;
        float coverage = mix(smoothstep(0.02, 0.38, avgHit), maxHit, 0.42);
        float edgeAlpha = smoothstep(0.04, 0.68, coverage) * outsideFactor;
        if (edgeAlpha <= 0.005) discard;
        gl_FragColor = vec4(uOutlineColor, edgeAlpha);
      }
    `,
  });
  const outlineQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), outlineMat);
  outlineQuad.frustumCulled = false;
  outlineScene.add(outlineQuad);

  const prevClearColor = new THREE.Color();

  function renderSelectedOutlineMask(part) {
    if (!part || !part.visualGroup) return false;

    const restoreVis = [];
    const hideNode = (node) => {
      if (!node) return;
      restoreVis.push([node, node.visible]);
      node.visible = false;
    };

    let cur = part.visualGroup;
    while (cur && cur.parent) {
      const p = cur.parent;
      for (let i = 0; i < p.children.length; i++) {
        const sib = p.children[i];
        if (sib !== cur && sib.visible) {
          hideNode(sib);
        }
      }
      cur = p;
    }

    const visitMaskNodes = (node) => {
      if (
        part.isCasePart &&
        part.caseInstance &&
        (node === part.caseInstance.baseMountGroup || node === part.caseInstance.lidMountGroup)
      ) {
        if (node.visible) hideNode(node);
        return;
      }
      if ((node.isLineSegments || node.isLine || node.isPoints) && node.visible) {
        hideNode(node);
      }
      for (let i = 0; i < node.children.length; i++) {
        visitMaskNodes(node.children[i]);
      }
    };
    visitMaskNodes(part.visualGroup);

    const prevBg = previewScene.background;
    const prevFog = previewScene.fog;
    const prevOverride = previewScene.overrideMaterial;
    const prevTarget = renderer.getRenderTarget();
    renderer.getClearColor(prevClearColor);
    const prevClearAlpha = renderer.getClearAlpha();

    previewScene.background = null;
    previewScene.fog = null;
    previewScene.overrideMaterial = maskOverrideMat;

    renderer.setRenderTarget(maskTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(previewScene, camera);

    previewScene.overrideMaterial = prevOverride;
    previewScene.background = prevBg;
    previewScene.fog = prevFog;
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClearColor, prevClearAlpha);

    for (let i = restoreVis.length - 1; i >= 0; i--) {
      restoreVis[i][0].visible = restoreVis[i][1];
    }
    return true;
  }

  function drawPreviewFrame() {
    if (!getSettings().homePreviewEnabled) return;
    const hasOutline = selectedPreviewPart && renderSelectedOutlineMask(selectedPreviewPart);
    renderer.render(previewScene, camera);
    if (hasOutline) {
      const prevAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(outlineScene, outlineCamera);
      renderer.autoClear = prevAutoClear;
    }
  }

  const HIGHLIGHT_YELLOW = new THREE.Color(0xfde047);
  const HIGHLIGHT_EMISSIVE = new THREE.Color(0xfacc15);

  function clearYellowHighlight(part) {
    if (!part?._hlBackup) return;
    part._hlBackup.forEach(({ obj, origMaterial, clonedMaterials }) => {
      obj.material = origMaterial;
      clonedMaterials.forEach((m) => m.dispose());
    });
    part._hlBackup = null;
  }

  function applyYellowHighlight(part) {
    if (!part || part._hlBackup) return;
    const backup = [];

    const visit = (node) => {
      if (
        part.isCasePart &&
        part.caseInstance &&
        (node === part.caseInstance.baseMountGroup || node === part.caseInstance.lidMountGroup)
      ) {
        return;
      }
      if (node.isMesh && node.material && node !== part.selectionOutline) {
        const origMaterial = node.material;
        const isArr = Array.isArray(origMaterial);
        const srcList = isArr ? origMaterial : [origMaterial];
        const clonedList = srcList.map((srcMat) => {
          const m = srcMat.clone();
          if (m.color) m.color.lerp(HIGHLIGHT_YELLOW, 0.48);
          if ('emissive' in m && m.emissive) {
            m.emissive.copy(HIGHLIGHT_EMISSIVE);
            m.emissiveIntensity = m.transparent && m.opacity < 0.5 ? 0.72 : 0.46;
          }
          if (m.transparent && m.opacity < 0.45) {
            m.opacity = Math.min(0.55, m.opacity + 0.14);
          }
          m.needsUpdate = true;
          return m;
        });
        node.material = isArr ? clonedList : clonedList[0];
        backup.push({ obj: node, origMaterial, clonedMaterials: clonedList });
      }
      for (let i = 0; i < node.children.length; i++) {
        visit(node.children[i]);
      }
    };

    visit(part.visualGroup);
    part._hlBackup = backup;
  }

  function selectPreviewPart(part) {
    if (selectedPreviewPart) {
      clearYellowHighlight(selectedPreviewPart);
      selectedPreviewPart.setSelected(false);
    }
    selectedPreviewPart = part || null;
    if (selectedPreviewPart) {
      selectedPreviewPart.setSelected(false);
      applyYellowHighlight(selectedPreviewPart);
    }

    if (outlinerContainer) {
      outlinerContainer.querySelectorAll('.showcase-node').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.partId === part?.id);
      });
    }
    needsRender = true;
  }

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let downBtn = -1;

  function pickPreviewPartAtClientPos(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(freeMountGroup.children, true);

    let firstHitPart = null;
    let firstNonCasePart = null;

    for (let i = 0; i < hits.length; i++) {
      const obj = hits[i].object;
      if (!obj || obj.isLineSegments || obj.isLine || obj.isPoints) continue;
      if (obj.userData?.portId || obj.userData?.noIdleSphere) continue;
      if (obj.material && (obj.material.colorWrite === false || obj.material.opacity === 0)) continue;

      let cur = obj;
      let partId = null;
      while (cur && !partId) {
        if (cur.userData?.partId) partId = cur.userData.partId;
        cur = cur.parent;
      }
      if (!partId) continue;
      const part = previewPartsById.get(partId);
      if (!part) continue;

      if (!firstHitPart) firstHitPart = part;
      if (!part.isCasePart) {
        firstNonCasePart = part;
        break;
      }
    }

    if (firstHitPart && firstHitPart.isCasePart && firstNonCasePart) {
      const vm = firstHitPart.caseInstance?.config?.viewMode;
      if (vm === 'xray' || vm === 'wire' || vm === 'clear' || vm === 'clear-no-outline') {
        return firstNonCasePart;
      }
    }
    return firstHitPart;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
    downBtn = e.button;
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (downBtn !== 0 || e.button !== 0) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 5) return;
    selectPreviewPart(pickPreviewPartAtClientPos(e.clientX, e.clientY));
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0) {
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }
    renderer.domElement.style.cursor = pickPreviewPartAtClientPos(e.clientX, e.clientY) ? 'pointer' : 'grab';
  });

  function renderShowcaseOutliner() {
    if (!outlinerContainer) return;
    outlinerContainer.innerHTML = '';

    previewParts.forEach((p, idx) => {
      const tag = getPartTagStyle(p);
      const btn = document.createElement('button');
      btn.className = `showcase-node ${selectedPreviewPart === p ? 'active' : ''}`;
      btn.dataset.partId = p.id;
      btn.style.animationDelay = `${Math.min(idx, 10) * 24}ms`;
      btn.innerHTML = `
        <span class="showcase-node-name">${escapeHtml(p.name)}</span>
        <span class="showcase-node-tag ${tag.cls}">${tag.text}</span>
      `;
      btn.addEventListener('click', () => selectPreviewPart(p));
      outlinerContainer.appendChild(btn);
    });
  }

  function revealPreviewCanvas() {
    needsRender = true;
    requestAnimationFrame(() => {
      canvasHost.classList.remove('is-loading');
      previewLoader?.classList.add('is-hidden');
      window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'preview' } }));
    });
  }

  function applyHomePreviewDisabledOverlay(disabled) {
    if (!previewLoader) return;
    if (disabled) {
      canvasHost.classList.add('is-loading');
      previewLoader.classList.remove('is-hidden');
      if (loaderSpinnerEl) loaderSpinnerEl.style.display = 'none';
      if (loaderTextEl) loaderTextEl.textContent = '3D Showcase Preview disabled in Settings';
    } else {
      if (loaderSpinnerEl) loaderSpinnerEl.style.display = '';
      if (loaderTextEl) loaderTextEl.textContent = 'Loading 3D preview...';
      if (hasLoadedHomeJson) {
        canvasHost.classList.remove('is-loading');
        previewLoader.classList.add('is-hidden');
      }
    }
  }

  async function loadHomeJsonPreview() {
    if (hasLoadedHomeJson || isLoadingHomeJson) return;
    isLoadingHomeJson = true;
    try {
      const res = await fetch('./home.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const rawParts = Array.isArray(data.parts) ? data.parts : [];
      const casePartsData = rawParts.filter((p) => isCasePartType(p.type));
      const otherPartsData = rawParts.filter((p) => !isCasePartType(p.type));

      let activeCase = null;
      let casePartRef = null;

      const spawnPreviewPart = (pData) => {
        const part = new PartInstance({
          id: pData.id,
          type: pData.type,
          name: pData.name,
          mountTarget: pData.mountTarget || 'base',
          dims: pData.dims,
        });

        if (part.isCasePart) {
          freeMountGroup.add(part.group);
          activeCase = part.caseInstance;
          casePartRef = part;
        } else if (part.mountTarget === 'lid' && activeCase) {
          activeCase.lidMountGroup.add(part.group);
        } else if (part.mountTarget === 'base' && activeCase) {
          activeCase.baseMountGroup.add(part.group);
        } else {
          freeMountGroup.add(part.group);
        }

        if (Array.isArray(pData.position)) part.group.position.fromArray(pData.position);
        if (Array.isArray(pData.rotation)) part.group.rotation.set(...pData.rotation);

        part.setPortsHighlightMode('idle');
        previewParts.push(part);
        previewPartsById.set(part.id, part);
      };

      casePartsData.forEach(spawnPreviewPart);
      if (casePartsData.length === 0 && data.hasCase !== false && data.caseConfig) {
        const cType = `case_${data.caseConfig.caseType || 'evergreen58'}`;
        spawnPreviewPart({
          id: 'preview_case',
          type: cType,
          name: 'Enclosure',
          mountTarget: 'world',
          dims: { caseConfig: data.caseConfig },
          position: [0, 0, 0],
          rotation: [0, 0, 0],
        });
      }
      let sliceStart = performance.now();
      for (let i = 0; i < otherPartsData.length; i++) {
        spawnPreviewPart(otherPartsData[i]);
        if (i < otherPartsData.length - 1 && performance.now() - sliceStart > 9) {
          await new Promise((r) => requestAnimationFrame(r));
          sliceStart = performance.now();
        }
      }

      if (Array.isArray(data.cables)) {
        data.cables.forEach((cData) => previewCableManager.addCable(cData));
      }

      const ss = data.sceneSettings || {};
      loadedEnvSettings = {
        envMode: ss.envMode === 'desk' ? 'desk' : 'void',
        lightMode: ss.lightMode === 'source' ? 'source' : 'full',
        lightIntensity: ss.lightIntensity ?? 1.0,
        lightSourceTilt: ss.lightSourceTilt ?? 24,
        lightSourceAzimuth: ss.lightSourceAzimuth ?? 38,
        gridVisible: ss.gridVisible !== false,
      };

      const isDesk = loadedEnvSettings.envMode === 'desk';
      previewScene.background = isDesk ? deskBgColor : voidBgColor;
      previewScene.fog = isDesk ? deskFog : null;
      if (isDesk) {
        const dAssets = ensureHomeDeskAssets();
        dAssets.deskGroup.visible = true;
        gridGroup.visible = false;
        dAssets.matSurfaceMat.map = loadedEnvSettings.gridVisible ? dAssets.matGridTex : dAssets.matPlainTex;
        dAssets.matSurfaceMat.needsUpdate = true;
      } else {
        if (deskAssets) deskAssets.deskGroup.visible = false;
        gridGroup.visible = loadedEnvSettings.gridVisible;
      }

      applyLightingToRig(rig, previewScene, loadedEnvSettings);
      const shadowsEnabled = Boolean(getSettings().shadowsEnabled);
      rig.dirLight.castShadow = shadowsEnabled && loadedEnvSettings.lightMode !== 'source' && isDesk;
      rig.sourceLight.castShadow = shadowsEnabled;
      const needShadows = shadowsEnabled && (loadedEnvSettings.lightMode === 'source' || isDesk);
      syncShadowsOnVisualRoots(
        previewParts.map((p) => p.visualGroup),
        needShadows
      );

      previewScene.updateMatrixWorld(true);
      previewCableManager.updateAll(previewPartsById);

      let targetX = 0;
      let targetY = 104;
      let targetZ = 0;
      if (casePartRef) {
        const cfg = casePartRef.caseInstance?.config || {};
        const baseH = cfg.baseInnerHeight ?? 92.2;
        const lidD = cfg.innerDepth ?? 104.1;
        const lidOpenFactor = Math.sin(
          THREE.MathUtils.degToRad(Math.min(90, Math.max(0, cfg.lidAngleDeg ?? 95)))
        );
        targetX = casePartRef.group.position.x;
        targetZ = casePartRef.group.position.z;
        targetY = casePartRef.group.position.y + baseH * 0.55 + lidD * 0.3 * lidOpenFactor + 22;
      }
      orbitControls.target.set(targetX, targetY, targetZ);
      camera.position.set(targetX, targetY + 180, targetZ + 340);
      orbitControls.update();

      if (scChromeFile) scChromeFile.textContent = 'home.json';
      if (scChromeSpecs && activeCase) {
        const c = activeCase.config;
        const modeTxt =
          c.viewMode === 'xray'
            ? 'X-Ray Ghost'
            : c.viewMode === 'wire'
              ? 'Wireframe'
              : 'Clear Shell';
        const envTxt = isDesk ? 'Desk Mat' : 'Void Grid';
        scChromeSpecs.innerHTML = `
          <span>${Math.round(c.innerWidth)} × ${Math.round(c.innerDepth)} × ${Math.round(c.baseInnerHeight + c.lidInnerHeight)} mm</span>
          <span class="meta-sep">·</span>
          <span>Lid ${c.lidAngleDeg}°</span>
          <span class="meta-sep">·</span>
          <span>${modeTxt} · ${envTxt}</span>
        `;
      }

      hasLoadedHomeJson = true;
      renderShowcaseOutliner();
      if (casePartRef || previewParts[0]) {
        selectPreviewPart(casePartRef || previewParts[0]);
      }
      drawPreviewFrame();
      revealPreviewCanvas();
    } catch (err) {
      console.warn('Home preview could not load ./home.json:', err);
      if (scChromeSpecs) {
        scChromeSpecs.textContent = 'Place home.json in root for live preview';
      }
      revealPreviewCanvas();
    } finally {
      isLoadingHomeJson = false;
    }
  }

  let lastSizeW = initW;
  let lastSizeH = initH;
  let lastSizeDpr = initDpr;

  function resizeHomePreview(force = false) {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    if (w <= 0 || h <= 0) return;
    const dpr = computeEffectiveDpr(w);
    if (!force && w === lastSizeW && h === lastSizeH && Math.abs(dpr - lastSizeDpr) < 0.01) return;

    lastSizeW = w;
    lastSizeH = h;
    lastSizeDpr = dpr;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    const mw = Math.max(1, Math.floor(w * dpr));
    const mh = Math.max(1, Math.floor(h * dpr));
    maskTarget.setSize(mw, mh);
    outlineMat.uniforms.uTexelSize.value.set(1 / mw, 1 / mh);
    outlineMat.uniforms.uThickness.value = 2.0 * dpr;

    if (appState.currentView === 'home') {
      orbitControls.update();
      drawPreviewFrame();
      needsRender = false;
    } else {
      needsRender = true;
    }
  }

  function applyHomeShowcaseSettings() {
    const s = getSettings();
    const curColoredPins = Boolean(s.coloredPins);
    renderer.shadowMap.enabled = Boolean(s.shadowsEnabled);
    renderer.shadowMap.type = s.shadowQuality === 'standard' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate = true;

    applyHomePreviewDisabledOverlay(!s.homePreviewEnabled);
    if (s.homePreviewEnabled && !hasLoadedHomeJson && !isLoadingHomeJson) {
      lastColoredPins = curColoredPins;
      loadHomeJsonPreview();
    } else if (hasLoadedHomeJson && s.homePreviewEnabled) {
      if (curColoredPins !== lastColoredPins) {
        lastColoredPins = curColoredPins;
        const prevSel = selectedPreviewPart;
        if (prevSel) clearYellowHighlight(prevSel);
        previewParts.forEach((part) => {
          if (part.isCasePart) return;
          part.rebuildVisual();
          part.setPortsHighlightMode('idle');
        });
        if (prevSel) applyYellowHighlight(prevSel);
      }

      const isDesk = loadedEnvSettings.envMode === 'desk';
      rig.dirLight.castShadow = Boolean(s.shadowsEnabled) && loadedEnvSettings.lightMode !== 'source' && isDesk;
      rig.sourceLight.castShadow = Boolean(s.shadowsEnabled);
      const needShadows = Boolean(s.shadowsEnabled) && (loadedEnvSettings.lightMode === 'source' || isDesk);
      syncShadowsOnVisualRoots(
        previewParts.map((p) => p.visualGroup),
        needShadows
      );
      needsRender = true;
      resizeHomePreview(true);
    }
  }

  Object.assign(appState.actions, {
    applyHomeShowcaseSettings,
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeHomePreview(false));
    ro.observe(canvasHost);
  }
  window.addEventListener('resize', () => resizeHomePreview(false));

  if (viewHome && typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(() => {
      if (viewHome.classList.contains('active') || viewHome.classList.contains('is-swiping')) {
        needsRender = true;
      }
    });
    mo.observe(viewHome, { attributes: true, attributeFilter: ['class'] });
  }

  function renderHomeLoop() {
    requestAnimationFrame(renderHomeLoop);
    if (document.hidden || appState.currentView !== 'home') return;
    if (!getSettings().homePreviewEnabled) return;

    const rect = canvasHost.getBoundingClientRect();
    if (rect.bottom < -40 || rect.top > window.innerHeight + 40) return;

    const moved = orbitControls.update();
    if (!moved && !needsRender) return;
    needsRender = moved;

    drawPreviewFrame();
  }

  if (!initSettings.homePreviewEnabled) {
    applyHomePreviewDisabledOverlay(true);
    window.dispatchEvent(new CustomEvent('df:boot-step', { detail: { step: 'preview' } }));
  } else if (initSettings.skipIntro) {
    setTimeout(() => {
      loadHomeJsonPreview();
    }, 140);
  } else {
    loadHomeJsonPreview();
  }

  renderHomeLoop();
}