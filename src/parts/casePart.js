import { CASE_CATALOG, getCasePreset } from '../case/caseConfig.js';

export const CASE_PART_METAS = CASE_CATALOG.map((preset) => {
  const c = preset.config;
  const w = Number((c.innerWidth + c.wallThickness * 2).toFixed(1));
  const d = Number((c.innerDepth + c.wallThickness * 2).toFixed(1));
  const h = Number((c.baseInnerHeight + c.lidInnerHeight + c.wallThickness * 2).toFixed(1));
  return {
    type: `case_${preset.type}`,
    label: preset.name,
    defaultName: preset.name,
    defaultMount: 'world',
    category: 'Cases',
    desc: preset.description,
    specs: {
      Style: preset.badge,
      Inner: `${c.innerWidth.toFixed(0)} × ${c.innerDepth.toFixed(0)} mm`,
      Height: `${(c.baseInnerHeight + c.lidInnerHeight).toFixed(0)} mm`,
      Liner: c.linerThickness > 0 ? `${c.linerThickness}mm Boot` : 'None',
    },
    dims: {
      w,
      d,
      h,
      caseType: preset.type,
    },
  };
});

export function isCasePartType(type) {
  return type === 'case' || (typeof type === 'string' && type.startsWith('case_'));
}

export function getCaseTypeFromPartType(type) {
  if (!type || type === 'case') return 'evergreen58';
  const raw = type.startsWith('case_') ? type.slice(5) : type;
  return getCasePreset(raw).type;
}