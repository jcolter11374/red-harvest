import React from 'react';
import { ITEMS, DAYS_PER_SEASON } from '../game/data.js';
import { unreadHistory, openDecisions } from '../game/history.js';
import { Belt, Goal, WEATHER, clock } from './HUD.jsx';

// The display for phones and small windows: one status bar, the goal under it, and the belt.
// Everything else lives in the menu.
export default function CompactHUD({ ui }) {
  const { g } = ui, p = g.player, kz = g.kolkhoz;
  const energy = Math.round((p.energy / p.maxEnergy) * 100);
  const quota = Math.min(100, Math.round((kz.delivered / kz.quota) * 100));
  const news = openDecisions(g) ? '!' : unreadHistory(g) + g.telegrams.filter(t => !t.read).length;
  const sel = g.hotbar[p.selected], def = sel && ITEMS[sel.id];
  const season = g.time.season[0].toUpperCase() + g.time.season.slice(1);
  return (
    <div className="chud">
      <div className="status">
        <div className="st-time"><b>{clock(g.time.minute)}</b><span>{season} {g.time.day}/{DAYS_PER_SEASON} {WEATHER[g.weather][0]}</span></div>
        <div className={`st-meter ${energy <= 15 ? 'critical' : energy <= 35 ? 'low' : ''}`}><span>Energy</span><i><em style={{ width: `${energy}%` }} /></i><b>{Math.round(p.energy)}</b></div>
        <button className="st-meter plan" onClick={() => ui.setModal({ name: 'gosplan', data: {} })}><span>Plan</span><i><em style={{ width: `${quota}%` }} /></i><b>{kz.delivered}/{kz.quota}</b></button>
        <div className="st-money">{p.rubles.toLocaleString()} ₽</div>
        <button className="st-menu" aria-label="Menu" onClick={() => ui.setModal({ name: 'menu', data: {} })}><i /><i /><i />{news ? <span className="badge">{news}</span> : null}</button>
      </div>
      <Goal ui={ui} />
      <div className="chud-belt">
        <div className="belt-name">{def ? <><b>{def.name}</b>{sel.qty > 1 ? ` ×${sel.qty}` : ''}{sel.id === 'can' ? ` ${p.canWater}/${p.canMax}` : ''}{def.energy ? ` · +${def.energy} energy` : ''}</> : 'Empty slot'}</div>
        <Belt ui={ui} size={24} />
      </div>
    </div>
  );
}
