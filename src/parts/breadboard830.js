import { buildBreadboardMesh } from './breadboard.js';

export const meta = {
  type: 'breadboard830',
  label: '830-Tie Full Breadboard',
  defaultName: 'Breadboard 830',
  defaultMount: 'base',
  dims: { w: 165.1, d: 54.6, h: 9.5 },
};

export function build(ctx) {
  buildBreadboardMesh('breadboard830', ctx);
}