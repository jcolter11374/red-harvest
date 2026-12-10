import React, { useEffect, useRef, useState } from 'react';
import { ITEMS, NPCS, RECIPES, RESOLUTIONS, SHOP_STOCK, CROPS, SEASON_LABEL } from '../game/data.js';
import { ZONES } from '../game/maps.js';
import * as A from '../game/actions.js';
import { drawCharacter } from '../engine/sprites.js';
import { greeting, availableTopics, topicLine, lockedTopicCount, todaysBanter, answerBanter, GIFT_LINES, composeTelegram } from '../game/dialogue.js';
import ItemIcon from './ItemIcon.jsx';
import MapCanvas from './MapCanvas.jsx';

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

// ---------------- dialogue ----------------
function Dialogue({ ui, npcId, close }) {
  const { g } = ui;
  const n = NPCS[npcId];
  const [lines, setLines] = useState(() => [{ who: npcId, text: greeting(g, npcId) }]);
  const [banter, setBanter] = useState(() => todaysBanter(g, npcId));
  const [asked, setAsked] = useState([]);
  const endRef = useRef(null);
  useEffect(() => {
    A.talk(g, npcId);
    if (banter) setLines(ls => [...ls, { who: npcId, text: banter.q }]);
    ui.notify(true);
  }, []); // eslint-disable-line
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);
  const say = (...ls) => setLines(prev => [...prev, ...ls]);
  const askTopic = t => { setAsked(a => [...a, t.id]); say({ who: 'you', text: t.label }, { who: npcId, text: topicLine(g, npcId, t.id) }); };
  const answer = (i) => {
    const res = answerBanter(g, npcId, i);
    say({ who: 'you', text: banter.a[i][0] }, { who: npcId, text: res.reply });
    if (res.df > 0) ui.sfx('pet'); else if (res.df < 0) ui.sfx('deny');
    setBanter(null); ui.notify(true);
  };
  const sel = A.selectedItem(g);
  const giveLabel = sel && ITEMS[sel.id].kind !== 'tool' ? `Give ${ITEMS[sel.id].name}` : 'Give (select an item first)';
  const fr = g.npcs[npcId].friendship;
  const topics = availableTopics(g, npcId);
  const locked = lockedTopicCount(g, npcId);
  return (
    <Frame title={n.name} sub={`${n.title} · Friendship ${'♥'.repeat(Math.floor(fr))}${'♡'.repeat(10 - Math.floor(fr))}`} onClose={close} wide>
      <div className="dialogue">
        <Portrait npcId={npcId} />
        <div className="dlg-log">
          {lines.map((l, i) => <p key={i} className={l.who === 'you' ? 'you' : 'npc'}><b>{l.who === 'you' ? 'Chairman' : n.short}:</b> {l.text}</p>)}
          <div ref={endRef} />
        </div>
      </div>
      {banter ? (
        <div className="dlg-topics banter">
          {banter.a.map((a, i) => <button key={i} onClick={() => answer(i)}>{a[0]}</button>)}
        </div>
      ) : (
        <div className="dlg-topics">
          {topics.map(t => <button key={t.id} className={asked.includes(t.id) ? 'seen' : ''} onClick={() => askTopic(t)}>{t.label}</button>)}
          <button onClick={() => {
            const id = sel?.id; const r = A.gift(g, npcId, id); ui.feedback(r);
            if (r.ok) say({ who: 'you', text: `(You give ${ITEMS[id].name}.)` }, { who: npcId, text: GIFT_LINES[NPCS[npcId].likes.includes(id) ? 'loved' : 'liked'][npcId] });
          }}>{giveLabel}</button>
        </div>
      )}
      {locked > 0 && <div className="tiny dim">{locked} more topic{locked > 1 ? 's' : ''} unlock as your friendship grows.</div>}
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
  useEffect(() => { g.telegrams.forEach(t => { t.read = true; }); ui.notify(true); }, []); // eslint-disable-line
  const canFetch = g.lastTelegramDay !== g.dayIndex;
  const receive = () => {
    ui.sfx('telegraph');
    g.telegrams.unshift({ id: `t${Date.now()}`, day: `${g.time.season} ${g.time.day}`, text: composeTelegram(g), read: true });
    g.telegrams = g.telegrams.slice(0, 20);
    g.lastTelegramDay = g.dayIndex;
    ui.notify(true);
  };
  const pct = Math.min(100, Math.round((g.kolkhoz.delivered / g.kolkhoz.quota) * 100));
  return (
    <Frame title="Gosplan Telegraph · Госплан" sub={`${SEASON_LABEL[g.time.season]} plan: ${g.kolkhoz.delivered}/${g.kolkhoz.quota} poods · ${14 - g.time.day} days left`} onClose={close} wide>
      <div className="quota-big"><span style={{ width: `${pct}%` }} /></div>
      <div className="row"><span className="grow tiny">Deliver harvested crops to the red State Wagon on the farm's rail siding.</span>
        <button disabled={!canFetch} onClick={receive}>{canFetch ? 'Receive today\'s dispatch' : 'Next dispatch tomorrow'}</button></div>
      <div className="telegrams">
        {g.telegrams.map(t => <div key={t.id} className="telegram"><div className="tiny dim">{t.day}</div><div className="mono">{t.text}</div></div>)}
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
  return (
    <Frame title="Map of Krasnopolye" sub="Walk through the gaps in the treeline to move between areas" onClose={close} wide>
      <MapCanvas g={ui.g} sim={ui.sim} />
      <div className="map-legend tiny">
        <span><i style={{ background: '#f1c40f' }} />You</span>
        <span><i style={{ background: '#c0392b' }} />State wagon</span>
        <span><i style={{ background: '#5dade2' }} />Well</span>
        <span><i style={{ background: '#3f6a26' }} />Sown soil</span>
        <span><i style={{ background: '#2a1d14' }} />Tilled soil</span>
        <span className="dim">Coloured dots are villagers</span>
        <span className="grow" />
        <span className="gold">{ZONES[ui.g.player.zone].indoor ? `You are inside: ${ZONES[ui.g.player.zone].label}` : `You are in: ${ZONES[ui.g.player.zone].label}`}</span>
      </div>
    </Frame>
  );
}

function Handbook({ ui, close }) {
  return (
    <Frame title="Chairman's Handbook" sub="Red Harvest: Kolkhoz 1930" onClose={close} wide>
      <div className="handbook">
        <section><h3>Controls</h3><ul>
          <li><b>WASD / Arrows</b> move · <b>Shift</b> sprint · <b>R</b> toggle sprint</li>
          <li><b>Click</b> a tile to act, or to walk there if it's out of reach; <b>click and drag</b> to till, water, sow or harvest whole rows</li>
          <li><b>Phones</b>: joystick bottom-left, Act / Eat / Run bottom-right, tap a tile to walk and act</li>
          <li><b>E / Space</b> act on the tile you face · <b>F</b> eat selected food</li>
          <li><b>1-0 / mouse wheel</b> choose belt slot</li>
          <li><b>I</b> backpack · <b>G</b> Gosplan · <b>M</b> map · <b>H</b> handbook · <b>V</b> visual filter · <b>Esc</b> close</li>
        </ul></section>
        <section><h3>The day</h3><ul>
          <li>Clear rocks (pickaxe), stumps (axe), weeds (sickle or hoe). Till, sow in season, water daily.</li>
          <li>Deliver harvests to the red State Wagon. Fulfil the seasonal quota by day 14.</li>
          <li>Fill the barn troughs; collect milk and eggs the next morning.</li>
          <li>Sleep in the Isba bed before midnight or you will collapse.</li>
          <li>Talk to villagers daily. Answer their questions well and give gifts they like to unlock personal stories.</li>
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
