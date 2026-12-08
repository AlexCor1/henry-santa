// Tiny synth sound effects with WebAudio, no audio files needed.
import { settings, setSetting } from './settings.js';
let ctx = null;

export const isMuted = () => !settings.sfx;
export function toggleMute() { setSetting('sfx', !settings.sfx); return !settings.sfx; }
/** Browsers only allow audio after a user gesture: call this from the first tap. */
export function unlockAudio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  if (!musicTimer) musicTimer = setInterval(scheduleMusic, 120);
}

/** App hidden: silence everything. resumeAudio() brings it back if it was playing. */
let wasRunning = false;
export function pauseAudio() { wasRunning = ctx?.state === 'running'; if (wasRunning) ctx.suspend(); }
export function resumeAudio() { if (wasRunning && ctx) { ctx.resume(); nextAt = 0; } }

function tone(freq, dur, { type = 'square', vol = 0.12, slide = 0, delay = 0, at = 0, out = null } = {}) {
  const t = at || ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out || ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, delay = 0) {
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 1800;
  src.buffer = buf; g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

const SOUNDS = {
  punch: () => { noise(0.07, 0.18); tone(140, 0.09, { type: 'sine', vol: 0.25, slide: -80 }); },
  crit: () => { noise(0.1, 0.22); tone(180, 0.12, { type: 'sine', vol: 0.3, slide: -120 }); tone(1200, 0.12, { vol: 0.06, slide: 600 }); },
  kill: () => { noise(0.18, 0.12); tone(300, 0.15, { type: 'triangle', vol: 0.12, slide: -200 }); },
  coin: () => { tone(988, 0.06, { vol: 0.06 }); tone(1319, 0.12, { vol: 0.06, delay: 0.06 }); },
  buy: () => { tone(520, 0.08, { vol: 0.08, slide: 400 }); tone(1040, 0.08, { vol: 0.05, delay: 0.07 }); },
  level: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.35 : 0.1, { vol: 0.09, delay: i * 0.08 })),
  boss: () => { tone(110, 0.6, { type: 'sawtooth', vol: 0.1, slide: -40 }); tone(165, 0.6, { type: 'sawtooth', vol: 0.06, slide: -60, delay: 0.05 }); },
  fizz: () => { noise(0.35, 0.12); tone(300, 0.3, { type: 'sine', vol: 0.06, slide: 900, delay: 0.05 }); },
  power: () => { noise(0.3, 0.3); tone(90, 0.4, { type: 'sine', vol: 0.4, slide: -60 }); tone(60, 0.5, { type: 'square', vol: 0.08, slide: -30 }); },
  sugar: () => [523, 784, 1047, 1568, 2093].forEach((f, i) => tone(f, 0.12, { type: 'square', vol: 0.07, delay: i * 0.05 })),
  combo: () => tone(880, 0.05, { vol: 0.04, slide: 300 }),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.12, delay: i * 0.15 })),
};

export function sfx(name) {
  if (!settings.sfx || !ctx) return;
  try { SOUNDS[name]?.(); } catch { /* audio is optional */ }
}

export const buzz = pattern => { if (settings.vibe) navigator.vibrate?.(pattern); };

// ---------- music: a small chiptune loop per area, made from a seeded pattern ----------
// Each area has its own scale, tempo and lead pattern. Quiet on purpose: it sits under the sound effects.
const SONGS = [
  { bpm: 112, root: 196, scale: [0, 2, 4, 7, 9], seed: 3 },   // meadow: bright pentatonic
  { bpm: 100, root: 174.6, scale: [0, 2, 3, 7, 8], seed: 7 },  // autumn: a bit wistful
  { bpm: 92, root: 220, scale: [0, 3, 5, 7, 10], seed: 11 },   // snow: slow minor
  { bpm: 120, root: 164.8, scale: [0, 1, 4, 5, 7, 8], seed: 5 }, // desert
  { bpm: 132, root: 207.7, scale: [0, 3, 5, 6, 7, 10], seed: 13 }, // city: fast and funky
  { bpm: 140, root: 146.8, scale: [0, 1, 3, 6, 7], seed: 17 },  // volcano: tense
];
let musicTimer = 0, song = 0, step = 0, nextAt = 0, musicGain = null, pattern = null;
function makePattern(sg) {
  let r = sg.seed;
  const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const lead = Array.from({ length: 32 }, (_, i) => (i % 2 && rnd() < 0.45) ? null : sg.scale[Math.floor(rnd() * sg.scale.length)] + (rnd() < 0.3 ? 12 : 0));
  const bass = [0, 0, 7, 0, 5, 5, 7, 3].map(v => sg.scale.includes(v) ? v : sg.scale[0]);
  return { lead, bass };
}
export function setSong(i) {
  i = ((i % SONGS.length) + SONGS.length) % SONGS.length;
  if (i === song && pattern) return;
  song = i; pattern = makePattern(SONGS[i]); step = 0;
}
function scheduleMusic() {
  if (!ctx || ctx.state !== 'running') return;
  if (!musicGain) { musicGain = ctx.createGain(); musicGain.connect(ctx.destination); }
  musicGain.gain.value = settings.music ? 0.5 : 0;
  if (!settings.music) { nextAt = 0; return; }
  if (!pattern) setSong(song);
  const sg = SONGS[song], dt = 60 / sg.bpm / 2; // eighth notes
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.4) {
    const n = pattern.lead[step % 32];
    if (n !== null) tone(sg.root * 2 ** (n / 12) * 2, dt * 0.9, { type: 'square', vol: 0.025, at: nextAt, out: musicGain });
    if (step % 4 === 0) tone(sg.root * 2 ** (pattern.bass[(step / 4) % 8] / 12) / 2, dt * 3.5, { type: 'triangle', vol: 0.07, at: nextAt, out: musicGain });
    if (step % 8 === 4) noiseAt(nextAt, 0.04, 0.03);
    nextAt += dt; step++;
  }
}
function noiseAt(t, dur, vol) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = vol;
  src.connect(g).connect(musicGain); src.start(t);
}
