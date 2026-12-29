/* Nibbleton: sound (audio.js). Everything is synthesised with WebAudio; there are no audio files.

   export const audio = { unlock(), setMuted(bool), muted, sfx(name, opts), music(district|null), tick(dt) }

   unlock()          create or resume the AudioContext; call it from a user gesture; safe to call any number of times.
   setMuted(b)       mute or unmute everything; the choice is kept in localStorage 'nibbleton.muted'. `muted` reads it.
   sfx(name, opts)   swallow {size 0..1, combo 0..}, grow, bump, wobble, eaten, clock, star {n 0..2}, win, lose,
                     count {n: items counted so far; optional}, ui. Unknown names are ignored.
   music(key|null)   title, market, orchard, harbour, fair, hilltop; null fades out; a new key cross-fades.
   tick(dt)          call once a frame; it schedules the music a little ahead (a slow timer does the same if it is not called).

   Nothing sounds before unlock(). No method throws. Without WebAudio the module is a silent no-op.
   audio._render(spec) is a test hook (dev/audio.html): it renders effects and tunes through the same code in an
   OfflineAudioContext. The game does not need it.

   Signal path:  effects ─────────────────┐
                 tune → low-pass → duck ──┴→ compressor → soft limiter → mute → out                                   */

const W = typeof window !== 'undefined' ? window : null;
const AC = W ? (W.AudioContext || W.webkitAudioContext) : null;
const KEY = 'nibbleton.muted';

const SFX_VOL = 0.8, MUSIC_VOL = 0.1;
const MAX_SFX = 20;        // sounding sources above which an effect is dropped
const BUSY_SFX = 13;       // above this an effect plays its one main source only
const MAX_ALL = 26;        // sounding sources above which a music note is dropped
const AHEAD = 0.3;         // seconds of music scheduled ahead of the clock

/* ------------------------------------------------------------------ the rig: one per AudioContext */

const WAVES = {            // harmonic amplitudes, fundamental first
  soft: [1, 0.25, 0.08],
  harp: [1, 0.4, 0.15, 0.05],
  flute: [1, 0.18, 0.06],
  pluck: [1, 0.6, 0.35, 0.2, 0.12, 0.06],
  bass: [1, 0.4, 0.12, 0.04],
  reed: [1, 0.7, 0.55, 0.42, 0.3, 0.22, 0.14, 0.08],
  organ: [1, 0.8, 0.45, 0.4, 0, 0.2, 0, 0.12],
  bell: [1, 0.45, 0.3, 0, 0.1, 0, 0.04],
  gulp: [1, 0.3, 0.1],
};

function makeRig(ctx) {
  const R = { ctx, v: [], last: {}, waves: {}, countN: 0, countT: -9, players: [] };
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  R.sfx = g(SFX_VOL);
  R.mus = g(MUSIC_VOL);
  R.duck = g(1);
  R.mute = g(1);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.Q.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.16;
  const post = g(0.62);    // takes back the make-up gain the compressor adds by itself
  const lim = ctx.createWaveShaper();
  const N = 1025, curve = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; curve[i] = 0.93 * Math.tanh(1.6 * x) / Math.tanh(1.6); }
  lim.curve = curve;       // the shaper clamps its input to ±1, so the output never passes ±0.93
  R.mus.connect(lp); lp.connect(R.duck); R.duck.connect(comp);
  R.sfx.connect(comp); comp.connect(post); post.connect(lim); lim.connect(R.mute); R.mute.connect(ctx.destination);

  const len = Math.floor(ctx.sampleRate * 1.5), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let s = 22222;           // a fixed seed, so renders repeat
  for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  R.noise = buf;

  for (const k in WAVES) {
    const h = WAVES[k], re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1);
    for (let i = 0; i < h.length; i++) im[i + 1] = h[i];
    R.waves[k] = ctx.createPeriodicWave(re, im);
  }
  R.lfo = ctx.createOscillator(); R.lfo.frequency.value = 5.2; R.lfo.start();   // shared vibrato
  return R;
}

/* How many sources sound at time t. Kept as a list of [start, end] so that it also works offline. */
function liveAt(R, t) {
  const now = R.ctx.currentTime, v = R.v;
  let n = 0, w = 0;
  for (let i = 0; i < v.length; i++) {
    const e = v[i];
    if (e[1] <= now) continue;
    v[w++] = e;
    if (e[0] <= t + 0.005 && e[1] > t) n++;
  }
  v.length = w;
  return n;
}

function done(R, src, t0, t1, nodes) {
  R.v.push([t0, t1]);
  src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* already gone */ } } };
}

function setWave(R, o, wave) {
  if (R.waves[wave]) o.setPeriodicWave(R.waves[wave]); else o.type = wave || 'sine';
}

/* One oscillator: pitch f0 → f1 over `glide` (default the whole length), fast rise, exponential fall. */
function tone(R, out, t, dur, vol, wave, f0, f1, atk, glide) {
  const c = R.ctx, o = c.createOscillator(), g = c.createGain();
  atk = atk || 0.004;
  setWave(R, o, wave);
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + (glide || dur));
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  done(R, o, t, t + dur, [o, g]);
  return o;
}

/* Filtered noise with the same envelope; the filter frequency can glide. */
function noise(R, out, t, dur, vol, ftype, f0, f1, q, atk) {
  const c = R.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  atk = atk || 0.003;
  s.buffer = R.noise; s.loop = true;
  f.type = ftype; f.frequency.setValueAtTime(f0, t); f.Q.value = q || 0.7;
  if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.02);
  done(R, s, t, t + dur, [s, f, g]);
}

/* A small bell: one oscillator with a few harmonics, struck and left to ring. */
function bell(R, out, t, f, vol, ring) { tone(R, out, t, ring, vol, 'bell', f, 0, 0.002); }

/* A sustained note with a swell: rise over atk, hold, fall over rel. */
function swell(R, out, t, dur, vol, wave, f0, f1, atk, rel) {
  const c = R.ctx, o = c.createOscillator(), g = c.createGain(), end = t + dur;
  setWave(R, o, wave);
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.setValueAtTime(vol, Math.max(t + atk, end - rel)); g.gain.linearRampToValueAtTime(0, end);
  o.connect(g); g.connect(out); o.start(t); o.stop(end + 0.02);
  done(R, o, t, end, [o, g]);
  return o;
}

function wobbleOn(R, osc, t, dur, rate, depth) {   // a decaying wobble on an oscillator's pitch (depth in Hz)
  const c = R.ctx, l = c.createOscillator(), g = c.createGain();
  l.frequency.value = rate;
  g.gain.setValueAtTime(depth, t); g.gain.exponentialRampToValueAtTime(Math.max(0.01, depth * 0.08), t + dur);
  l.connect(g); g.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.03);
  l.onended = () => { try { l.disconnect(); g.disconnect(); } catch (e) { /* gone */ } };
}

const jit = (f, cents) => f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
const semi = (n) => Math.pow(2, n / 12);

/* ------------------------------------------------------------------ effects */

const MIN_GAP = { swallow: 0.028, count: 0.022, bump: 0.08, wobble: 0.16, ui: 0.04, grow: 0.25, clock: 0.12, star: 0.1, eaten: 0.4, win: 1, lose: 1 };

const SFX = {
  /* The gulp: a rounded tone that dips and comes back up ("b-loop"). Small things are a high pip; big things are
     low and long, with a thud under them, and the biggest leave a short rumble. Each combo step is a semitone up. */
  swallow(R, out, t, o, busy) {
    const s = clamp(num(o.size, 0.2), 0, 1), combo = clamp(num(o.combo, 0), 0, 12);
    const f = jit(900 * Math.pow(2, -3.1 * s) * semi(combo), 22);
    const dur = 0.075 + 0.22 * s, vol = 0.42 + 0.2 * s;
    const c = R.ctx, osc = c.createOscillator(), g = c.createGain();
    setWave(R, osc, 'gulp');
    osc.frequency.setValueAtTime(f * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.42 * dur);
    osc.frequency.exponentialRampToValueAtTime(f * 1.32, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.setTargetAtTime(0, t + 0.45 * dur, 0.16 * dur);
    osc.connect(g); g.connect(out); osc.start(t); osc.stop(t + 1.5 * dur);
    done(R, osc, t, t + 1.2 * dur, [osc, g]);
    if (busy) return;
    if (s < 0.5) noise(R, out, t, 0.014, 0.1 * (1 - s), 'bandpass', Math.min(6000, f * 2.4), 0, 2);   // the lip smack
    if (s > 0.45) tone(R, out, t + 0.02, 0.2 + 0.12 * s, 0.75 * (s - 0.3), 'bass', 125, 44, 0.006, 0.16);   // thud
    if (s > 0.7) {
      noise(R, out, t + 0.03, 0.4 + 1.1 * (s - 0.7), 0.5 * s, 'lowpass', 190, 70, 0.7, 0.03);   // rumble
      duck(R, t, 0.5, 0.3 + 0.5 * (s - 0.7));
    } else if (s > 0.5) duck(R, t, 0.72, 0.2);
  },

  /* A size tier gained: root and fifth swell up an octave through a rising breath of noise, then a small bell. */
  grow(R, out, t) {
    swell(R, out, t, 0.5, 0.26, 'soft', 196, 392, 0.3, 0.12);
    swell(R, out, t, 0.5, 0.16, 'soft', 293.7, 587.3, 0.3, 0.12);
    noise(R, out, t, 0.5, 0.1, 'bandpass', 500, 2600, 1.2, 0.3);
    bell(R, out, t + 0.46, 784, 0.3, 0.5);
    bell(R, out, t + 0.54, 1174.7, 0.2, 0.6);
  },

  /* Two Nibbles bounce apart: a rubbery knock. */
  bump(R, out, t) {
    tone(R, out, t, 0.16, 0.5, 'soft', jit(230, 30), 105, 0.004, 0.1);
    tone(R, out, t, 0.07, 0.2, 'triangle', jit(340, 30), 250, 0.003);
    noise(R, out, t, 0.05, 0.25, 'lowpass', 700, 200, 0.7);
  },

  /* A too-big thing rocking on the rim: a springy boing with two wooden ticks. */
  wobble(R, out, t) {
    const f = jit(235, 40), o = tone(R, out, t, 0.38, 0.3, 'triangle', f, f * 0.92, 0.008);
    wobbleOn(R, o, t, 0.36, 11, 34);
    noise(R, out, t, 0.025, 0.2, 'bandpass', 950, 0, 7);
    noise(R, out, t + 0.14, 0.025, 0.13, 'bandpass', 780, 0, 7);
  },

  /* You were swallowed: a whoop sliding down, ending in a soft thump. */
  eaten(R, out, t) {
    const o = tone(R, out, t, 0.75, 0.42, 'soft', 720, 95, 0.02, 0.68);
    wobbleOn(R, o, t, 0.7, 13, 26);
    tone(R, out, t, 0.7, 0.14, 'triangle', 360, 48, 0.02, 0.66);
    tone(R, out, t + 0.66, 0.2, 0.4, 'bass', 110, 50, 0.005);
    noise(R, out, t + 0.66, 0.08, 0.16, 'lowpass', 500, 150, 0.7);
    duck(R, t, 0.5, 0.7);
  },

  /* Bonus seconds: a bright two-note chime with an echo of the upper note. */
  clock(R, out, t) {
    bell(R, out, t, 1568, 0.3, 0.6);
    bell(R, out, t + 0.1, 2093, 0.28, 0.8);
    bell(R, out, t + 0.3, 2093, 0.1, 0.5);
    noise(R, out, t, 0.012, 0.06, 'highpass', 5000);
  },

  /* A star lands: a quick three-note sparkle; opts.n (0, 1, 2) steps it up for the second and third star. */
  star(R, out, t, o) {
    const k = semi([0, 2, 4][clamp(Math.round(num(o.n, 0)), 0, 2)]);
    bell(R, out, t, 880 * k, 0.26, 0.35);
    bell(R, out, t + 0.06, 1318.5 * k, 0.26, 0.45);
    bell(R, out, t + 0.12, 1760 * k, 0.3, 0.8);
    noise(R, out, t + 0.12, 0.25, 0.035, 'highpass', 6500, 0, 0.7, 0.02);
  },

  /* Level passed: C E G up, a step to A, then a held C major chord with a bell on top. */
  win(R, out, t) {
    const st = 0.115, up = [523.25, 659.25, 784, 880];
    for (let i = 0; i < up.length; i++) tone(R, out, t + i * st, 0.2, 0.3, 'pluck', up[i], 0, 0.005);
    const t2 = t + 4 * st;
    swell(R, out, t2, 0.9, 0.2, 'organ', 523.25, 0, 0.02, 0.5);
    swell(R, out, t2, 0.9, 0.16, 'soft', 659.25, 0, 0.02, 0.5);
    swell(R, out, t2, 0.9, 0.16, 'soft', 784, 0, 0.02, 0.5);
    bell(R, out, t2, 1046.5, 0.3, 1.1);
    bell(R, out, t2 + 0.12, 1568, 0.14, 0.9);
    duck(R, t, 0.45, 1.3);
  },

  /* Level failed: three soft notes stepping down, the last one sagging. Kind, not harsh. */
  lose(R, out, t) {
    tone(R, out, t, 0.3, 0.3, 'soft', 392, 0, 0.015);
    tone(R, out, t + 0.24, 0.3, 0.3, 'soft', 329.6, 0, 0.015);
    tone(R, out, t + 0.48, 0.75, 0.34, 'soft', 261.6, 233.1, 0.015, 0.7);
    tone(R, out, t + 0.48, 0.7, 0.14, 'bass', 130.8, 116.5, 0.02, 0.7);
    duck(R, t, 0.5, 1.1);
  },

  /* One item lands on the end pile: a light tick. The pitch creeps up a quarter-tone an item (opts.n, or counted
     here when calls follow each other within 0.7 s), three octaves at most. */
  count(R, out, t, o, busy) {
    let n = num(o.n, -1);
    if (n < 0) { n = t - R.countT > 0.7 ? 0 : R.countN + 1; }
    R.countN = n; R.countT = t;
    const f = jit(700 * Math.pow(2, Math.min(n, 72) / 24), 8);
    tone(R, out, t, 0.05, 0.24, 'soft', f, f * 0.9, 0.002);
    if (!busy) noise(R, out, t, 0.008, 0.05, 'highpass', 4500);
  },

  /* A button: a soft tap. */
  ui(R, out, t) {
    tone(R, out, t, 0.05, 0.22, 'soft', 540, 390, 0.003);
    noise(R, out, t, 0.014, 0.06, 'lowpass', 1800, 600, 0.7);
  },
};

function duck(R, t, depth, hold) {
  const g = R.duck.gain;
  g.setTargetAtTime(depth, t, 0.025);
  g.setTargetAtTime(1, t + hold, 0.25);
}

function playSfx(R, name, opts, t) {
  if (!Object.prototype.hasOwnProperty.call(SFX, name)) return false;
  const gap = MIN_GAP[name] || 0.03, last = R.last[name];
  if (last !== undefined && t - last < gap && t >= last) return false;
  const n = liveAt(R, t);
  if (n >= MAX_SFX) return false;
  R.last[name] = t;
  SFX[name](R, R.sfx, t, opts && typeof opts === 'object' ? opts : {}, n >= BUSY_SFX);
  return true;
}

/* ------------------------------------------------------------------ tunes

   A tune is a chord a bar (or two: "C,D" splits the bar in halves), a melody a bar, and a style: which steps of the
   bar the bass, the chord stabs, the broken-chord notes and the shaker fall on. A step is an eighth note.
   Melody: "E5:2 G5:1 -:1" = note:length in steps, "-" is a rest. */

const PATCH = {
  box: { wave: 'soft', atk: 0.004, tau: 0.2, sus: 0, ring: 0.7, vol: 0.5 },
  pluck: { wave: 'pluck', atk: 0.003, tau: 0.1, sus: 0, ring: 0.4, vol: 0.5 },
  harp: { wave: 'harp', atk: 0.004, tau: 0.24, sus: 0, ring: 0.8, vol: 0.45 },
  flute: { wave: 'flute', atk: 0.045, tau: 0.25, sus: 0.8, rel: 0.12, vol: 0.5, vib: 7 },
  reed: { wave: 'reed', atk: 0.03, tau: 0.2, sus: 0.85, rel: 0.07, vol: 0.3, vib: 4, pair: 9 },
  reedlow: { wave: 'harp', atk: 0.02, tau: 0.2, sus: 0.8, rel: 0.06, vol: 0.4 },
  organ: { wave: 'organ', atk: 0.008, tau: 0.2, sus: 0.9, rel: 0.04, vol: 0.34 },
  bell: { wave: 'bell', atk: 0.002, tau: 0.42, sus: 0, ring: 1.5, vol: 0.5 },
  bass: { wave: 'bass', atk: 0.008, tau: 0.3, sus: 0.45, rel: 0.06, vol: 0.6 },
  pad: { wave: 'soft', atk: 0.3, tau: 0.3, sus: 1, rel: 0.5, vol: 0.5 },
};

const TUNES = {
  /* G major, 4/4, 96 beats a minute, 16 bars: a music-box tune over a broken-chord harp. */
  title: {
    step: 60 / 96 / 2, spb: 8, lead: 'box', bass: [[0, 'r', 4], [4, '5', 4]], bassVol: 0.7,
    arp: [[1, 0], [2, 1], [3, 2], [5, 1], [6, 2], [7, 1]], arpPatch: 'harp', arpVol: 0.4,
    chords: 'G Em C D G Em C,D G C G Am D G Em C,D G',
    tune: [
      'B4:2 D5:2 G5:3 D5:1', 'E5:2 B4:2 G4:4', 'C5:2 E5:2 G5:3 E5:1', 'F#5:2 D5:2 A4:4',
      'B4:2 D5:2 G5:3 A5:1', 'B5:2 G5:2 E5:4', 'C5:1 E5:1 G5:2 F#5:1 E5:1 D5:2', 'G5:6 -:2',
      'E5:2 G5:2 C6:3 G5:1', 'D5:2 G5:2 B5:4', 'C5:2 E5:2 A5:3 E5:1', 'F#5:2 A5:2 D5:4',
      'B4:2 D5:2 G5:3 D5:1', 'E5:2 G5:2 B5:4', 'C6:2 G5:2 A5:2 F#5:2', 'G5:6 -:2',
    ],
  },
  /* D major, 4/4, 126, 16 bars: plucked tune, bass on one and three, chord plucks on two and four, a soft shaker. */
  market: {
    step: 60 / 126 / 2, spb: 8, lead: 'pluck', gate: 0.9, bass: [[0, 'r', 2], [4, '5', 2]], bassVol: 0.8,
    comp: [[2, 1], [6, 1]], compPatch: 'pluck', compVol: 0.3, shaker: [1, 3, 5, 7],
    chords: 'D D G A D Bm Em A D D G A Bm G A D',
    tune: [
      'F#5:1 A5:1 D5:2 F#5:1 A5:1 D6:2', 'A5:1 F#5:1 D5:2 -:1 F#5:1 A5:2', 'G5:1 B5:1 D5:2 G5:1 B5:1 D6:2', 'C#6:1 A5:1 E5:2 -:1 E5:1 A5:2',
      'F#5:1 A5:1 D5:2 F#5:1 A5:1 D6:2', 'D6:1 B5:1 F#5:2 -:1 B5:1 D6:2', 'E6:1 B5:1 G5:2 E5:1 G5:1 B5:2', 'A5:2 C#6:2 E6:2 -:2',
      'D6:2 A5:1 F#5:1 A5:2 D5:2', 'F#5:2 A5:1 D6:1 A5:4', 'B5:2 G5:1 D5:1 G5:2 B5:2', 'A5:2 E5:1 C#5:1 E5:4',
      'B5:1 D6:1 F#6:2 D6:1 B5:1 F#5:2', 'G5:1 B5:1 D6:2 B5:1 G5:1 D5:2', 'E5:1 A5:1 C#6:1 E6:1 C#6:1 A5:1 E5:2', 'D5:2 F#5:1 A5:1 D6:2 -:2',
    ],
  },
  /* F major, 3/4, 132, 24 bars: a gentle waltz; flute-like tune, bass on one, harp chords on two and three. */
  orchard: {
    step: 60 / 132 / 2, spb: 6, vol: 0.62, lead: 'flute', gate: 0.92, bass: [[0, 'r', 3]], bassVol: 0.75,
    comp: [[2, 2], [4, 2]], compPatch: 'harp', compVol: 0.26,
    chords: 'F F Bb F Dm Gm C C F F Bb F Dm Gm C F Bb Bb F F Gm C F F',
    tune: [
      'A4:2 C5:2 F5:2', 'A5:4 F5:2', 'D5:2 F5:2 Bb5:2', 'A5:6', 'D5:2 F5:2 A5:2', 'Bb5:4 G5:2', 'E5:2 G5:2 C6:2', 'G5:4 -:2',
      'A4:2 C5:2 F5:2', 'A5:4 C6:2', 'D6:2 Bb5:2 F5:2', 'A5:6', 'D5:2 F5:2 A5:2', 'G5:2 Bb5:2 D6:2', 'C6:2 Bb5:2 G5:2', 'F5:6',
      'Bb5:4 D6:2', 'F5:4 Bb5:2', 'A5:4 C6:2', 'F5:4 C5:2', 'G5:2 A5:2 Bb5:2', 'C6:4 E5:2', 'F5:6', 'C5:2 A4:2 C5:2',
    ],
  },
  /* A major, 6/8, 76 dotted quarters a minute, 24 bars: a lilting tune on a reed patch (two oscillators a few cents
     apart, like an accordion), bass on the two beats, a soft chord before each. */
  harbour: {
    step: 60 / 76 / 3, spb: 6, vol: 0.85, lead: 'reed', gate: 0.9, shift: -12, bass: [[0, 'r', 2], [3, '5', 2]], bassVol: 0.8,
    comp: [[2, 1], [5, 1]], compPatch: 'reedlow', compVol: 0.22,
    chords: 'A A D A F#m D E E D A D A Bm Bm E E A A D A F#m D,E A A',
    tune: [
      'E5:2 A5:1 C#6:2 A5:1', 'E5:2 A5:1 E5:3', 'F#5:2 A5:1 D6:2 A5:1', 'C#6:2 A5:1 E5:3',
      'C#6:2 A5:1 F#5:2 A5:1', 'D6:2 A5:1 F#5:3', 'E5:2 G#5:1 B5:2 G#5:1', 'B5:3 E5:3',
      'A5:2 D6:1 F#6:2 D6:1', 'E6:2 C#6:1 A5:3', 'F#5:2 A5:1 D6:3', 'C#6:2 A5:1 E5:3',
      'D6:2 B5:1 F#5:2 B5:1', 'D6:3 B5:3', 'E5:1 G#5:1 B5:1 E6:2 B5:1', 'G#5:3 E5:2 E5:1',
      'E5:2 A5:1 C#6:2 E6:1', 'E6:2 C#6:1 A5:3', 'D6:2 F#6:1 D6:2 A5:1', 'C#6:2 E6:1 C#6:3',
      'F#5:1 A5:1 C#6:1 F#6:2 C#6:1', 'D6:2 A5:1 B5:2 G#5:1', 'A5:2 C#6:1 E6:2 C#6:1', 'A5:5 -:1',
    ],
  },
  /* C major, 4/4 felt in two, 132, 16 bars: an organ-like oompah; bass on one and three, chords on two and four. */
  fair: {
    step: 60 / 132 / 2, spb: 8, vol: 0.88, lead: 'organ', gate: 0.8, bass: [[0, 'r', 2], [4, '5', 2]], bassVol: 0.85,
    comp: [[2, 1.4], [6, 1.4]], compPatch: 'organ', compVol: 0.3,
    chords: 'C C F C G G C C F F C Am Dm G C C',
    tune: [
      'E5:1 G5:1 C6:2 G5:1 E5:1 C5:2', 'E5:2 G5:2 E5:4', 'F5:1 A5:1 C6:2 A5:1 F5:1 C5:2', 'E5:2 G5:2 C6:4',
      'D6:1 B5:1 G5:2 B5:1 G5:1 D5:2', 'G5:2 B5:2 D6:4', 'E6:1 C6:1 G5:2 C6:1 G5:1 E5:2', 'C5:2 E5:2 G5:2 -:2',
      'A5:2 C6:1 A5:1 F5:2 A5:2', 'C6:2 A5:2 F5:4', 'G5:2 C6:1 G5:1 E5:2 G5:2', 'A5:2 C6:2 E6:4',
      'D6:1 A5:1 F5:2 D5:1 F5:1 A5:2', 'B5:1 D6:1 G5:2 B5:1 G5:1 D5:2', 'C6:2 G5:1 E5:1 G5:2 C6:2', 'C6:4 -:4',
    ],
  },
  /* E flat major, 4/4, 76, 16 bars: slow bell tune (mostly pentatonic) over a held pad and a quiet broken chord. */
  hilltop: {
    step: 60 / 76 / 2, spb: 8, lead: 'bell', bass: [[0, 'r', 7]], bassVol: 0.5,
    pad: true, padVol: 0.2, arp: [[0, 0], [2, 1], [4, 2], [6, 1]], arpPatch: 'box', arpVol: 0.3,
    chords: 'Eb Cm Ab Bb Eb Cm Ab Bb Ab Eb Fm Bb Eb Cm Ab,Bb Eb',
    tune: [
      'G5:4 Bb5:4', 'Eb6:6 C6:2', 'C6:4 Ab5:2 Eb5:2', 'F5:6 -:2', 'G5:4 Bb5:2 Eb6:2', 'C6:4 G5:4', 'Ab5:2 C6:2 Eb6:4', 'D6:4 Bb5:4',
      'C6:2 Eb6:2 Ab5:4', 'Bb5:2 G5:2 Eb5:4', 'F5:2 Ab5:2 C6:4', 'Bb5:6 F5:2', 'G5:4 Bb5:4', 'Eb6:4 G5:4', 'Ab5:2 C6:2 Bb5:2 F5:2', 'Eb5:8',
    ],
  },
};

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (a) => (a === '#' ? 1 : a === 'b' ? -1 : 0);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function compile(T) {
  if (T.bars) return T;
  T.bars = T.chords.split(' ').map((bar) => bar.split(',').map((name) => {
    const m = /^([A-G])([#b]?)(m?)/.exec(name), pc = (PC[m[1]] + acc(m[2]) + 12) % 12, third = m[3] ? 3 : 4;
    const low = 40 + ((pc - 4 + 12) % 12);                                   // bass root in E2..D#3
    const fifth = low + 7 > 54 ? low - 5 : low + 7;
    const up = [0, third, 7].map((iv) => 55 + ((pc + iv - 7 + 24) % 12)).sort((a, b) => a - b);   // triad within G3..F#4
    return { low, fifth, up };
  }));
  T.notes = [];                                                              // per step: [midi, length in steps]
  T.total = T.bars.length * T.spb;
  for (let i = 0; i < T.total; i++) T.notes.push(null);
  T.tune.forEach((bar, b) => {
    let s = b * T.spb;
    for (const tok of bar.split(' ')) {
      const p = tok.split(':'), n = parseFloat(p[1]), m = /^([A-G])([#b]?)(\d)$/.exec(p[0]);
      if (m && s < T.total) T.notes[s] = [PC[m[1]] + acc(m[2]) + 12 * (parseInt(m[3], 10) + 1) + (T.shift || 0), n];
      s += n;
    }
  });
  return T;
}

/* One note of a tune. Envelope: rise, settle toward the sustain level, release at the end of the note
   (struck patches ring on for `ring` seconds whatever the note length). */
function note(R, out, t, dur, midi, patchName, vol) {
  if (liveAt(R, t) >= MAX_ALL) return;
  const P = PATCH[patchName], c = R.ctx, g = c.createGain(), v = P.vol * vol, f = hz(midi);
  const end = P.ring ? t + Math.max(dur, P.ring) : t + Math.max(dur, P.atk + 0.02), rel = P.rel || 0.05;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + P.atk);
  g.gain.setTargetAtTime(v * P.sus, t + P.atk, P.tau);
  g.gain.setTargetAtTime(0, end, rel / 4);
  g.connect(out);
  const nodes = [g], n = P.pair ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator();
    setWave(R, o, P.wave);
    o.frequency.value = f; o.detune.value = i ? P.pair : 0;
    if (P.vib) { const vg = c.createGain(); vg.gain.value = P.vib; R.lfo.connect(vg); vg.connect(o.detune); nodes.push(vg); }
    o.connect(g); o.start(t); o.stop(end + rel + 0.02);
    nodes.push(o);
    if (i === 0) done(R, o, t, end + rel, nodes);
    else R.v.push([t, end + rel]);
  }
}

function playStep(R, P, i, t) {
  const T = P.tune, sd = T.step, s = i % T.spb, bar = T.bars[Math.floor(i / T.spb)];
  const seg = T.spb / bar.length, ch = bar[Math.floor(s / seg)], first = ch === bar[0], out = P.out;
  const ln = T.notes[i];
  if (ln) note(R, out, t, ln[1] * sd * (T.gate || 1), ln[0], T.lead, 1);
  for (const b of T.bass) if (b[0] === s) note(R, out, t, Math.min(b[2], seg) * sd * 0.9, b[1] === '5' && first ? ch.fifth : ch.low, 'bass', T.bassVol);
  if (T.comp) for (const k of T.comp) if (k[0] === s) for (const m of ch.up) note(R, out, t, k[1] * sd * 0.8, m, T.compPatch, T.compVol);
  if (T.arp) for (const a of T.arp) if (a[0] === s) note(R, out, t, sd * 2, ch.up[a[1]] + 12, T.arpPatch, T.arpVol);
  if (T.pad && s % seg === 0) for (const m of ch.up) note(R, out, t, seg * sd * 0.98, m, 'pad', T.padVol);
  if (T.shaker && T.shaker.indexOf(s) >= 0 && liveAt(R, t) < MAX_ALL) noise(R, out, t, 0.035, 0.05, 'highpass', 6500, 0, 0.7, 0.004);
}

function startPlayer(R, key, t, fade) {
  const T = compile(TUNES[key]), out = R.ctx.createGain(), vol = T.vol || 1;
  out.gain.setValueAtTime(fade > 0 ? 0 : vol, t);
  if (fade > 0) out.gain.linearRampToValueAtTime(vol, t + fade);
  out.connect(R.mus);
  const P = { key, tune: T, out, i: 0, next: t + 0.08, dead: 0 };
  R.players.push(P);
  return P;
}

function stopPlayer(R, P, t, fade) {
  if (P.dead) return;
  P.dead = t + fade + 0.1;
  try {
    P.out.gain.cancelScheduledValues(t);
    P.out.gain.setTargetAtTime(0, t, fade / 4);
  } catch (e) { /* the player still dies on time */ }
}

function pumpRig(R, muted) {
  const now = R.ctx.currentTime;
  for (let k = R.players.length - 1; k >= 0; k--) {
    const P = R.players[k];
    if (P.dead) {
      if (now > P.dead) { try { P.out.disconnect(); } catch (e) { /* gone */ } R.players.splice(k, 1); }
      continue;
    }
    if (P.next < now - 0.02) P.next = now + 0.06;          // the clock ran on without us (a stalled tab): pick up from here
    while (P.next < now + AHEAD) {
      if (!muted) playStep(R, P, P.i, P.next);
      P.next += P.tune.step; P.i = (P.i + 1) % P.tune.total;
    }
  }
}

/* ------------------------------------------------------------------ the live module */

let rig = null, dead = !AC, muted = false, want = null, timer = 0, hooked = false;

try { muted = !!W && W.localStorage.getItem(KEY) === '1'; } catch (e) { muted = false; }

function safe(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return undefined; } }; }

function running() { return !!rig && rig.ctx.state === 'running'; }

function resume() {
  if (!rig || rig.ctx.state === 'running' || rig.ctx.state === 'closed' || (W.document && W.document.hidden)) return;
  const p = rig.ctx.resume();
  if (p && p.then) p.then(applyMusic, () => {});
}

function current() { for (const P of rig.players) if (!P.dead) return P; return null; }

function applyMusic() {
  if (!running()) return;
  const now = rig.ctx.currentTime, cur = current();
  if (cur && cur.key === want) return;
  if (cur) stopPlayer(rig, cur, now, 0.9);
  if (want) startPlayer(rig, want, now, cur ? 0.7 : 0.25);
}

function pump() { if (running()) { applyMusic(); pumpRig(rig, muted); } }

function onVisibility() {
  if (!rig) return;
  if (W.document.hidden) { if (rig.ctx.state === 'running') rig.ctx.suspend(); } else resume();
}

export const audio = {
  unlock: safe(() => {
    if (dead) return;
    if (!rig) {
      try { rig = makeRig(new AC()); } catch (e) { rig = null; dead = true; return; }
      rig.mute.gain.value = muted ? 0 : 1;
    }
    if (!hooked) {
      hooked = true;
      W.document.addEventListener('visibilitychange', safe(onVisibility));
      W.addEventListener('pageshow', safe(onVisibility));
      timer = W.setInterval(safe(pump), 100);                // keeps the music going if tick() is not called
    }
    resume();
    pump();
  }),

  setMuted: safe((b) => {
    muted = !!b;
    try { W.localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* private mode: the choice lasts the session */ }
    if (rig) {
      const g = rig.mute.gain, t = rig.ctx.currentTime;
      g.cancelScheduledValues(t); g.setTargetAtTime(muted ? 0 : 1, t, 0.02);
    }
  }),

  get muted() { return muted; },
  set muted(b) { audio.setMuted(b); },

  sfx: safe((name, opts) => {
    if (muted || !running()) return;
    playSfx(rig, String(name), opts, rig.ctx.currentTime + 0.004);
  }),

  music: safe((key) => {
    want = typeof key === 'string' && Object.prototype.hasOwnProperty.call(TUNES, key) ? key : null;
    applyMusic();
  }),

  tick: safe(() => { pump(); }),

  /* Test hook. spec = { sfx: [{ name, opts, t }], music: key, seconds, rate } → Promise of
     { data: Float32Array, rate, played: effects accepted, maxLive: most sources sounding at once }. */
  _render(spec) {
    const OAC = W && (W.OfflineAudioContext || W.webkitOfflineAudioContext);
    if (!OAC) return Promise.reject(new Error('no OfflineAudioContext'));
    const rate = spec.rate || 44100, secs = spec.seconds || 1, ctx = new OAC(1, Math.ceil(secs * rate), rate), R = makeRig(ctx);
    let played = 0;
    if (spec.music) {
      const P = startPlayer(R, spec.music, 0, 0);
      P.next = 0.05;
      while (P.next < secs) { playStep(R, P, P.i, P.next); P.next += P.tune.step; P.i = (P.i + 1) % P.tune.total; }
    }
    for (const e of spec.sfx || []) if (playSfx(R, e.name, e.opts, 0.05 + (e.t || 0))) played++;
    const ev = [];
    for (const e of R.v) { ev.push([e[0], 1], [e[1], -1]); }
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let live = 0, maxLive = 0;
    for (const e of ev) { live += e[1]; if (live > maxLive) maxLive = live; }
    return ctx.startRendering().then((buf) => ({ data: buf.getChannelData(0), rate, played, maxLive }));
  },
  _tunes: TUNES,
  /* Test hook: the largest sample at the output over the last 46 ms (the first call starts the listening). */
  _peak() {
    try {
      if (!rig) return 0;
      if (!rig.probe) { rig.probe = rig.ctx.createAnalyser(); rig.probe.fftSize = 2048; rig.mute.connect(rig.probe); rig.probeData = new Float32Array(2048); }
      rig.probe.getFloatTimeDomainData(rig.probeData);
      let m = 0;
      for (let i = 0; i < 2048; i++) { const a = Math.abs(rig.probeData[i]); if (a > m) m = a; }
      return m;
    } catch (e) { return -1; }
  },
  _state() { return { context: !!rig, state: rig ? rig.ctx.state : 'none', muted, want, players: rig ? rig.players.length : 0, timer: !!timer, dead }; },
};
