import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { view, fitView, TILE } from './engine/constants.js';
import { createInput } from './engine/input.js';
import { clientToCanvas, viewRect } from './engine/pointer.js';
import { createSim, step, setPointer, pointerAct, floatText, snapCamera, travelTo } from './engine/sim.js';
import { createRenderer, render } from './engine/render.js';
import { sfx, setMuted } from './engine/audio.js';
import { newGame, loadGame, saveGame, clearSave } from './game/state.js';
import { endDay } from './game/actions.js';
import { queueHistory } from './game/history.js';
import { HOTBAR_SIZE } from './game/data.js';
import HUD from './ui/HUD.jsx';
import CompactHUD from './ui/CompactHUD.jsx';
import Modals from './ui/Modals.jsx';
import TouchControls from './ui/TouchControls.jsx';

const FILTERS = ['crisp', 'film', 'crt'];
const MODAL_KEYS = { KeyI: 'backpack', KeyG: 'gosplan', KeyH: 'handbook', KeyM: 'map', KeyN: 'newspaper' };

// Fade a HUD plaque while the chairman walks underneath it, so it never hides him or
// the building he's heading for.
function ghostHud(canvas, sim, g) {
  const v = viewRect(canvas);
  const px = v.left + (g.player.x * TILE - sim.cam.x) * v.scale;
  const py = v.top + ((g.player.y - 1) * TILE - sim.cam.y) * v.scale;
  const pad = 3 * TILE * v.scale;
  for (const el of document.querySelectorAll('.hud .plaque')) {
    const b = el.getBoundingClientRect();
    const near = px > b.left - pad && px < b.right + pad && py > b.top - pad && py < b.bottom + pad;
    el.classList.toggle('ghost', near && !el.matches(':hover'));
  }
}

// Phones and small windows get the compact display; held upright, the controls sit on a deck
// under the field instead of over it.
const coarse = () => !!window.matchMedia?.('(pointer: coarse)').matches;
function readLayout(touch) {
  const w = window.innerWidth, h = window.innerHeight;
  const compact = touch || w <= 720 || h <= 520;
  return { compact, portrait: compact && h > w, touch };
}

export default function App() {
  const [layout, setLayout] = useState(() => readLayout(coarse()));
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const textRef = useRef(null);
  const gameRef = useRef(null);
  if (!gameRef.current) { gameRef.current = loadGame() || newGame(); queueHistory(gameRef.current); }
  const simRef = useRef(null);
  const inputRef = useRef(null);
  const modalRef = useRef(null);
  const [modal, setModalState] = useState(null);
  const [, setTick] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [muted, setMute] = useState(false);
  const lastSync = useRef(0);

  // HUD sync: discrete changes force an immediate render; movement/time are throttled
  const notify = useCallback((force) => {
    const now = performance.now();
    if (force || now - lastSync.current > 200) { lastSync.current = now; setTick(t => t + 1); }
  }, []);

  const setModal = useCallback((m) => {
    modalRef.current = m;
    if (simRef.current) { simRef.current.paused = !!m; simRef.current.pointer.down = false; simRef.current.pointer.path = []; simRef.current.approach = null; simRef.current.travel = null; }
    inputRef.current?.clear();
    setModalState(m);
  }, []);

  const toast = useCallback((text) => {
    const id = Math.random();
    setToasts(ts => [...ts.slice(-3), { id, text }]);
    setTimeout(() => setToasts(ts => ts.filter(t => t.id !== id)), 3200);
  }, []);

  const sleep = useCallback((passedOut = false) => {
    const g = gameRef.current;
    const summary = endDay(g, { passedOut });
    summary.history = queueHistory(g); // the morning paper
    saveGame(g);
    sfx('sleep');
    if (simRef.current) { snapCamera(simRef.current, g); simRef.current.fade = 1; }
    setModal({ name: 'summary', data: summary });
    notify(true);
  }, [notify, setModal]);

  const hooksRef = useRef(null);
  hooksRef.current = {
    notify,
    toast,
    openModal: (name, data = {}) => setModal({ name, data }),
    passOut: () => { toast('You collapse from exhaustion...'); sleep(true); },
    handleKey: (code) => {
      const g = gameRef.current;
      const m = modalRef.current;
      const pendingEnding = g.ending && (!g.ending.seen || g.ending.final);
      if (m?.name === 'ending' && g.ending?.final) return true; // game over: only "Start a new game" leaves
      if (m?.name === 'summary' && (code === 'Escape' || code === 'Enter' || code === 'Space')) { setModal(pendingEnding ? { name: 'ending', data: {} } : null); return true; }
      if (code === 'Escape') { if (m) setModal(null); else setModal({ name: 'handbook', data: {} }); return true; }
      if (m) return false;
      if (code.startsWith('Digit')) {
        const n = Number(code.slice(5));
        g.player.selected = n === 0 ? 9 : n - 1; notify(true); return true;
      }
      if (MODAL_KEYS[code]) { setModal({ name: MODAL_KEYS[code], data: {} }); return true; }
      if (code === 'KeyV') { g.visualFilter = FILTERS[(FILTERS.indexOf(g.visualFilter) + 1) % FILTERS.length]; notify(true); return true; }
      if (code === 'KeyR') { g.sprintToggle = !g.sprintToggle; notify(true); return true; }
      return false;
    },
  };

  // a lost game (or an unread year-end verdict) greets you on load; a new game opens with the posting
  useEffect(() => {
    const g = gameRef.current, e = g.ending;
    if (e && (e.final || !e.seen)) setModal({ name: 'ending', data: {} });
    else if (!g.guide.intro) setModal({ name: 'intro', data: {} });
  }, []); // eslint-disable-line

  // follow rotation and resizing, and switch to touch controls at the first touch
  useEffect(() => {
    const relayout = () => setLayout(l => { const n = readLayout(l.touch || coarse()); return n.compact === l.compact && n.portrait === l.portrait && n.touch === l.touch ? l : n; });
    const touched = () => setLayout(readLayout(true));
    window.addEventListener('resize', relayout);
    window.addEventListener('touchstart', touched, { once: true, passive: true });
    return () => { window.removeEventListener('resize', relayout); window.removeEventListener('touchstart', touched); };
  }, []);

  // the canvas always fills the stage at a whole-pixel zoom
  useLayoutEffect(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    const fit = () => {
      const pads = !layout.compact ? { padT: 0, padB: 0 } : layout.portrait ? { padT: 84, padB: 0 } : { padT: 40, padB: 62 };
      fitView(stage.clientWidth, stage.clientHeight, window.devicePixelRatio || 1, pads);
      if (canvas.width !== view.w || canvas.height !== view.h) { canvas.width = view.w; canvas.height = view.h; canvas.getContext('2d').imageSmoothingEnabled = false; }
      canvas.style.width = `${view.w * view.scale}px`; canvas.style.height = `${view.h * view.scale}px`;
      if (simRef.current) snapCamera(simRef.current, gameRef.current);
    };
    fit();
    if (simRef.current) simRef.current.touch = layout.touch;
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [layout]);

  // game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    const input = createInput();
    inputRef.current = input;
    const sim = createSim(g);
    simRef.current = sim;
    sim.touch = coarse();
    const r = createRenderer(canvas, textRef.current);
    const hooks = {
      notify: (f) => hooksRef.current.notify(f),
      toast: (m) => hooksRef.current.toast(m),
      openModal: (n, d) => hooksRef.current.openModal(n, d),
      passOut: () => hooksRef.current.passOut(),
      handleKey: (c) => hooksRef.current.handleKey(c),
    };
    sim.hooks = hooks;
    window.__redHarvest = { game: g, sim }; // handy for debugging in the console
    let last = performance.now(), raf, frames = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(sim, g, dt, input, hooks);
      render(r, sim, g);
      if (++frames % 6 === 0) ghostHud(canvas, sim, g);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const autosave = setInterval(() => { if (!modalRef.current && !window.__rhResetting) saveGame(g); }, 30000);
    const onUnload = () => { if (!window.__rhResetting) saveGame(g); };
    // phones often kill a background tab without ever firing beforeunload
    const onHide = () => { if (document.hidden) onUnload(); };
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    document.addEventListener('visibilitychange', onHide);
    return () => { window.removeEventListener('pagehide', onUnload); document.removeEventListener('visibilitychange', onHide); cancelAnimationFrame(raf); input.dispose(); clearInterval(autosave); window.removeEventListener('beforeunload', onUnload); };
  }, []);

  // pointer handling with exact letterbox projection
  const onPointerMove = (e) => {
    const sim = simRef.current; if (!sim) return;
    const p = clientToCanvas(canvasRef.current, e.clientX, e.clientY);
    setPointer(sim, p.x, p.y, p.inside);
  };
  const onPointerDown = (e) => {
    const sim = simRef.current; if (!sim || sim.paused || e.button !== 0) return;
    onPointerMove(e);
    if (!sim.hover) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    sim.pointer.down = true;
    sim.pointer.lastTile = `${sim.hover.tx},${sim.hover.ty}`;
    sim.pointer.lastHover = { ...sim.hover };
    sim.pointer.path = [];
    pointerAct(sim, gameRef.current, sim.hover.tx, sim.hover.ty, hooksRef.current);
  };
  const onPointerUp = (e) => {
    const s = simRef.current; if (!s) return;
    s.pointer.down = false; s.pointer.lastTile = null; s.pointer.lastHover = null;
    // let a row that's still being walked finish; a plain click has nothing queued
    if (!s.pointer.drag) s.pointer.path = [];
    if (e?.pointerType === 'touch') { s.hover = null; s.pointer.inside = false; } // no lingering reticle under a lifted finger
  };
  const onPointerLeave = () => { const s = simRef.current; if (s) { s.hover = null; s.pointer.inside = false; s.pointer.down = false; } };
  const onWheel = (e) => {
    const g = gameRef.current; if (modalRef.current) return;
    g.player.selected = (g.player.selected + (e.deltaY > 0 ? 1 : -1) + HOTBAR_SIZE) % HOTBAR_SIZE;
    notify(true);
  };

  const g = gameRef.current;
  const ui = {
    g, sim: simRef.current, notify, toast, setModal, sleep, sfx,
    feedback: (res) => {
      if (res?.sfx) sfx(res.sfx); if (res?.msg) toast(res.msg); else if (res?.float) toast(res.float);
      if (g.levelUps?.length) { g.levelUps.forEach(m => toast(m)); g.levelUps = []; sfx('fanfare'); }
      notify(true);
    },
    newGame: () => { window.__rhResetting = true; clearSave(); window.location.reload(); }, // skip the unload save, or the old game comes back
    travel: () => { const s = simRef.current; if (!s?.goal) return; if (s.goal.modal) setModal({ name: s.goal.modal, data: {} }); else if (s.goal.at) travelTo(s, s.goal.at); },
    layout, tapAt: (x, y) => {
      const s = simRef.current; if (!s || s.paused) return;
      const p = clientToCanvas(canvasRef.current, x, y);
      setPointer(s, p.x, p.y, p.inside);
      if (s.hover) pointerAct(s, gameRef.current, s.hover.tx, s.hover.ty, hooksRef.current);
      s.hover = null; s.pointer.inside = false;
    },
    muted, toggleMute: () => { setMuted(!muted); setMute(!muted); },
    float: (text) => { const s = simRef.current; if (s) floatText(s, g.player.x, g.player.y - 1.6, text); },
  };

  return (
    <div className={`app filter-${g.visualFilter} ${layout.compact ? 'compact' : 'roomy'} ${layout.portrait ? 'upright' : 'sideways'} ${layout.touch ? 'is-touch' : ''}`}>
      <div className="stage" ref={stageRef} onWheel={onWheel}>
        <canvas
          ref={canvasRef}
          className="game-canvas"
          onPointerMove={onPointerMove}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerLeave}
          onContextMenu={e => e.preventDefault()}
        />
        <canvas ref={textRef} className="text-canvas" aria-hidden="true" />
        <div className="fx-overlay" />
      </div>
      {layout.compact ? <CompactHUD ui={ui} /> : <HUD ui={ui} />}
      {layout.touch && <TouchControls input={inputRef} sim={simRef} ui={ui} />}
      <div className="toasts">{toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}</div>
      {modal && <Modals modal={modal} ui={ui} />}
    </div>
  );
}
