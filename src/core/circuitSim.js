// src/core/circuitSim.js
export { parseResistorOhms } from './sim/circuitModels.js';
export { solveCircuitNow } from './sim/circuitSolver.js';
export {
  wattsToFlowColor,
  voltsToFlowSpeed,
  createFlowCoreShaderMaterial,
  configureXrayFlowMesh,
  applyFlowStateToShader,
  resetFriedParts,
  updateCircuitSimulation,
} from './sim/circuitVisuals.js';