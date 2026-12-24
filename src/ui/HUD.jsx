import React from 'react';
import { ITEMS, SEASON_LABEL, DAYS_PER_SEASON, RATION_PER_DAY, MAX_STRIKES } from '../game/data.js';
import { ZONE_NAMES } from '../game/maps.js';
import ItemIcon from './ItemIcon.jsx';
import { unreadHistory, openDecisions } from '../game/history.js';

export const WEATHER = { clear: '☀ Clear', rain: '☂ Rain', overcast: '☁ Overcast', snow: '❄ Snow' };
const pad = n => String(n).padStart(2, '0');
export const clock = m => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.floor(m % 60))}`;

function Plaque({ className = '', children }) {
  return <div className={`plaque ${className}`}><i className="rivet tl" /><i className="rivet tr" /><i className="rivet bl" /><i className="rivet br" />{children}</div>;
}

// The current goal. Tapping it walks the chairman there (or opens the window it's about).
export function Goal({ ui }) {
  const goal = ui.sim?.goal;
  if (!goal) return null;
  const go = goal.at || goal.modal;
  return (
    <button className={`goal ${goal.guide ? 'guide' : ''}`} onClick={ui.travel} disabled={!go}>
      <span className="goal-text"><b>{goal.text}</b><span>{goal.hint}</span></span>
      {go && <span className="goal-go">{goal.modal ? 'Open' : 'Go'}</span>}
    </button>
  );
}

export function Belt({ ui, size }) {
  const { g } = ui, p = g.player;
  return (
    <div className="belt">
      {g.hotbar.map((s, i) => (
        <button key={i} className={`slot ${i === p.selected ? 'selected' : ''}`} onClick={() => { p.selected = i; ui.notify(true); }} title={s ? ITEMS[s.id].name : 'Empty'} aria-label={s ? ITEMS[s.id].name : `Empty slot ${i + 1}`}>
          <span className="slot-key">{(i + 1) % 10}</span>
          {s && <ItemIcon id={s.id} size={size} />}
          {s && s.qty > 1 && <span className="slot-qty">{s.qty}</span>}
        </button>
      ))}
    </div>
  );
}

export default function HUD({ ui }) {
  const { g } = ui;
  const p = g.player;
  const sel = g.hotbar[p.selected];
  const selDef = sel && ITEMS[sel.id];
  const energyPct = Math.round((p.energy / p.maxEnergy) * 100);
  const energyState = energyPct <= 15 ? 'critical' : energyPct <= 35 ? 'low' : 'ok';
  const unread = g.telegrams.filter(t => !t.read).length;
  const kz = g.kolkhoz;
  const foodDays = Math.floor(kz.granary / RATION_PER_DAY);
  const quotaPct = Math.min(100, Math.round((g.kolkhoz.delivered / g.kolkhoz.quota) * 100));

  return (
    <div className="hud">
      {/* top-left: calendar */}
      <Plaque className="hud-calendar">
        <div className="plaque-title">КАЛЕНДАРЬ · Calendar</div>
        <div className="cal-row"><span className="mono big">{clock(g.time.minute)}</span><span className="season">{SEASON_LABEL[g.time.season]}</span></div>
        <div className="cal-row small"><span>Day {g.time.day}/{DAYS_PER_SEASON} · {g.time.year}</span><span>{WEATHER[g.weather]}</span></div>
        <div className="cal-row small dim"><span>{ZONE_NAMES[p.zone]}</span></div>
        <div className="cal-row small dim"><span>Tomorrow</span><span>{WEATHER[g.forecast]}</span></div>
      </Plaque>
      <Goal ui={ui} />

      {/* top-center: utility strip */}
      <div className="hud-utility">
        <button className={`chip ${g.sprintToggle ? 'on' : ''}`} onClick={() => { g.sprintToggle = !g.sprintToggle; ui.notify(true); }} title="R or hold Shift">
          {g.sprintToggle ? '» Sprint' : '› Walk'}
        </button>
        <div className="chip-group" title="V cycles filters">
          {[['crisp', 'Crisp'], ['film', '1930s Film'], ['crt', 'CRT']].map(([id, label]) => (
            <button key={id} className={`chip ${g.visualFilter === id ? 'on' : ''}`} onClick={() => { g.visualFilter = id; ui.notify(true); }}>{label}</button>
          ))}
        </div>
        <button className="chip" onClick={ui.toggleMute}>{ui.muted ? '♪ Off' : '♪ On'}</button>
      </div>

      {/* top-right: economy, energy, quota */}
      <Plaque className="hud-economy">
        <div className="plaque-title">ГОСБАНК · Treasury</div>
        <div className="econ-row"><span>Rubles</span><span className="mono gold">{p.rubles.toLocaleString()} ₽</span></div>
        <div className="econ-row"><span>Trudodni</span><span className="mono">{p.trudodni.toFixed(1)}</span></div>
        <div className={`manometer ${energyState}`}>
          <div className="mano-label"><span>Boiler energy</span><span className="mono">{Math.round(p.energy)}/{p.maxEnergy}</span></div>
          <div className="mano-bar"><div className="mano-fill" style={{ width: `${energyPct}%` }} />{[25, 50, 75].map(t => <i key={t} style={{ left: `${t}%` }} />)}</div>
          {energyState !== 'ok' && <div className="mano-warn">{energyState === 'critical' ? 'Exhausted: eat (F) or sleep' : 'Energy low'}</div>}
        </div>
        <div className={`econ-row small ${kz.hungerDays ? 'hungry' : foodDays <= 3 ? 'warn' : ''}`} title={`The village eats ${RATION_PER_DAY} rations a night. Store food crops at the barn granary.`}>
          <span>Granary</span><span className="mono">{kz.hungerDays ? `HUNGRY · day ${kz.hungerDays}` : `${kz.granary} · ${foodDays}d food`}</span>
        </div>
        <div className="econ-row small" title="Failed plans on record. The third gets you removed.">
          <span>Failed plans</span><span className={`mono ${kz.strikes ? 'warn' : 'dim'}`}>{'■'.repeat(kz.strikes)}{'□'.repeat(MAX_STRIKES - kz.strikes)}</span>
        </div>
        <div className="econ-row small"><span>Watering can</span><span className="mono">{p.canWater}/{p.canMax}</span></div>
        {p.onTractor && <div className="econ-row small"><span>Tractor fuel</span><span className="mono">{Math.round(g.tractor.fuel)}% · wear {100 - g.tractor.condition}%</span></div>}
        <button className="quota-btn" onClick={() => ui.setModal({ name: 'gosplan', data: {} })}>
          <span>Gosplan quota</span>
          <span className="mono">{g.kolkhoz.delivered}/{g.kolkhoz.quota} poods</span>
          <span className="quota-bar"><span style={{ width: `${quotaPct}%` }} /></span>
          {unread > 0 && <span className="badge">{unread}</span>}
        </button>
      </Plaque>

      {/* bottom-center: tool belt */}
      <div className="hud-belt">
        {selDef && (
          <div className="belt-tooltip">
            <b>{selDef.name}</b>
            {sel.qty > 1 && <span> ×{sel.qty}</span>}
            <span className="dim"> · {selDef.kind}</span>
            {selDef.price != null && <span className="gold"> · {selDef.price} ₽</span>}
            {selDef.energy && <span className="green"> · +{selDef.energy} energy (F to eat)</span>}
            {selDef.speed && <span className="green"> · speed boost</span>}
            {selDef.desc && <span className="dim"> · {selDef.desc}</span>}
          </div>
        )}
        <Belt ui={ui} />
        <div className="quickbar">
          <button onClick={() => ui.setModal({ name: 'backpack', data: {} })}>[I] Backpack</button>
          <button onClick={() => ui.setModal({ name: 'gosplan', data: {} })}>[G] Gosplan</button>
          <button className="news-btn" onClick={() => ui.setModal({ name: 'newspaper', data: {} })}>[N] Newspaper{(unreadHistory(g) + openDecisions(g)) > 0 && <span className="badge">{openDecisions(g) ? '!' : unreadHistory(g)}</span>}</button>
          <button onClick={() => ui.setModal({ name: 'map', data: {} })}>[M] Map</button>
          <button onClick={() => ui.setModal({ name: 'handbook', data: {} })}>[H] Handbook</button>
        </div>
      </div>
    </div>
  );
}
