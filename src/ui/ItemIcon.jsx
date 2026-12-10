import React from 'react';
import { ITEMS, CROPS } from '../game/data.js';

// Small inline SVG pixel icons so the HUD needs no image assets.
const TOOL_ICONS = {
  hoe: [['#7a5230', 7, 3, 2, 11], ['#9aa0a6', 3, 2, 6, 3]],
  can: [['#5b7a8a', 3, 6, 8, 7], ['#5b7a8a', 11, 7, 3, 2], ['#3f5a68', 5, 4, 4, 2]],
  sickle: [['#7a5230', 7, 9, 2, 6], ['#d0d6db', 4, 2, 8, 2], ['#d0d6db', 10, 4, 2, 4], ['#d0d6db', 3, 4, 2, 2]],
  axe: [['#7a5230', 7, 3, 2, 11], ['#b0b6bb', 3, 3, 5, 5]],
  pickaxe: [['#7a5230', 7, 4, 2, 10], ['#8a9096', 2, 3, 12, 2], ['#8a9096', 2, 5, 2, 2], ['#8a9096', 12, 5, 2, 2]],
  rod: [['#7a5230', 3, 13, 2, 2], ['#7a5230', 5, 10, 2, 3], ['#7a5230', 7, 7, 2, 3], ['#7a5230', 9, 4, 2, 3], ['#ddd', 11, 4, 1, 8]],
};
const MISC = {
  wood: [['#7a5230', 2, 6, 12, 4], ['#a07a4a', 2, 6, 3, 4]],
  stone: [['#7f8c8d', 3, 5, 10, 8], ['#95a5a6', 4, 5, 4, 3]],
  fiber: [['#6a8a2a', 4, 3, 1, 10], ['#6a8a2a', 7, 2, 1, 11], ['#6a8a2a', 10, 4, 1, 9]],
  parts: [['#5f666c', 3, 3, 10, 10], ['#2f3438', 6, 6, 4, 4]],
  fuel: [['#2c3e50', 4, 2, 8, 12], ['#c0392b', 4, 6, 8, 2]],
  milk: [['#ecf0f1', 5, 3, 6, 11], ['#bdc3c7', 6, 2, 4, 2]],
  egg: [['#f4f0e8', 5, 4, 6, 8]],
  mushroom: [['#eee4cc', 7, 8, 3, 6], ['#8a4a1a', 4, 4, 9, 5]],
  berries: [['#c0392b', 4, 7, 3, 3], ['#c0392b', 8, 6, 3, 3], ['#c0392b', 6, 10, 3, 3]],
  perch: [['#7a9a5a', 3, 6, 9, 4], ['#5a7a3a', 11, 5, 3, 6]],
  pike: [['#5a7a5a', 2, 7, 11, 3], ['#3a5a3a', 12, 6, 3, 5]],
  sterlet: [['#8a8a9a', 2, 7, 11, 3], ['#6a6a7a', 12, 6, 3, 5], ['#f1c40f', 4, 7, 1, 1]],
  shchi: [['#5a3a22', 3, 8, 10, 5], ['#9fd27a', 4, 7, 8, 2]],
  ukha: [['#5a3a22', 3, 8, 10, 5], ['#e6c07a', 4, 7, 8, 2]],
  kasha: [['#5a3a22', 3, 8, 10, 5], ['#d9b86c', 4, 7, 8, 2]],
  draniki: [['#c98a3a', 3, 6, 6, 4], ['#d9a04a', 7, 9, 6, 4]],
  scarecrow: [['#7a5230', 7, 4, 2, 10], ['#7a5230', 3, 6, 10, 2], ['#d4b04a', 6, 2, 4, 3]],
  hay: [['#d4b04a', 3, 5, 10, 8], ['#b8942e', 3, 8, 10, 1], ['#e8cc6a', 4, 4, 8, 1]],
};

export default function ItemIcon({ id, size = 26 }) {
  const def = ITEMS[id];
  let rects = TOOL_ICONS[id] || MISC[id];
  if (!rects && def?.kind === 'seed') { const c = CROPS[def.crop]; rects = [['#c9b27a', 4, 4, 8, 10], ['#8a6a44', 4, 4, 8, 2], [c.color, 6, 8, 4, 3]]; }
  if (!rects && def?.kind === 'crop') { const c = CROPS[id]; rects = [[c.leaf, 6, 2, 4, 4], [c.color, 4, 6, 8, 8]]; }
  rects = rects || [['#888', 4, 4, 8, 8]];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
      {rects.map(([fill, x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />)}
    </svg>
  );
}
