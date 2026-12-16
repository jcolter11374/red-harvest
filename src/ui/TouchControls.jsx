import React, { useEffect, useRef, useState } from 'react';

// On-screen controls for phones and tablets: a floating joystick on the left half of the
// screen, and action buttons on the right. Tapping the field still works too: a tap walks
// the chairman over and does the selected tool's job.
const coarse = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export default function TouchControls({ input, sim, ui }) {
  const [on, setOn] = useState(coarse);
  const [stick, setStick] = useState(null); // { cx, cy, kx, ky } in px for drawing
  const idRef = useRef(null);

  useEffect(() => {
    if (on) return;
    const first = () => setOn(true);
    window.addEventListener('touchstart', first, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', first);
  }, [on]);

  if (!on) return null;
  const R = 46; // joystick travel in px

  const setVec = (x, y) => { const s = input.current?.stick; if (s) { s.x = x; s.y = y; } };
  const start = (e) => {
    if (idRef.current != null) return;
    idRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setStick({ cx: e.clientX, cy: e.clientY, kx: e.clientX, ky: e.clientY });
    if (sim.current) sim.current.approach = null;
  };
  const move = (e) => {
    if (e.pointerId !== idRef.current || !stick) return;
    let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    setStick({ ...stick, kx: stick.cx + dx, ky: stick.cy + dy });
    setVec(dx / R, dy / R);
  };
  const end = (e) => {
    if (e.pointerId !== idRef.current) return;
    idRef.current = null; setStick(null); setVec(0, 0);
  };
  const press = (code) => (e) => { e.preventDefault(); input.current?.press(code); };
  const g = ui.g;

  return (
    <div className="touch">
      <div className="touch-pad" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        {stick
          ? <><div className="stick-base" style={{ left: stick.cx, top: stick.cy }} /><div className="stick-knob" style={{ left: stick.kx, top: stick.ky }} /></>
          : <div className="stick-hint">Drag here to walk</div>}
      </div>
      <div className="touch-buttons">
        <button className="tb tb-act" onPointerDown={press('KeyE')}>Act</button>
        <button className="tb" onPointerDown={press('KeyF')}>Eat</button>
        <button className={`tb ${g.sprintToggle ? 'on' : ''}`} onPointerDown={(e) => { e.preventDefault(); g.sprintToggle = !g.sprintToggle; ui.notify(true); }}>Run</button>
      </div>
      <div className="rotate-hint">Turn your phone sideways to farm</div>
    </div>
  );
}
