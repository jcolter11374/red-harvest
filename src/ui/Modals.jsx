import React, { useEffect, useRef, useState } from 'react';
import { ITEMS, NPCS, RECIPES, RESOLUTIONS, SHOP_STOCK, CROPS, SEASON_LABEL, RATION_PER_DAY, BRIGADE_COST, MAX_STRIKES, PROCUREMENT_PER_POOD, HUNGER_EXODUS_DAYS, SKILLS, SKILL_XP, FRIEND_GIFT_AT } from '../game/data.js';
import { ZONES } from '../game/maps.js';
import * as A from '../game/actions.js';
import { drawCharacter } from '../engine/sprites.js';
import { greeting, availableTopics, topicLine, lockedTopicCount, todaysBanter, answerBanter, GIFT_LINES, FRIEND_GIFT_LINES, composeTelegram } from '../game/dialogue.js';
import ItemIcon from './ItemIcon.jsx';
import MapCanvas from './MapCanvas.jsx';
import { HISTORY_NOTES, ALWAYS_NOTES, FURTHER_READING, historyEvent, chooseHistory, markRead, ensureHistory, unreadHistory, openDecisions } from '../game/history.js';

function Frame({ title, sub, onClose, children, wide, noClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal plaque ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <i className="rivet tl" /><i className="rivet tr" /><i className="rivet bl" /><i className="rivet br" />
        <header><div><h2>{title}</h2>{sub && <div className="sub">{sub}</div>}</div>{!noClose && <button className="close" onClick={onClose} aria-label="Close">✕</button>}</header>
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
    drawCharacter(c, 12, 29, { ...n, facing: 'down', moving: false, phase: 0, });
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
    giftCheck();
    ui.notify(true);
  }, []); // eslint-disable-line
  // a villager who has just become a close friend gives their one-time gift
  const giftCheck = () => {
    if (!A.friendGift(g, npcId)) return;
    const [line, note] = FRIEND_GIFT_LINES[npcId];
    setLines(ls => [...ls, { who: npcId, text: line }, { who: 'note', text: note }]);
    ui.sfx('fanfare'); ui.toast(note);
  };
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);
  const say = (...ls) => setLines(prev => [...prev, ...ls]);
  const askTopic = t => { setAsked(a => [...a, t.id]); say({ who: 'you', text: t.label }, { who: npcId, text: topicLine(g, npcId, t.id) }); };
  const answer = (i) => {
    const res = answerBanter(g, npcId, i);
    say({ who: 'you', text: banter.a[i][0] }, { who: npcId, text: res.reply });
    if (res.df > 0) ui.sfx('pet'); else if (res.df < 0) ui.sfx('deny');
    setBanter(null); giftCheck(); ui.notify(true);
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
          {lines.map((l, i) => l.who === 'note' ? <p key={i} className="gift-note">★ {l.text}</p> : <p key={i} className={l.who === 'you' ? 'you' : 'npc'}><b>{l.who === 'you' ? 'Chairman' : n.short}:</b> {l.text}</p>)}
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
            if (r.ok) { say({ who: 'you', text: `(You give ${ITEMS[id].name}.)` }, { who: npcId, text: GIFT_LINES[NPCS[npcId].likes.includes(id) ? 'loved' : 'liked'][npcId] }); giftCheck(); }
          }}>{giveLabel}</button>
        </div>
      )}
      {locked > 0 && <div className="tiny dim">{locked} more topic{locked > 1 ? 's' : ''} unlock as your friendship grows.</div>}
      {!g.unlocks.gifts.includes(npcId) && <div className="tiny dim">At {FRIEND_GIFT_AT} hearts {n.short} will have something for you.</div>}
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
          if (r.locked && !g.unlocks.gifts.includes(r.locked)) return (
            <div key={r.id} className="row dim"><ItemIcon id={r.makes} /><span className="grow"><b>{ITEMS[r.makes].name}</b><br /><span className="tiny">Not yet known. Become friends with {NPCS[r.locked].short} ({FRIEND_GIFT_AT} ♥).</span></span></div>
          );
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
    <Frame title="State Delivery Wagon · Госпоставки" sub={`Quota ${g.kolkhoz.delivered}/${g.kolkhoz.quota} poods · Day ${g.time.day}/14 · the State pays ${PROCUREMENT_PER_POOD} ₽ a pood`} onClose={close}>
      {crops.length ? <div className="grid-list">{crops.map(([id, qty]) => (
        <div key={id} className="row"><ItemIcon id={id} /><span className="grow">{ITEMS[id].name} <span className="dim">×{qty} · {CROPS[id].poods} pood{CROPS[id].poods > 1 ? 's' : ''} each</span></span>
          <button onClick={() => ui.feedback(A.deliver(g, id, 1))}>Deliver 1</button>
          <button onClick={() => ui.feedback(A.deliver(g, id, qty))}>Deliver all</button></div>
      ))}</div> : <p className="dim">Harvest crops first. Grain, flax and sunflowers weigh more poods than potatoes and cabbage.</p>}
      <p className="tiny dim">Every pood here is a pood the village does not eat. Food crops can go to the granary in the barn instead.</p>
    </Frame>
  );
}

// ---------------- granary & brigade (barn) ----------------
function Granary({ ui, close }) {
  const { g } = ui;
  const kz = g.kolkhoz;
  const food = allItems(g).filter(([id]) => CROPS[id]?.food);
  const days = Math.floor(kz.granary / RATION_PER_DAY);
  const dry = Object.values(g.soil).filter(s => s.crop && !s.watered).length;
  return (
    <Frame title="Kolkhoz Granary · Амбар" sub={`${kz.granary} rations · the village eats ${RATION_PER_DAY} a night · ${kz.hungerDays ? `HUNGRY for ${kz.hungerDays} day${kz.hungerDays > 1 ? 's' : ''}` : `${days} days of food`}`} onClose={close} wide>
      {kz.hungerDays > 0 && <p className="warn">The village is going hungry. Solidarity falls every night, and after {HUNGER_EXODUS_DAYS} hungry nights in a row the families will leave Krasnopolye.</p>}
      {food.length ? <div className="grid-list">{food.map(([id, qty]) => (
        <div key={id} className="row"><ItemIcon id={id} /><span className="grow">{ITEMS[id].name} <span className="dim">×{qty} · {CROPS[id].food} rations each</span></span>
          <button onClick={() => ui.feedback(A.storeGranary(g, id, 1))}>Store 1</button>
          <button onClick={() => ui.feedback(A.storeGranary(g, id, qty))}>Store all</button></div>
      ))}</div> : <p className="dim">No food crops to store. Potatoes, cabbage, wheat, barley and rye feed the village; flax and sunflowers do not.</p>}
      <div className="row brigade">
        <span className="grow"><b>Order Anya's brigade into the fields</b><br /><span className="tiny">Waters every dry sown plot ({dry} now). Costs {BRIGADE_COST.trudodni} trudodni and {BRIGADE_COST.rations} rations. Once a day. You have {g.player.trudodni.toFixed(1)} trudodni.</span></span>
        <button disabled={kz.brigadeDay === g.dayIndex} onClick={() => ui.feedback(A.orderBrigade(g))}>{kz.brigadeDay === g.dayIndex ? 'Out working' : 'Send brigade'}</button>
      </div>
      <p className="tiny dim">You earn trudodni (workday credits) by harvesting, storing food and delivering to the State.</p>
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

// ---------------- newspaper: dated history items and the Chairman's decisions ----------------
function Newspaper({ ui, close, focus }) {
  const { g } = ui;
  const h = ensureHistory(g);
  const items = [...h.received].reverse().map(historyEvent).filter(Boolean);
  const firstOpen = items.find(e => e.choices && !(e.id in h.choices));
  const [openId, setOpenId] = useState(focus || firstOpen?.id || items[0]?.id);
  useEffect(() => { if (openId) { markRead(g, openId); ui.notify(true); } }, [openId]); // eslint-disable-line
  const e = openId && historyEvent(openId);
  const decided = e && e.id in h.choices;
  return (
    <Frame title="Newspapers and Dispatches · Газеты" sub="Krasnopolye, Lower Volga · the real events of 1930-31 as they reach the village" onClose={close} wide>
      {!items.length ? <p className="dim">No news has reached the village yet.</p> : (
        <div className="news">
          <ul className="news-list">
            {items.map(it => {
              const pending = it.choices && !(it.id in h.choices);
              return (
                <li key={it.id} className={`${it.id === openId ? 'on' : ''} ${h.read.includes(it.id) ? '' : 'unread'}`} onClick={() => setOpenId(it.id)}>
                  {pending && <span className="warn">● </span>}<b>{it.headline}</b><br /><span className="tiny dim">{it.paper} · {it.date}</span>
                </li>
              );
            })}
          </ul>
          {e && (
            <article className="newsprint">
              <div className="masthead">{e.paper}<span>{e.date}</span></div>
              {e.official ? <>
                <h3 className="official-head">{e.official.headline}</h3>
                {e.official.slogan && <div className="slogan"><span lang="ru">{e.official.slogan[0]}</span><span>{e.official.slogan[1]}</span></div>}
                <div className="official">{e.official.text.map((para, i) => <p key={i}>{para}</p>)}</div>
                <div className="village-head">In Krasnopolye · {e.headline}</div>
              </> : <h3>{e.headline}</h3>}
              {e.body.map((para, i) => <p key={i}>{para}</p>)}
              {e.choices && !decided && (
                <div className="news-choices">
                  <div className="tiny">The Chairman must decide:</div>
                  {e.choices.map((c, i) => (
                    <button key={i} disabled={c.cost && g.player.rubles < c.cost} onClick={() => { ui.feedback(chooseHistory(g, e.id, i)); setOpenId(e.id); }}>{c.label}</button>
                  ))}
                </div>
              )}
              {decided && <div className="news-outcome"><div className="tiny">You chose: {e.choices[h.choices[e.id]].label}</div><p>{h.outcomes[e.id]}</p></div>}
              {e.notes && <p className="tiny note-link">Background in the Handbook (H): {e.notes.map(n => HISTORY_NOTES[n].title).join(' · ')}</p>}
            </article>
          )}
        </div>
      )}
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
  const [tab, setTab] = useState('items');
  return (
    <Frame title="Backpack · Рюкзак" sub={`Selected belt slot: ${(g.player.selected + 1) % 10}`} onClose={close} wide>
      <div className="tabs"><button className={tab === 'items' ? 'on' : ''} onClick={() => setTab('items')}>Items</button><button className={tab === 'skills' ? 'on' : ''} onClick={() => setTab('skills')}>Chairman · Skills</button></div>
      {tab === 'skills' ? <Skills g={g} /> : <>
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
      </>}
    </Frame>
  );
}

function Skills({ g }) {
  return (
    <div className="skills">
      {Object.entries(SKILLS).map(([id, sk]) => {
        const lvl = A.skillLevel(g, id), xp = g.skills[id] || 0;
        const next = SKILL_XP[lvl], prev = SKILL_XP[lvl - 1];
        const pct = next ? Math.round(((xp - prev) / (next - prev)) * 100) : 100;
        return (
          <section key={id}>
            <h3>{sk.name} <span className="dim">· {sk.ru}</span> <span className="gold mono">Lv {lvl}</span></h3>
            <div className="quota-big small"><span style={{ width: `${pct}%` }} /></div>
            <ul>{sk.perks.map((p, i) => <li key={i} className={lvl >= i + 2 ? 'green' : 'dim'}>Lv {i + 2}: {p}</li>)}</ul>
          </section>
        );
      })}
      <p className="tiny dim">Skills grow as you work: farming from tilling, sowing and harvesting; husbandry from the herd and the hives; fishing on the Volga; foraging in the forest and on the steppe. An hour at the reading hut's shelves helps too.</p>
      <h3>Friends · Друзья</h3>
      <ul className="tiny">{Object.entries(NPCS).map(([id, n]) => <li key={id}>{n.name}: {'♥'.repeat(Math.floor(g.npcs[id].friendship))}{'♡'.repeat(10 - Math.floor(g.npcs[id].friendship))}{g.unlocks.gifts.includes(id) ? ' ★' : ''}</li>)}</ul>
    </div>
  );
}

// ---------------- requests board (selsoviet) ----------------
function Board({ ui, close }) {
  const { g } = ui;
  return (
    <Frame title="Requests Board · Доска объявлений" sub={`${g.requestLog.done} fulfilled · ${g.requestLog.failed} let down`} onClose={close} wide>
      {g.requests.length ? <div className="grid-list">{g.requests.map(r => {
        const have = A.countItem(g, r.item), left = r.due - g.dayIndex;
        return (
          <div key={r.id} className={`row ${have >= r.qty ? '' : 'dim'}`}>
            <ItemIcon id={r.item} />
            <span className="grow"><b>{NPCS[r.npc].short}</b>: {r.qty} × {ITEMS[r.item].name} <span className="tiny">({have}/{r.qty})</span><br />
              <span className={`tiny ${left <= 1 ? 'warn' : ''}`}>{left <= 0 ? 'Due today' : `${left + 1} days left`} · {r.reward} ₽, +1 ♥, +2 solidarity</span></span>
            <button disabled={have < r.qty} onClick={() => ui.feedback(A.fulfilRequest(g, r.id))}>Hand over</button>
          </div>
        );
      })}</div> : <p className="dim">The board is empty. Villagers pin up what they need most mornings.</p>}
      <p className="tiny dim">A request left to expire costs 2 solidarity and a heart with whoever asked.</p>
    </Frame>
  );
}

// ---------------- reading hut shelves ----------------
function Study({ ui, close }) {
  const { g } = ui;
  const done = g.unlocks.studiedDay === g.dayIndex;
  const PAMPHLETS = { farming: 'Pryanishnikov on crop rotation and green manure', husbandry: 'The Kolkhoz Dairy Herd: a handbook for milkmaids', fishing: 'Fish of the Lower Volga (Astrakhan, 1927)', foraging: 'Plants of the Saratov Steppe, with drawings' };
  return (
    <Frame title="Pamphlets and primers" sub={done ? 'You have read enough for today' : 'One hour and 10 energy. Once a day.'} onClose={close}>
      <div className="grid-list">{Object.entries(PAMPHLETS).map(([id, t]) => (
        <div key={id} className={`row ${done ? 'dim' : ''}`}><span className="grow"><b>{SKILLS[id].name}</b> <span className="gold mono">Lv {A.skillLevel(g, id)}</span><br /><span className="tiny">{t}</span></span>
          <button disabled={done} onClick={() => { ui.feedback(A.study(g, id)); close(); }}>Read</button></div>
      ))}</div>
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
  const sc = data.seasonChange;
  const done = () => { if (g.ending && !g.ending.seen) ui.setModal({ name: 'ending', data: {} }); else close(); };
  return (
    <Frame title={data.passedOut ? 'You collapsed in the field…' : 'A new day dawns'} sub={`${SEASON_LABEL[g.time.season]} · Day ${g.time.day} · ${g.weather}`} onClose={done}>
      {data.passedOut && <p className="warn">Neighbours carried you home. You lost 20 ₽ and wake with less energy.</p>}
      <ul className="summary">
        <li>{data.grown} plot{data.grown === 1 ? '' : 's'} grew overnight</li>
        {data.crows > 0 && <li className="warn">Crows ate {data.crows} young crop{data.crows > 1 ? 's' : ''}. A scarecrow protects plots within 4 tiles.</li>}
        {data.products > 0 && <li>{data.products} animals have milk or eggs ready</li>}
        {data.stunted > 0 && <li className="warn">{data.stunted} plot{data.stunted > 1 ? 's' : ''} on exhausted soil did not grow. Rotate crops, sow peas or spread manure.</li>}
        {data.withered > 0 && <li className="warn">{data.withered} out-of-season crops withered</li>}
        {data.hunger ? <li className="warn">The granary is empty. The village went to bed hungry ({data.hunger} night{data.hunger > 1 ? 's' : ''} running). −4 solidarity.</li>
          : <li>The village ate {RATION_PER_DAY} rations · {g.kolkhoz.granary} left</li>}
        {data.events?.map((e, i) => <li key={i} className={e.tone}>{e.text}</li>)}
        {sc && (sc.met
          ? <li className="green">Season ended: {sc.delivered}/{sc.quota} poods. Plan fulfilled! +{sc.bonus} ₽, +10 solidarity.{sc.cleared ? ' One failed plan is struck from your record.' : ''}</li>
          : <li className="warn">Season ended: {sc.delivered}/{sc.quota} poods. Plan failed ({sc.strikes} of {MAX_STRIKES} on record). {sc.penalty || ''}</li>)}
        {data.history && <li className="gold">{data.history.decision ? 'A decision awaits you: ' : 'In the paper: '}“{data.history.headline}” <button className="link" onClick={() => ui.setModal({ name: 'newspaper', data: { focus: data.history.id } })}>Read (N)</button></li>}
        <li>Game saved.</li>
      </ul>
      <button onClick={done}>{g.ending && !g.ending.seen ? 'Read the district verdict' : 'Begin the day (Enter)'}</button>
    </Frame>
  );
}

const ENDINGS = {
  hero: { title: 'Order of the Red Banner of Labour', text: 'Every plan fulfilled, and not one family went hungry. The district bulletin prints your photograph. Volkov shakes your hand for slightly too long and says nothing at all, which from him is a eulogy. Krasnopolye will remember 1930 as the year the Chairman kept faith with both the Plan and the village.' },
  iron: { title: 'The Iron Chairman', text: 'The wagons left full. The district is delighted. In Krasnopolye the bread ran out before the snow did, and Marfa no longer lights candles for you. You kept the Plan. Whether you kept the village is a question nobody will ask you out loud.' },
  village: { title: "The Village's Chairman", text: 'The district is not pleased with your figures, and Volkov\'s letters grow longer. But the granary held, the children ate, and the Assembly votes with you. You chose the village over the Plan. In 1930 that is a brave thing, and a dangerous one.' },
  survivor: { title: 'Another Year Survived', text: 'Some plans met, some missed, some hungry nights. Krasnopolye is still here, and so are you. In 1930 that counts for more than the bulletins admit.' },
  removed: { title: 'Relieved of Your Post', text: 'A third failed plan. The district committee sends a car. Volkov reads the order in the Selsoviet hall without looking up from the paper. A new Chairman arrives from the city next week. He has never seen a plough.', final: true },
  exodus: { title: 'The Empty Village', text: 'A week of hunger. One night the Sokolovs load a cart and do not come back; by the end of the month half the isbas are dark. The kolkhoz cannot plant what it has no hands to plant. The district blames the Chairman, and for once Volkov does not argue.', final: true },
};

function Ending({ ui, close }) {
  const { g } = ui;
  const e = ENDINGS[g.ending.id];
  const st = g.stats, kz = g.kolkhoz;
  const fr = Object.values(g.npcs).reduce((a, n) => a + n.friendship, 0) / 5;
  useEffect(() => { g.ending.seen = true; ui.notify(true); }, []); // eslint-disable-line
  return (
    <Frame title={e.final ? 'The End' : `The Year ${g.time.year - 1} Is Judged`} sub="Kolkhoz Dawn of October · Krasnopolye" onClose={e.final ? () => {} : close} noClose={e.final} wide>
      <div className={`ending ${e.final ? 'final' : ''}`}>
        <div className="verdict">{e.title}</div>
        <p>{e.text}</p>
        <ul className="stats">
          <li>Plans fulfilled: {kz.seasonsMet}</li>
          <li>Plans failed: {st.seasonsFailed}</li>
          <li>Hungry nights: {st.hungerDaysTotal}</li>
          <li>Rations requisitioned: {st.requisitioned}</li>
          <li>Solidarity: {Math.round(kz.solidarity)}</li>
          <li>Average friendship: {fr.toFixed(1)}/10</li>
          <li>Crops lost to crows: {st.cropsLostToCrows}</li>
          <li>Days as Chairman: {st.daysPlayed}</li>
        </ul>
        <div className="row">
          {!e.final && <button onClick={close}>Carry on as Chairman</button>}
          <button className={e.final ? '' : 'danger'} onClick={() => ui.newGame()}>Start a new game</button>
        </div>
      </div>
    </Frame>
  );
}

// ---------------- the opening ----------------
function Intro({ ui, close }) {
  const { g } = ui;
  const start = () => { g.guide.intro = true; ui.sfx('fanfare'); ui.notify(true); close(); };
  return (
    <Frame title="Red Harvest" sub="Krasnopolye, Lower Volga · Spring 1930" onClose={start} noClose>
      <div className="intro">
        <p>The district has made you Chairman of the kolkhoz “Dawn of October”. The last one lasted four months.</p>
        <p>You have a stony field, two cows, two hens, a tractor that does not run, and a village that has not decided about you yet.</p>
        <ul>
          <li><b>The State</b> wants 35 poods of crops on the red wagon by day 14.</li>
          <li><b>The village</b> eats from the barn granary every night.</li>
          <li><b>You</b> have one harvest to satisfy both.</li>
        </ul>
        <p className="dim">{ui.layout.touch
          ? 'Drag the stick to walk and press Act, or tap where you want to go and what you want done. Hold Act while walking to work a whole row.'
          : 'Walk with WASD or the arrows and press E to act, or click where you want to go and what you want done. Drag to work a whole row.'} The yellow arrow shows what to do next.</p>
        <button className="primary" onClick={start}>Take up the post</button>
      </div>
    </Frame>
  );
}

// ---------------- the menu on small screens ----------------
function Menu({ ui, close }) {
  const { g } = ui, p = g.player, kz = g.kolkhoz;
  const unread = g.telegrams.filter(t => !t.read).length;
  const news = openDecisions(g) ? '!' : unreadHistory(g);
  const open = name => ui.setModal({ name, data: {} });
  return (
    <Frame title="Kolkhoz Dawn of October" sub={`${ZONES[p.zone].label} · tomorrow ${g.forecast}`} onClose={close} wide>
      <div className="menu-grid">
        {[['backpack', 'Backpack'], ['gosplan', 'Gosplan', unread], ['newspaper', 'Newspaper', news], ['map', 'Map'], ['handbook', 'Handbook']].map(([id, label, badge]) => (
          <button key={id} onClick={() => open(id)}>{label}{badge ? <span className="badge">{badge}</span> : null}</button>
        ))}
      </div>
      <div className="menu-stats">
        <div><span>Granary</span><b className={kz.hungerDays ? 'warn' : ''}>{kz.hungerDays ? `Hungry, day ${kz.hungerDays}` : `${kz.granary} rations, ${Math.floor(kz.granary / RATION_PER_DAY)} nights`}</b></div>
        <div><span>Failed plans</span><b>{kz.strikes} of {MAX_STRIKES}</b></div>
        <div><span>Trudodni</span><b>{p.trudodni.toFixed(1)}</b></div>
        <div><span>Solidarity</span><b>{Math.round(kz.solidarity)}</b></div>
        <div><span>Watering can</span><b>{p.canWater}/{p.canMax}</b></div>
        <div><span>Tractor</span><b>{g.tractor.repaired ? `fuel ${Math.round(g.tractor.fuel)}%, wear ${100 - g.tractor.condition}%` : 'needs repair'}</b></div>
      </div>
      <Settings ui={ui} />
    </Frame>
  );
}

function Settings({ ui }) {
  const { g } = ui;
  const set = fn => () => { fn(); ui.notify(true); };
  return (
    <div className="settings">
      <button onClick={ui.toggleMute}>Sound: {ui.muted ? 'off' : 'on'}</button>
      <button onClick={set(() => { g.hideGoals = !g.hideGoals; })}>Goals and arrow: {g.hideGoals ? 'off' : 'on'}</button>
      {[['crisp', 'Crisp'], ['film', '1930s film'], ['crt', 'CRT']].map(([id, label]) => (
        <button key={id} className={g.visualFilter === id ? 'on' : ''} onClick={set(() => { g.visualFilter = id; })}>{label}</button>
      ))}
    </div>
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

function HistoryNotes({ g }) {
  const h = ensureHistory(g);
  const unlocked = new Set(ALWAYS_NOTES);
  for (const id of h.received) for (const n of historyEvent(id)?.notes || []) unlocked.add(n);
  const ids = Object.keys(HISTORY_NOTES);
  const locked = ids.filter(i => !unlocked.has(i)).length;
  return (
    <div className="history-notes">
      <p className="tiny dim">Krasnopolye and its people are invented. The decrees, dates and events around them are real. More notes unlock as news reaches the village. {locked > 0 && `(${locked} still to come.)`}</p>
      {ids.filter(i => unlocked.has(i)).map(i => (
        <section key={i}><h3>{HISTORY_NOTES[i].title} <span className="dim">· {HISTORY_NOTES[i].ru}</span></h3><p>{HISTORY_NOTES[i].text}</p></section>
      ))}
      <section><h3>Further reading</h3><ul>{FURTHER_READING.map(r => <li key={r}>{r}</li>)}</ul></section>
    </div>
  );
}

function Handbook({ ui, close }) {
  const [tab, setTab] = useState('play');
  return (
    <Frame title="Chairman's Handbook" sub="Red Harvest: Kolkhoz 1930" onClose={close} wide>
      <div className="tabs"><button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')}>How to play</button><button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>History · История</button></div>
      {tab === 'history' ? <HistoryNotes g={ui.g} /> : <div className="handbook">
        <section><h3>Controls</h3><ul>
          <li><b>WASD / Arrows</b> move · <b>Shift</b> sprint · <b>R</b> toggle sprint</li>
          <li><b>Click</b> a tile to act, or to walk there if it's out of reach; <b>click and drag</b> to till, water, sow or harvest whole rows</li>
          <li>The right tool comes out by itself. With seeds selected, work a tile three times to till, sow and water it</li>
          <li><b>Phones</b>: joystick on the left, Act / Eat / Run on the right, upright or sideways. Hold Act while walking to work a row, or tap a tile</li>
          <li><b>Fishing</b>: cast, wait for the float to dip, then act again before the bite ends</li>
          <li><b>E / Space</b> act on the tile you face, hold to keep going · <b>F</b> eat</li>
          <li><b>1-0 / mouse wheel</b> choose belt slot</li>
          <li><b>N</b> newspaper: news of 1930 and decisions for the Chairman</li>
          <li><b>I</b> backpack · <b>G</b> Gosplan · <b>M</b> map · <b>H</b> handbook · <b>V</b> visual filter · <b>Esc</b> close</li>
        </ul></section>
        <section><h3>The Plan and the village</h3><ul>
          <li>Each season the district sets a quota in poods. Grain, flax and sunflowers weigh 2-3 poods; potatoes and cabbage 1.</li>
          <li>Fill the plan early and Volkov volunteers you for a bigger one. Fall behind and he writes to the district.</li>
          <li>A failed plan goes on your record and brings requisitions: grain, money, then the seed fund. Three failures and you are removed. A fulfilled plan clears one.</li>
          <li>The village eats {RATION_PER_DAY} rations from the barn granary every night. Store food crops there. A week of hunger empties Krasnopolye.</li>
          <li>Trudodni pay Anya's brigade to water your fields. Crows eat unprotected seedlings; scarecrows stop them. The tractor wears out as it plows.</li>
          <li>At the end of winter the district judges your first year.</li>
        </ul></section>
        <section><h3>The day</h3><ul>
          <li>Clear rocks (pickaxe), stumps (axe), weeds (sickle or hoe). Till, sow in season, water daily.</li>
          <li>Deliver harvests to the red State Wagon. Fulfil the seasonal quota by day 14.</li>
          <li>Fill the barn troughs (one hay or fiber per animal); collect milk and eggs the next morning. Pet animals daily for double yields.</li>
          <li>Sleep in the Isba bed before midnight or you will collapse.</li>
          <li>Talk to villagers daily. Answer their questions well and give gifts they like to unlock personal stories. At {FRIEND_GIFT_AT} hearts each villager gives you something special.</li>
        </ul></section>
        <section><h3>Soil, skills and the village</h3><ul>
          <li>Each plot's soil is exhausted, poor, good or rich (hover it). Sowing the same crop twice wears it down; rotate crops instead. Exhausted soil grows only half the time.</li>
          <li>Peas put goodness back when harvested. Fed cows leave manure on the barn heap; spread it on a plot for +1.</li>
          <li>Farming, husbandry, fishing and foraging level up as you work (Backpack › Skills). Read for an hour at the reading hut to learn faster.</li>
          <li>Villagers pin requests on the Selsoviet board. Fill them for rubles, hearts and solidarity before they expire.</li>
          <li>South of the village lies the steppe: mow hay with the sickle, pick tulips, thyme and rosehips, and dig the kurgan with a pickaxe. Ilya the beekeeper lives there.</li>
          <li>Beehives go on the field and fill with honey every few days, twice as fast beside blooming sunflower or buckwheat.</li>
        </ul></section>
        <section><h3>Settings</h3><Settings ui={ui} /></section>
        <button className="danger" onClick={() => { if (window.confirm('Erase your save and start over?')) ui.newGame(); }}>Start a new game</button>
      </div>}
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
    case 'granary': return <Granary ui={ui} close={close} />;
    case 'ending': return <Ending ui={ui} close={close} />;
    case 'gosplan': return <Gosplan ui={ui} close={close} />;
    case 'backpack': return <Backpack ui={ui} close={close} />;
    case 'sleep': return <Sleep ui={ui} close={close} />;
    case 'summary': return <Summary ui={ui} data={data} close={close} />;
    case 'intro': return <Intro ui={ui} close={close} />;
    case 'menu': return <Menu ui={ui} close={close} />;
    case 'map': return <MapView ui={ui} close={close} />;
    case 'board': return <Board ui={ui} close={close} />;
    case 'study': return <Study ui={ui} close={close} />;
    case 'newspaper': return <Newspaper ui={ui} close={close} focus={data?.focus} />;
    case 'handbook': return <Handbook ui={ui} close={close} />;
    default: return null;
  }
}
