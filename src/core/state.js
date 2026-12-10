// src/core/state.js
export const appState = {
  currentView: 'home',
  projectName: 'Untitled Cyberdeck',
  projectFilename: null,
  settings: null,

  trayItems: [],
  favoriteParts: [],
  pinnedOptions: [],

  container: null,
  renderer: null,
  scene: null,
  camera: null,
  orbitControls: null,
  transformControls: null,
  gridGroup: null,
  freeMountGroup: null,

  cameraMode: 'orbit',
  flySpeed: 220,
  envMode: 'void',
  lightMode: 'full',
  lightIntensity: 1.0,
  lightSourceTilt: 24,
  lightSourceAzimuth: 38,
  gridVisible: true,

  cyberCase: null,
  activeCasePart: null,
  cableManager: null,

  placedParts: [],
  partsById: new Map(),
  nextPartNum: 1,
  selectedPart: null,
  selectedParts: [],

  cablesDirty: false,
  renderDirty: true,
  draggingWaypointMesh: null,
  rightSplitRatio: 0.5,

  // Live DC Circuit & Fiber-Optic X-Ray Flow Simulation
  simPowerEnabled: true,
  simXrayEnabled: true,
  simFlowMode: 'conventional', // 'conventional' (+ -> -) | 'electron' (- -> +)
  simProtectedMode: false, // Bench PSU current-limit protection (prevents permanent fry)
  simDirty: true,
  simResult: null,

  clipboardPartData: null,
  pasteCount: 0,

  MAX_HISTORY: 100,
  undoStack: [],
  redoStack: [],

  popupSource: null,
  pendingCableDraft: null,
  pendingPlugDraft: null,
  cableGizmoTarget: 'waypoint',

  holeMode: false,
  holeDrag: null,
  measureMode: false,

  bbPlugDraft: null,
  bbWireDraft: null,
  activeWireColor: 'dupont_red',

  activePartCategory: 'All',
  partSearchQuery: '',
  activeLeftTab: 'left-tab-tray',
  activeRightTab: 'inspector-selection',

  actions: {},
};