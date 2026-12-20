// Syntezowane efekty dźwiękowe (Web Audio) — bez plików audio.
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slideTo?: number) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  click: () => tone(520, 0, 0.07, 'triangle', 0.07, 680),
  pop: () => tone(380, 0, 0.12, 'sine', 0.12, 760),
  join: () => {
    tone(523, 0, 0.12, 'triangle', 0.1);
    tone(784, 0.09, 0.18, 'triangle', 0.1);
  },
  leave: () => {
    tone(600, 0, 0.12, 'triangle', 0.08);
    tone(400, 0.1, 0.2, 'triangle', 0.08);
  },
  turn: () => {
    tone(660, 0, 0.1, 'square', 0.05);
    tone(990, 0.1, 0.16, 'square', 0.05);
  },
  clue: () => tone(300, 0, 0.18, 'sine', 0.14, 900),
  tick: () => tone(1200, 0, 0.04, 'square', 0.03),
  vote: () => {
    tone(220, 0, 0.1, 'sawtooth', 0.05, 440);
    tone(880, 0.08, 0.1, 'triangle', 0.08);
  },
  drum: () => {
    for (let i = 0; i < 14; i++) tone(110 + i * 6, i * 0.16, 0.08, 'triangle', 0.05 + i * 0.006);
  },
  reveal: () => {
    tone(196, 0, 0.5, 'sawtooth', 0.06, 392);
    tone(392, 0.2, 0.6, 'triangle', 0.1, 784);
  },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.11)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.35, 'sawtooth', 0.06)),
  start: () => [262, 330, 392, 523, 659].forEach((f, i) => tone(f, i * 0.07, 0.2, 'square', 0.05)),
};
