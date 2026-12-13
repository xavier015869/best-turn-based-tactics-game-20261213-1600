// Synthesised WebAudio: every sound is oscillators and filtered noise, so
// the game ships zero audio files. A slow ember-pad loop underpins battles;
// short motifs mark selections, hits, abilities and phase changes.

let ctx = null;
let master = null;
let muted = false;
let padTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startPad();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur, vol = 0.2, freq = 1200, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

// Ambient pad: two detuned triangles through a slow LFO gain, cycling a
// minor progression. Quiet enough to sit under everything.
const CHORDS = [[110, 164.8, 261.6], [87.3, 130.8, 220], [98, 146.8, 246.9], [110, 164.8, 329.6]];
let chordIdx = 0;
function startPad() {
  const play = () => {
    if (!ctx) return;
    for (const f of CHORDS[chordIdx % CHORDS.length]) tone(f, 4.6, 'triangle', 0.035);
    chordIdx++;
    padTimer = setTimeout(play, 4200);
  };
  play();
}

export const sfx = {
  select: () => tone(660, 0.09, 'triangle', 0.12, 880),
  move: () => { noise(0.08, 0.06, 500); tone(220, 0.08, 'sine', 0.05, 180); },
  step: () => noise(0.05, 0.045, 700),
  swing: () => noise(0.16, 0.14, 2400),
  bow: () => { noise(0.12, 0.1, 3200); tone(900, 0.14, 'sine', 0.06, 300); },
  hit: () => { noise(0.18, 0.22, 900); tone(140, 0.18, 'square', 0.1, 70); },
  crit: () => { noise(0.25, 0.28, 1600); tone(880, 0.3, 'sawtooth', 0.1, 220); },
  miss: () => noise(0.14, 0.08, 3800),
  magic: () => { tone(520, 0.4, 'sine', 0.14, 1560); tone(780, 0.4, 'triangle', 0.08, 2340, 0.05); },
  meteor: () => { tone(1200, 0.55, 'sawtooth', 0.07, 120); noise(0.7, 0.3, 300, 0.45); tone(60, 0.7, 'sine', 0.3, 34, 0.45); },
  heal: () => { tone(523, 0.35, 'sine', 0.12); tone(659, 0.35, 'sine', 0.12, null, 0.1); tone(784, 0.5, 'sine', 0.12, null, 0.2); },
  frost: () => { tone(1560, 0.35, 'triangle', 0.1, 620); noise(0.3, 0.08, 5200); },
  death: () => { tone(320, 0.5, 'triangle', 0.14, 60); noise(0.4, 0.1, 600); },
  banner: (hero) => {
    const notes = hero ? [392, 523, 659] : [330, 262, 196];
    notes.forEach((f, i) => tone(f, 0.32, 'triangle', 0.14, null, i * 0.11));
  },
  victory: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.15, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, null, i * 0.22)),
  ui: () => tone(520, 0.06, 'triangle', 0.08),
  error: () => tone(180, 0.16, 'square', 0.07, 140),
};
