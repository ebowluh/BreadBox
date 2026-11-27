import { buildAaHolderMesh } from './aaHolder.js';

export const meta = {
  type: 'aa4_holder',
  label: '4×AA Battery Holder (5V)',
  defaultName: '5V AA Battery Holder',
  defaultMount: 'base',
  dims: { w: 57.5, d: 63.5, h: 15.5, poweredOn: true },
};

export function build(ctx) {
  buildAaHolderMesh(4, ctx);
}