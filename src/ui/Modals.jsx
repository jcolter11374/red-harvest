import React, { useEffect, useRef, useState } from 'react';
import { ITEMS, NPCS, NPC_TOPICS, RECIPES, RESOLUTIONS, SHOP_STOCK, CROPS, SEASON_LABEL } from '../game/data.js';
import { ZONES } from '../game/maps.js';
import * as A from '../game/actions.js';
import { drawCharacter } from '../engine/sprites.js';
import { askVillager, fetchDispatch } from '../api.js';
import ItemIcon from './ItemIcon.jsx';

function Frame({ title, sub, onClose, children, wide }) {
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal plaque ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <i className="rivet tl" /><i className="rivet tr" /><i className="rivet bl" /><i className="rivet br" />
        <header><div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div><button className="close" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

function allItems(g) {
  const m = new Map();
  for (const s of [...g.hotbar, ...g.backpack]) if (s) m.set(s.id, (m.get(s.id) || 0) + s.qty);
  return [...m.entries()];
}

function Portrait({ npcId }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 24, 30);
    const n = NPCS[npcId];
    drawCharacter(c, 12, 29, { ...n, facing: 'down', moving: false, phase: 0, beard: npcId === 'pyotr' || npcId === 'vasily' });
  }, [npcId]);
  return <canvas ref={ref} width={24} height={30} className="portrait" />;
}

// ---------------- dialogue (Claude-powered) ----------------
function Dialogue({ ui, npcId, close }) {
  const { g } = ui;
  const n = NPCS[npcId];
  const [lines, setLines] = useState([{ who: npcId, text: n.greeting }]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState(null);
  const endRef = useRef(null);
  useEffect(() => { A.talk(g, npcId); ui.notify(true); }, []); // eslint-disable-line
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines, busy]);
  const say = (who, text) => setLines(ls => [...ls, { who, text }]);
  const ask = async (question) => {
    if (!question.trim() || busy) return;
    say('you', question); setQ(''); setBusy(true);
    const history = lines.slice(-8).map(l => ({ role: l.who === 'you' ? 'user' : 'assistant', text: l.text }));
    const res = await askVillager(g, npcId, question, history);
    setBusy(false); setSource(res.source);
    say(npcId, res.text);
  };
  const sel = A.selectedItem(g);
  const giveLabel = sel && ITEMS[sel.id].kind !== 'tool' ? `Give ${ITEMS[sel.id].name}` : 'Give (select an item)';
  const fr = g.npcs[npcId].friendship;
  return (
    <Frame title={n.name} sub={`${n.title} · Friendship ${'♥'.repeat(Math.floor(fr))}${'♡'.repeat(10 - Math.floor(fr))}`} onClose={close} wide>
      <div className="dialogue">
        <Portrait npcId={npcId} />
        <div className="dlg-log">
          {lines.map((l, i) => <p key={i} className={l.who === 'you' ? 'you' : 'npc'}><b>{l.who === 'you' ? 'Chairman' : n.short}:</b> {l.text}</p>)}
          {busy && <p className="npc dim">{n.short} is thinking…</p>}
          <div ref={endRef} />
        </div>
      </div>
      <div className="dlg-topics">
        {NPC_TOPICS[npcId].map(([topic, answer]) => <button key={topic} onClick={() => { say('you', topic); say(npcId, answer); }}>{topic}</button>)}
        <button onClick={() => { const r = A.gift(g, npcId, sel?.id); ui.feedback(r); if (r.ok) say(npcId, NPCS[npcId].likes.includes(sel?.id) ? 'Oh! You remembered. Thank you, truly.' : 'Spasibo, Chairman.'); }}>{giveLabel}</button>
      </div>
      <form className="dlg-ask" onSubmit={e => { e.preventDefault(); ask(q); }}>
        <input value={q} onChange={e => setQ(e.target.value)} maxLength={300} placeholder={`Ask ${n.short} anything…`} autoFocus />
        <button disabled={busy || !q.trim()}>Ask</button>
      </form>
      {source && <div className="tiny dim">{source === 'claude' ? 'Voiced by Claude' : 'Offline reply (no API key or server unreachable)'}</div>}
    </Frame>
  );
}

// ---------------- shop ----------------
function Shop({ ui, close }) {
  const { g } = ui;
  const [tab, setTab] = useState('buy');
  const sellable = allItems(g).filter(([id]) => ITEMS[id].kind !== 'tool' && ITEMS[id].price);
  return (
    <Frame title="Selpo Cooperative · СЕЛЬПО" sub={`Treasury ${g.player.rubles} ₽ · Seeds marked ✓ grow in ${g.time.season}`} onClose={close} wide>
      <div className="tabs"><button className={tab === 'buy' ? 'on' : ''} onClick={() => setTab('buy')}>Buy</button><button className={tab === 'sell' ? 'on' : ''} onClick={() => setTab('sell')}>Sell</button></div>
      <div className="grid-list">
        {tab === 'buy' && SHOP_STOCK.map(id => {
          const it = ITEMS[id]; const inSeason = it.crop ? CROPS[it.crop].seasons.includes(g.time.season) : true;
          return (
            <div key={id} className={`row ${inSeason ? '' : 'dim'}`}>
              <ItemIcon id={id} /><span className="grow">{it.name}{it.crop && inSeason ? ' ✓' : ''}{it.crop && <span className="tiny dim"> · {CROPS[it.crop].days} days · {CROPS[it.crop].seasons.join('/')}</span>}</span>
              <span className="mono gold">{it.price} ₽</span>
              <button onClick={() => ui.feedback(A.buy(g, id, 1))}>×1</button>
              <button onClick={() => ui.feedback(A.buy(g, id, 5))}>×5</button>
            </div>
          );
        })}
        {tab === 'sell' && (sellable.length ? sellable.map(([id, qty]) => (
          <div key={id} className="row">
            <ItemIcon id={id} /><span className="grow">{ITEMS[id].name} <span className="dim">×{qty}</span></span>
            <span className="mono gold">{Math.floor(ITEMS[id].price * 0.8)} ₽</span>
            <button onClick={() => ui.feedback(A.sell(g, id, 1))}>Sell 1</button>
            <button onClick={() => ui.feedback(A.sell(g, id, qty))}>All</button>
          </div>
        )) : <p className="dim">Nothing to sell yet.</p>)}
      </div>
    </Frame>
  );
}

// ---------------- crafting (stove + workbench) ----------------
function Crafting({ ui, station, close }) {
  const { g } = ui;
  return (
    <Frame title={station === 'stove' ? 'Russian Stove · Печь' : 'MTS Workbench · Верстак'} sub={station === 'stove' ? 'Hearty food restores energy' : 'Gear and tractor parts'} onClose={close}>
      <div className="grid-list">
        {RECIPES[station].map(r => {
          const can = Object.entries(r.needs).every(([id, n]) => A.countItem(g, id) >= n);
          return (
            <div key={r.id} className={`row ${can ? '' : 'dim'}`}>
              <ItemIcon id={r.makes} />
              <span className="grow"><b>{ITEMS[r.makes].name}</b>{ITEMS[r.makes].energy && <span className="green"> +{ITEMS[r.makes].energy}⚡</span>}<br />
                <span className="tiny">{Object.entries(r.needs).map(([id, n]) => `${ITEMS[id].name} ${A.countItem(g, id)}/${n}`).join(' · ')}</span></span>
              <button disabled={!can} onClick={() => ui.feedback(A.craft(g, station, r.id))}>{station === 'stove' ? 'Cook' : 'Craft'}</button>
            </div>
          );
        })}
      </div>
    </Frame>
  );
}

// ---------------- assembly ----------------
function Assembly({ ui, close }) {
  const { g } = ui;
  return (
    <Frame title="Village Assembly · Сход" sub={`Solidarity ${Math.round(g.kolkhoz.solidarity)} · Treasury ${g.player.rubles} ₽`} onClose={close} wide>
      <div className="grid-list">
        {RESOLUTIONS.map(r => {
          const passed = g.kolkhoz.resolutions.includes(r.id);
          return (
            <div key={r.id} className={`row ${passed ? 'passed' : ''}`}>
              <span className="grow"><b>{r.name}</b><br /><span className="tiny">{r.effect}</span></span>
              <span className="mono tiny">{r.cost.rubles} ₽ · {r.cost.solidarity} ✊</span>
              <button disabled={passed} onClick={() => ui.feedback(A.passResolution(g, r.id))}>{passed ? 'Passed' : 'Propose'}</button>
            </div>
          );
        })}
      </div>
      <p className="tiny dim">Solidarity grows when you talk with villagers, give gifts, feed the herd, repair the tractor and fulfil the Plan.</p>
    </Frame>
  );
}

// ---------------- deliver ----------------
function Deliver({ ui, close }) {
  const { g } = ui;
  const crops = allItems(g).filter(([id]) => ITEMS[id].kind === 'crop');
  return (
    <Frame title="State Delivery Wagon · Госпоставки" sub={`Quota ${g.kolkhoz.delivered}/${g.kolkhoz.quota} poods · Day ${g.time.day}/14`} onClose={close}>
      {crops.length ? <div className="grid-list">{crops.map(([id, qty]) => (
        <div key={id} className="row"><ItemIcon id={id} /><span className="grow">{ITEMS[id].name} <span className="dim">×{qty}</span></span>
          <button onClick={() => ui.feedback(A.deliver(g, id, 1))}>Deliver 1</button>
          <button onClick={() => ui.feedback(A.deliver(g, id, qty))}>Deliver all</button></div>
      ))}</div> : <p className="dim">Harvest crops first. Each crop delivered is one pood toward the Plan, plus a workday credit.</p>}
    </Frame>
  );
}

// ---------------- gosplan telegraph (Claude-powered) ----------------
function Gosplan({ ui, close }) {
  const { g } = ui;
  const [busy, setBusy] = useState(false);
  useEffect(() => { g.telegrams.forEach(t => { t.read = true; }); ui.notify(true); }, []); // eslint-disable-line
  const canFetch = g.lastTelegramDay !== g.dayIndex;
  const receive = async () => {
    setBusy(true); ui.sfx('telegraph');
    const res = await fetchDispatch(g);
    g.telegrams.unshift({ id: `t${Date.now()}`, day: `${g.time.season} ${g.time.day}`, text: res.text, read: true, source: res.source });
    g.telegrams = g.telegrams.slice(0, 20);
    g.lastTelegramDay = g.dayIndex;
    setBusy(false); ui.notify(true);
  };
  const pct = Math.min(100, Math.round((g.kolkhoz.delivered / g.kolkhoz.quota) * 100));
  return (
    <Frame title="Gosplan Telegraph · Госплан" sub={`${SEASON_LABEL[g.time.season]} plan: ${g.kolkhoz.delivered}/${g.kolkhoz.quota} poods · ${14 - g.time.day} days left`} onClose={close} wide>
      <div className="quota-big"><span style={{ width: `${pct}%` }} /></div>
      <div className="row"><span className="grow tiny">Deliver harvested crops to the red State Wagon on the farm's rail siding.</span>
        <button disabled={!canFetch || busy} onClick={receive}>{busy ? 'Receiving…' : canFetch ? 'Receive today\'s dispatch' : 'Next dispatch tomorrow'}</button></div>
      <div className="telegrams">
        {g.telegrams.map(t => <div key={t.id} className="telegram"><div className="tiny dim">{t.day}{t.source === 'claude' ? ' · via Claude' : t.source === 'offline' ? ' · local archive' : ''}</div><div className="mono">{t.text}</div></div>)}
      </div>
    </Frame>
  );
}

// ---------------- backpack ----------------
function Backpack({ ui, close }) {
  const { g } = ui;
  const items = allItems(g);
  const toHotbar = id => {
    const i = g.backpack.findIndex(s => s.id === id);
    if (i < 0) return;
    const slot = g.player.selected;
    const prev = g.hotbar[slot];
    g.hotbar[slot] = g.backpack[i];
    g.backpack.splice(i, 1);
    if (prev) g.backpack.push(prev);
    ui.notify(true);
  };
  return (
    <Frame title="Backpack · Рюкзак" sub={`Selected belt slot: ${(g.player.selected + 1) % 10}`} onClose={close} wide>
      <div className="grid-list">
        {items.map(([id, qty]) => {
          const inBelt = g.hotbar.some(s => s && s.id === id);
          return (
            <div key={id} className="row"><ItemIcon id={id} /><span className="grow">{ITEMS[id].name} <span className="dim">×{qty} · {ITEMS[id].kind}</span></span>
              {ITEMS[id].energy && <button onClick={() => ui.feedback(A.eat(g, id))}>Eat</button>}
              {!inBelt && <button onClick={() => toHotbar(id)}>To belt slot</button>}
            </div>
          );
        })}
      </div>
      <p className="tiny dim">Tip: select a belt slot (1-0) first, then “To belt slot” swaps that item in.</p>
    </Frame>
  );
}

function Sleep({ ui, close }) {
  return (
    <Frame title="Sleep until 06:00?" sub="Crops grow overnight if watered. The game saves." onClose={close}>
      <div className="row"><button onClick={() => ui.sleep(false)}>Sleep</button><button onClick={close}>Not yet</button></div>
    </Frame>
  );
}

function Summary({ ui, data, close }) {
  const { g } = ui;
  return (
    <Frame title={data.passedOut ? 'You collapsed in the field…' : 'A new day dawns'} sub={`${SEASON_LABEL[g.time.season]} · Day ${g.time.day} · ${g.weather}`} onClose={close}>
      {data.passedOut && <p className="warn">Neighbours carried you home. You lost 20 ₽ and wake with less energy.</p>}
      <ul className="summary">
        <li>{data.grown} plots grew overnight</li>
        {data.products > 0 && <li>{data.products} animals have milk or eggs ready</li>}
        {data.withered > 0 && <li className="warn">{data.withered} out-of-season crops withered</li>}
        {data.seasonChange && <li className={data.seasonChange.met ? 'green' : 'warn'}>Season ended: {data.seasonChange.delivered}/{data.seasonChange.quota} poods. {data.seasonChange.met ? 'Plan fulfilled! +200 ₽, +10 solidarity.' : 'Plan failed. −10 solidarity.'}</li>}
        <li>Game saved.</li>
      </ul>
      <button onClick={close}>Begin the day (Enter)</button>
    </Frame>
  );
}

function MapView({ ui, close }) {
  const { g } = ui;
  const outdoor = ['forest', 'farm', 'village', 'mts'];
  return (
    <Frame title="Map of Krasnopolye" sub="Walk into doorways or press E at them" onClose={close} wide>
      <div className="map-row">
        {['farm', 'village', 'mts'].map(z => <div key={z} className={`map-cell ${g.player.zone === z || ZONES[g.player.zone].portals.some(p => p.to === z) && ZONES[g.player.zone].indoor ? 'here' : ''}`}><b>{ZONES[z].label}</b><span className="tiny">{ZONES[z].objects.filter(o => o.type === 'building').map(o => o.label).join(' · ') || '—'}</span></div>)}
      </div>
      <div className="map-row"><div className={`map-cell ${g.player.zone === 'forest' ? 'here' : ''}`}><b>{ZONES.forest.label}</b><span className="tiny">Fishing pier · forage · timber (south of the fields)</span></div></div>
      <p className="tiny dim">You are in: {ZONES[g.player.zone].label}. {outdoor.includes(g.player.zone) ? '' : 'Indoors.'}</p>
    </Frame>
  );
}

function Handbook({ ui, close }) {
  return (
    <Frame title="Chairman's Handbook" sub="Red Harvest: Kolkhoz 1930" onClose={close} wide>
      <div className="handbook">
        <section><h3>Controls</h3><ul>
          <li><b>WASD / Arrows</b> move · <b>Shift</b> sprint · <b>R</b> toggle sprint</li>
          <li><b>Click</b> a highlighted tile to act; <b>click and drag</b> to till, water, sow or harvest rows</li>
          <li><b>E / Space</b> act on the tile you face · <b>F</b> eat selected food</li>
          <li><b>1-0 / mouse wheel</b> choose belt slot</li>
          <li><b>I</b> backpack · <b>G</b> Gosplan · <b>M</b> map · <b>H</b> handbook · <b>V</b> visual filter · <b>Esc</b> close</li>
        </ul></section>
        <section><h3>The day</h3><ul>
          <li>Clear rocks (pickaxe), stumps (axe), weeds (sickle or hoe). Till, sow in season, water daily.</li>
          <li>Deliver harvests to the red State Wagon. Fulfil the seasonal quota by day 14.</li>
          <li>Fill the barn troughs; collect milk and eggs the next morning.</li>
          <li>Sleep in the Isba bed before midnight or you will collapse.</li>
          <li>Ask villagers anything: their replies are voiced by Claude when the server has an API key.</li>
        </ul></section>
        <button className="danger" onClick={() => { if (window.confirm('Erase your save and start over?')) ui.newGame(); }}>Start a new game</button>
      </div>
    </Frame>
  );
}

export default function Modals({ modal, ui }) {
  const close = () => ui.setModal(null);
  const { name, data } = modal;
  switch (name) {
    case 'dialogue': return <Dialogue ui={ui} npcId={data.npcId} close={close} />;
    case 'shop': return <Shop ui={ui} close={close} />;
    case 'stove': return <Crafting ui={ui} station="stove" close={close} />;
    case 'workbench': return <Crafting ui={ui} station="workbench" close={close} />;
    case 'assembly': return <Assembly ui={ui} close={close} />;
    case 'deliver': return <Deliver ui={ui} close={close} />;
    case 'gosplan': return <Gosplan ui={ui} close={close} />;
    case 'backpack': return <Backpack ui={ui} close={close} />;
    case 'sleep': return <Sleep ui={ui} close={close} />;
    case 'summary': return <Summary ui={ui} data={data} close={close} />;
    case 'map': return <MapView ui={ui} close={close} />;
    case 'handbook': return <Handbook ui={ui} close={close} />;
    default: return null;
  }
}
