// Comedic "after-taste" effects: every spirit does something different when you finish eating it.
// All sound is synthesised with WebAudio; visuals are cheap DOM emoji so they cost nothing on a phone.

let ctx = null, out = null, noiseBuf = null;
export function bindAudio(actx, master, noise) { ctx = actx; out = master; noiseBuf = noise; }
// the 3D scene registers a `flare(color, power)` so effects can make the candles and the circle react
let world = { flare() {} };
export function bindWorld(w) { world = w; }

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
  howl: (delay = 0, pitch = 1) => { voice({ type: 'triangle', f: [260 * pitch, 520 * pitch, 560 * pitch, 380 * pitch], dur: 1.3, gain: 0.2, delay, vib: 5, vibDepth: 9, filter: { f: [900, 1300], q: 3 } }); voice({ type: 'sine', f: [262 * pitch, 524 * pitch, 564 * pitch, 384 * pitch], dur: 1.3, gain: 0.1, delay: delay + 0.03 }); },
  thunder: (delay = 0) => { voice({ noise: true, dur: 0.09, gain: 0.5, delay, filter: { type: 'highpass', f: [3000, 2000], q: 0.7 } }); voice({ noise: true, dur: 1.9, gain: 0.55, delay: delay + 0.06, am: 13, amDepth: 0.5, filter: { type: 'lowpass', f: [700, 90], q: 0.8 } }); voice({ type: 'sine', f: [70, 38], dur: 1.6, gain: 0.4, delay: delay + 0.06 }); },
  rumble: (dur = 1.5, delay = 0) => { voice({ noise: true, dur, gain: 0.5, delay, am: 17, amDepth: 0.6, filter: { type: 'lowpass', f: [160, 70], q: 1.2 } }); voice({ type: 'sine', f: [52, 40, 48, 36], dur, gain: 0.45, delay, am: 9, amDepth: 0.4 }); },
  hoot: (delay = 0) => { voice({ type: 'sine', f: [430, 400], dur: 0.2, gain: 0.22, delay }); voice({ type: 'sine', f: [420, 330], dur: 0.5, gain: 0.24, delay: delay + 0.3, vib: 4, vibDepth: 6 }); },
  chirp: (delay = 0) => { for (let i = 0; i < 4; i++) voice({ type: 'sine', f: [2400 + i * 180, 3500, 2700], dur: 0.09, gain: 0.12, delay: delay + i * 0.11 }); },
  bark: (delay = 0) => { for (let i = 0; i < 2; i++) voice({ f: [420, 210], dur: 0.13, gain: 0.3, delay: delay + i * 0.22, am: 60, amDepth: 0.5, filter: { f: [1100, 700], q: 2 } }); },
  growl: (delay = 0) => voice({ f: [85, 70, 95, 65], dur: 0.9, gain: 0.4, delay, am: 27, amDepth: 0.85, filter: { type: 'lowpass', f: [600, 300], q: 2 } }),
  snap: (delay = 0) => { voice({ noise: true, dur: 0.07, gain: 0.5, delay, filter: { f: [1400, 600], q: 1 } }); voice({ type: 'square', f: [240, 90], dur: 0.09, gain: 0.28, delay }); },
  toot: (delay = 0) => [523, 523, 698].forEach((n, i) => voice({ type: 'square', f: n, dur: i === 2 ? 0.45 : 0.12, gain: 0.12, delay: delay + i * 0.16, filter: { type: 'lowpass', f: 2400, q: 1 } })),
  tune: (delay = 0) => [294, 349, 440, 392, 349, 330, 294].forEach((n, i) => voice({ type: 'triangle', f: n, dur: 0.2, gain: 0.16, delay: delay + i * 0.15, vib: 6, vibDepth: 4 })),
  flame: (delay = 0) => voice({ noise: true, dur: 0.9, gain: 0.3, delay, filter: { type: 'bandpass', f: [400, 2200], q: 0.6 } }),
  neigh: (delay = 0) => voice({ type: 'sawtooth', f: [900, 1300, 700, 420], dur: 0.8, gain: 0.16, delay, vib: 22, vibDepth: 70, filter: { f: [1800, 1000], q: 2 } }),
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
export function flash(color = '#fff', ms = 350) { tint(color, ms); }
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
  agares() {          // rides a crocodile, causes earthquakes
    S.snap(); S.rumble(1.6, 0.25); S.burp(58, 0.6, 1.7, 0.5); shake(1700, 'fx-shake-big'); vib([0, 120, 60, 700]);
    banner('EARTHQUAKE! …no, that was your stomach.', '#a9d84a', 2600); emoji(['🐊', '🌍', '💥', '🪨'], 16, 'fall');
  },
  amon() {            // the fire-vomiting wolf
    S.howl(); S.flame(1.1); S.burp(92, 0.5, 1.9, 0.4); tint('rgba(255,90,20,.35)', 1300); setTimeout(() => shake(500), 1100);
    banner('AWOOOOO— *breathes fire* —urp.', '#c3ceff', 2600); emoji(['🐺', '🔥', '🐍'], 18, 'burst', { delay: 1.0, spread: 1.2 });
  },
  barbatos() {        // understands the voices of animals
    S.chirp(); S.bark(0.55); S.chirp(1.0); S.burp(130, 0.35, 1.5, 0.35);
    banner('You now understand animals. The pigeon says: “BURP.”', '#7fe3ff', 2900); emoji(['🐦', '🐕', '🦌', '🏹', '💬'], 18, 'rise');
  },
  beleth() {          // every kind of music plays before him
    S.neigh(); S.tune(0.6); S.burp(147, 0.55, 1.75, 0.45); tint('rgba(230,225,255,.22)', 1800);
    banner('♪ Infernal orchestra, concerto in B-urp minor ♪', '#f1ecff', 2900); emoji(['🎻', '🎺', '🥁', '🐎', '🎶'], 20, 'fall');
  },
  purson() {          // lion-faced king on a bear, trumpet before him
    S.toot(); S.growl(0.7); S.burp(76, 0.6, 1.6, 0.5); setTimeout(() => shake(600), 700); vib([0, 700, 300]);
    banner('TOOT TOOT. A bear is now your best friend.', '#ffab86', 2700); emoji(['🐻', '🎺', '🦁', '💎'], 16);
  },
  asmoday() {         // three heads: bull, man and ram
    S.burp(60, 0.5, 0, 0.5); S.burp(105, 0.5, 0.5, 0.45); S.burp(190, 0.5, 1.0, 0.4); S.flame(1.5); S.burp(48, 1.0, 1.6, 0.55);
    tint('rgba(255,46,99,.35)', 2400); setTimeout(() => shake(900, 'fx-shake-big'), 1600); vib([80, 300, 80, 300, 80, 500, 500]);
    banner('THREE HEADS · THREE BURPS · ONE REGRET', '#ff6f93', 3000); emoji(['🐂', '🧔', '🐏', '🐉', '🔥'], 24, 'burst', { spread: 1.3 });
  },
  furfur() {          // thunder, lightning and lies
    flash('#fff', 260); S.thunder(); setTimeout(() => flash('#fff', 200), 380); S.burp(84, 0.7, 1.3, 0.5); shake(1300); vib([30, 60, 400]);
    banner('⚡ THUNDERBURP ⚡ (he says it wasn’t him)', '#fff06a', 2700); emoji(['⚡', '🦌', '🌩️', '🔺'], 18, 'fall');
  },
  marchosias() {      // the winged she-wolf
    S.howl(0, 1.25); S.slide(1.0); S.burp(118, 0.35, 1.5, 0.35);
    banner('AWOO— *flaps away with dignity*', '#8f85ff', 2500); emoji(['🐺', '🪽', '🔥', '🪶'], 18, 'rise');
  },
  stolas() {          // the owl prince of astronomy
    S.hoot(); S.hoot(0.9); S.chime(1.5); S.burp(170, 0.3, 1.9, 0.3); tint('rgba(120,90,255,.3)', 2000);
    banner('HOO. HOO. Your horoscope: gassy.', '#cdb9ff', 2700); emoji(['🦉', '⭐', '🌙', '💎', '🌿'], 20, 'fall');
  },
  belial() {          // chariot of fire, bound by no rule
    S.flame(); S.burp(54, 1.3, 0.5, 0.6); S.fanfare(1.6); tint('rgba(190,10,50,.4)', 2200); vib([0, 400, 900]);
    banner('LAWLESS BURP — no rules, no manners', '#ff4d74', 3000); emoji(['🔥', '🛞', '😇', '😈', '👑'], 24, 'burst', { spread: 1.3 });
    const a = app(); a.classList.add('fx-flip'); setTimeout(() => a.classList.remove('fx-flip'), 2100);
  },
};

/* ───── combos: eat a stack of gummies in one go ───── */
export const ICON = { bael: '🐸', vassago: '🔮', samigina: '🫏', marbas: '🦁', paimon: '🐪', buer: '🛞', gusion: '🥤', sitri: '💋', astaroth: '🐍', malphas: '🐦‍⬛', dantalion: '🎭', andromalius: '🕵️',
  agares: '🐊', amon: '🐺', barbatos: '🏹', beleth: '🎻', purson: '🐻', asmoday: '🐉', furfur: '⚡', marchosias: '🪽', stolas: '🦉', belial: '🔥' };
const VOICE = { bael: S.ribbit, vassago: S.chime, samigina: S.bray, marbas: S.roar, paimon: S.fanfare, buer: S.ding, gusion: () => S.fizz(0.6), sitri: S.smooch, astaroth: S.hiss, malphas: S.caw, dantalion: S.meow, andromalius: S.slide,
  agares: S.snap, amon: S.howl, barbatos: S.chirp, beleth: S.tune, purson: S.toot, asmoday: S.flame, furfur: S.thunder, marchosias: (d) => S.howl(d, 1.25), stolas: S.hoot, belial: S.flame };

// named recipes: any stack that contains both spirits triggers it
export const COMBOS = [
  { ids: ['bael', 'paimon'], name: 'ROYAL RUMBLE', line: 'Two kings, one stomach. They are fighting over the throne.', color: '#ffcf40',
    run() { S.fanfare(); S.ribbit(0.9); S.fanfare(1.2); shake(1600, 'fx-shake-big'); emoji(['👑', '🥊', '🐸', '🐪'], 26, 'burst', { spread: 1.4 }); } },
  { ids: ['gusion', 'astaroth'], name: 'COLA-LIME VENOM FIZZ', line: 'Do not shake. Too late.', color: '#c6f33a',
    run() { S.fizz(2.2); S.hiss(0.3); S.fart(1.6); tint('rgba(150,200,0,.45)', 2600); setTimeout(() => shake(1400), 900); emoji(['🫧', '🥤', '🐍', '🍋‍🟩', '💨'], 30, 'rise'); } },
  { ids: ['sitri', 'dantalion'], name: 'LOVE TRIANGLE', line: 'Everyone is in love with you. All 36 faces of them.', color: '#ff8fab',
    run() { for (let i = 0; i < 5; i++) S.smooch(i * 0.22); S.wolfWhistle(1.2); tint('rgba(255,90,160,.45)', 2400); emoji(['💋', '💕', '🎭', '😍', '💘'], 30, 'rise'); } },
  { ids: ['marbas', 'buer'], name: 'SICK · CURED · SICK · CURED', line: 'One gives the disease, the other the remedy. Net effect: hiccups.', color: '#62e84d',
    run() { [0, 0.5, 1.0, 1.5].forEach((d, i) => { i % 2 ? S.ding(d) : S.fart(d); setTimeout(() => tint(i % 2 ? 'rgba(63,212,42,.4)' : 'rgba(150,120,0,.45)', 480), d * 1000); }); emoji(['🤢', '💚', '🤒', '➕'], 24); } },
  { ids: ['malphas', 'stolas'], name: 'BIRD FIGHT', line: 'A crow and an owl are settling something in your ribcage.', color: '#d46bff',
    run() { S.caw(); S.hoot(0.5); S.caw(1.0); S.hoot(1.5); shake(1800); emoji(['🪶', '🐦‍⬛', '🦉', '🪶', '💢'], 34, 'fall'); } },
  { ids: ['amon', 'marchosias'], name: 'WOLF PACK', line: 'They are howling in harmony. It is actually rather good.', color: '#9aa0ff',
    run() { S.howl(0, 1); S.howl(0.35, 1.25); S.howl(0.7, 1.5); S.flame(1.6); tint('rgba(90,77,255,.35)', 2400); emoji(['🐺', '🌕', '🐺', '🔥', '🪽'], 26, 'rise'); } },
  { ids: ['furfur', 'agares'], name: 'THUNDERQUAKE', line: 'Lightning above, earthquake below, you in the middle.', color: '#fff06a',
    run() { flash('#fff', 250); S.thunder(); S.rumble(2.2, 0.3); setTimeout(() => flash('#fff', 200), 500); shake(2400, 'fx-shake-big'); vib([40, 60, 1200]); emoji(['⚡', '🌍', '🐊', '🌩️', '🪨'], 30, 'fall'); } },
  { ids: ['beleth', 'paimon'], name: 'INFERNAL PHILHARMONIC', line: 'Trumpets AND strings. The neighbours have called a priest.', color: '#f1ecff',
    run() { S.fanfare(); S.tune(0.5); S.toot(1.5); S.fanfare(1.9); tint('rgba(255,220,130,.3)', 2800); emoji(['🎺', '🎻', '🥁', '🎶', '👑'], 32, 'fall'); } },
  { ids: ['andromalius', 'vassago'], name: 'LOST & FOUND', line: 'One finds lost things, the other returns stolen ones. Your keys are in the fridge.', color: '#6ad9e8',
    run() { S.chime(); S.slide(0.5); S.ding(1.0); S.ding(1.2); tint('rgba(47,180,220,.3)', 2000); emoji(['🔑', '🧦', '🔮', '🕵️', '💰'], 26, 'fall'); } },
  { ids: ['asmoday', 'sitri'], name: 'TOO SPICY', line: 'Lust plus more lust. Your ears are steaming.', color: '#ff5a7a',
    run() { S.wolfWhistle(); S.flame(0.6); S.flame(1.2); S.smooch(1.8); tint('rgba(255,40,60,.5)', 2600); setTimeout(() => shake(900), 600); emoji(['🌶️', '🔥', '💋', '🥵', '♨️'], 30, 'rise'); } },
  { ids: ['belial', 'bael'], name: 'ALPHA & OMEGA', line: 'The first king and the lawless one. Reality files a complaint.', color: '#ff4d74',
    run() { S.rumble(2.4); S.flame(0.4); S.ribbit(1.2); flash('#fff', 300); shake(2200, 'fx-shake-big'); const a = app(); a.classList.add('fx-flip'); setTimeout(() => a.classList.remove('fx-flip'), 2100); emoji(['🔥', '👑', '🐸', '😈', '🌀'], 34, 'burst', { spread: 1.5 }); } },
  { ids: ['purson', 'marbas'], name: 'LION KINGS', line: 'Two lions and a bear. It is a circus in there.', color: '#ffab5c',
    run() { S.roar(); S.growl(0.6); S.toot(1.2); S.roar(1.6); shake(2000, 'fx-shake-big'); emoji(['🦁', '🐻', '🦁', '🎪', '🎺'], 28); } },
  { ids: ['samigina', 'barbatos'], name: 'PETTING ZOO', line: 'The donkey is talking and now you can understand it. It is complaining.', color: '#b9a0ff',
    run() { S.bray(); S.chirp(0.4); S.bark(0.9); S.bray(1.3); emoji(['🫏', '🐦', '🐕', '🦌', '💬'], 28, 'rise'); } },
];
const SIZE_NAME = ['', '', 'DOUBLE DAMNATION', 'UNHOLY TRINITY', 'FOUR HORSEMEN', 'FULL LEGION'];
const SIZE_LINE = ['', '', 'Two spirits, one mouthful.', 'Three at once. Bold.', 'Four?! Your jaw has left the chat.', 'FIVE. The dentist felt that from here.'];
export function findCombo(demons) { const ids = demons.map((d) => d.id); return COMBOS.find((c) => c.ids.every((i) => ids.includes(i))) || null; }
export function comboFx(demons) {
  const n = demons.length, r = findCombo(demons), twins = !r && new Set(demons.map((d) => d.id)).size === 1;
  const kings = !r && !twins && demons.every((d) => d.rank === 'King');
  const name = r ? r.name : twins ? (n > 2 ? 'IDENTITY CRISIS' : 'EVIL TWINS') : kings ? 'ROYAL FLUSH' : SIZE_NAME[Math.min(n, 5)];
  const line = r ? r.line : twins ? `${n} × ${demons[0].name}. He is beside himself.` : kings ? 'Nothing but kings. Bow, then burp.' : SIZE_LINE[Math.min(n, 5)];
  const color = r ? r.color : demons[0].color;
  // every spirit in the stack sounds off, then one burp that gets longer and lower with the size of the stack
  if (r) r.run(); else { demons.forEach((d, i) => VOICE[d.id]?.(i * 0.28)); emoji(demons.map((d) => ICON[d.id]), 8 + n * 6, n > 3 ? 'burst' : 'rise', { spread: 1 + n * 0.12 }); shake(300 + n * 280, n > 3 ? 'fx-shake-big' : 'fx-shake'); }
  const t0 = r ? 2.1 : demons.length * 0.28 + 0.3;
  S.burp(105 - n * 11, 0.5 + n * 0.38, t0, 0.6); if (n >= 4) S.burp(150, 0.3, t0 + 0.6 + n * 0.38, 0.4);
  vib([0, t0 * 1000, 200 + n * 250]);
  demons.forEach((d, i) => setTimeout(() => world.flare(d.color, 0.5 + n * 0.15), i * 200));
  const el = document.createElement('div'); el.className = 'fx-combo'; el.style.setProperty('--c', color);
  el.innerHTML = `<small>${n}× COMBO</small><b></b><i></i><span></span>`;
  el.querySelector('b').textContent = name; el.querySelector('i').textContent = demons.map((d) => ICON[d.id]).join(' + '); el.querySelector('span').textContent = line;
  app().append(el); setTimeout(() => el.classList.add('out'), 3300); setTimeout(() => el.remove(), 3800);
  return { name, recipe: !!r };
}
// single eat: the spirit's own gag, and the room reacts in its colour
export function eatFx(demon) { EAT_FX[demon.id]?.(); world.flare(demon.color, demon.rarity === 'legendary' ? 1 : 0.6); }
