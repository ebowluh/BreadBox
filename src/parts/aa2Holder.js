import { buildAaHolderMesh } from './aaHolder.js';

export const meta = {
  type: 'aa2_holder',
  label: '2×AA Battery Holder (3V)',
  defaultName: '3V AA Battery Holder',
  defaultMount: 'base',
  dims: { w: 57.5, d: 32.5, h: 15.5, poweredOn: true },
};

export function build(ctx) {
  buildAaHolderMesh(2, ctx);
}