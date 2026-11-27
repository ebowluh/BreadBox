import { buildBreadboardMesh } from './breadboard.js';

export const meta = {
  type: 'breadboard170',
  label: '170-Tie Mini Breadboard',
  defaultName: 'Breadboard 170',
  defaultMount: 'base',
  dims: { w: 47.0, d: 35.0, h: 9.5 },
};

export function build(ctx) {
  buildBreadboardMesh('breadboard170', ctx);
}