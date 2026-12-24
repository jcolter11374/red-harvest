import React, { useEffect, useRef } from 'react';
import { ZONES } from '../game/maps.js';
import { NPCS } from '../game/data.js';

// The five outdoor zones laid out as they connect: the village east of the fields,
// the MTS east of the village, the forest and river south of the fields, the steppe
// south of the village.
const LAYOUT = { farm: [0, 0], village: [40, 0], mts: [80, 2], forest: [0, 26], steppe: [40, 26] };
const MAP_W = 114, MAP_H = 52;
const GRASS = { spring: '#5f8f3a', summer: '#4f7f2e', autumn: '#8a7a3a', winter: '#d8dde2' };
const TILE_COL = { m: '#9a9a4a', d: '#4a3526', p: '#a08a62', w: '#2a6a9a', b: '#8a6a44', s: '#cbb68a', x: '#6b4a2b', r: '#5a5550' };
const BUILDING_COL = { isba: '#7a4a2a', barn: '#8b251a', selpo: '#9a7a3a', selsoviet: '#a8423a', workshop: '#5a5a62', readinghut: '#5a6a7a' };

// Where is the player on the outdoor map? Indoors counts as the building's front door.
function locate(zoneId, x, y) {
  if (LAYOUT[zoneId]) return { zone: zoneId, x, y };
  for (const z of Object.keys(LAYOUT)) {
    const b = ZONES[z].objects.find(o => o.type === 'building' && o.to === zoneId);
    if (b) return { zone: z, x: b.doorX + 0.5, y: b.y + b.h - 0.5, inside: b.label };
  }
  return null;
}

export default function MapCanvas({ g, sim }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    let raf;
    const draw = (now) => {
      const dpr = window.devicePixelRatio || 1;
      const cssW = el.clientWidth, s = cssW / MAP_W, cssH = MAP_H * s;
      el.style.height = `${cssH}px`;
      if (el.width !== Math.round(cssW * dpr)) { el.width = Math.round(cssW * dpr); el.height = Math.round(cssH * dpr); }
      const c = el.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cssW, cssH);
      const season = g.time.season;
      const tilePx = (zx, zy, x, y, w, h, col) => { c.fillStyle = col; c.fillRect((zx + x) * s, (zy + y) * s, w * s + 0.5, h * s + 0.5); };

      // ground
      for (const [id, [zx, zy]] of Object.entries(LAYOUT)) {
        const z = ZONES[id];
        tilePx(zx, zy, 0, 0, z.w, z.h, GRASS[season]);
        z.tiles.forEach((row, y) => row.forEach((code, x) => {
          let col = TILE_COL[code];
          if (code === 'w' && season === 'winter') col = '#b8d4e8';
          if (id === 'farm' && code === 'd' && g.soil[`${x},${y}`]) col = g.soil[`${x},${y}`].crop ? '#3f6a26' : '#2a1d14';
          if (col) tilePx(zx, zy, x, y, 1, 1, col);
        }));
        for (const o of z.objects) {
          if (o.type === 'tree') {
            if (id === 'forest' && g.chopped[`forest:${o.x},${o.y}`] === g.dayIndex) continue;
            c.fillStyle = o.kind === 'pine' ? '#1f4a2a' : season === 'autumn' ? '#c8782a' : '#2f6a32';
            c.beginPath(); c.arc((zx + o.x + 0.5) * s, (zy + o.y + 0.5) * s, s * 0.6, 0, 7); c.fill();
          } else if (o.type === 'building' || o.type === 'house') {
            tilePx(zx, zy, o.x, o.y, o.w, o.h, BUILDING_COL[o.style] || '#7a4a2a');
            c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect((zx + o.x) * s, (zy + o.y + o.h) * s - 2, o.w * s, 2);
          } else if (o.interact || o.type === 'tractorshed' || o.type === 'barrels') {
            tilePx(zx, zy, o.x, o.y, o.w || 1, o.h || 1, o.type === 'wagon' ? '#c0392b' : o.type === 'well' ? '#5dade2' : '#d4af37');
          }
        }
      }
      // zone borders
      c.strokeStyle = 'rgba(12,10,9,0.9)'; c.lineWidth = 2;
      for (const [id, [zx, zy]] of Object.entries(LAYOUT)) c.strokeRect(zx * s, zy * s, ZONES[id].w * s, ZONES[id].h * s);

      // labels
      const label = (text, x, y, size, col, bold = true) => {
        c.font = `${bold ? 700 : 400} ${size}px "JetBrains Mono", ui-monospace, monospace`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 3; c.strokeStyle = 'rgba(12,10,9,0.85)'; c.lineJoin = 'round';
        c.strokeText(text, x, y); c.fillStyle = col; c.fillText(text, x, y);
      };
      const fs = Math.max(9, Math.min(12, s * 2));
      for (const [id, [zx, zy]] of Object.entries(LAYOUT)) {
        const z = ZONES[id];
        for (const o of z.objects) {
          // buildings are labelled on their roofs; yard props underneath
          if (o.type === 'building') {
            const short = { "Chairman's Isba": 'Isba', 'Selpo Cooperative': 'Selpo', 'Collective Barn': 'Barn', 'Selsoviet Hall': 'Selsoviet', 'MTS Workshop': 'Workshop', 'Reading Hut': 'Reading hut' }[o.label] || o.label;
            label(short, (zx + o.x + o.w / 2) * s, (zy + o.y + o.h / 2 - 0.3) * s, fs - 1, '#f1e4c0', false);
          } else if (o.type === 'wagon' || o.type === 'tractorshed' || o.type === 'kurgan') {
            const short = o.type === 'wagon' ? 'State wagon' : o.type === 'kurgan' ? 'Kurgan' : 'Tractor bay';
            label(short, (zx + o.x + o.w / 2) * s, (zy + o.y + o.h + 0.9) * s, fs - 1, '#f1e4c0', false);
          }
        }
        const title = s < 4 ? { farm: 'Fields', village: 'Krasnopolye', mts: 'MTS', forest: 'Forest', steppe: 'Steppe' }[id] : z.label; // narrow phones
        label(title.toUpperCase(), (zx + z.w / 2) * s, (zy + 1.6) * s, fs + 1, '#f1c40f');
      }
      label('Pier', (LAYOUT.forest[0] + 19) * s, (LAYOUT.forest[1] + 22.5) * s, fs - 1, '#f1e4c0', false);

      // villagers
      for (const [id, n] of Object.entries(NPCS)) {
        const a = sim?.actors[id];
        const at = locate(a?.zone || n.zone, a ? a.x : n.x, a ? a.y - 0.4 : n.y);
        if (!at) continue;
        if (at.inside) { at.x += 1.4; at.y += 0.6; } // indoors: stand them beside the door, clear of the player marker
        const [zx, zy] = LAYOUT[at.zone];
        const x = (zx + at.x) * s, y = (zy + at.y) * s;
        c.fillStyle = n.shirt; c.strokeStyle = '#141210'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y, Math.max(3, s * 0.7), 0, 7); c.fill(); c.stroke();
        label(n.short, x + (at.inside ? Math.max(14, s * 3) : 0), at.inside ? y : y - Math.max(8, s * 1.6), fs - 1, '#f1e4c0');
      }

      // the chairman, pulsing
      const me = locate(g.player.zone, g.player.x, g.player.y - 0.4);
      if (me) {
        const [zx, zy] = LAYOUT[me.zone];
        const x = (zx + me.x) * s, y = (zy + me.y) * s;
        const pulse = (now / 600) % 1;
        c.strokeStyle = `rgba(241,196,15,${1 - pulse})`; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, 5 + pulse * 12, 0, 7); c.stroke();
        c.fillStyle = '#f1c40f'; c.strokeStyle = '#8b251a'; c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, Math.max(4, s * 0.85), 0, 7); c.fill(); c.stroke();
        label('You', x, y + Math.max(11, s * 2), fs, '#f1c40f');
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [g, sim]);
  return <canvas ref={ref} className="map-canvas" />;
}
