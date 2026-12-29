/* Rumpus Run: sound (audio.js). Everything is synthesised with WebAudio; there are no audio files.

   export const audio = { unlock(), setMuted(bool), muted, sfx(name, opts), music(key|null), tick(dt) }

   unlock()          create or resume the AudioContext; call it from a user gesture; safe to call any number of times.
   setMuted(b)       mute or unmute everything with a short ramp. Nothing is stored here: the game saves the setting.
   sfx(name, opts)   shoot, hit, gate_good {n 0..1}, gate_bad, gate_grow, swap, mystery, rate, join {n 1..30}, cage, gold,
                     ouch, fall, clash, boss_warn, boss_stomp, boss_sweep, boss_summon, boss_hit, boss_down, tower,
                     step {n 0..150}, landing {n 1..}, chest, confetti, coin, star {n 0..2}, win, lose, ui, buy, deny, equip.
                     Unknown names are ignored. The frequent ones are rate-limited here.
   music(key|null)   title, studio, toyshelf, kitchen, garden, rooftop, boss, stairs; null fades out; a new key
                     cross-fades; the same key again does nothing.
   tick(dt)          call once a frame; it schedules the music a little ahead (a slow timer does the same if it is not called).

   Nothing sounds before unlock(). No method throws. Without WebAudio the module is a silent no-op.
   audio._render(spec) is a test hook (dev/audio.html): it renders effects and tunes through the same code in an
   OfflineAudioContext. The game does not need it.

   Signal path:  effects ─────────────────┐
                 tune → low-pass → duck ──┴→ compressor → soft limiter → mute → out                                   */

const W = typeof window !== 'undefined' ? window : null;
const AC = W ? (W.AudioContext || W.webkitAudioContext) : null;

const SFX_VOL = 0.8, MUSIC_VOL = 0.095;
const MAX_SFX = 22;        // sounding sources above which an effect is dropped
const BUSY_SFX = 13;       // above this a frequent effect plays its one main source only
const MAX_ALL = 28;        // sounding sources above which a music note is dropped
const AHEAD = 0.3;         // seconds of music scheduled ahead of the clock

/* ------------------------------------------------------------------ the rig: one per AudioContext */

const WAVES = {            // harmonic amplitudes, fundamental first
  soft: [1, 0.2, 0.06],
  mallet: [1, 0, 0, 0.3, 0, 0, 0, 0, 0, 0.08],
  tine: [1, 0, 0.12, 0, 0, 0.25, 0, 0, 0.06],
  pluck: [1, 0.55, 0.3, 0.18, 0.1, 0.05],
  harp: [1, 0.35, 0.12, 0.04],
  flute: [1, 0.22, 0.05],
  clar: [1, 0, 0.45, 0, 0.2, 0, 0.1, 0, 0.05],
  brass: [1, 0.75, 0.6, 0.45, 0.3, 0.2, 0.12, 0.07],
  stab: [1, 0.6, 0.3, 0.35, 0, 0.15],
  bass: [1, 0.45, 0.15, 0.05],
  bell: [1, 0.5, 0, 0.22, 0, 0.08, 0, 0.03],
};

function makeRig(ctx) {
  const R = { ctx, v: [], last: {}, waves: {}, growN: 0, growT: -9, players: [] };
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  R.sfx = g(SFX_VOL);
  R.mus = g(MUSIC_VOL);
  R.duck = g(1);
  R.mute = g(1);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = 0.5;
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
  let s = 77531;           // a fixed seed, so renders repeat
  for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  R.noise = buf;

  for (const k in WAVES) {
    const h = WAVES[k], re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1);
    for (let i = 0; i < h.length; i++) im[i + 1] = h[i];
    R.waves[k] = ctx.createPeriodicWave(re, im);
  }
  R.lfo = ctx.createOscillator(); R.lfo.frequency.value = 5.4; R.lfo.start();   // shared vibrato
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

/* Every envelope gain starts at 0, not the default 1: a source that starts a sample before its envelope's first
   event (the two are rounded differently) would otherwise let that sample through at full level. */

/* One oscillator: pitch f0 → f1 over `glide` (default the whole length), fast rise, exponential fall. */
function tone(R, out, t, dur, vol, wave, f0, f1, atk, glide) {
  const c = R.ctx, o = c.createOscillator(), g = c.createGain();
  atk = atk || 0.004;
  setWave(R, o, wave);
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + (glide || dur));
  g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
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
  g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.02);
  done(R, s, t, t + dur, [s, f, g]);
}

/* A small bell: one oscillator with a few harmonics, struck and left to ring. */
function bell(R, out, t, f, vol, ring) { tone(R, out, t, ring, vol, 'bell', f, 0, 0.002); }

/* A sustained note: rise over atk, hold, fall over rel. */
function swell(R, out, t, dur, vol, wave, f0, f1, atk, rel) {
  const c = R.ctx, o = c.createOscillator(), g = c.createGain(), end = t + dur;
  setWave(R, o, wave);
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, end);
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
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

/* The same short note on each of a list of pitches, `gap` apart. */
function run(R, out, t, fs, gap, dur, vol, wave) { for (let i = 0; i < fs.length; i++) tone(R, out, t + i * gap, dur, vol, wave, fs[i], 0, 0.003); }

function duck(R, t, depth, hold) {
  const g = R.duck.gain;
  g.setTargetAtTime(depth, t, 0.025);
  g.setTargetAtTime(1, t + hold, 0.25);
}

const jit = (f, cents) => f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
const semi = (n) => Math.pow(2, n / 12);
const PENT = [0, 2, 4, 7, 9], TRIAD = [0, 4, 7];
const pent = (d) => 12 * Math.floor(d / 5) + PENT[d % 5];       // semitones of the d-th step of a major pentatonic
const triad = (d) => 12 * Math.floor(d / 3) + TRIAD[d % 3];     // semitones of the d-th note up a major triad

/* ------------------------------------------------------------------ effects */

const MIN_GAP = {
  shoot: 0.065, hit: 0.055, gate_grow: 0.05, clash: 0.045, boss_hit: 0.06, step: 0.055, coin: 0.045, ui: 0.04,
  gate_good: 0.1, gate_bad: 0.15, swap: 0.15, mystery: 0.3, rate: 0.2, cage: 0.15, gold: 0.2, ouch: 0.12, fall: 0.15,
  boss_warn: 0.3, boss_stomp: 0.15, boss_sweep: 0.2, boss_summon: 0.4, boss_down: 1, tower: 0.3, landing: 0.15, chest: 0.8,
  confetti: 0.1, star: 0.1, win: 1, lose: 0.8, buy: 0.1, deny: 0.15, equip: 0.1,
};

const SFX = {
  /* A pellet flicked: a tiny falling pip. */
  shoot(R, out, t, o, busy) {
    const f = jit(1350, 140);
    tone(R, out, t, 0.04, 0.11, 'sine', f, f * 0.6, 0.002);
    if (!busy) noise(R, out, t, 0.012, 0.035, 'highpass', 4000);
  },

  /* A pellet splats on a rival: a small wet pop. */
  hit(R, out, t, o, busy) {
    tone(R, out, t, 0.055, 0.2, 'soft', jit(520, 160), 190, 0.002);
    if (!busy) noise(R, out, t, 0.04, 0.1, 'bandpass', 1500, 500, 1.2);
  },

  /* A + or x gate: a bloop sliding up under a run of bells; more bells and a higher slide for a larger n. */
  gate_good(R, out, t, o) {
    const n = clamp(num(o.n, 0.4), 0, 1), k = 3 + Math.round(n * 4);
    tone(R, out, t, 0.16 + 0.1 * n, 0.25 + 0.12 * n, 'soft', 260, 520 * (1 + 0.5 * n), 0.01);
    for (let i = 0; i < k; i++) bell(R, out, t + 0.05 + i * 0.05, 784 * semi(pent(i)), 0.17 + 0.07 * n, i === k - 1 ? 0.5 : 0.25);
    noise(R, out, t + 0.05, 0.2 + 0.2 * n, 0.03 + 0.03 * n, 'highpass', 6000, 0, 0.7, 0.03);
    if (n > 0.6) duck(R, t, 0.65, 0.4);
  },

  /* A - or / gate: a short falling "wah". */
  gate_bad(R, out, t) {
    const o1 = tone(R, out, t, 0.32, 0.24, 'clar', 370, 185, 0.015);
    wobbleOn(R, o1, t, 0.3, 9, 10);
    tone(R, out, t, 0.3, 0.14, 'triangle', 277, 139, 0.015);
  },

  /* A gate's number ticks up: a tick whose pitch creeps up a quarter-tone a call while the calls keep coming. */
  gate_grow(R, out, t, o, busy) {
    R.growN = t - R.growT > 0.5 ? 0 : R.growN + 1; R.growT = t;
    const f = 880 * Math.pow(2, Math.min(R.growN, 30) / 24);
    tone(R, out, t, 0.04, 0.16, 'mallet', f, 0, 0.002);
    if (!busy) noise(R, out, t, 0.008, 0.04, 'highpass', 5000);
  },

  /* Two gates slide past each other: a whoosh with one tone sliding up and one sliding down. */
  swap(R, out, t) {
    noise(R, out, t, 0.3, 0.2, 'bandpass', 500, 2600, 1.4, 0.12);
    tone(R, out, t, 0.26, 0.09, 'sine', 280, 620, 0.06);
    tone(R, out, t + 0.03, 0.26, 0.06, 'sine', 620, 300, 0.06);
  },

  /* A mystery gate reveals: six taps getting louder, then a ding. */
  mystery(R, out, t) {
    for (let i = 0; i < 6; i++) {
      const tt = t + 0.2 * Math.pow(i / 6, 0.8);
      noise(R, out, tt, 0.03, 0.08 + 0.03 * i, 'bandpass', 700, 0, 2);
      tone(R, out, tt, 0.03, 0.06 + 0.02 * i, 'triangle', 190);
    }
    bell(R, out, t + 0.22, 1568, 0.28, 0.26);
    bell(R, out, t + 0.22, 2349.3, 0.14, 0.24);
  },

  /* Fire-rate boost: a fast run up two octaves with a rising hiss and a zip at the top. */
  rate(R, out, t) {
    run(R, out, t, [0, 4, 7, 12, 16, 19, 24].map((s) => 440 * semi(s)), 0.028, 0.05, 0.16, 'pluck');
    noise(R, out, t, 0.24, 0.08, 'highpass', 1500, 7000, 0.7, 0.15);
    tone(R, out, t + 0.2, 0.14, 0.16, 'soft', 1760, 2093, 0.004);
  },

  /* Strays join: upward chirps, more of them for a larger n. */
  join(R, out, t, o) {
    const n = clamp(num(o.n, 3), 1, 30), k = n < 2 ? 1 : Math.min(6, 2 + Math.floor(n / 6));
    for (let i = 0; i < k; i++) { const f = jit(1050 * semi(PENT[i % 5]), 40); tone(R, out, t + i * 0.055, 0.07, 0.17, 'sine', f, f * 1.45, 0.004); }
  },

  /* A cage breaks open: four knocks, a metal ring, then a pop. */
  cage(R, out, t) {
    for (const d of [0, 0.045, 0.1, 0.13]) {
      noise(R, out, t + d, 0.03, 0.3, 'bandpass', jit(1100, 400), 0, 6);
      tone(R, out, t + d, 0.03, 0.14, 'triangle', jit(380, 300));
    }
    tone(R, out, t, 0.18, 0.07, 'sine', 2350); tone(R, out, t + 0.05, 0.12, 0.05, 'sine', 3180);
    tone(R, out, t + 0.17, 0.07, 0.28, 'soft', 300, 750, 0.003);
  },

  /* The golden Dab: four bells climbing over a warm fifth. */
  gold(R, out, t) {
    [1568, 1975.5, 2349.3, 3136].forEach((f, i) => bell(R, out, t + i * 0.065, f, 0.2, 0.5));
    swell(R, out, t, 0.45, 0.1, 'soft', 392, 0, 0.03, 0.25); swell(R, out, t, 0.45, 0.08, 'soft', 587.3, 0, 0.03, 0.25);
    noise(R, out, t, 0.4, 0.04, 'highpass', 6000, 0, 0.7, 0.05);
    duck(R, t, 0.6, 0.5);
  },

  /* A hazard clips the troop: a soft thud, then a squeak up and down. */
  ouch(R, out, t) {
    tone(R, out, t, 0.16, 0.42, 'bass', 170, 62, 0.005);
    noise(R, out, t, 0.07, 0.2, 'lowpass', 600, 200);
    tone(R, out, t + 0.04, 0.05, 0.13, 'sine', 950, 1500, 0.006);
    tone(R, out, t + 0.09, 0.09, 0.11, 'sine', 1500, 800, 0.004);
  },

  /* Dabs drop into a gap: a falling whistle. */
  fall(R, out, t) {
    const o1 = tone(R, out, t, 0.42, 0.18, 'sine', 1650, 330, 0.02);
    wobbleOn(R, o1, t, 0.4, 14, 18);
  },

  /* A rival and a Dab pop together: a splat-pop. */
  clash(R, out, t, o, busy) {
    tone(R, out, t, 0.075, 0.26, 'soft', jit(330, 250), 110, 0.002);
    if (!busy) noise(R, out, t, 0.06, 0.18, 'lowpass', 2200, 500);
  },

  /* The boss telegraphs: two notes a tritone apart. */
  boss_warn(R, out, t) {
    [440, 622.3].forEach((f, i) => {
      tone(R, out, t + i * 0.17, 0.15, 0.24, 'clar', f, 0, 0.01);
      tone(R, out, t + i * 0.17, 0.15, 0.12, 'triangle', f / 2, 0, 0.01);
    });
  },

  /* A heavy stomp: a low thump, then a rattle of small ticks. */
  boss_stomp(R, out, t) {
    tone(R, out, t, 0.38, 0.85, 'sine', 120, 36, 0.004, 0.25);
    noise(R, out, t, 0.28, 0.45, 'lowpass', 320, 80);
    for (let i = 0; i < 4; i++) noise(R, out, t + 0.07 + i * 0.055, 0.02, 0.09 - 0.015 * i, 'bandpass', jit(3200, 500), 0, 5);
    duck(R, t, 0.5, 0.35);
  },

  /* An arm sweep: a whoosh that rises and falls back. */
  boss_sweep(R, out, t) {
    noise(R, out, t, 0.34, 0.34, 'bandpass', 220, 3200, 1, 0.2);
    noise(R, out, t + 0.3, 0.3, 0.22, 'bandpass', 3200, 300, 1, 0.01);
    tone(R, out, t, 0.5, 0.2, 'sine', 80, 170, 0.2);
    duck(R, t, 0.7, 0.5);
  },

  /* The boss calls rivals: two short brass notes and a long one that bends up. */
  boss_summon(R, out, t) {
    for (const d of [0, 0.12]) { swell(R, out, t + d, 0.09, 0.2, 'brass', 392, 0, 0.01, 0.03); swell(R, out, t + d, 0.09, 0.1, 'clar', 196, 0, 0.01, 0.03); }
    const o1 = swell(R, out, t + 0.24, 0.34, 0.22, 'brass', 587.3, 622.3, 0.02, 0.1);
    wobbleOn(R, o1, t + 0.3, 0.28, 7, 9);
    swell(R, out, t + 0.24, 0.34, 0.1, 'clar', 293.7, 311.1, 0.02, 0.1);
  },

  /* Pellets on the boss: a dull knock. */
  boss_hit(R, out, t, o, busy) {
    tone(R, out, t, 0.07, 0.3, 'triangle', jit(180, 150), 85, 0.002);
    if (!busy) noise(R, out, t, 0.05, 0.16, 'lowpass', 1000, 300);
  },

  /* The boss goes down: a second of falling rumble with pips stepping down, then a bright burst. */
  boss_down(R, out, t) {
    const o1 = tone(R, out, t, 1.05, 0.45, 'bass', 240, 34, 0.03, 1);
    wobbleOn(R, o1, t, 1, 11, 12);
    noise(R, out, t, 1.05, 0.45, 'lowpass', 700, 70, 0.7, 0.05);
    for (let i = 0; i < 7; i++) tone(R, out, t + i * 0.13, 0.1, 0.12, 'soft', 880 * semi(-2 * i));
    const b = t + 1.08;
    noise(R, out, b, 0.4, 0.3, 'highpass', 2600);
    tone(R, out, b, 0.08, 0.3, 'soft', 200, 900, 0.003);
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(R, out, b + i * 0.02, f, 0.16, 0.5));
    duck(R, t, 0.4, 1.5);
  },

  /* Survivors stack up: ten pops running up two octaves, and a bell on top. */
  tower(R, out, t) {
    for (let i = 0; i < 10; i++) { const f = 320 * Math.pow(2, i / 4.5); tone(R, out, t + i * 0.036, 0.05, 0.2, 'sine', f * 0.75, f * 1.3, 0.003); }
    bell(R, out, t + 0.38, 1568, 0.2, 0.3);
  },

  /* One stair: a mallet note. Ten stairs run up two octaves of a pentatonic scale, then the run starts again
     one scale step higher (five times at most), so the whole staircase keeps rising without leaving the key. */
  step(R, out, t, o, busy) {
    const n = clamp(Math.round(num(o.n, 0)), 0, 999), f = 392 * semi(pent((n % 10) + Math.min(Math.floor(n / 10), 5)));
    tone(R, out, t, 0.1, 0.2, 'mallet', f, 0, 0.002);
    if (!busy) tone(R, out, t, 0.05, 0.05, 'sine', f * 2, 0, 0.002);
  },

  /* A landing: a brass chord stab, one inversion higher for each landing, with a bell and a thump. */
  landing(R, out, t, o) {
    const n = clamp(Math.round(num(o.n, 1)), 1, 7) - 1;
    for (let k = 0; k < 3; k++) swell(R, out, t, 0.34, 0.13, 'brass', 261.63 * semi(triad(n + k)), 0, 0.012, 0.18);
    bell(R, out, t + 0.02, 523.25 * semi(triad(n + 2)), 0.2, 0.6);
    tone(R, out, t, 0.14, 0.4, 'bass', 130, 55, 0.004);
    duck(R, t, 0.7, 0.35);
  },

  /* The chest opens: a creak, a shimmer of bells, then three brass notes up to a held chord. */
  chest(R, out, t) {
    const o1 = tone(R, out, t, 0.32, 0.13, 'clar', 95, 150, 0.05);
    wobbleOn(R, o1, t, 0.3, 31, 14);
    noise(R, out, t, 0.3, 0.12, 'bandpass', 350, 800, 9, 0.05);
    for (let i = 0; i < 8; i++) bell(R, out, t + 0.26 + i * 0.05, 1318.5 * semi(pent(i)), 0.1, 0.4);
    noise(R, out, t + 0.25, 0.7, 0.05, 'highpass', 5000, 0, 0.7, 0.3);
    [392, 523.25, 659.25].forEach((f, i) => swell(R, out, t + 0.55 + i * 0.11, 0.1, 0.17, 'brass', f, 0, 0.01, 0.04));
    for (const f of [523.25, 659.25, 784]) swell(R, out, t + 0.88, 0.42, 0.1, 'brass', f, 0, 0.015, 0.25);
    bell(R, out, t + 0.88, 1046.5, 0.22, 0.6);
    duck(R, t, 0.45, 1.3);
  },

  /* Confetti: a pop, a bright puff, and a scatter of high bells. */
  confetti(R, out, t) {
    noise(R, out, t, 0.05, 0.3, 'bandpass', 900, 2500, 1);
    noise(R, out, t, 0.32, 0.26, 'highpass', 3000, 0, 0.7, 0.01);
    for (let i = 0; i < 5; i++) bell(R, out, t + 0.03 + i * 0.045, 2200 + Math.random() * 2000, 0.07, 0.2);
  },

  /* A coin counted: a ting. */
  coin(R, out, t, o, busy) {
    const f = jit(2093, 25);
    bell(R, out, t, f, 0.18, 0.2);
    if (!busy) bell(R, out, t + 0.02, f * 1.5, 0.07, 0.15);
  },

  /* A result star: a swoop up to a bell third, a major-chord step higher for each star. */
  star(R, out, t, o) {
    const f = 784 * semi(TRIAD[clamp(Math.round(num(o.n, 0)), 0, 2)]);
    tone(R, out, t, 0.1, 0.2, 'sine', f / 2, f, 0.01);
    bell(R, out, t + 0.09, f, 0.26, 0.5); bell(R, out, t + 0.09, f * 1.26, 0.16, 0.5); bell(R, out, t + 0.17, f * 2, 0.14, 0.6);
    noise(R, out, t + 0.09, 0.2, 0.03, 'highpass', 6500, 0, 0.7, 0.02);
  },

  /* Level complete: a skipping five-note figure up a G chord, landing on a held chord with bells. */
  win(R, out, t) {
    const fs = [784, 987.8, 1174.7, 987.8, 1174.7], at = [0, 0.11, 0.22, 0.44, 0.55];
    for (let i = 0; i < 5; i++) { tone(R, out, t + at[i], 0.18, 0.28, 'pluck', fs[i], 0, 0.004); swell(R, out, t + at[i], 0.1, 0.1, 'brass', fs[i] / 2, 0, 0.01, 0.04); }
    const h = t + 0.68;
    for (const f of [392, 493.9, 587.3]) swell(R, out, h, 0.8, 0.11, 'brass', f, 0, 0.015, 0.4);
    bell(R, out, h, 1568, 0.26, 0.9); bell(R, out, h + 0.1, 2349.3, 0.12, 0.7);
    tone(R, out, h, 0.16, 0.35, 'bass', 120, 50, 0.004);
    duck(R, t, 0.45, 1.4);
  },

  /* Level lost: one sighing note that falls, then a soft low one. Kind, not harsh. */
  lose(R, out, t) {
    const o1 = swell(R, out, t, 0.42, 0.26, 'flute', 466.2, 370, 0.04, 0.1);
    wobbleOn(R, o1, t + 0.1, 0.3, 6, 5);
    tone(R, out, t + 0.4, 0.5, 0.24, 'soft', 311.1, 293.7, 0.02, 0.3);
    tone(R, out, t + 0.4, 0.5, 0.12, 'bass', 146.8, 0, 0.02);
    duck(R, t, 0.55, 0.9);
  },

  /* A button: a soft tap. */
  ui(R, out, t) {
    tone(R, out, t, 0.05, 0.2, 'mallet', 720, 600, 0.002);
    noise(R, out, t, 0.012, 0.05, 'lowpass', 2000, 700);
  },

  /* An upgrade bought: a click, three plucks up, and a two-bell ring. */
  buy(R, out, t) {
    noise(R, out, t, 0.02, 0.15, 'bandpass', 2500, 0, 3);
    run(R, out, t, [659.25, 880, 1108.7], 0.04, 0.07, 0.18, 'pluck');
    bell(R, out, t + 0.14, 1760, 0.24, 0.5); bell(R, out, t + 0.14, 2217.5, 0.2, 0.5);
    noise(R, out, t + 0.14, 0.12, 0.08, 'bandpass', 6500, 0, 2);
  },

  /* Cannot afford: two soft low blips. */
  deny(R, out, t) { for (let i = 0; i < 2; i++) tone(R, out, t + i * 0.13, 0.09, 0.26, 'soft', 185, 170, 0.006); },

  /* A hat or colour put on: a pop and three quick bells. */
  equip(R, out, t) {
    tone(R, out, t, 0.06, 0.28, 'soft', 380, 820, 0.003);
    [1568, 1975.5, 2637].forEach((f, i) => bell(R, out, t + 0.06 + i * 0.04, f, 0.12, 0.3));
    noise(R, out, t + 0.06, 0.15, 0.03, 'highpass', 6000, 0, 0.7, 0.03);
  },
};

function playSfx(R, name, opts, t) {
  if (!Object.prototype.hasOwnProperty.call(SFX, name)) return false;
  const gap = MIN_GAP[name] || 0.08, last = R.last[name];
  if (last !== undefined && t - last < gap && t >= last) return false;
  const n = liveAt(R, t);
  if (n >= MAX_SFX) return false;
  R.last[name] = t;
  SFX[name](R, R.sfx, t, opts && typeof opts === 'object' ? opts : {}, n >= BUSY_SFX);
  return true;
}

/* ------------------------------------------------------------------ tunes

   A tune is a chord a bar (or two: "C,D" splits the bar in halves), a melody a bar, and a style: which steps of the
   bar the bass, the chord stabs, the broken-chord notes and the percussion fall on. A step is an eighth note.
   Melody: "E5:2 G5:1 -:1" = note:length in steps, "-" is a rest.
   bass: [step, degree (r root, 3, 5, 8 octave), length]. comp: [step, length]. arp: [step, chord note 0..2].
   drums: one string a layer, a character a step, repeated: k kick, s brush, h hat, o shaker, w W wood blocks,
   p pot, P pan lid, t spoon tick, c triangle. swing: the share of each pair of steps that the first one takes.
   dbl: a patch that doubles the melody an octave up from bar `dblFrom` on. */

const PATCH = {
  mallet: { wave: 'mallet', atk: 0.002, tau: 0.09, sus: 0, ring: 0.35, vol: 0.55 },
  tine: { wave: 'tine', atk: 0.002, tau: 0.14, sus: 0, ring: 0.6, vol: 0.45 },
  pluck: { wave: 'pluck', atk: 0.003, tau: 0.08, sus: 0, ring: 0.3, vol: 0.5 },
  harp: { wave: 'harp', atk: 0.004, tau: 0.2, sus: 0, ring: 0.6, vol: 0.45 },
  flute: { wave: 'flute', atk: 0.05, tau: 0.25, sus: 0.8, rel: 0.12, vol: 0.5, vib: 8 },
  clar: { wave: 'clar', atk: 0.025, tau: 0.2, sus: 0.8, rel: 0.06, vol: 0.34, vib: 5 },
  brass: { wave: 'brass', atk: 0.02, tau: 0.12, sus: 0.75, rel: 0.06, vol: 0.26, pair: 7 },
  stab: { wave: 'stab', atk: 0.006, tau: 0.05, sus: 0.6, rel: 0.03, vol: 0.3 },
  bass: { wave: 'bass', atk: 0.006, tau: 0.25, sus: 0.4, rel: 0.05, vol: 0.6 },
  pad: { wave: 'soft', atk: 0.3, tau: 0.3, sus: 1, rel: 0.5, vol: 0.5 },
};

const BOSS_A = [
  'G4:1 -:1 Bb4:1 D5:1 G5:2 D5:1 Bb4:1', 'G4:1 -:1 Bb4:1 D5:1 F#5:1 G5:1 -:2', 'Eb5:1 -:1 G5:1 Bb5:1 Eb5:2 G5:1 Eb5:1', 'D5:1 F#5:1 A5:1 D6:1 C6:1 A5:1 F#5:2',
  'G4:1 -:1 Bb4:1 D5:1 G5:2 D5:1 Bb4:1', 'G5:1 -:1 Bb5:1 D6:1 Bb5:1 G5:1 D5:2',
];

const TUNES = {
  /* B flat major, 100 beats a minute, 16 bars: a marimba tune over a held pad and a broken chord; warm. */
  title: {
    step: 60 / 100 / 2, spb: 8, lead: 'mallet', dbl: 'tine', dblFrom: 8, dblVol: 0.3,
    bass: [[0, 'r', 3], [3, '5', 1], [4, '8', 2], [6, '5', 2]], bassVol: 0.65,
    pad: true, padVol: 0.16, arp: [[1, 0], [2, 1], [3, 2], [5, 1], [7, 2]], arpPatch: 'harp', arpVol: 0.3,
    drums: ['k..k....', '..o...oo'], drumVol: 0.5,
    chords: 'Bb Eb Bb F Gm Eb Cm F Eb Bb Cm Gm Eb Bb Cm,F Bb',
    tune: [
      'D5:3 F5:1 Bb5:2 F5:2', 'G5:3 Eb5:1 Bb4:4', 'D5:3 F5:1 Bb5:2 D6:2', 'C6:3 A5:1 F5:4',
      'Bb5:2 G5:2 D5:3 G5:1', 'G5:2 Eb5:2 Bb4:3 Eb5:1', 'Eb5:2 G5:2 C6:2 Bb5:2', 'A5:4 F5:2 -:2',
      'G5:1 Bb5:1 Eb6:2 D6:1 Bb5:1 G5:2', 'F5:1 Bb5:1 D6:2 Bb5:4', 'Eb5:1 G5:1 C6:2 Bb5:1 G5:1 Eb5:2', 'D5:2 G5:2 Bb5:4',
      'G5:3 Bb5:1 Eb6:2 Bb5:2', 'D6:3 Bb5:1 F5:4', 'Eb5:2 G5:2 A5:2 C6:2', 'Bb5:6 -:2',
    ],
  },
  /* A major, 132, 16 bars: a skipping plucked tune, a bouncing bass, off-beat chord plucks, wood block and hat. */
  studio: {
    step: 60 / 132 / 2, spb: 8, lead: 'pluck', gate: 0.85, dbl: 'tine', dblFrom: 8, dblVol: 0.3,
    bass: [[0, 'r', 1], [3, 'r', 1], [4, '5', 1], [7, '5', 1]], bassVol: 0.8,
    comp: [[2, 0.7], [3, 0.5], [6, 0.7]], compPatch: 'pluck', compVol: 0.24,
    drums: ['k...k...k...k.k.', '..w...w...w...ww', '.h.h.h.h'], drumVol: 0.6,
    chords: 'A A D E F#m D Bm E D D A F#m Bm E A,E A',
    tune: [
      'C#5:1 E5:1 A5:1 -:1 E5:2 C#5:2', 'E5:1 A5:1 C#6:1 -:1 A5:2 E5:2', 'F#5:1 A5:1 D6:1 -:1 A5:2 F#5:2', 'G#5:1 B5:1 E6:2 B5:1 G#5:1 E5:2',
      'A5:1 C#6:1 F#5:1 -:1 A5:2 C#6:2', 'D6:1 A5:1 F#5:1 -:1 D5:2 F#5:2', 'B5:1 D6:1 F#5:1 -:1 B5:2 D6:2', 'E6:2 B5:2 G#5:2 -:2',
      'F#6:3 D6:1 A5:2 D6:2', 'F#6:2 E6:1 D6:1 A5:4', 'E6:3 C#6:1 A5:2 C#6:2', 'C#6:2 A5:1 F#5:1 A5:4',
      'D6:1 B5:1 F#5:2 B5:1 D6:1 F#6:2', 'E6:1 B5:1 G#5:2 B5:1 E6:1 G#5:2', 'A5:1 C#6:1 E6:2 D6:1 B5:1 G#5:2', 'A5:2 E5:1 C#5:1 A5:2 -:2',
    ],
  },
  /* D major, 6/8, 104 dotted quarters a minute, 24 bars: a toy-piano tune in running eighths, wood blocks, a triangle. */
  toyshelf: {
    step: 60 / 104 / 3, spb: 6, lead: 'tine', vol: 0.88,
    bass: [[0, 'r', 2], [3, '5', 1], [5, '5', 1]], bassVol: 0.7,
    arp: [[1, 0], [2, 1], [4, 2], [5, 1]], arpPatch: 'mallet', arpVol: 0.22,
    drums: ['W..w..', '..t..t', '...........c'], drumVol: 0.55,
    chords: 'D G D A D G A D Bm Bm G D Em Em A A D G D Bm Em A D D',
    tune: [
      'F#5:1 A5:1 D6:1 A5:1 F#5:1 A5:1', 'G5:1 B5:1 D6:1 B5:3', 'A5:1 D6:1 F#6:1 D6:1 A5:1 F#5:1', 'E5:2 A5:1 C#6:3',
      'F#5:1 A5:1 D6:1 A5:1 F#5:1 A5:1', 'B5:1 D6:1 G6:1 D6:3', 'E6:1 C#6:1 A5:1 G5:1 E5:1 C#5:1', 'D5:3 -:1 A5:1 D6:1',
      'F#6:2 D6:1 B5:3', 'D6:2 B5:1 F#5:3', 'G5:1 B5:1 D6:1 G6:2 D6:1', 'F#6:3 A5:3',
      'G5:2 B5:1 E6:3', 'E6:1 B5:1 G5:1 E5:2 G5:1', 'A5:1 C#6:1 E6:1 A6:3', 'G6:1 E6:1 C#6:1 A5:1 G5:1 E5:1',
      'F#5:1 A5:1 D6:1 A5:1 F#5:1 A5:1', 'G5:1 B5:1 D6:1 B5:3', 'A5:1 D6:1 F#6:1 A6:2 F#6:1', 'D6:2 B5:1 F#5:3',
      'E5:1 G5:1 B5:1 E6:2 B5:1', 'C#6:1 E6:1 A5:1 C#6:2 E5:1', 'D6:1 A5:1 F#5:1 D5:1 F#5:1 A5:1', 'D6:3 -:3',
    ],
  },
  /* G major with blue notes, 116, swung, 16 bars: a clarinet-like tune over a walking bass; pots, a pan lid and
     spoon ticks keep the time. */
  kitchen: {
    step: 60 / 116 / 2, spb: 8, swing: 0.64, vol: 0.72, lead: 'clar', gate: 0.85, dbl: 'mallet', dblFrom: 8, dblVol: 0.3,
    bass: [[0, 'r', 2], [2, '3', 2], [4, '5', 2], [6, '3', 2]], bassVol: 0.75,
    comp: [[3, 0.8], [7, 0.8]], compPatch: 'mallet', compVol: 0.3,
    drums: ['p..Pp.P.p..Pp.PP', 't.tt.tt.', '..s...s.'], drumVol: 0.6,
    chords: 'G Em Am D G Em Am,D G C C G Em Am D G,C G',
    tune: [
      'D5:2 B4:1 D5:1 G5:2 -:1 D5:1', 'E5:2 B4:1 E5:1 G5:3 -:1', 'E5:2 C5:1 E5:1 A5:2 -:1 E5:1', 'F#5:1 A5:1 D5:2 F#5:1 E5:1 D5:2',
      'D5:2 B4:1 D5:1 G5:2 -:1 B5:1', 'B5:1 G5:1 E5:2 G5:3 -:1', 'A5:1 E5:1 C5:2 D5:1 F#5:1 A5:2', 'G5:3 Bb4:1 B4:2 -:2',
      'E5:1 G5:1 C6:2 -:1 G5:1 E5:2', 'C6:1 Bb5:1 G5:2 E5:3 -:1', 'D5:1 G5:1 B5:2 -:1 G5:1 D5:2', 'B5:1 G5:1 E5:2 B4:3 -:1',
      'C5:1 E5:1 A5:1 C6:2 A5:1 E5:2', 'D6:2 A5:1 F#5:1 D5:2 F#5:1 A5:1', 'B5:1 G5:1 D5:2 E5:1 G5:1 C6:2', 'B5:1 D6:1 G5:3 -:3',
    ],
  },
  /* E major, 112, 16 bars: a long flute line over a harp that runs in eighths, a held pad and a shaker. */
  garden: {
    step: 60 / 112 / 2, spb: 8, lead: 'flute', gate: 0.94, vol: 0.6, dbl: 'harp', dblFrom: 8, dblVol: 0.25,
    bass: [[0, 'r', 6], [6, '5', 2]], bassVol: 0.6,
    pad: true, padVol: 0.14, arp: [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0], [5, 1], [6, 2], [7, 1]], arpPatch: 'harp', arpVol: 0.3,
    drums: ['k.......', '.o.o.o.o', 'c...............'], drumVol: 0.45,
    chords: 'E B C#m A E B A B C#m G#m A E F#m B E,A E',
    tune: [
      'G#5:4 B5:2 E6:2', 'D#6:3 B5:1 F#5:4', 'E5:2 G#5:2 C#6:3 G#5:1', 'A5:2 C#6:2 E6:4',
      'G#5:4 B5:2 E6:2', 'F#6:3 D#6:1 B5:4', 'C#6:2 A5:2 E5:2 A5:2', 'B5:6 -:2',
      'E6:2 C#6:1 G#5:1 C#6:2 E6:2', 'D#6:2 B5:1 G#5:1 B5:4', 'C#6:2 A5:1 E5:1 A5:2 C#6:2', 'B5:2 G#5:1 E5:1 G#5:4',
      'A5:2 C#6:2 F#6:3 C#6:1', 'D#6:2 F#6:2 B5:3 F#5:1', 'G#5:2 B5:2 C#6:2 E6:2', 'E6:6 -:2',
    ],
  },
  /* F with a flat seventh chord, 144, 16 bars: a brass-like tune over a bass in driving eighths, kick, brush and hats. */
  rooftop: {
    step: 60 / 144 / 2, spb: 8, vol: 0.85, lead: 'brass', gate: 0.9, shift: -12, dbl: 'pluck', dblFrom: 8, dblVol: 0.3,
    bass: [[0, 'r', 1], [1, 'r', 1], [2, '8', 1], [3, 'r', 1], [4, 'r', 1], [5, 'r', 1], [6, '8', 1], [7, '5', 1]], bassVol: 0.6,
    comp: [[3, 1], [6, 1.5]], compPatch: 'pluck', compVol: 0.24, pad: true, padVol: 0.1,
    drums: ['k..k..k.k..kk...', '..s...s.', 'hhhhhhhh'], drumVol: 0.55,
    chords: 'F F Eb Bb F F Eb C Dm Bb F C Dm Bb C F',
    tune: [
      'C6:3 A5:1 F5:2 A5:2', 'C6:2 F6:2 A6:3 F6:1', 'G6:3 Eb6:1 Bb5:2 Eb6:2', 'F6:2 D6:2 Bb5:4',
      'C6:3 A5:1 F5:2 C6:2', 'F6:2 A6:2 C7:3 A6:1', 'Bb6:3 G6:1 Eb6:2 G6:2', 'G6:2 E6:2 C6:2 -:2',
      'A6:1 F6:1 D6:2 F6:1 A6:1 D6:2', 'Bb6:1 F6:1 D6:2 F6:3 -:1', 'A6:1 F6:1 C6:2 F6:1 A6:1 C7:2', 'G6:1 E6:1 C6:2 G6:3 -:1',
      'F6:1 A6:1 D7:2 A6:1 F6:1 D6:2', 'D6:1 F6:1 Bb6:2 F6:2 D6:2', 'E6:1 G6:1 C7:2 Bb6:1 G6:1 E6:2', 'F6:5 -:1 C6:2',
    ],
  },
  /* G minor, 168, 24 bars (the first eight come back after a major-key middle): a sneaking staccato tune on a
     reedy patch with a mallet an octave above, a hopping bass, short chord stabs. */
  boss: {
    step: 60 / 168 / 2, spb: 8, vol: 0.68, lead: 'clar', gate: 0.7, dbl: 'mallet', dblFrom: 0, dblVol: 0.4,
    bass: [[0, 'r', 1], [2, 'r', 1], [3, '8', 1], [4, 'r', 1], [6, '5', 1], [7, '8', 1]], bassVol: 0.8,
    comp: [[2, 0.5], [6, 0.5]], compPatch: 'stab', compVol: 0.28,
    drums: ['k.k...k.k.k..k..', '..s...s...s...ss', '.h.h.h.h', 'W...............'], drumVol: 0.6,
    chords: 'Gm Gm Eb D Gm Gm Cm D Bb F Gm D Eb Cm D Gm Gm Gm Eb D Gm Gm Cm,D Gm',
    tune: [
      ...BOSS_A, 'C5:1 Eb5:1 G5:1 C6:1 G5:2 Eb5:2', 'D5:2 F#5:2 A5:1 F#5:1 D5:1 -:1',
      'D6:3 Bb5:1 F5:2 Bb5:2', 'C6:3 A5:1 F5:2 A5:2', 'Bb5:2 D6:2 G5:2 Bb5:2', 'A5:2 F#5:2 D5:4',
      'G5:1 Bb5:1 Eb6:2 Bb5:1 G5:1 Eb5:2', 'Eb5:1 G5:1 C6:2 G5:1 Eb5:1 C5:2', 'D5:1 F#5:1 A5:1 C6:1 D6:1 C6:1 A5:1 F#5:1', 'G5:2 D5:1 Bb4:1 G4:2 -:2',
      ...BOSS_A, 'C6:1 G5:1 Eb5:2 D5:1 F#5:1 A5:2', 'G5:2 -:1 D5:1 G4:2 -:2',
    ],
  },
  /* C major, 152, 16 bars: a figure that climbs a step a bar, brass with a bell-like octave, triangle on the bar. */
  stairs: {
    step: 60 / 152 / 2, spb: 8, vol: 0.8, lead: 'brass', gate: 0.85, shift: -12, dbl: 'tine', dblFrom: 0, dblVol: 0.4,
    bass: [[0, 'r', 2], [2, '5', 2], [4, '8', 2], [6, '5', 2]], bassVol: 0.7,
    arp: [[1, 0], [3, 1], [5, 2], [7, 1]], arpPatch: 'harp', arpVol: 0.3,
    drums: ['k.k.k.k.', '..s...s.', 'hhhhhhhh', 'c...............'], drumVol: 0.55,
    chords: 'C Dm Em F C Dm F,G C F G Am Em F G F,G C',
    tune: [
      'C5:1 E5:1 G5:2 E5:1 G5:1 C6:2', 'D5:1 F5:1 A5:2 F5:1 A5:1 D6:2', 'E5:1 G5:1 B5:2 G5:1 B5:1 E6:2', 'F5:1 A5:1 C6:2 A5:1 C6:1 F6:2',
      'G6:2 E6:1 C6:1 G5:2 C6:2', 'A6:2 F6:1 D6:1 A5:2 D6:2', 'C6:1 F6:1 A6:2 B5:1 D6:1 G6:2', 'C6:1 E6:1 G6:1 C7:3 -:2',
      'A5:2 C6:1 F6:1 A6:2 F6:2', 'B5:2 D6:1 G6:1 B6:2 G6:2', 'C6:2 E6:1 A6:1 C7:2 A6:2', 'B6:2 G6:1 E6:1 B5:2 E6:2',
      'F5:1 A5:1 C6:1 F6:1 A6:2 F6:2', 'G5:1 B5:1 D6:1 G6:1 B6:2 G6:2', 'A6:1 F6:1 C6:2 B6:1 G6:1 D6:2', 'C7:2 G6:1 E6:1 C6:2 -:2',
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
    const up = [0, third, 7].map((iv) => 55 + ((pc + iv - 7 + 24) % 12)).sort((a, b) => a - b);   // triad within G3..F#4
    return { r: low, 3: low + third, 5: low + 7 > 54 ? low - 5 : low + 7, 8: low + 12, up };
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
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + P.atk);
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

/* The percussion: every hit is one or two short sources. */
function drum(R, out, t, ch, v) {
  if (liveAt(R, t) >= MAX_ALL) return;
  switch (ch) {
    case 'k': tone(R, out, t, 0.13, 0.8 * v, 'sine', 130, 48, 0.003, 0.09); break;
    case 's': noise(R, out, t, 0.09, 0.3 * v, 'bandpass', 1900, 0, 0.8); break;
    case 'h': noise(R, out, t, 0.03, 0.13 * v, 'highpass', 7000); break;
    case 'o': noise(R, out, t, 0.06, 0.12 * v, 'highpass', 5200, 0, 0.7, 0.02); break;
    case 'w': tone(R, out, t, 0.045, 0.32 * v, 'sine', 1150, 0, 0.002); break;
    case 'W': tone(R, out, t, 0.055, 0.36 * v, 'sine', 820, 0, 0.002); break;
    case 'p': tone(R, out, t, 0.12, 0.36 * v, 'sine', 392, 0, 0.002); tone(R, out, t, 0.07, 0.16 * v, 'sine', 1082, 0, 0.002); break;
    case 'P': tone(R, out, t, 0.1, 0.26 * v, 'sine', 587, 0, 0.002); tone(R, out, t, 0.06, 0.14 * v, 'sine', 1409, 0, 0.002); break;
    case 't': noise(R, out, t, 0.02, 0.2 * v, 'bandpass', 4200, 0, 6); break;
    case 'c': tone(R, out, t, 0.3, 0.1 * v, 'sine', 3520, 0, 0.002); break;
    default:
  }
}

const stepLen = (T, i) => (T.swing ? 2 * T.step * (i % 2 ? 1 - T.swing : T.swing) : T.step);

function playStep(R, P, i, t) {
  const T = P.tune, sd = T.step, s = i % T.spb, b = Math.floor(i / T.spb), bar = T.bars[b];
  const seg = T.spb / bar.length, ch = bar[Math.floor(s / seg)], first = ch === bar[0], out = P.out;
  const ln = T.notes[i];
  if (ln) {
    note(R, out, t, ln[1] * sd * (T.gate || 1), ln[0], T.lead, 1);
    if (T.dbl && b >= T.dblFrom) note(R, out, t, ln[1] * sd * 0.8, ln[0] + 12, T.dbl, T.dblVol);
  }
  for (const k of T.bass) if (k[0] === s) note(R, out, t, Math.min(k[2], seg) * sd * 0.9, first ? ch[k[1]] : ch.r, 'bass', T.bassVol);
  if (T.comp) for (const k of T.comp) if (k[0] === s) for (const m of ch.up) note(R, out, t, k[1] * sd * 0.8, m, T.compPatch, T.compVol);
  if (T.arp) for (const a of T.arp) if (a[0] === s) note(R, out, t, sd * 2, ch.up[a[1]] + 12, T.arpPatch, T.arpVol);
  if (T.pad && s % seg === 0) for (const m of ch.up) note(R, out, t, seg * sd * 0.98, m, 'pad', T.padVol);
  if (T.drums) for (const d of T.drums) { const c = d[i % d.length]; if (c !== '.') drum(R, out, t, c, T.drumVol); }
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

function advance(R, P, until, silent) {
  while (P.next < until) {
    if (!silent) playStep(R, P, P.i, P.next);
    P.next += stepLen(P.tune, P.i); P.i = (P.i + 1) % P.tune.total;
  }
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
    advance(R, P, now + AHEAD, muted);
  }
}

/* ------------------------------------------------------------------ the live module */

let rig = null, dead = !AC, muted = false, want = null, timer = 0, hooked = false;

function safe(fn) { return function () { try { return fn.apply(null, arguments); } catch (e) { return undefined; } }; }

function running() { return !!rig && rig.ctx.state === 'running'; }

function resume() {
  if (!rig || rig.ctx.state === 'running' || rig.ctx.state === 'closed' || (W.document && W.document.hidden)) return;
  const p = rig.ctx.resume();
  if (p && p.then) p.then(safe(applyMusic), () => {});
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
    try {
      const OAC = W && (W.OfflineAudioContext || W.webkitOfflineAudioContext);
      if (!OAC) return Promise.reject(new Error('no OfflineAudioContext'));
      spec = spec || {};
      const rate = spec.rate || 44100, secs = spec.seconds || 1, ctx = new OAC(1, Math.ceil(secs * rate), rate), R = makeRig(ctx);
      let played = 0;
      if (spec.music) { const P = startPlayer(R, spec.music, 0, 0); P.next = 0.05; advance(R, P, secs, false); }
      for (const e of spec.sfx || []) if (playSfx(R, e.name, e.opts, 0.05 + (e.t || 0))) played++;
      const ev = [];
      for (const e of R.v) { ev.push([e[0], 1], [e[1], -1]); }
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let live = 0, maxLive = 0;
      for (const e of ev) { live += e[1]; if (live > maxLive) maxLive = live; }
      return ctx.startRendering().then((buf) => ({ data: buf.getChannelData(0), rate, played, maxLive }));
    } catch (e) { return Promise.reject(e); }
  },
  _tunes: TUNES,
  _names: { sfx: Object.keys(SFX), music: Object.keys(TUNES) },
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
