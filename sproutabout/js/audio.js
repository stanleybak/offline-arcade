/* Sproutabout: sound (audio.js). Everything is synthesised with WebAudio; there are no audio files.

   export const audio = { unlock(), setMuted(bool), muted, sfx(name, opts), music(key|null), tick(dt), _render(spec) }

   unlock()          create or resume the AudioContext; call it from a user gesture; safe to call any number of times.
   setMuted(b)       mute or unmute everything with a short ramp. Nothing is stored here: the game saves the setting.
   sfx(name, opts)   merge {n 1..16}, pmerge {n}, grow {n 1..6}, collect, packet, gate_good {n 0..1}, gate_bad, water, bump,
                     snip, splash, slime, snail, bee, shield, block, swap, wind, hop, plant, root {n 0..8}, tick, throw,
                     hit {n 1..3}, miss, pest_in, pest_laugh, pest_down, gate_open, rung {n 1..10}, top, star {n 0..2},
                     win, lose, ui, buy, deny, unlock. Unknown names are ignored. The frequent ones are rate-limited here.
   music(key|null)   title, beds, glass, pond, hedge, roof, finale, trellis; null fades out; a new key cross-fades;
                     the same key again does nothing. May be called before unlock(): the key is remembered.
   tick(dt)          call once a frame; it schedules the music a little ahead (a slow timer does the same if it is not called).

   Nothing sounds before unlock(). No method throws. Without WebAudio the module is a silent no-op.
   audio._render(spec) is a test hook (dev/audio.html): it renders effects and tunes through the same code in an
   OfflineAudioContext. The game does not need it.

   Signal path:  effects ───────────────────────────┐
                 tune (+ a little echo) → low-pass → duck ──┴→ compressor → soft limiter → mute → out

   The pitched effects (merge, rung, root, grow, star ...) are played in the key of the tune that is playing, so a chain
   of merges climbs the tune's own scale. */

const W = typeof window !== 'undefined' ? window : null;
const AC = W ? (W.AudioContext || W.webkitAudioContext) : null;

const SFX_VOL = 0.8, MUSIC_VOL = 0.14;
const MAX_SFX = 12;        // an effect is dropped when this many effect sources are sounding
const BUSY_SFX = 7;        // above this a frequent effect plays its one main source only
const MAX_MUSIC = 22;      // a music note is dropped when this many music sources are sounding,
const MAX_ALL = 28;        // or this many sources of any kind
const AHEAD = 0.3;         // seconds of music scheduled ahead of the clock

/* ------------------------------------------------------------------ the rig: one per AudioContext */

const WAVES = {            // harmonic amplitudes, fundamental first; made once per context
  round: [1, 0.16, 0.04],
  marimba: [1, 0.05, 0, 0.32, 0, 0, 0, 0, 0, 0.1],
  pizz: [1, 0.6, 0.42, 0.25, 0.16, 0.1, 0.06, 0.03],
  kalimba: [1, 0.08, 0, 0, 0, 0.22, 0, 0, 0, 0, 0, 0.05],
  glass: [1, 0, 0.3, 0, 0, 0.15, 0, 0, 0.12, 0, 0, 0, 0.05],
  harp: [1, 0.45, 0.2, 0.1, 0.05, 0.02],
  quill: [1, 0.8, 0.7, 0.5, 0.45, 0.3, 0.25, 0.15, 0.1, 0.08],
  pipe: [1, 0.32, 0.09, 0.03],
  ocarina: [1, 0.07, 0.11, 0.01, 0.02],
  cello: [1, 0.5, 0.3, 0.15, 0.08, 0.03],
  vibes: [1, 0, 0, 0.18, 0, 0, 0, 0, 0, 0.04],
  epiano: [1, 0.4, 0.1, 0, 0, 0, 0.06],
  bassoon: [1, 0.7, 0.9, 0.4, 0.5, 0.2, 0.2, 0.1],
  horn: [1, 0.6, 0.45, 0.3, 0.18, 0.1, 0.05],
  glock: [1, 0, 0, 0.12, 0, 0, 0.05],
  bass: [1, 0.7, 0.35, 0.12, 0.05],
  chime: [1, 0.4, 0, 0.26, 0, 0.1, 0, 0, 0.04],
  pot: [1, 0, 0.35, 0, 0, 0.12],
  buzz: [1, 0.9, 0.75, 0.7, 0.55, 0.5, 0.4, 0.35, 0.28, 0.22, 0.18, 0.14],
};

function makeRig(ctx) {
  const R = { ctx, v: [], last: {}, waves: {}, players: [], root: 0, chainN: 0, chainT: -9 };
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  R.sfx = g(SFX_VOL);
  R.mus = g(MUSIC_VOL);
  R.duck = g(1);
  R.mute = g(1);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -19; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
  const post = g(0.64);    // takes back the make-up gain the compressor adds by itself
  const lim = ctx.createWaveShaper();
  const N = 1025, curve = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; curve[i] = 0.92 * Math.tanh(1.5 * x) / Math.tanh(1.5); }
  lim.curve = curve;       // the shaper clamps its input to ±1, so the output never passes ±0.92
  R.mus.connect(lp); lp.connect(R.duck); R.duck.connect(comp);
  R.sfx.connect(comp); comp.connect(post); post.connect(lim); lim.connect(R.mute); R.mute.connect(ctx.destination);

  /* one shared echo for the tunes: each player sends as much as its tune asks for */
  const dl = ctx.createDelay(0.6), fb = g(0.27), damp = ctx.createBiquadFilter();
  dl.delayTime.value = 0.27; damp.type = 'lowpass'; damp.frequency.value = 2400;
  R.echo = g(1);
  R.echo.connect(dl); dl.connect(damp); damp.connect(fb); fb.connect(dl); damp.connect(R.mus);

  const len = Math.floor(ctx.sampleRate * 1.5), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let s = 40961;           // a fixed seed, so renders repeat
  for (let i = 0; i < len; i++) { s = (s * 48271) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  R.noise = buf;

  for (const k in WAVES) {
    const h = WAVES[k], re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1);
    for (let i = 0; i < h.length; i++) im[i + 1] = h[i];
    R.waves[k] = ctx.createPeriodicWave(re, im);
  }
  R.lfo = ctx.createOscillator(); R.lfo.frequency.value = 5.1; R.lfo.start();   // shared vibrato
  return R;
}

/* How many sources sound at time t (R.nMusic: how many of them belong to a tune). Kept as a list of
   [start, end, music?] so that it also works offline. */
let inMusic = false;
function liveAt(R, t) {
  const now = R.ctx.currentTime, v = R.v;
  let n = 0, m = 0, w = 0;
  for (let i = 0; i < v.length; i++) {
    const e = v[i];
    if (e[1] <= now) continue;
    v[w++] = e;
    if (e[0] <= t + 0.005 && e[1] > t) { n++; if (e[2]) m++; }
  }
  v.length = w;
  R.nMusic = m;
  return n;
}

function done(R, src, t0, t1, nodes) {
  R.v.push([t0, t1, inMusic]);
  src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* already gone */ } } };
}

function setWave(R, o, wave) {
  if (R.waves[wave]) o.setPeriodicWave(R.waves[wave]); else o.type = wave || 'sine';
}

/* Every envelope gain starts at 0, not the default 1: a source that starts a sample before its envelope's first
   event would otherwise let that sample through at full level. */

/* A struck tone: pitch f0 → f1 over `glide` (default the whole length), fast rise, exponential fall. */
function tn(R, out, t, dur, vol, wave, f0, f1, atk, glide) {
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

/* A held tone: rise over atk, hold, fall over rel. */
function sw(R, out, t, dur, vol, wave, f0, f1, atk, rel) {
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

/* Filtered noise, struck envelope; the filter frequency glides f0 → f1, or f0 → f1 → f2 when f2 is given. */
function nz(R, out, t, dur, vol, ftype, f0, f1, q, atk, f2) {
  const c = R.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  atk = atk || 0.003;
  s.buffer = R.noise; s.loop = true;
  f.type = ftype; f.frequency.setValueAtTime(f0, t); f.Q.value = q || 0.7;
  if (f2) { f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.5); f.frequency.exponentialRampToValueAtTime(f2, t + dur); }
  else if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.01));
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.02);
  done(R, s, t, t + dur, [s, f, g]);
}

/* A held tone through a band-pass that sweeps c0 → c1: a "wah" or a creak. */
function wah(R, out, t, dur, vol, wave, f0, f1, c0, c1, q, atk, rel) {
  const c = R.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), end = t + dur;
  setWave(R, o, wave);
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, end);
  f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(c0, t); f.frequency.exponentialRampToValueAtTime(c1, end);
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk);
  g.gain.setValueAtTime(vol, Math.max(t + atk, end - rel)); g.gain.linearRampToValueAtTime(0, end);
  o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(end + 0.02);
  done(R, o, t, end, [o, f, g]);
  return o;
}

/* A wobble on an oscillator's pitch (depth in Hz), dying away to `tail` of its depth. */
function wob(R, osc, t, dur, rate, depth, tail) {
  const c = R.ctx, l = c.createOscillator(), g = c.createGain();
  l.frequency.value = rate;
  g.gain.setValueAtTime(depth, t); g.gain.exponentialRampToValueAtTime(Math.max(0.01, depth * (tail || 0.1)), t + dur);
  l.connect(g); g.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.03);
  l.onended = () => { try { l.disconnect(); g.disconnect(); } catch (e) { /* gone */ } };
}

const bell = (R, out, t, f, vol, ring) => tn(R, out, t, ring, vol, 'chime', f, 0, 0.002);

function duck(R, t, depth, hold) {
  const g = R.duck.gain;
  g.setTargetAtTime(depth, t, 0.03);
  g.setTargetAtTime(1, t + hold, 0.22);
}

const jit = (f, cents) => f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
const semi = (n) => Math.pow(2, n / 12);
const MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
const sd = (d) => 12 * Math.floor(d / 7) + MAJOR[((d % 7) + 7) % 7];        // semitones of the d-th step of a major scale
const C4 = 261.63;
const kf = (R, d) => C4 * semi(sd(d) + R.root);                             // step d of the playing tune's major scale, from middle C

/* ------------------------------------------------------------------ effects */

const MIN_GAP = {
  merge: 0.05, pmerge: 0.05, grow: 0.15, collect: 0.06, packet: 0.05, gate_good: 0.1, gate_bad: 0.15, water: 0.25, bump: 0.15,
  snip: 0.25, splash: 0.3, slime: 0.3, snail: 0.25, bee: 0.3, shield: 0.15, block: 0.12, swap: 0.15, wind: 0.4, hop: 0.12,
  plant: 0.4, root: 0.04, tick: 0.03, throw: 0.1, hit: 0.07, miss: 0.1, pest_in: 0.6, pest_laugh: 0.6, pest_down: 1,
  gate_open: 0.6, rung: 0.05, top: 0.8, star: 0.1, win: 1, lose: 0.8, ui: 0.04, buy: 0.12, deny: 0.15, unlock: 0.3,
};

const SFX = {
  /* Two Sprouts become one: a juicy pop, then a two-note chime a third apart. The chime sits on scale step n, so a
     chain of merges walks up the scale; a chain also holds the tune down a little. */
  merge(R, out, t, o, busy) {
    const n = clamp(Math.round(num(o.n, 1)), 1, 16), f1 = kf(R, n + 3), f2 = kf(R, n + 5);
    R.chainN = t - R.chainT < 0.7 ? R.chainN + 1 : 1; R.chainT = t;
    tn(R, out, t, 0.085, 0.46, 'round', 150, 430, 0.003, 0.05);
    bell(R, out, t + 0.03, f1, 0.2, 0.26);
    bell(R, out, t + 0.1, f2, 0.24, 0.42);
    if (!busy) {
      nz(R, out, t, 0.05, 0.16, 'lowpass', 1400, 350);
      tn(R, out, t + 0.1, 0.22, 0.045, 'sine', f2 * 2, 0, 0.002);
    }
    if (R.chainN >= 3 || n >= 9) duck(R, t, 0.72, 0.35);
  },

  /* Two followers merge behind the player: the same idea, half the size. */
  pmerge(R, out, t, o, busy) {
    const n = clamp(Math.round(num(o.n, 1)), 1, 16);
    tn(R, out, t, 0.05, 0.15, 'round', 230, 470, 0.003, 0.035);
    tn(R, out, t + 0.02, 0.16, 0.1, 'kalimba', kf(R, n + 3), 0, 0.002);
    if (!busy) tn(R, out, t + 0.075, 0.2, 0.085, 'kalimba', kf(R, n + 5), 0, 0.002);
  },

  /* The Sprout grows a stage: a swell, a harp run up the chord, and bells on top; longer and fuller for a later stage. */
  grow(R, out, t, o) {
    const n = clamp(Math.round(num(o.n, 1)), 1, 6), k = 3 + n, gap = 0.05, steps = [0, 2, 4, 7, 9, 11, 14, 16, 18];
    sw(R, out, t, 0.22 + 0.07 * n, 0.1 + 0.012 * n, 'pipe', kf(R, 0), kf(R, 7), 0.05, 0.12);
    for (let i = 0; i < k; i++) tn(R, out, t + 0.03 + i * gap, 0.22, 0.17, 'harp', kf(R, steps[i]), 0, 0.003);
    const top = t + 0.03 + k * gap;
    bell(R, out, top, kf(R, steps[k - 1] + 3), 0.2 + 0.015 * n, 0.5 + 0.06 * n);
    nz(R, out, t + 0.05, 0.3 + 0.08 * n, 0.03 + 0.006 * n, 'highpass', 6500, 0, 0.7, 0.08);
    if (n >= 3) bell(R, out, top + 0.07, kf(R, steps[k - 1] + 5), 0.14, 0.6);
    if (n >= 5) { bell(R, out, top + 0.14, kf(R, steps[k - 1] + 7), 0.12, 0.7); sw(R, out, top, 0.5, 0.07, 'horn', kf(R, 0), 0, 0.03, 0.3); sw(R, out, top, 0.5, 0.06, 'horn', kf(R, 4), 0, 0.03, 0.3); }
    if (n >= 3) duck(R, t, 0.68, 0.3 + 0.1 * n);
  },

  /* A smaller Sprout joins the line: a soft "boop". */
  collect(R, out, t, o, busy) {
    tn(R, out, t, 0.12, 0.22, 'round', 370, 560, 0.008, 0.07);
    if (!busy) tn(R, out, t + 0.06, 0.1, 0.06, 'sine', 1120, 0, 0.004);
  },

  /* A seed packet: two paper rustles and a tiny ding. */
  packet(R, out, t, o, busy) {
    bell(R, out, t + 0.04, jit(kf(R, 18), 12), 0.12, 0.2);
    if (!busy) { nz(R, out, t, 0.022, 0.1, 'bandpass', 4200, 6500, 0.8); nz(R, out, t + 0.028, 0.03, 0.07, 'bandpass', 5600, 3600, 0.8); }
  },

  /* A gate that raised the number: a zip up under a run of kalimba notes that ends on a bell; a larger n runs further. */
  gate_good(R, out, t, o) {
    const n = clamp(num(o.n, 0.4), 0, 1), k = 3 + Math.round(n * 3), steps = [4, 7, 9, 11, 14, 16];
    tn(R, out, t, 0.14 + 0.08 * n, 0.14, 'sine', 320, 900 + 500 * n, 0.02);
    for (let i = 0; i < k; i++) tn(R, out, t + 0.03 + i * 0.045, 0.2, 0.18 + 0.05 * n, 'kalimba', kf(R, steps[i]), 0, 0.002);
    bell(R, out, t + 0.03 + k * 0.045, kf(R, steps[k - 1] + 2), 0.2 + 0.06 * n, 0.45);
    if (n > 0.6) { nz(R, out, t + 0.05, 0.35, 0.05, 'highpass', 6000, 0, 0.7, 0.05); duck(R, t, 0.68, 0.4); }
  },

  /* A gate that lowered the number: two sagging notes through a closing filter, "wuh-wuh". */
  gate_bad(R, out, t) {
    wah(R, out, t, 0.16, 0.5, 'bassoon', kf(R, 2), kf(R, 2) * 0.9, 1500, 600, 3, 0.012, 0.06);
    wah(R, out, t + 0.17, 0.26, 0.5, 'bassoon', kf(R, 2) * semi(-4), kf(R, 2) * semi(-6), 1100, 380, 3, 0.012, 0.14);
    tn(R, out, t, 0.1, 0.16, 'round', 180, 110, 0.004);
  },

  /* Under the watering can: a splash, a rising hiss, and droplets pipping up the scale. */
  water(R, out, t) {
    nz(R, out, t, 0.28, 0.2, 'bandpass', 700, 2600, 0.9, 0.03);
    nz(R, out, t + 0.05, 0.55, 0.09, 'highpass', 3000, 8000, 0.7, 0.2);
    for (let i = 0; i < 7; i++) { const f = kf(R, 14 + [0, 1, 2, 4, 5, 7, 9][i]); tn(R, out, t + 0.05 + i * 0.055 + Math.random() * 0.015, 0.07, 0.12, 'sine', f * 0.8, f, 0.003, 0.03); }
    bell(R, out, t + 0.47, kf(R, 25), 0.17, 0.5);
    duck(R, t, 0.7, 0.45);
  },

  /* Knocked back by a bigger Sprout: a soft thud, then a falling "wah". */
  bump(R, out, t) {
    tn(R, out, t, 0.16, 0.5, 'bass', 165, 62, 0.004);
    nz(R, out, t, 0.06, 0.2, 'lowpass', 650, 200);
    const w1 = wah(R, out, t + 0.05, 0.36, 0.55, 'bassoon', 392, 185, 1700, 420, 3.5, 0.02, 0.18);
    wob(R, w1, t + 0.2, 0.2, 8, 7);
  },

  /* Garden shears: snip-snip. Each snip is a blade slide, a click and two high metal partials. */
  snip(R, out, t) {
    for (const d of [0, 0.13]) {
      nz(R, out, t + d, 0.04, 0.11, 'bandpass', 2400, 7000, 1.4, 0.02);
      nz(R, out, t + d + 0.04, 0.02, 0.24, 'highpass', 5000);
      tn(R, out, t + d + 0.04, 0.06, 0.09, 'sine', jit(3320, 30), 0, 0.001);
      tn(R, out, t + d + 0.04, 0.045, 0.07, 'sine', jit(4870, 30), 0, 0.001);
    }
  },

  /* Into the pond: a plop, a wash of water, spray, and four bubbles. */
  splash(R, out, t) {
    tn(R, out, t, 0.14, 0.42, 'round', 520, 110, 0.003);
    nz(R, out, t + 0.01, 0.5, 0.32, 'lowpass', 3200, 450, 0.7, 0.012);
    nz(R, out, t + 0.03, 0.36, 0.1, 'highpass', 4200, 0, 0.7, 0.06);
    for (let i = 0; i < 4; i++) { const f = 300 + Math.random() * 380; tn(R, out, t + 0.22 + i * 0.075 + Math.random() * 0.02, 0.05, 0.13, 'sine', f, f * 1.7, 0.004); }
    duck(R, t, 0.62, 0.45);
  },

  /* A snail's slime trail: a squelch, and a smaller one after it. */
  slime(R, out, t) {
    nz(R, out, t, 0.26, 0.5, 'bandpass', 320, 1150, 6, 0.03, 380);
    const o1 = sw(R, out, t, 0.24, 0.2, 'round', 135, 215, 0.03, 0.1);
    wob(R, o1, t, 0.24, 23, 26, 0.3);
    nz(R, out, t + 0.19, 0.12, 0.3, 'bandpass', 520, 1500, 7, 0.015);
  },

  /* A snail snatches a follower: "gl-ulp", and a small satisfied hum. */
  snail(R, out, t) {
    tn(R, out, t, 0.11, 0.38, 'round', 430, 165, 0.006);
    nz(R, out, t + 0.05, 0.08, 0.1, 'lowpass', 600, 250);
    tn(R, out, t + 0.14, 0.1, 0.36, 'round', 165, 540, 0.006, 0.07);
    const o1 = sw(R, out, t + 0.27, 0.16, 0.12, 'cello', 147, 139, 0.02, 0.08);
    wob(R, o1, t + 0.27, 0.16, 12, 5);
  },

  /* A bee passes: a buzz that swells, rises a little, then drops away. */
  bee(R, out, t) {
    for (const det of [1, 1.012]) {
      const o1 = sw(R, out, t, 0.56, 0.085, 'buzz', 208 * det, 0, 0.2, 0.26);
      o1.frequency.exponentialRampToValueAtTime(236 * det, t + 0.25);
      o1.frequency.exponentialRampToValueAtTime(158 * det, t + 0.56);
      wob(R, o1, t, 0.56, 31, 9, 1);
    }
    nz(R, out, t, 0.5, 0.03, 'bandpass', 2600, 1700, 2, 0.22);
  },

  /* A ladybird picked up: a friendly rising fourth with a bell on the second note. */
  shield(R, out, t) {
    tn(R, out, t, 0.14, 0.24, 'vibes', kf(R, 4), 0, 0.004);
    tn(R, out, t + 0.11, 0.3, 0.26, 'vibes', kf(R, 7), 0, 0.004);
    bell(R, out, t + 0.11, kf(R, 14), 0.11, 0.35);
    tn(R, out, t, 0.06, 0.14, 'round', 300, 420, 0.004);
  },

  /* The ladybird takes a hit: a bright "ting", then wings fluttering away. */
  block(R, out, t) {
    bell(R, out, t, 1975.5, 0.26, 0.4);
    tn(R, out, t, 0.25, 0.1, 'sine', 2960, 0, 0.001);
    for (let i = 0; i < 6; i++) nz(R, out, t + 0.07 + i * 0.036, 0.02, 0.13 - 0.016 * i, 'bandpass', 2300 + 150 * i, 0, 2.2);
  },

  /* A follower hops to the front: a quick slide-whistle up. */
  swap(R, out, t) {
    const o1 = sw(R, out, t, 0.23, 0.2, 'pipe', 520, 1480, 0.03, 0.06);
    wob(R, o1, t + 0.1, 0.13, 11, 22, 1);
    nz(R, out, t, 0.2, 0.035, 'bandpass', 1800, 4200, 1.2, 0.05);
  },

  /* A gust: a whoosh that rises and settles, about 0.6 s. */
  wind(R, out, t) {
    nz(R, out, t, 0.72, 0.3, 'bandpass', 330, 1350, 1.3, 0.26, 560);
    nz(R, out, t + 0.08, 0.6, 0.05, 'highpass', 3800, 0, 0.7, 0.2);
  },

  /* One hop of the pot: a tiny clay tap. Very quiet. */
  hop(R, out, t, o, busy) {
    tn(R, out, t, 0.05, 0.07, 'pot', jit(205, 90), 130, 0.003);
    if (!busy) nz(R, out, t, 0.014, 0.035, 'bandpass', 1900, 0, 3);
  },

  /* The Sprout plants itself: an earthy thump, crumbs of soil, then a rubbery stretch upward. */
  plant(R, out, t) {
    tn(R, out, t, 0.26, 0.75, 'bass', 118, 46, 0.004, 0.16);
    nz(R, out, t, 0.16, 0.36, 'lowpass', 480, 140);
    for (let i = 0; i < 3; i++) nz(R, out, t + 0.07 + i * 0.05, 0.03, 0.09, 'bandpass', jit(1300, 400), 0, 2.5);
    const o1 = sw(R, out, t + 0.14, 0.44, 0.17, 'cello', 175, 520, 0.06, 0.1);
    wob(R, o1, t + 0.14, 0.44, 9, 10, 1);
    bell(R, out, t + 0.56, kf(R, 11), 0.15, 0.4);
    duck(R, t, 0.62, 0.5);
  },

  /* A follower roots into the planted Sprout: a woody tick, one scale step higher for each. */
  root(R, out, t, o, busy) {
    const n = clamp(Math.round(num(o.n, 0)), 0, 8);
    tn(R, out, t, 0.11, 0.2, 'kalimba', kf(R, 7 + n), 0, 0.002);
    if (!busy) tn(R, out, t, 0.03, 0.12, 'pot', 310, 240, 0.002);
  },

  /* A number ticks up: a very short click, its pitch a little different each time. */
  tick(R, out, t) { tn(R, out, t, 0.026, 0.075, 'marimba', jit(1480, 170), 0, 0.002); },

  /* A seed lobbed: a whoosh going up. */
  throw(R, out, t) {
    nz(R, out, t, 0.22, 0.24, 'bandpass', 420, 2700, 1.3, 0.1);
    tn(R, out, t, 0.18, 0.08, 'sine', 300, 820, 0.05);
  },

  /* A seed lands on the Pest: 1 a graze (a tick), 2 a solid thwack, 3 a bullseye (a big smack and a spray of bells). */
  hit(R, out, t, o) {
    const n = clamp(Math.round(num(o.n, 2)), 1, 3);
    if (n === 1) {
      nz(R, out, t, 0.05, 0.14, 'bandpass', 2200, 1200, 1.5);
      tn(R, out, t, 0.05, 0.13, 'round', 620, 400, 0.003);
      return;
    }
    if (n === 2) {
      tn(R, out, t, 0.12, 0.46, 'round', 270, 92, 0.003);
      nz(R, out, t, 0.09, 0.3, 'lowpass', 1900, 420);
      tn(R, out, t + 0.04, 0.1, 0.13, 'round', 480, 720, 0.004);
      return;
    }
    tn(R, out, t, 0.22, 0.85, 'bass', 210, 52, 0.003, 0.14);
    nz(R, out, t, 0.12, 0.46, 'bandpass', 1300, 500, 0.8);
    nz(R, out, t, 0.03, 0.26, 'highpass', 4500);
    [9, 11, 14, 16, 18].forEach((s, i) => bell(R, out, t + 0.06 + i * 0.04, kf(R, s + 7), 0.15, 0.45));
    bell(R, out, t + 0.28, kf(R, 28), 0.14, 0.7);
    nz(R, out, t + 0.06, 0.4, 0.045, 'highpass', 6500, 0, 0.7, 0.04);
    duck(R, t, 0.5, 0.55);
  },

  /* A seed misses: a plop on the soil and one small bounce. */
  miss(R, out, t) {
    tn(R, out, t, 0.1, 0.26, 'round', 310, 112, 0.004);
    nz(R, out, t, 0.06, 0.13, 'lowpass', 750, 250);
    tn(R, out, t + 0.13, 0.06, 0.1, 'round', 215, 125, 0.004);
  },

  /* The Pest appears: a low "ta-daa" on a minor chord, the long note sagging at its end. */
  pest_in(R, out, t) {
    const la = kf(R, -2), mi = kf(R, 2), d2 = t + 0.17;
    sw(R, out, t, 0.11, 0.2, 'horn', la, 0, 0.012, 0.04); sw(R, out, t, 0.11, 0.12, 'bassoon', la / 2, 0, 0.012, 0.04);
    const top = sw(R, out, d2, 0.6, 0.2, 'horn', kf(R, 5), 0, 0.02, 0.2);
    top.frequency.setValueAtTime(kf(R, 5), d2 + 0.4); top.frequency.exponentialRampToValueAtTime(kf(R, 5) * 0.94, d2 + 0.6);
    wob(R, top, d2 + 0.15, 0.4, 6.5, 5, 1);
    sw(R, out, d2, 0.6, 0.14, 'horn', mi, 0, 0.02, 0.2);
    sw(R, out, d2, 0.6, 0.13, 'horn', kf(R, 0), 0, 0.02, 0.2);
    sw(R, out, d2, 0.6, 0.15, 'bassoon', la / 2, 0, 0.02, 0.2);
    tn(R, out, d2, 0.16, 0.36, 'bass', 140, 60, 0.004);
    nz(R, out, d2, 0.25, 0.05, 'highpass', 5000, 0, 0.7, 0.01);
    duck(R, t, 0.6, 0.8);
  },

  /* The Pest wins: a wheezy chuckle, five "heh"s sliding downhill. */
  pest_laugh(R, out, t) {
    for (let i = 0; i < 5; i++) {
      const d = t + i * 0.105, f = 370 * semi(-1.5 * i);
      wah(R, out, d, 0.075, 0.55 - 0.05 * i, 'bassoon', f, f * 0.84, 1250, 850, 2.5, 0.01, 0.04);
      nz(R, out, d, 0.07, 0.09, 'bandpass', 1700, 1100, 2.5, 0.015);
    }
  },

  /* The Pest is beaten: a tumble of knocks, a spring "boing", a falling whistle, a bump and a few bells. */
  pest_down(R, out, t) {
    for (let i = 0; i < 5; i++) { const d = t + i * 0.085 + Math.random() * 0.02; tn(R, out, d, 0.07, 0.3, 'pot', jit(250 - 22 * i, 120), 90, 0.003); if (i % 2 === 0) nz(R, out, d, 0.04, 0.1, 'lowpass', 900, 300); }
    const b = sw(R, out, t + 0.46, 0.46, 0.24, 'round', 150, 330, 0.008, 0.2);
    wob(R, b, t + 0.46, 0.46, 15, 60, 0.08);
    const w1 = tn(R, out, t + 0.72, 0.62, 0.16, 'sine', 1750, 290, 0.03);
    wob(R, w1, t + 0.72, 0.6, 13, 20, 0.5);
    const e = t + 1.36;
    tn(R, out, e, 0.16, 0.5, 'bass', 150, 55, 0.004);
    nz(R, out, e, 0.1, 0.2, 'lowpass', 700, 200);
    [7, 9, 11, 14].forEach((s, i) => bell(R, out, e + 0.04 + i * 0.045, kf(R, s + 7), 0.13, 0.5));
    duck(R, t, 0.5, 1.5);
  },

  /* The garden gate: a creak that rises as it swings, then three chimes. */
  gate_open(R, out, t) {
    const o1 = wah(R, out, t, 0.5, 0.5, 'buzz', 82, 136, 600, 1100, 5, 0.06, 0.12);
    wob(R, o1, t, 0.5, 37, 9, 1);
    nz(R, out, t, 0.48, 0.1, 'bandpass', 480, 950, 9, 0.08);
    [14, 16, 18].forEach((s, i) => bell(R, out, t + 0.5 + i * 0.085, kf(R, s), 0.18, i === 2 ? 0.7 : 0.4));
    nz(R, out, t + 0.5, 0.3, 0.03, 'highpass', 6500, 0, 0.7, 0.04);
  },

  /* The vine climbs a rung: one marimba note, a scale step higher for each rung. */
  rung(R, out, t, o, busy) {
    const n = clamp(Math.round(num(o.n, 1)), 1, 10), f = kf(R, n + 6);
    tn(R, out, t, 0.13, 0.24, 'marimba', f, 0, 0.002);
    if (!busy) tn(R, out, t, 0.08, 0.05, 'sine', f * 2, 0, 0.002);
  },

  /* The prize at the top: three quick horn notes up to a held chord, a run of bells over it. About 1.2 s. */
  top(R, out, t) {
    [4, 4, 4].forEach((s, i) => sw(R, out, t + i * 0.1, 0.075, 0.2, 'horn', kf(R, s), 0, 0.008, 0.03));
    const h = t + 0.31;
    for (const s of [7, 9, 11]) sw(R, out, h, 0.85, 0.12, 'horn', kf(R, s), 0, 0.015, 0.4);
    sw(R, out, h, 0.85, 0.12, 'bass', kf(R, -7), 0, 0.015, 0.4);
    [14, 16, 18, 21, 23, 25].forEach((s, i) => bell(R, out, h + 0.02 + i * 0.065, kf(R, s), 0.15, i === 5 ? 0.8 : 0.4));
    nz(R, out, h, 0.7, 0.05, 'highpass', 6000, 0, 0.7, 0.2);
    tn(R, out, h, 0.14, 0.4, 'bass', 140, 58, 0.004);
    duck(R, t, 0.45, 1.2);
  },

  /* A result star lights: a small pop and a bell fifth, a chord note higher for each star. */
  star(R, out, t, o) {
    const n = clamp(Math.round(num(o.n, 0)), 0, 2), f = kf(R, 11 + 2 * n);
    tn(R, out, t, 0.06, 0.2, 'round', 260, 520, 0.003);
    bell(R, out, t + 0.03, f * 0.75, 0.12, 0.2);
    bell(R, out, t + 0.085, f, 0.25, 0.55);
    bell(R, out, t + 0.085, f * 1.5, 0.11, 0.5);
    nz(R, out, t + 0.085, 0.22, 0.03, 'highpass', 6500, 0, 0.7, 0.02);
  },

  /* Level won: the game's theme motif played quickly on marimba and bells, landing on a held chord. About 1.5 s. */
  win(R, out, t) {
    const steps = [2, 4, 5, 9, 8, 5, 7], at = [0, 0.1, 0.2, 0.4, 0.5, 0.6, 0.8];
    for (let i = 0; i < 7; i++) {
      tn(R, out, t + at[i], 0.2, 0.26, 'marimba', kf(R, steps[i] + 7), 0, 0.003);
      if (i !== 1 && i !== 4) bell(R, out, t + at[i], kf(R, steps[i] + 14), 0.1, 0.3);
    }
    const h = t + 0.8;
    for (const s of [0, 2, 4]) sw(R, out, h, 0.7, 0.1, 'horn', kf(R, s + 7), 0, 0.02, 0.4);
    sw(R, out, h, 0.7, 0.12, 'bass', kf(R, -7), 0, 0.02, 0.4);
    bell(R, out, h + 0.12, kf(R, 18), 0.12, 0.6); bell(R, out, h + 0.22, kf(R, 21), 0.12, 0.6);
    duck(R, t, 0.45, 1.4);
  },

  /* Level lost: a soft sighing "aww" that slides down, with a low note under its end. Kind, not harsh. */
  lose(R, out, t) {
    const o1 = sw(R, out, t, 0.5, 0.26, 'pipe', kf(R, 9), kf(R, 8) * 0.985, 0.05, 0.12);
    wob(R, o1, t + 0.2, 0.3, 5.5, 5, 1);
    sw(R, out, t + 0.46, 0.55, 0.22, 'pipe', kf(R, 7), kf(R, 7) * 0.98, 0.04, 0.35);
    sw(R, out, t + 0.46, 0.55, 0.14, 'cello', kf(R, 2), 0, 0.04, 0.35);
    duck(R, t, 0.6, 0.9);
  },

  /* A button: a small wooden tap. */
  ui(R, out, t) {
    tn(R, out, t, 0.045, 0.2, 'marimba', 830, 700, 0.002);
    nz(R, out, t, 0.01, 0.05, 'bandpass', 2600, 0, 1.5);
  },

  /* Bought: a packet rustle, then two bells stepping up and a little shine. */
  buy(R, out, t) {
    nz(R, out, t, 0.03, 0.12, 'bandpass', 4000, 6000, 0.8);
    tn(R, out, t + 0.03, 0.09, 0.2, 'kalimba', kf(R, 9), 0, 0.002);
    bell(R, out, t + 0.1, kf(R, 11), 0.22, 0.3);
    bell(R, out, t + 0.19, kf(R, 14), 0.24, 0.55);
    nz(R, out, t + 0.19, 0.16, 0.04, 'highpass', 6500, 0, 0.7, 0.02);
  },

  /* Cannot afford: "uh-uh", two soft low notes, the second a step lower. */
  deny(R, out, t) {
    tn(R, out, t, 0.09, 0.25, 'round', 262, 250, 0.008);
    tn(R, out, t + 0.12, 0.13, 0.25, 'round', 233, 215, 0.008);
  },

  /* Something new unlocked: a bright run up the chord and a bell pair at the top. */
  unlock(R, out, t) {
    [7, 9, 11, 14, 16, 18].forEach((s, i) => tn(R, out, t + i * 0.055, 0.22, 0.2, 'kalimba', kf(R, s), 0, 0.002));
    bell(R, out, t + 0.34, kf(R, 21), 0.22, 0.6); bell(R, out, t + 0.34, kf(R, 23), 0.12, 0.6);
    nz(R, out, t + 0.3, 0.3, 0.04, 'highpass', 6500, 0, 0.7, 0.05);
    duck(R, t, 0.7, 0.5);
  },
};

function playSfx(R, name, opts, t) {
  if (!Object.prototype.hasOwnProperty.call(SFX, name)) return false;
  const gap = MIN_GAP[name] || 0.08, last = R.last[name];
  if (last !== undefined && t - last < gap && t >= last) return false;
  const all = liveAt(R, t), n = all - R.nMusic;
  if (n >= MAX_SFX || all >= MAX_ALL + 4) return false;
  R.last[name] = t;
  SFX[name](R, R.sfx, t, opts && typeof opts === 'object' ? opts : {}, n >= BUSY_SFX);
  return true;
}

/* ------------------------------------------------------------------ tunes

   A tune is written in scale degrees of its own key, so the theme motif (3 5 6 3' 2' 6 1') can be quoted in any of
   them. A step is an eighth note (a third of a beat in `glass`).

   Melody, one string a bar:  "3 5 6:2 3' 2' 6:2"  = degree (1..7), ' up an octave, , down an octave, b or # in front
                               to bend it a semitone, :n its length in steps (1 if left out), - a rest.
   Chords, one a bar ("2m,5" splits the bar in halves): degree of the tune's scale, then the kind:
                               nothing major, m, 7, m7, M7, 6, m6, sus.
   A tune is a list of sections (form); a section has its chords and melody and may change anything else in the style:
     lead, gate, dbl (a patch doubling the melody an octave up), ctr (a second melodic line), grace (a quick upper
     note before each bar's first long note), bass [step in the chord, r 3 5 8 or a (a semitone under the next root),
     length], comp [step, length], arp [step, chord note (past the top it carries on an octave up)], pad, drums,
     fill (drums for the section's last bar).
   Drums: one string a layer, a character a step, repeated: k kick, s brush, h hat, o shaker, w W wood blocks,
     p P flowerpots, j tambourine, c clave, b B bongos, t triangle, d water drip, * a high bell on a chord note. */

const PATCH = {
  pipe: { wave: 'pipe', atk: 0.04, tau: 0.2, sus: 0.8, rel: 0.1, vol: 0.34, vib: 7 },
  ocarina: { wave: 'ocarina', atk: 0.05, tau: 0.25, sus: 0.85, rel: 0.14, vol: 0.28, vib: 9 },
  cello: { wave: 'cello', atk: 0.07, tau: 0.3, sus: 0.8, rel: 0.14, vol: 0.3, vib: 6 },
  marimba: { wave: 'marimba', atk: 0.002, tau: 0.1, ring: 0.38, vol: 0.58 },
  pizz: { wave: 'pizz', atk: 0.003, tau: 0.075, ring: 0.3, vol: 0.44 },
  kalimba: { wave: 'kalimba', atk: 0.002, tau: 0.2, ring: 0.7, vol: 0.5 },
  glass: { wave: 'glass', atk: 0.003, tau: 0.26, ring: 0.8, vol: 0.34, pair: 6 },
  harp: { wave: 'harp', atk: 0.004, tau: 0.24, ring: 0.8, vol: 0.44 },
  quill: { wave: 'quill', atk: 0.002, tau: 0.16, ring: 0.5, vol: 0.26 },
  vibes: { wave: 'vibes', atk: 0.003, tau: 0.3, ring: 0.9, vol: 0.5 },
  epiano: { wave: 'epiano', atk: 0.004, tau: 0.22, ring: 0.6, vol: 0.42 },
  celesta: { wave: 'glock', atk: 0.002, tau: 0.22, ring: 0.7, vol: 0.34 },
  glock: { wave: 'glock', atk: 0.002, tau: 0.16, ring: 0.55, vol: 0.36 },
  bassoon: { wave: 'bassoon', atk: 0.015, tau: 0.1, sus: 0.7, rel: 0.04, vol: 0.24 },
  horn: { wave: 'horn', atk: 0.022, tau: 0.14, sus: 0.75, rel: 0.06, vol: 0.27, pair: 6 },
  bass: { wave: 'bass', atk: 0.006, tau: 0.3, sus: 0.45, rel: 0.05, vol: 0.52 },
  pbass: { wave: 'bass', atk: 0.004, tau: 0.16, ring: 0.42, vol: 0.62 },
  pad: { wave: 'round', atk: 0.3, tau: 0.3, sus: 1, rel: 0.5, vol: 0.5 },
};

const TUNES = {
  /* F major, 100, 20 bars (A A' B A'): the theme. A warm pipe tune over a rolling harp; the middle moves to glassy
     bells and a borrowed E flat chord; the last time round the bells double it and a cello sings underneath. */
  title: (() => {
    const a1 = "3 5 6:2 3' 2' 6:2", aEnd = ["2' 1' 6:2 5 6 7:2", "1':6 -:2"];
    return {
      bpm: 100, spb: 8, beat: 2, tonic: 65, scale: MAJOR, rel: 0, vol: 0.6, echo: 0.2,
      lead: 'pipe', gate: 0.94, bass: [[0, 'r', 4], [4, '5', 2], [6, '3', 2]], bassVol: 0.62,
      arp: [[1, 0], [2, 1], [3, 2], [5, 3], [6, 2], [7, 1]], arpPatch: 'harp', arpVol: 0.3, pad: 0.13,
      drums: ['k.......', '..o..oo.'], drumVol: 0.6,
      form: [
        { ch: '1 6m 4 5sus,5', mel: [a1, "1':3 6 5:2 -:2", "4 6 1':2 2' 1' 6:2", "2':3 1' 2':2 -:2"] },
        { ch: '1 6m 4,5 1', mel: [a1, "1':3 6 5 6 1':2", ...aEnd], grace: true },
        { ch: '2m 5 3m 6m 4 1 b7 57', lead: 'glass', gate: 1, drums: ['k...k...', '..o..oo.', 't...............'],
          mel: ["2':2 4':2 2':3 1'", "7:2 2':2 5:4", "7:2 3':2 7:3 6", "6:2 1':2 3:4", "4 6 1' 2' 4':2 2':2", "3':3 1' 5:2 6:2", "b7:2 2':2 4':3 2'", "2':3 1' 7:2 5:2"] },
        { ch: '1 6m 4,5 1', mel: [a1, "1':3 6 5 6 1':2", ...aEnd], dbl: 'glass', dblVol: 0.45, grace: true,
          ctr: ['5,:4 6,:4', '6,:6 5,:2', '4,:4 5,:4', '6,:2 5,:2 3,:4'], ctrPatch: 'cello', ctrVol: 0.8 },
      ],
    };
  })(),

  /* G major, 116, swung into a skip, 32 bars (A A' B A'): a hopping marimba tune over a bouncing plucked bass and
     flowerpots; the middle is smoother and higher; the last time a glockenspiel doubles it. */
  beds: (() => {
    const a = ["1 3 5 - 3 5 1':2", "3' 1' 5 - 6 5 3:2", "4 6 1' - 6 1' 4':2", "2' 7 5 - 6 7 2':2", "3 5 6:2 3' 2' 6:2", "1':3 6 5:2 3:2"];
    const a2 = [...a, "2 4 6 1' 7 6 5 7", "1':2 5 3 1:2 -:2"];
    return {
      bpm: 116, spb: 8, beat: 2, swing: 0.62, tonic: 67, scale: MAJOR, rel: 0, vol: 0.92, echo: 0.08,
      lead: 'marimba', gate: 0.9, bass: [[0, 'r', 1], [2, '8', 1], [4, '5', 1], [6, '8', 1]], bassPatch: 'pbass', bassVol: 0.62,
      comp: [[2, 0.5], [6, 0.5], [7, 0.5]], compPatch: 'pizz', compVol: 0.3,
      drums: ['k...k...', '..p...P.', 'o.ooo.oo'], drumVol: 0.5, fill: ['k...k.k.', '..p.P.pP', 'o.ooo.oo'],
      form: [
        { ch: '1 1 4 5 1 6m 2m 5', mel: [...a, "2 4 6 1' 7:2 6:2", "2':2 7 5 2:2 -:2"] },
        { ch: '1 1 4 5 1 6m 2m,5 1', mel: a2, grace: true },
        { ch: '4 1 4 1,5 6m 3m 4 5', lead: 'pizz', leadVol: 1.25, gate: 1, pad: 0.12, comp: null, arp: [[1, 0], [3, 1], [5, 2], [7, 1]], arpPatch: 'marimba', arpVol: 0.22,
          drums: ['k.......', '..p...P.', '..o...o.'],
          mel: ["6:3 1' 4':2 1':2", "3':3 2' 1':2 5:2", "6:3 1' 4':2 6':2", "5':2 3':2 2':2 7:2", "5 6 7 1' 3':2 1':2", "7:2 2':2 7:2 5:2", "4 5 6 1' 4':2 1':2", "2':2 7 6 5 6 7:2"] },
        { ch: '1 1 4 5 1 6m 2m,5 1', mel: a2, dbl: 'glock', dblVol: 0.5, drums: ['k...k...', '..p...P.', 'o.ooo.oo', '......w.....w.W.'] },
      ],
    };
  })(),

  /* A major, 12/8 at 104 dotted beats a minute, 24 bars (A A' B B' A A'): a lilting kalimba tune, long-short, over
     soft electric-piano chords; the middle runs up broken chords on glass bells and visits a borrowed G chord. */
  glass: (() => {
    const a1 = "3:2 5 6:3 3':2 2' 6:3";
    const A = { ch: '1M7 4 6m 5sus,5', mel: [a1, "1':3 6:2 5 4:3 -:3", "3:2 5 6:3 1':2 7 6:3", "5:3 1':3 7:3 -:3"] };
    const A2 = { ch: '1M7 4 2m,5 1', mel: [a1, "1':3 6:2 5 4:2 5 6:3", "4:2 6 2':3 7:2 5 2':3", "1':3 5:3 3:3 -:3"] };
    const b12 = ["4 6 1' 4':3 3':2 1' 6:3", "3 5 7 3':3 2':2 7 5:3"];
    const B = { lead: 'glass', gate: 1, comp: null, pad: 0.14, arp: [[3, 0], [4, 1], [5, 2], [9, 1], [10, 2], [11, 3]], arpPatch: 'kalimba', arpVol: 0.24 };
    return {
      bpm: 104, spb: 12, beat: 3, tonic: 69, scale: MAJOR, rel: 0, vol: 0.7, echo: 0.24,
      lead: 'kalimba', gate: 1, bass: [[0, 'r', 5], [6, '5', 3], [9, '3', 3]], bassVol: 0.6,
      comp: [[3, 2], [9, 2]], compPatch: 'epiano', compVol: 0.24,
      drums: ['k.....b.....', '..o..o..o..o', '...........d............'], drumVol: 0.62,
      form: [
        A, A2,
        { ...B, ch: '4 3m 2m 5', mel: [...b12, "2 4 6 2':3 1':2 6 4:3", "5:2 7 2':3 3':2 2' 7:3"] },
        { ...B, ch: '4 3m b7 57', mel: [...b12, "2 4 b7 2':3 4':2 2' b7:3", "2':3 7:3 5:2 6 7:3"] },
        { ...A, dbl: 'glass', dblVol: 0.4 },
        { ...A2, dbl: 'glass', dblVol: 0.4, grace: true, drums: ['k.....b.....', '..o..o..o..o', '...........d............', 't.......................'] },
      ],
    };
  })(),

  /* E flat major, the melody on its five-note scale only, 96, 24 bars (A B A'): a slow ocarina line over a harp that
     rolls up and down each chord in eighths, a held pad, drips and a soft shaker. */
  pond: (() => {
    const a = ["3:3 5 6:4", "3':3 2' 6:2 1':2", "6:3 1' 2':2 1':2", "2':4 5:2 -:2", "3:3 5 6:2 1':2", "3':3 5' 3':2 2':2", "1':2 6:2 2':2 5:2", "1':6 -:2"];
    return {
      bpm: 96, spb: 8, beat: 2, tonic: 63, scale: MAJOR, rel: 0, vol: 0.52, echo: 0.3,
      lead: 'ocarina', gate: 0.96, bass: [[0, 'r', 6], [6, '5', 2]], bassVol: 0.6,
      arp: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 3], [6, 2], [7, 1]], arpPatch: 'harp', arpVol: 0.34, pad: 0.12,
      drums: ['k...............', '....o.....o.o...', '.......d...............d........'], drumVol: 0.85,
      form: [
        { ch: '1 6m 4 5sus 1 6m 4,5sus 1', mel: a },
        { ch: '6m 3m 4 1 6m 3m 4 5sus', dbl: 'kalimba', dblVol: 0.32,
          mel: ["6 1' 3':2 2' 1' 6:2", "5:3 3 5:2 2':2", "6 1' 3':2 5' 3' 1':2", "2':3 1' 5:4", "6 1' 3':2 2' 3' 5':2", "5':3 3' 2':2 5:2", "1':2 6:2 1':2 3':2", "2':4 1':2 2':2"] },
        { ch: '1 6m 4 5sus 1 6m 4,5sus 1', mel: a, dbl: 'glass', dblVol: 0.4, grace: true,
          ctr: ['1,:8', '6,:6 5,:2', '4,:6 6,:2', '5,:8', '3,:8', '3,:6 5,:2', '4,:4 5,:4', '3,:6 -:2'], ctrPatch: 'cello', ctrVol: 0.7 },
      ],
    };
  })(),

  /* B flat major, 124, 32 bars (A A' B A'): a sprightly dance on a quilled-string patch over a walking bass; from the
     second strain a pipe plays a second line against it; the middle goes to G minor by way of a D7 chord. */
  hedge: (() => {
    const a = ["1' 7 1' 3' 5':2 3':2", "6 5 6 1' 4':2 1':2", "2' 1' 7 1' 2' 3' 4' 2'", "3':2 1':2 5:2 -:2", "3 5 6:2 3' 2' 6:2", "1':2 6 5 4:2 6:2"];
    const A2 = { ch: '1 4 5 1 6m 4 57 1', mel: [...a, "5 7 2' 4' 3' 2' 1' 7", "1':3 5 3:2 1:2"],
      ctr: ['3:2 1:2 3 4 5:2', '1:2 6,:2 1 2 4:2', '5:4 7:2 5:2', '3:2 5:2 3 5 1\' 5', '6,:4 1:4', '6, 1 4 1 6,:2 1:2', '2:2 4:2 2:2 7,:2', '3:3 2 1:2 -:2'], ctrPatch: 'pipe', ctrVol: 0.45 };
    return {
      bpm: 124, spb: 8, beat: 2, tonic: 70, scale: MAJOR, rel: 0, vol: 0.86, echo: 0.1,
      lead: 'quill', gate: 0.9, bass: [[0, 'r', 2], [2, '5', 2], [4, '8', 2], [6, 'a', 2]], bassPatch: 'pbass', bassVol: 0.7,
      arp: [[1, 2], [3, 1], [5, 2], [7, 0]], arpPatch: 'pizz', arpVol: 0.32,
      drums: ['k...k...', '..j...jj'], drumVol: 0.55, fill: ['k...k.k.', '..j.j.jj'],
      form: [
        { ch: '1 4 5 1 6m 4 2m,5 5', mel: [...a, "4 6 1' 6 5 7 2' 7", "2':3 1' 7:2 5:2"] },
        A2,
        { ch: '6m 37 6m 4 2m 57 1,4 57', lead: 'pipe', leadVol: 1.15, gate: 0.95, arp: [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0], [5, 1], [6, 2], [7, 3]], arpPatch: 'quill', arpVol: 0.4,
          bass: [[0, 'r', 4], [4, '5', 2], [6, 'a', 2]], drums: ['k.......', '..j...j.'],
          mel: ["6:2 1' 3' 2':2 1' 6", "#5:2 7 2' 3':2 7:2", "6:2 1' 3' 6':2 3' 1'", "4':2 1' 6 4:2 6:2", "2:2 4 6 5:2 4 2", "7,:2 2 4 5:2 2:2", "3 5 1' 5 4 6 1' 4'", "2':2 7 5 2':2 -:2"] },
        { ...A2, dbl: 'glock', dblVol: 0.4, drums: ['k...k...', '..j...jj', 't...............'] },
      ],
    };
  })(),

  /* D dorian, 108, gently swung, 24 bars (A B A'): vibraphone over soft electric-piano chords and a bossa bass, a rim
     click, a shaker and high bells for stars; the middle brightens to F and C and turns back through an A7 chord. */
  roof: (() => {
    const a = ["- 5 1' - 3':2 2' 1'", "6:3 5 4:2 -:2", "- 5 1' - 3':2 5' 3'", "4':3 2' 6:2 -:2", "3 5 6:2 3' 2' 6:2", "1':3 7 6:2 4:2"];
    return {
      bpm: 108, spb: 8, beat: 2, swing: 0.58, tonic: 62, scale: DORIAN, rel: -2, vol: 0.62, echo: 0.22,
      lead: 'vibes', gate: 1, bass: [[0, 'r', 3], [3, '5', 1], [4, '5', 3], [7, 'r', 1]], bassVol: 0.62,
      comp: [[0, 1.5], [3, 1], [6, 1.5]], compPatch: 'epiano', compVol: 0.24,
      drums: ['k..k....k..kk...', 'c..c..c...c.c...', 'o.ooo.oo', '...............*.........*......'], drumVol: 0.55,
      form: [
        { ch: '1m7 47 1m7 47 3M7 2m7 1m7 5m7', mel: [...a, "3:2 5 1' 3':2 1' 5", "2':3 7 5:2 -:2"] },
        { ch: '3M7 7 2m7 5m7 3M7 7 4 57', dbl: 'celesta', dblVol: 0.5,
          drums: ['k..k....k..kk...', 'c..c..c...c.c...', 'o.ooo.oo', '.......*.......*'],
          mel: ["5':3 3' 7:2 3':2", "2':3 7 4:2 -:2", "4':3 2' 6:2 2':2", "2':2 7 5 - 5 7 2'", "5':3 3' 7:2 5':2", "4':3 2' 7:2 2':2", "1':2 6 4 6 1' 4':2", "5 #7 2' 4' 2':2 #7:2"] },
        { ch: '1m7 47 1m7 47 3M7 2m7 2m7,57 1m6', mel: [...a, "2 4 6 2' #7 2' 4' 2'", "1':5 -:3"], dbl: 'celesta', dblVol: 0.42, grace: true },
      ],
    };
  })(),

  /* E minor, 126, swung, 12 bars (A A' B): the duel. A tiptoeing bassoon tune with rests between its notes over a
     creeping bass and a busy kit; a xylophone joins the second strain; the last strain trades short calls, runs up a
     scale and stops on the dominant. */
  finale: {
    bpm: 126, spb: 8, beat: 2, swing: 0.6, tonic: 64, scale: MINOR, rel: 3, vol: 0.85, echo: 0.06,
    lead: 'bassoon', leadVol: 1.7, gate: 0.6, bass: [[0, 'r', 1], [3, 'r', 1], [4, '5', 1], [6, '8', 1], [7, 'a', 1]], bassPatch: 'pbass', bassVol: 0.68,
    comp: [[2, 0.4], [6, 0.4]], compPatch: 'pizz', compVol: 0.36,
    drums: ['k....k..k..k.k..', '..s...s...s..ss.', 'h.hhh.hh', '....w.......w.W.'], drumVol: 0.95,
    form: [
      { ch: '1m 1m 4m 57', mel: ["1 - 3 - 5 - #4 5", "1' - 5 - 3:2 -:2", "4 - 6 - 1' - #7 1'", "2' - #7 - 5:2 - 5"] },
      { ch: '1m 1m 6 57', mel: ["1 - 3 - 5 - #4 5", "1' - 5 - 3 5 1' 3'", "3' - 1' - 6 - 1' 3'", "2':2 #7 2' 4' 2' #7:2"], dbl: 'marimba', dblVol: 0.5 },
      { ch: '4m 1m 6 57', mel: ["4:2 - 4 6:2 -:2", "3:2 - 3 5:2 -:2", "6 7 1' 2' 3' 4' 5' 6'", "5':2 - #7 2' - 5:2"], dbl: 'marimba', dblVol: 0.5,
        drums: ['k.....k.k.....k.', '..s...s.', 'h.hhh.hh', '...b.B.....b.B..'], fill: ['k...k...', 's.s.ssss', '..b.B.bB'] },
    ],
  },

  /* D major, 138, 12 bars (A A' B): the climb. Horn figures that run up each chord, a glockenspiel an octave above,
     a marching kit; the last strain zigzags upward and ends on the leading note, so the loop pulls round. */
  trellis: (() => {
    const a12 = ["1 3 5 1':2 5 1' 3'", "2 5 7 2':2 7 2' 5'"];
    return {
      bpm: 138, spb: 8, beat: 2, tonic: 62, scale: MAJOR, rel: 0, vol: 0.66, echo: 0.1,
      lead: 'horn', leadVol: 1.1, gate: 0.82, dbl: 'glock', dblVol: 0.5,
      bass: [[0, 'r', 2], [3, '5', 1], [4, '8', 2], [6, '5', 1], [7, '3', 1]], bassPatch: 'pbass', bassVol: 0.62,
      comp: [[2, 0.5], [5, 0.5]], compPatch: 'pizz', compVol: 0.32,
      drums: ['k...k...', '..s...ss', 'h.h.h.h.', 't...............'], drumVol: 0.68, fill: ['k...k...', '..s.ssss', 'h.h.h.h.'],
      form: [
        { ch: '1 5 6m 4,5', mel: [...a12, "3 6 1' 3':2 1' 3' 6'", "6 1' 4' 6' 7 2' 5':2"] },
        { ch: '1 5 4 5sus,5', mel: [...a12, "4 6 1' 4':2 1' 4' 6'", "5' - 5' 1'' 7':2 5':2"] },
        { ch: '4 1 2m 57', mel: ["4 6 1' 6 1' 4' 1' 4'", "5 1' 3' 1' 3' 5' 3' 5'", "6 2' 4' 2' 4' 6' 4' 6'", "7' 5' 2' 7 2' 5' 7':2"], arp: [[1, 0], [3, 1], [5, 2], [7, 3]], arpPatch: 'harp', arpVol: 0.26 },
      ],
    };
  })(),
};

const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], sus: [0, 5, 7] };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const accOf = (a) => (a === '#' ? 1 : a === 'b' ? -1 : 0);

function parseLine(T, str, problems, where) {
  const ev = [];
  let at = 0;
  for (const tok of String(str).split(' ')) {
    if (!tok) continue;
    const p = tok.split(':'), l = p.length > 1 ? parseFloat(p[1]) : 1;
    if (!(l > 0)) { problems.push(where + ': bad length in "' + tok + '"'); continue; }
    if (p[0] !== '-') {
      const m = /^([b#]?)([1-7])([',]*)$/.exec(p[0]);
      if (!m) problems.push(where + ': bad note "' + tok + '"');
      else {
        const d = parseInt(m[2], 10), a = accOf(m[1]);
        let oct = 0;
        for (const c of m[3]) oct += c === "'" ? 1 : -1;
        const base = T.tonic + 12 * oct, midi = base + T.scale[d - 1] + a;
        const up = d === 7 ? base + 12 : base + T.scale[d];                      // the scale note above, for grace notes
        ev.push({ o: at, m: midi, l, up, inScale: T.scale.includes((((midi - T.tonic) % 12) + 12) % 12) });
      }
    }
    at += l;
  }
  if (Math.abs(at - T.spb) > 1e-6) problems.push(where + ': ' + at + ' steps, not ' + T.spb);
  return ev;
}

function parseChord(T, name, problems, where) {
  const m = /^([b#]?)([1-7])(m7|M7|m6|m|7|6|sus)?$/.exec(name);
  if (!m) { problems.push(where + ': bad chord "' + name + '"'); return parseChord(T, '1', [], where); }
  const pc = (((T.tonic + T.scale[parseInt(m[2], 10) - 1] + accOf(m[1])) % 12) + 12) % 12, iv = KINDS[m[3] || ''];
  const low = 45 + ((pc - 9 + 12) % 12);                                          // bass root in A2..G#3: an octave up, for phones
  const fold = (x) => 57 + ((((pc + x - 57) % 12) + 12) % 12);                    // chord notes folded into A3..G#4
  const up = iv.map(fold).sort((a, b) => a - b);
  const cv = (iv.length > 3 ? [iv[1], iv[3], iv[0]] : iv).map(fold).sort((a, b) => a - b);
  return { name, pcs: iv.map((x) => (pc + x) % 12), r: low, 3: low + iv[1], 5: low + 7 > 57 ? low - 5 : low + 7, 8: low + 12, a: low, up, cv };
}

function compile(T) {
  if (T.c) return T.c;
  const C = { bars: [], problems: [], step: 60 / T.bpm / T.beat, spb: T.spb };
  T.form.forEach((sec, si) => {
    const S = Object.assign({}, T, sec), chords = String(sec.ch).split(' ');
    if (sec.mel.length !== chords.length) C.problems.push('section ' + si + ': ' + sec.mel.length + ' melody bars for ' + chords.length + ' chords');
    if (sec.ctr && sec.ctr.length !== chords.length) C.problems.push('section ' + si + ': counter line length');
    for (const d of [...(S.drums || []), ...(S.fill || [])]) if (d.length % T.spb) C.problems.push('section ' + si + ': drum layer "' + d + '"');
    chords.forEach((bar, k) => {
      const where = 'section ' + si + ' bar ' + (k + 1);
      C.bars.push({
        S, k, n: chords.length, sec: si,
        segs: bar.split(',').map((nm) => parseChord(T, nm, C.problems, where)),
        mel: parseLine(T, sec.mel[k] || '-:' + T.spb, C.problems, where),
        ctr: sec.ctr ? parseLine(T, sec.ctr[k] || '-:' + T.spb, C.problems, where + ' counter') : null,
      });
    });
  });
  const all = [];
  for (const b of C.bars) for (const s of b.segs) all.push(s);
  all.forEach((s, i) => { const nx = all[(i + 1) % all.length]; s.a = nx.r - 1 < 44 ? nx.r + 11 : nx.r - 1; });
  for (const b of C.bars) for (const e of b.mel) e.inChord = b.segs[Math.min(b.segs.length - 1, Math.floor(e.o / (T.spb / b.segs.length)))].pcs.includes(((e.m % 12) + 12) % 12);
  C.total = C.bars.length * T.spb;
  C.loop = C.total * C.step;
  let r = (((T.tonic + T.rel) % 12) + 12) % 12;                                    // the related major key, for the pitched effects
  C.root = r > 6 ? r - 12 : r;
  T.c = C;
  return C;
}

/* One note of a tune. A struck patch decays by itself and rings for `ring` seconds (a little less up high);
   a blown or bowed one settles to its sustain level and is released at the end of the note. */
function note(R, out, t, dur, midi, patchName, vol) {
  if (liveAt(R, t) >= MAX_ALL || R.nMusic >= MAX_MUSIC) return;
  const P = PATCH[patchName] || PATCH.marimba, c = R.ctx, g = c.createGain(), v = P.vol * vol, f = hz(midi);
  const k = P.ring ? Math.pow(clamp(440 / f, 0.35, 2), 0.3) : 1, rel = P.rel || 0.04;
  const end = P.ring ? t + Math.max(Math.min(dur, P.ring * 2), P.ring * k) : t + Math.max(dur, P.atk + 0.02);
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + P.atk);
  g.gain.setTargetAtTime(P.ring ? 0 : v * P.sus, t + P.atk, P.tau * k);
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
    else R.v.push([t, end + rel, inMusic]);
  }
}

/* The percussion: every hit is one short source. */
function drum(R, out, t, ch, v) {
  if (liveAt(R, t) >= MAX_ALL || R.nMusic >= MAX_MUSIC) return;
  switch (ch) {
    case 'k': tn(R, out, t, 0.12, 0.75 * v, 'round', 150, 58, 0.003, 0.08); break;
    case 's': nz(R, out, t, 0.085, 0.3 * v, 'bandpass', 2300, 0, 0.7, 0.004); break;
    case 'h': nz(R, out, t, 0.026, 0.12 * v, 'highpass', 7800); break;
    case 'o': nz(R, out, t, 0.05, 0.12 * v, 'highpass', 5600, 0, 0.7, 0.015); break;
    case 'w': tn(R, out, t, 0.04, 0.3 * v, 'sine', 1320, 0, 0.002); break;
    case 'W': tn(R, out, t, 0.05, 0.32 * v, 'sine', 990, 0, 0.002); break;
    case 'p': tn(R, out, t, 0.11, 0.34 * v, 'pot', 622, 0, 0.002); break;
    case 'P': tn(R, out, t, 0.1, 0.3 * v, 'pot', 830, 0, 0.002); break;
    case 'j': nz(R, out, t, 0.075, 0.2 * v, 'bandpass', 7400, 0, 1.4, 0.004); break;
    case 'c': tn(R, out, t, 0.028, 0.26 * v, 'pot', 1040, 0, 0.002); break;
    case 'b': tn(R, out, t, 0.11, 0.5 * v, 'round', 215, 150, 0.003); break;
    case 'B': tn(R, out, t, 0.09, 0.46 * v, 'round', 322, 235, 0.003); break;
    case 't': tn(R, out, t, 0.32, 0.08 * v, 'sine', 4190, 0, 0.002); break;
    case 'd': tn(R, out, t, 0.07, 0.2 * v, 'sine', 1500, 820, 0.003, 0.05); break;
    default:
  }
}

const stepLen = (T, C, i) => (T.swing ? 2 * C.step * (i % 2 ? 1 - T.swing : T.swing) : C.step);

function playStep(R, P, i, t) {
  const T = P.tune, C = P.c, sd0 = C.step, s = i % T.spb, bar = C.bars[Math.floor(i / T.spb)], S = bar.S, out = P.out, only = P.only;
  const seg = T.spb / bar.segs.length, si = Math.floor(s / seg), ch = bar.segs[si], ss = s - si * seg, sl = stepLen(T, C, i);
  if (!only || only === 'lead') {
    for (const e of bar.mel) {
      if (Math.floor(e.o) !== s) continue;
      const strong = e.o % T.beat === 0, v = (S.leadVol || 1) * (strong ? 1 : 0.86), d = e.l * sd0 * (S.gate || 1);
      let tt = t + (e.o - s) * sl;
      if (S.grace && e.o === 0 && e.l >= 2) { note(R, out, tt, 0.06, e.up, S.lead, v * 0.6); tt += 0.06; }
      note(R, out, tt, d, e.m, S.lead, v);
      if (S.dbl) note(R, out, tt, d * 0.8, e.m + 12, S.dbl, S.dblVol || 0.4);
    }
  }
  if (bar.ctr && (!only || only === 'ctr')) for (const e of bar.ctr) if (Math.floor(e.o) === s) note(R, out, t + (e.o - s) * sl, e.l * sd0 * 0.95, e.m, S.ctrPatch, S.ctrVol || 0.6);
  if (S.bass && (!only || only === 'bass')) for (const k of S.bass) if (k[0] === ss) note(R, out, t, Math.min(k[2], seg - ss) * sd0 * 0.9, ch[k[1]], S.bassPatch || 'bass', S.bassVol);
  if (!only || only === 'harmony') {
    if (S.comp) for (const k of S.comp) if (k[0] === s) for (const m of ch.cv) note(R, out, t, k[1] * sd0, m, S.compPatch, S.compVol);
    if (S.arp) for (const a of S.arp) if (a[0] === s) { const n = ch.up.length; note(R, out, t, sd0 * 2, ch.up[a[1] % n] + 12 * Math.floor(a[1] / n), S.arpPatch, S.arpVol); }
    if (S.pad && ss === 0) for (const m of ch.cv) note(R, out, t, seg * sd0 * 0.98, m, 'pad', S.pad);
  }
  if (!only || only === 'drums') {
    const layers = S.fill && bar.k === bar.n - 1 ? S.fill : S.drums;
    if (layers) for (const d of layers) {
      const c = d[(bar.k * T.spb + s) % d.length];
      if (c === '*') note(R, out, t, 0.4, ch.up[Math.floor(Math.random() * ch.up.length)] + 24, 'celesta', 0.5 * S.drumVol);
      else if (c !== '.') drum(R, out, t, c, S.drumVol);
    }
  }
}

function startPlayer(R, key, t, fade) {
  const T = TUNES[key], C = compile(T), out = R.ctx.createGain(), send = R.ctx.createGain(), vol = T.vol || 1;
  out.gain.setValueAtTime(fade > 0 ? 0 : vol, t);
  if (fade > 0) out.gain.linearRampToValueAtTime(vol, t + fade);
  send.gain.value = T.echo || 0;
  out.connect(R.mus); out.connect(send); send.connect(R.echo);
  const P = { key, tune: T, c: C, out, send, i: 0, next: t + 0.08, dead: 0, only: null };
  R.players.push(P);
  R.root = C.root;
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
  inMusic = true;
  try {
    while (P.next < until) {
      if (!silent) playStep(R, P, P.i, P.next);
      P.next += stepLen(P.tune, P.c, P.i); P.i = (P.i + 1) % P.c.total;
    }
  } finally { inMusic = false; }
}

function pumpRig(R, muted) {
  const now = R.ctx.currentTime;
  for (let k = R.players.length - 1; k >= 0; k--) {
    const P = R.players[k];
    if (P.dead) {
      if (now > P.dead) { try { P.out.disconnect(); P.send.disconnect(); } catch (e) { /* gone */ } R.players.splice(k, 1); }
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

function measure(d, rate) {
  let peak = 0, sum = 0, first = -1, last = -1, bad = 0;
  for (let i = 0; i < d.length; i++) {
    const a = Math.abs(d[i]);
    if (a !== a) { bad++; continue; }
    if (a > peak) peak = a;
    sum += a * a;
    if (a > 0.002) { if (first < 0) first = i; last = i; }
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, d.length)), dur: first < 0 ? 0 : (last - first + 1) / rate, nan: bad };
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

  /* Test hook. spec = { sfx: [{ name, opts, t }], music: key, bars | seconds, only: 'lead' | 'ctr' | 'bass' | 'harmony'
     | 'drums', rate } → a Promise that always resolves, to { data: Float32Array, rate, seconds, peak, rms, dur (seconds
     from the first to the last audible sample), nan, played (effects accepted), maxLive (most sources sounding at
     once) } or, if anything went wrong, to { error }. */
  _render(spec) {
    try {
      const OAC = W && (W.OfflineAudioContext || W.webkitOfflineAudioContext);
      if (!OAC) return Promise.resolve({ error: 'no OfflineAudioContext' });
      spec = spec || {};
      const key = typeof spec.music === 'string' && Object.prototype.hasOwnProperty.call(TUNES, spec.music) ? spec.music : null;
      const rate = spec.rate || 44100;
      let secs = num(spec.seconds, 0);
      if (key && spec.bars) { const C = compile(TUNES[key]); secs = Math.max(secs, 0.05 + spec.bars * C.spb * C.step + 0.3); }
      if (!(secs > 0)) secs = 1;
      const ctx = new OAC(1, Math.ceil(secs * rate), rate), R = makeRig(ctx);
      let played = 0;
      if (key) { const P = startPlayer(R, key, 0, 0); P.only = spec.only || null; P.next = 0.05; advance(R, P, spec.bars ? secs - 0.3 : secs, false); }
      for (const e of spec.sfx || []) if (playSfx(R, String(e.name), e.opts, 0.05 + (e.t || 0))) played++;
      const ev = [];
      for (const e of R.v) { ev.push([e[0], 1], [e[1], -1]); }
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      let live = 0, maxLive = 0;
      for (const e of ev) { live += e[1]; if (live > maxLive) maxLive = live; }
      return ctx.startRendering().then((buf) => {
        const data = buf.getChannelData(0);
        return Object.assign({ data, rate, seconds: secs, played, maxLive }, measure(data, rate));
      }, (e) => ({ error: String(e) }));
    } catch (e) { return Promise.resolve({ error: String(e) }); }
  },

  /* Test hooks: the names, and what a tune compiles to (bars, loop length, every melody note with its bar, MIDI
     number, and whether it is in the tune's scale and in the bar's chord). */
  _names: { sfx: Object.keys(SFX), music: Object.keys(TUNES) },
  _info(key) {
    try {
      const T = TUNES[key], C = compile(T);
      return {
        bpm: T.bpm, spb: T.spb, beat: T.beat, swing: T.swing || 0, tonic: T.tonic, scale: T.scale.slice(), bars: C.bars.length, loop: C.loop, root: C.root,
        problems: C.problems.slice(), sections: T.form.length,
        melody: C.bars.map((b, i) => ({ bar: i + 1, sec: b.sec, chords: b.segs.map((s) => s.name), notes: b.mel.map((e) => ({ o: e.o, l: e.l, m: e.m, inScale: e.inScale, inChord: e.inChord })), ctr: b.ctr ? b.ctr.map((e) => ({ o: e.o, l: e.l, m: e.m, inScale: e.inScale })) : null })),
      };
    } catch (e) { return { error: String(e) }; }
  },
  /* The largest sample at the output over the last 46 ms (the first call starts the listening). */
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
