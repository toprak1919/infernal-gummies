// Comedic "after-taste" effects: every spirit does something different when you finish eating it.
// All sound is synthesised with WebAudio; visuals are cheap DOM emoji so they cost nothing on a phone.

let ctx = null, out = null, noiseBuf = null;
export function bindAudio(actx, master, noise) { ctx = actx; out = master; noiseBuf = noise; }

// one flexible synth voice: pitch glide + vibrato + tremolo (AM) + filter
function voice({ type = 'sawtooth', f = [200, 100], dur = 0.4, gain = 0.25, delay = 0, vib = 0, vibDepth = 0, am = 0, amDepth = 0.8, filter = null, noise = false }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, g = ctx.createGain(), nodes = [];
  let src;
  if (noise) { src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; }
  else {
    src = ctx.createOscillator(); src.type = type;
    const pts = Array.isArray(f) ? f : [f, f];
    src.frequency.setValueAtTime(pts[0], t);
    pts.slice(1).forEach((v, i) => src.frequency.exponentialRampToValueAtTime(v, t + (dur * (i + 1)) / (pts.length - 1)));
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = vibDepth; l.connect(lg).connect(src.frequency); l.start(t); l.stop(t + dur + 0.05); }
  }
  let node = src;
  if (filter) {
    const bq = ctx.createBiquadFilter(); bq.type = filter.type || 'bandpass'; bq.Q.value = filter.q ?? 2;
    const fp = Array.isArray(filter.f) ? filter.f : [filter.f, filter.f];
    bq.frequency.setValueAtTime(fp[0], t); bq.frequency.exponentialRampToValueAtTime(fp[1], t + dur);
    node.connect(bq); node = bq;
  }
  if (am) { const tr = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); tr.gain.value = 1 - amDepth / 2; l.type = 'square'; l.frequency.value = am; lg.gain.value = amDepth / 2; l.connect(lg).connect(tr.gain); l.start(t); l.stop(t + dur + 0.05); node.connect(tr); node = tr; }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.04, dur * 0.2)); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  node.connect(g).connect(out); src.start(t, noise ? Math.random() : undefined); src.stop(t + dur + 0.05);
}

export const S = {
  burp: (pitch = 95, dur = 0.7, delay = 0, gain = 0.45) => {
    voice({ f: [pitch * 1.25, pitch, pitch * 0.72], dur, gain, delay, am: 31, amDepth: 0.9, vib: 7, vibDepth: pitch * 0.08, filter: { f: [620, 300], q: 2.5 } });
    voice({ noise: true, dur: dur * 0.9, gain: gain * 0.25, delay, am: 31, filter: { f: [900, 400], q: 1 } });
  },
  fart: (delay = 0) => { voice({ f: [70, 55, 110], dur: 0.9, gain: 0.5, delay, am: 24, amDepth: 1, filter: { type: 'lowpass', f: [500, 260], q: 4 } }); voice({ noise: true, dur: 0.8, gain: 0.1, delay, am: 24, filter: { f: [300, 200], q: 1 } }); },
  roar: (delay = 0) => { voice({ f: [140, 95, 60], dur: 1.2, gain: 0.5, delay, am: 22, amDepth: 0.7, filter: { type: 'lowpass', f: [900, 300], q: 1 } }); voice({ noise: true, dur: 1.2, gain: 0.35, delay, am: 22, amDepth: 0.6, filter: { type: 'lowpass', f: [1200, 350], q: 0.7 } }); },
  bray: (delay = 0) => { for (let i = 0; i < 2; i++) { voice({ f: [650, 980], dur: 0.22, gain: 0.22, delay: delay + i * 0.62, am: 55, amDepth: 0.5, filter: { f: [1800, 2200], q: 2 } }); voice({ f: [300, 190], dur: 0.36, gain: 0.32, delay: delay + 0.24 + i * 0.62, am: 40, amDepth: 0.6, vib: 9, vibDepth: 20, filter: { f: [800, 500], q: 2 } }); } },
  caw: (delay = 0) => { for (let i = 0; i < 3; i++) voice({ f: [1050, 700], dur: 0.2, gain: 0.26, delay: delay + i * 0.3, am: 75, amDepth: 1, filter: { f: [1700, 1300], q: 3 } }); },
  fanfare: (delay = 0) => [392, 392, 392, 523, 659, 784].forEach((n, i) => voice({ type: 'square', f: n, dur: i > 2 ? 0.3 : 0.11, gain: 0.12, delay: delay + [0, 0.12, 0.24, 0.36, 0.56, 0.76][i], filter: { type: 'lowpass', f: 2600, q: 1 } })),
  smooch: (delay = 0) => { voice({ type: 'sine', f: [700, 2600], dur: 0.13, gain: 0.25, delay }); voice({ noise: true, dur: 0.06, gain: 0.2, delay: delay + 0.13, filter: { type: 'highpass', f: 3000, q: 1 } }); },
  wolfWhistle: (delay = 0) => { voice({ type: 'sine', f: [900, 2000], dur: 0.28, gain: 0.16, delay }); voice({ type: 'sine', f: [1100, 2200, 700], dur: 0.5, gain: 0.16, delay: delay + 0.36 }); },
  fizz: (dur = 1.4, delay = 0) => voice({ noise: true, dur, gain: 0.16, delay, am: 47, amDepth: 0.4, filter: { type: 'highpass', f: [5000, 7000], q: 1 } }),
  chime: (delay = 0) => [1568, 2093, 2637, 3136].forEach((n, i) => voice({ type: 'sine', f: n, dur: 0.9, gain: 0.07, delay: delay + i * 0.08 })),
  slide: (delay = 0, down = false) => voice({ type: 'sine', f: down ? [1400, 300] : [300, 1400], dur: 0.45, gain: 0.18, delay, vib: 6, vibDepth: 12 }),
  ribbit: (delay = 0) => { voice({ type: 'square', f: [110, 150], dur: 0.16, gain: 0.2, delay, am: 45, filter: { f: 900, q: 3 } }); voice({ type: 'square', f: [130, 220], dur: 0.2, gain: 0.2, delay: delay + 0.18, am: 55, filter: { f: 1300, q: 3 } }); },
  meow: (delay = 0) => voice({ type: 'triangle', f: [520, 950, 600], dur: 0.55, gain: 0.2, delay, vib: 6, vibDepth: 18, filter: { f: [1400, 1000], q: 2 } }),
  hiss: (delay = 0) => voice({ noise: true, dur: 0.8, gain: 0.14, delay, filter: { type: 'highpass', f: [6000, 4000], q: 1 } }),
  ding: (delay = 0) => { voice({ type: 'sine', f: 1318, dur: 0.5, gain: 0.14, delay }); voice({ type: 'sine', f: 1976, dur: 0.6, gain: 0.1, delay: delay + 0.09 }); },
  boo: (delay = 0) => voice({ type: 'sine', f: [300, 520, 260], dur: 1.0, gain: 0.14, delay, vib: 5, vibDepth: 25 }),
};

/* ───── visuals ───── */
const app = () => document.getElementById('app');
const R = (a, b) => a + Math.random() * (b - a);
export function banner(text, color = '#f5c24a', hold = 1900) {
  const el = document.createElement('div'); el.className = 'fx-banner'; el.textContent = text; el.style.setProperty('--c', color);
  app().append(el); setTimeout(() => el.classList.add('out'), hold); setTimeout(() => el.remove(), hold + 450);
}
export function emoji(list, n = 14, mode = 'burst', { delay = 0, spread = 1, size = [26, 52] } = {}) {
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div'); el.className = 'fx-emoji ' + mode; el.textContent = list[i % list.length];
    const s = el.style; s.fontSize = R(size[0], size[1]) + 'px'; s.animationDelay = delay + R(0, mode === 'burst' ? 0.12 : 0.9) + 's';
    s.setProperty('--r', R(-200, 200) + 'deg');
    if (mode === 'burst') { const a = R(0, Math.PI * 2), d = R(90, 260) * spread; s.left = '50%'; s.top = '46%'; s.setProperty('--dx', Math.cos(a) * d + 'px'); s.setProperty('--dy', Math.sin(a) * d - 60 + 'px'); }
    else { s.left = R(4, 90) + '%'; s.setProperty('--dx', R(-40, 40) + 'px'); }
    el.addEventListener('animationend', () => el.remove()); app().append(el);
  }
}
export function shake(ms = 500, cls = 'fx-shake') { const a = app(); a.classList.remove(cls); void a.offsetWidth; a.classList.add(cls); setTimeout(() => a.classList.remove(cls), ms); }
export function tint(color, ms = 900) { const el = document.createElement('div'); el.className = 'fx-tint'; el.style.background = color; el.style.animationDuration = ms + 'ms'; el.addEventListener('animationend', () => el.remove()); app().append(el); }
function temp(el, cls, ms) { if (!el) return; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
const vib = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

/* ───── one gag per spirit ───── */
export const EAT_FX = {
  bael() {            // toad, cat and man in one hoarse king — who teaches invisibility
    S.ribbit(); S.meow(0.45); S.burp(70, 0.8, 1.0);
    banner('CROAK. MEOW. BUUURP. …you turned invisible!', '#ff1f3d', 2400); emoji(['🐸', '🐱', '👑'], 12);
    setTimeout(() => { document.querySelectorAll('.hud, #hint, #again').forEach((e) => temp(e, 'fx-vanish', 1900)); S.slide(0, true); }, 1100);
  },
  vassago() {         // declares things to come
    S.chime(); S.burp(120, 0.5, 0.5); tint('rgba(47,125,255,.35)');
    banner('PROPHETIC BURP: “I foresee… another pack.”', '#6aa5ff', 2400); emoji(['🔮', '✨', '👁️'], 14, 'rise');
  },
  samigina() {        // appears as a little horse or ass; keeper of drowned souls
    S.bray(); S.boo(1.3); shake(400);
    banner('HEE-HAW! HEE-HAW!', '#b48aff'); emoji(['🫏', '👻', '🐴'], 14, 'rise');
  },
  marbas() {          // the great lion
    S.roar(); S.burp(60, 0.35, 1.15); shake(1100, 'fx-shake-big'); vib([60, 40, 200]);
    banner('ROOOOAAAR-urp. Pardon.', '#ff8a2a'); emoji(['🦁', '💥', '🔥'], 16);
  },
  paimon() {          // king heralded by trumpets, riding a dromedary
    S.fanfare(); S.burp(82, 1.1, 1.15, 0.55); tint('rgba(255,190,40,.3)', 1600);
    banner('ROYAL BELCH — ALL KNEEL', '#ffcf40', 2500); emoji(['👑', '🐪', '🎺'], 20, 'fall');
  },
  buer() {            // healer, drawn as a wheel of legs
    S.ding(); S.ding(0.25); S.slide(0.5); S.burp(140, 0.3, 1.0, 0.3); tint('rgba(63,212,42,.3)');
    banner('+50 HP · you feel suspiciously healthy', '#62e84d', 2300); emoji(['➕', '🌿', '💚'], 14, 'rise');
    const w = document.createElement('div'); w.className = 'fx-roll'; w.textContent = '🛞'; w.addEventListener('animationend', () => w.remove()); app().append(w);
  },
  gusion() {          // cola flavour: the longest burp in Hell
    S.fizz(1.2); S.burp(88, 1.9, 0.9, 0.55); setTimeout(() => shake(1700), 900); vib([0, 900, 600]);
    banner('COLA BUUUUUUUUUUUUUURP', '#d9772e', 2900); emoji(['🫧', '🥤', '💨'], 22, 'rise');
  },
  sitri() {           // enflames with love
    S.smooch(); S.smooch(0.3); S.wolfWhistle(0.6); S.burp(160, 0.25, 1.6, 0.25); tint('rgba(255,90,140,.4)', 1500);
    banner('MWAH! You are now irresistible. (burp)', '#ff8fab', 2400); emoji(['💋', '💕', '😘', '🐆'], 18, 'rise');
  },
  astaroth() {        // the lore warns of his foul breath
    S.hiss(); S.fart(0.5); tint('rgba(120,170,0,.5)', 2200); shake(600);
    banner('Ugh… INFERNAL BREATH. Stand back.', '#c6f33a', 2500); emoji(['🤢', '💨', '🐍', '☠️'], 18, 'burst', { spread: 1.3 });
  },
  malphas() {         // the crow
    S.caw(); S.burp(110, 0.3, 1.0, 0.3);
    banner('CAW! CAW! CAW! (he built a nest in you)', '#d46bff', 2400); emoji(['🪶', '🐦‍⬛', '🪶'], 20, 'fall');
  },
  dantalion() {       // every face, every voice
    [70, 105, 150, 210, 300].forEach((p, i) => S.burp(p, 0.4, i * 0.22, 0.32)); S.burp(55, 0.9, 1.2, 0.5); shake(500);
    banner('Burped in 36 different voices', '#ff5cc4', 2500); emoji(['🎭', '😀', '😡', '😭', '🤪', '🧐', '😱'], 21, 'burst', { spread: 1.2 });
  },
  andromalius() {     // the thief-catcher… who is not above a little theft
    S.slide(); S.burp(100, 0.4, 0.5); banner('He STOLE the logo!', '#12d9a6', 1500); emoji(['🕵️', '💰'], 8);
    const b = document.querySelector('.brand'); temp(b, 'fx-stolen', 2300);
    setTimeout(() => { S.slide(0, true); S.ding(0.4); banner('…and brought it back. Thief punished.', '#12d9a6', 1700); }, 2000);
  },
};
