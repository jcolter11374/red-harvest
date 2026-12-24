import React, { useRef, useState } from 'react';

// On-screen controls for phones and tablets: a joystick on the left and action buttons on the
// right. Tapping the field works too: a tap walks the chairman over and does the job there.
export default function TouchControls({ input, sim, ui }) {
  const [stick, setStick] = useState(null); // { cx, cy, kx, ky } in px for drawing
  const start = useRef(null);               // the finger on the pad: { id, x, y, t, moved }
  const R = 46; // joystick travel in px

  const setVec = (x, y) => { const s = input.current?.stick; if (s) { s.x = x; s.y = y; } };
  const down = (e) => {
    if (start.current) return;
    start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setStick({ cx: e.clientX, cy: e.clientY, kx: e.clientX, ky: e.clientY });
  };
  const move = (e) => {
    const s = start.current;
    if (e.pointerId !== s?.id) return;
    let dx = e.clientX - s.x, dy = e.clientY - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) s.moved = true;
    if (d > R) { dx *= R / d; dy *= R / d; }
    setStick({ cx: s.x, cy: s.y, kx: s.x + dx, ky: s.y + dy });
    if (s.moved) setVec(dx / R, dy / R);
  };
  const up = (e) => {
    const s = start.current;
    if (e.pointerId !== s?.id) return;
    start.current = null; setStick(null); setVec(0, 0);
    // held sideways, the pad lies over the field: a quick tap there is meant for the tile
    if (!s.moved && e.type === 'pointerup' && e.timeStamp - s.t < 300 && !ui.layout.portrait) ui.tapAt(e.clientX, e.clientY);
  };
  const press = (code) => (e) => { e.preventDefault(); input.current?.press(code); };
  const hold = (on) => (e) => {
    e.preventDefault();
    if (!input.current) return;
    input.current.act.held = on;
    if (on) { e.currentTarget.setPointerCapture?.(e.pointerId); input.current.press('Space'); }
  };
  const { g } = ui;
  const s = sim.current;
  const fishing = s?.fishing;
  const bite = fishing && fishing.t >= fishing.biteAt;
  const aim = s?.aim?.ctx;
  const can = aim && !aim.info && aim.ok;
  const label = fishing ? (bite ? 'Pull!' : 'Wait…') : aim && !aim.info ? (aim.ok || !aim.need ? aim.label : `Need ${aim.need}`) : 'Act';

  return (
    <div className="touch">
      <div className="touch-pad" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {stick
          ? <><div className="stick-base" style={{ left: stick.cx, top: stick.cy }} /><div className="stick-knob" style={{ left: stick.kx, top: stick.ky }} /></>
          : <div className="stick-rest"><i /></div>}
      </div>
      <div className="touch-buttons">
        <button className={`tb tb-act ${bite ? 'bite' : can || fishing ? 'ready' : ''}`} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)}>{label}</button>
        {g.player.onTractor
          ? <button className="tb" onPointerDown={press('KeyE')}>Get off</button>
          : <button className="tb" onPointerDown={press('KeyF')}>Eat</button>}
        <button className={`tb ${g.sprintToggle ? 'on' : ''}`} onPointerDown={(e) => { e.preventDefault(); g.sprintToggle = !g.sprintToggle; ui.notify(true); }}>Run</button>
      </div>
    </div>
  );
}
