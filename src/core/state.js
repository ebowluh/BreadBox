export const appState = {
  currentView: 'home',
  projectName: 'Untitled Cyberdeck',
  projectFilename: null,

  trayItems: [],

  container: null,
  renderer: null,
  scene: null,
  camera: null,
  orbitControls: null,
  transformControls: null,
  gridGroup: null,
  freeMountGroup: null,

  cyberCase: null,
  activeCasePart: null,
  cableManager: null,

  placedParts: [],
  partsById: new Map(),
  nextPartNum: 1,
  selectedPart: null,

  cablesDirty: false,
  draggingWaypointMesh: null,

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

  bbPlugDraft: null,
  bbWireDraft: null,
  activeWireColor: 'dupont_red',

  activePartCategory: 'All',
  partSearchQuery: '',
  activeRightTab: 'inspector-selection',

  actions: {},
};