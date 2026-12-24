// Tiny Web Audio synth for feedback blips. No asset files needed.
let ctx = null;
let muted = false;
export function setMuted(m) { muted = m; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'square', vol = 0.06, slide = 0, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08, delay = 0) {
  const a = ac(); if (!a || muted) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = a.createBufferSource(), g = a.createGain();
  s.buffer = buf; g.gain.value = vol; s.connect(g).connect(a.destination); s.start(a.currentTime + delay);
}
const SFX = {
  till: () => { noise(0.12, 0.1); tone(110, 0.1, 'triangle', 0.05, -40); },
  water: () => { noise(0.25, 0.04); tone(600, 0.15, 'sine', 0.03, -300); },
  plant: () => tone(520, 0.08, 'triangle', 0.05, 200),
  harvest: () => { tone(660, 0.07, 'square', 0.04); tone(880, 0.1, 'square', 0.04, 0, 0.07); },
  cut: () => noise(0.08, 0.07),
  chop: () => { noise(0.06, 0.12); tone(180, 0.08, 'square', 0.05, -60); },
  rock: () => { noise(0.1, 0.12); tone(90, 0.12, 'square', 0.06, -30); },
  deny: () => tone(150, 0.12, 'square', 0.04, -40),
  pickup: () => tone(780, 0.08, 'triangle', 0.05, 300),
  coin: () => { tone(988, 0.06, 'square', 0.035); tone(1319, 0.12, 'square', 0.035, 0, 0.06); },
  deliver: () => { tone(392, 0.1, 'square', 0.04); tone(523, 0.1, 'square', 0.04, 0, 0.1); tone(659, 0.18, 'square', 0.04, 0, 0.2); },
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.045, 0, i * 0.12)),
  door: () => { tone(220, 0.08, 'triangle', 0.05); tone(160, 0.1, 'triangle', 0.05, 0, 0.08); },
  feed: () => noise(0.18, 0.05),
  pet: () => tone(700, 0.12, 'sine', 0.05, 200),
  love: () => [660, 880, 1100].forEach((f, i) => tone(f, 0.1, 'sine', 0.05, 0, i * 0.08)),
  blip: () => tone(600, 0.05, 'square', 0.03),
  eat: () => { tone(300, 0.06, 'triangle', 0.05); tone(340, 0.06, 'triangle', 0.05, 0, 0.09); },
  cook: () => { noise(0.3, 0.04); tone(440, 0.15, 'triangle', 0.04, 0, 0.2); },
  craft: () => { noise(0.05, 0.1); noise(0.05, 0.1, 0.12); tone(500, 0.1, 'square', 0.04, 0, 0.24); },
  splash: () => noise(0.3, 0.06),
  bite: () => { noise(0.08, 0.08); tone(1040, 0.07, 'square', 0.05); tone(1040, 0.07, 'square', 0.05, 0, 0.12); },
  catch: () => { noise(0.2, 0.06); tone(880, 0.15, 'square', 0.04, 220, 0.15); },
  sleep: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.05, 0, i * 0.25)),
  engine: () => { tone(60, 0.5, 'sawtooth', 0.05, 40); },
  telegraph: () => [0, 0.1, 0.2, 0.45, 0.55].forEach(d => tone(1200, 0.06, 'square', 0.03, 0, d)),
};
export function sfx(name) { try { SFX[name]?.(); } catch { /* audio optional */ } }
