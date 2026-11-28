import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEMONS, RARITY, drawSigil, sampleCurve } from './sigils.js?v=3';
import { EAT_FX, COMBOS, ICON, bindAudio, bindWorld, eatFx, comboFx, findCombo, banner } from './fx.js?v=3';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const coarse = matchMedia('(pointer: coarse)').matches;

/* ───────────────────────── save data ───────────────────────── */
const SAVE_KEY = 'diana-infernal-gummies-v1';
const save = Object.assign({ found: {}, eaten: 0, packs: 0, muted: false, combos: {}, best: 0 }, (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })());
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

/* ───────────────────────── audio (synthesised) ───────────────────────── */
let actx = null, master = null, noiseBuf = null;
function audio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return actx; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = save.muted ? 0 : 0.7; master.connect(actx.destination);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    bindAudio(actx, master, noiseBuf);
  } catch { actx = null; }
  return actx;
}
function noise(dur, freq, q, gain, sweep = 1) {
  if (!audio()) return;
  const t = actx.currentTime, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
function tone(freq, dur, gain = 0.2, type = 'sine', slide = 1, delay = 0) {
  if (!audio()) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  crinkle: () => noise(rand(0.03, 0.08), rand(2500, 6500), 1.2, rand(0.08, 0.2)),
  rip: () => { noise(0.35, 1800, 0.7, 0.5, 3); noise(0.12, 5000, 2, 0.3); },
  plop: (v = 1) => tone(rand(150, 210), 0.12, 0.16 * clamp(v, 0.2, 1), 'sine', 0.55),
  pick: () => tone(520, 0.14, 0.12, 'triangle', 1.6),
  put: () => tone(420, 0.12, 0.1, 'triangle', 0.7),
  chomp: () => { noise(0.1, 900, 1, 0.5, 0.4); tone(180, 0.12, 0.25, 'square', 0.4); noise(0.12, 700, 1, 0.4, 0.4); },
  fresh: (leg) => (leg ? [392, 523, 659, 784, 1047] : [523, 659, 784]).forEach((f, i) => tone(f, 0.5, 0.11, 'triangle', 1, i * 0.09)),
  whoosh: () => noise(0.5, 300, 0.8, 0.3, 5),
  squish: () => { noise(0.09, 500, 1.5, 0.3, 0.5); tone(260, 0.1, 0.14, 'sine', 0.6); },
  pop: () => { tone(380, 0.09, 0.16, 'sine', 2.4); noise(0.05, 2400, 2, 0.15); },
  boing: (a = 1) => { tone(140 + a * 60, 0.35, 0.16, 'sine', 2.2); tone(300, 0.2, 0.06, 'triangle', 0.5, 0.05); },
};
const buzz = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch {} };

/* ───────────────────────── renderer / scene ───────────────────────── */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.transmissionResolutionScale = coarse ? 0.5 : 0.75;   // the see-through pass doesn't need full resolution
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let pixelRatio = Math.min(devicePixelRatio || 1, 2);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050307);
scene.fog = new THREE.Fog(0x050307, 9, 22);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.38;

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
scene.add(camera);
const CAM_DIR = new THREE.Vector3(0, 1, 0.6).normalize();
const CAM_TARGET = new THREE.Vector3(0, 0, 0.15);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.26, 0.55, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* lights */
const key = new THREE.SpotLight(0xfff0dc, 85, 30, 0.55, 0.7, 2);
key.position.set(2.6, 7.5, 3.2); key.target.position.set(0, 0, 0);
key.castShadow = true; key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.camera.near = 3; key.shadow.camera.far = 16;
scene.add(key, key.target);
const rim = new THREE.PointLight(0xff2244, 30, 14, 2); rim.position.set(-3.2, 2.2, -2.6); scene.add(rim);
const fill = new THREE.PointLight(0x6a4cff, 10, 14, 2); fill.position.set(3.4, 1.6, -1.5); scene.add(fill);
scene.add(new THREE.HemisphereLight(0x8a6a90, 0x120a10, 0.35));

/* ───────────────────────── table + summoning circle ───────────────────────── */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
const slate = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#1b161d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rand(150, 255) | 0},${rand(140, 230) | 0},${rand(160, 255) | 0},${rand(0.01, 0.05)})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3)); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,240,255,${rand(0.015, 0.05)})`; g.lineWidth = rand(0.5, 1.6); g.beginPath(); let x = rand(0, w), y = rand(0, h); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand(-70, 70); y += rand(-70, 70); g.lineTo(x, y); } g.stroke(); }
});
slate.wrapS = slate.wrapT = THREE.RepeatWrapping; slate.repeat.set(5, 5);
const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: slate, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.5 }));
table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

const chalkTex = canvasTex(1024, 1024, (g, w) => {
  const c = w / 2; g.translate(c, c); g.strokeStyle = '#ffe9d0'; g.fillStyle = '#ffe9d0'; g.lineCap = 'round';
  const ring = (r, lw) => { g.lineWidth = lw; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  ring(490, 7); ring(420, 4); ring(408, 2);
  g.lineWidth = 4; g.beginPath();
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 408, Math.sin(a) * 408); }
  g.stroke();
  // twelve little seals around the band
  DEMONS.forEach((d, i) => { const a = (i / DEMONS.length) * Math.PI * 2; g.save(); g.translate(Math.cos(a) * 455, Math.sin(a) * 455); g.rotate(a + Math.PI / 2); drawSigil(g, d, 0, 0, 27, '#ffe9d0', 0.11); g.restore(); });
  // chalk grain
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(0,0,0,${rand(0.15, 0.7)})`; g.fillRect(rand(-c, c), rand(-c, c), rand(1, 3), rand(1, 3)); }
});
const chalk = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: chalkTex, transparent: true, opacity: 0.4, color: 0xff8a70, depthWrite: false, blending: THREE.AdditiveBlending }));
chalk.rotation.x = -Math.PI / 2; chalk.position.set(0, 0.004, 0.1); chalk.renderOrder = 1; scene.add(chalk);

/* candles */
const flames = [];
function candle(x, z, h) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, h, 20), new THREE.MeshPhysicalMaterial({ color: 0x2a0a10, roughness: 0.45, sheen: 1, sheenColor: 0x881122, emissive: 0x330500, emissiveIntensity: 0.6 }));
  wax.position.y = h / 2; wax.castShadow = true; g.add(wax);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.55) }));
  fl.scale.set(1, 2.2, 1); fl.position.y = h + 0.14; g.add(fl);
  const pl = new THREE.PointLight(0xff8a3a, 5, 7, 2); pl.position.y = h + 0.25; g.add(pl);
  flames.push({ fl, pl, seed: Math.random() * 10, base: h + 0.14 });
  scene.add(g);
}
candle(-1.75, -2.15, 0.9); candle(1.8, -2.0, 0.6); candle(-2.3, 1.2, 0.45); candle(2.35, 1.5, 0.75);

/* embers */
const EMB = 70, embPos = new Float32Array(EMB * 3), embVel = [];
for (let i = 0; i < EMB; i++) { embPos.set([rand(-4, 4), rand(0, 6), rand(-4, 3)], i * 3); embVel.push([rand(-0.1, 0.1), rand(0.15, 0.5), rand(1, 4)]); }
const embGeo = new THREE.BufferGeometry(); embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
const embers = new THREE.Points(embGeo, new THREE.PointsMaterial({ color: new THREE.Color(3, 1.1, 0.35), size: 0.035, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
scene.add(embers);

/* coloured light that each jelly throws on the table, and the room's reaction to a spirit being eaten */
const poolTex = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.35, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function makePool(color) {
  const m = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.renderOrder = 2; m.scale.setScalar(0.95); scene.add(m); return m;
}
const flareState = { amt: 0, color: new THREE.Color(0xff8a70) }, CHALK_BASE = new THREE.Color(0xff8a70), RIM_BASE = new THREE.Color(0xff2244);
bindWorld({ flare(color, power = 0.6) { flareState.color.set(color); flareState.amt = Math.min(1.4, Math.max(flareState.amt, power)); } });

/* ───────────────────────── gummy geometry ───────────────────────── */
// Each gummy is the seal itself, moulded as one piece. The strokes are turned into a signed distance
// field and smooth-blended where they meet (like a real starch mould), then raised into a domed top
// with a flat underside. That gives soft, continuous joints instead of intersecting tubes.
const TUBE = 0.064, BLEND = 0.05, HMAX = 0.135, BEVEL = 0.05, UNDER = 0.22, GRID = 160, SPAN = 1.08;
function sigilSDF(demon, plugs = []) {
  const strokes = plugs.map((p) => ({ c: p.c, R: p.R, disc: true, x0: p.c[0] - p.R, x1: p.c[0] + p.R, y0: p.c[1] - p.R, y1: p.c[1] + p.R }));
  for (const st of demon.strokes) {
    if (st.t === 'poly' || st.t === 'curve') {
      const pts = st.t === 'curve' ? sampleCurve(st.pts, 8) : st.pts, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      strokes.push({ pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    } else if (st.t === 'circle') { const R = st.r + 0.012; strokes.push({ c: st.c, R, x0: st.c[0] - R, x1: st.c[0] + R, y0: st.c[1] - R, y1: st.c[1] + R }); }
    // loose dots are left out: a moulded gummy has to be one connected piece
  }
  return (x, y) => {
    let d = 1e9;
    for (const s of strokes) {
      const bx = Math.max(s.x0 - x, 0, x - s.x1), by = Math.max(s.y0 - y, 0, y - s.y1);
      if (Math.hypot(bx, by) - TUBE > d + BLEND) continue;
      let ds;
      if (s.pts) {
        let m = 1e9;
        for (let i = 0; i < s.pts.length - 1; i++) {
          const ax = s.pts[i][0], ay = s.pts[i][1], ex = s.pts[i + 1][0] - ax, ey = s.pts[i + 1][1] - ay;
          const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), qx = x - ax - ex * t, qy = y - ay - ey * t, q = qx * qx + qy * qy;
          if (q < m) m = q;
        }
        ds = Math.sqrt(m) - TUBE;
      } else if (s.disc) ds = Math.hypot(x - s.c[0], y - s.c[1]) - s.R;
      else ds = Math.abs(Math.hypot(x - s.c[0], y - s.c[1]) - s.R) - TUBE * 0.9;
      const h = Math.max(BLEND - Math.abs(d - ds), 0) / BLEND;
      d = Math.min(d, ds) - h * h * BLEND * 0.25;                       // polynomial smooth-min
    }
    return d;
  };
}
function sigilGeometry(demon) {
  const n = GRID + 1, step = (2 * SPAN) / GRID;
  const px = new Float32Array(n * n), py = new Float32Array(n * n), dv = new Float32Array(n * n), flag = new Uint8Array(n * n);
  let sdf = sigilSDF(demon);
  const sample = () => { flag.fill(0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; px[k] = -SPAN + i * step; py[k] = -SPAN + j * step; dv[k] = sdf(px[k], py[k]); if (dv[k] < 0) flag[k] = 1; } };
  sample();
  // pin-holes (inside a small ring, between the arms of a cross) only read as speckle at this size, and a real mould
  // would not hold them anyway: find every enclosed gap smaller than a lentil and plug it
  {
    const out = new Uint8Array(n * n), st = [0]; out[0] = 1; const plugs = [];
    const flood = (k0, mark, cells) => { st.length = 0; st.push(k0); out[k0] = mark; while (st.length) { const k = st.pop(), i = k % n; cells?.push(k); for (const o of [-1, 1, -n, n]) { const q = k + o; if (q < 0 || q >= n * n || (o === -1 && i === 0) || (o === 1 && i === n - 1) || flag[q] || out[q]) continue; out[q] = mark; st.push(q); } } };
    flood(0, 1);
    for (let k = 0; k < n * n; k++) if (!flag[k] && !out[k]) {
      const cells = []; flood(k, 2, cells); if (cells.length > 46) continue;
      let cx = 0, cy = 0; for (const c of cells) { cx += px[c]; cy += py[c]; } cx /= cells.length; cy /= cells.length;
      plugs.push({ c: [cx, cy], R: Math.sqrt((cells.length * step * step) / Math.PI) + step * 2 });
    }
    if (plugs.length) { sdf = sigilSDF(demon, plugs); sample(); }
  }
  // pull the first ring of outside vertices onto the outline so the silhouette is smooth, not stair-stepped
  const e = 0.003;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i; if (flag[k] || dv[k] > step * 1.6) continue;
    let near = false; for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (dv[k + b * n + a] < 0) { near = true; break; }
    if (!near) continue;
    let x = px[k], y = py[k];
    for (let it = 0; it < 4; it++) { const d = sdf(x, y), gx = sdf(x + e, y) - sdf(x - e, y), gy = sdf(x, y + e) - sdf(x, y - e), gl = Math.hypot(gx, gy) || 1; x -= (d * gx) / gl; y -= (d * gy) / gl; }
    px[k] = x; py[k] = y; dv[k] = 0; flag[k] = 2;
  }
  // The top is a rounded shoulder that flattens out before the middle of each stroke, so there is no ridge line.
  // Normals come straight from the distance field (not from the triangles), which is what makes the jelly read as smooth.
  const map = new Int32Array(n * n).fill(-1), pos = [], nor = [], idx = [], rimOf = [];
  const vert = (k) => {
    if (map[k] >= 0) return map[k];
    const id = (map[k] = pos.length / 3), x = px[k], y = py[k];
    let gx = sdf(x + e, y) - sdf(x - e, y), gy = sdf(x, y + e) - sdf(x, y - e); const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    if (flag[k] === 2) { pos.push(x, y, 0); nor.push(gx, gy, 0); rimOf.push(true); return id; }
    const t = Math.min(1, -dv[k] / BEVEL), c = Math.sqrt(Math.max(1e-6, 1 - (1 - t) * (1 - t))), slope = t < 1 ? (HMAX * (1 - t)) / (c * BEVEL) : 0;
    const il = 1 / Math.hypot(slope, 1);
    pos.push(x, y, HMAX * c); nor.push(gx * slope * il, gy * slope * il, il); rimOf.push(false);
    return id;
  };
  const tri = (a, b, c) => { if (flag[a] && flag[b] && flag[c] && (flag[a] === 1 || flag[b] === 1 || flag[c] === 1)) idx.push(vert(a), vert(b), vert(c)); };
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; tri(a, b, d); tri(a, d, c); }
  // underside: a shallow mirror of the top that shares the rim vertices, so the edge is one continuous round-over
  const nv = pos.length / 3, nt = idx.length, under = new Int32Array(nv);
  for (let v = 0; v < nv; v++) {
    if (rimOf[v]) { under[v] = v; continue; }
    under[v] = pos.length / 3;
    const nx = nor[v * 3], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2], l = Math.hypot(nx * UNDER, ny * UNDER, nz) || 1;
    pos.push(pos[v * 3], pos[v * 3 + 1], -UNDER * pos[v * 3 + 2]); nor.push((nx * UNDER) / l, (ny * UNDER) / l, -nz / l);
  }
  for (let t = 0; t < nt; t += 3) idx.push(under[idx[t]], under[idx[t + 2]], under[idx[t + 1]]);
  // count separate pieces (a moulded gummy must be exactly one)
  let parts = 0; const seen = new Uint8Array(n * n), stack = [];
  for (let k0 = 0; k0 < n * n; k0++) {
    if (flag[k0] !== 1 || seen[k0]) continue; parts++; stack.push(k0); seen[k0] = 1;
    while (stack.length) { const k = stack.pop(); for (const o of [-1, 1, -n, n, -n - 1, -n + 1, n - 1, n + 1]) { const q = k + o; if (q >= 0 && q < n * n && flag[q] === 1 && !seen[q]) { seen[q] = 1; stack.push(q); } } }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  g.translate(0, 0, UNDER * HMAX); g.computeBoundingSphere(); g.userData.parts = parts;
  return g;
}
// jelly shading: edges glow as if light is passing through, the thick core stays deep; bites are scalloped tooth marks
const noBites = Array.from({ length: 6 }, () => new THREE.Vector3(9, 9, 0));
function jellyShader(mat, bites = noBites) {
  mat.userData.bites = bites;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBites = { value: bites };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;\nuniform vec3 uBites[6];')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfor (int i = 0; i < 6; i++) { if (distance(vLocal.xy, uBites[i].xy) < uBites[i].z) discard; }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat jNdv = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);\ntotalEmissiveRadiance *= mix(2.6, 0.3, pow(jNdv, 0.8));');
  };
  mat.customProgramCacheKey = () => 'jelly';
  return mat;
}
const hitGeo = new THREE.CircleGeometry(1.0, 20), hitMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const G_SCALE = 0.27, G_R = 0.9 * G_SCALE, G_HALF = 0.004;
const geoCache = new Map(), matCache = new Map();
function gummyMaterial(d) {
  if (matCache.has(d.id)) return matCache.get(d.id);
  const c = new THREE.Color(d.color);
  const jelly = jellyShader(new THREE.MeshPhysicalMaterial({
    color: c, roughness: 0.26, metalness: 0,
    transmission: 0.62, thickness: 0.7, ior: 1.45, attenuationColor: c, attenuationDistance: 0.32,
    clearcoat: 0.85, clearcoatRoughness: 0.2, specularIntensity: 1, envMapIntensity: 1.3,
    emissive: c, emissiveIntensity: d.rarity === 'legendary' ? 0.42 : 0.32,
  }));
  matCache.set(d.id, jelly); return jelly;
}
function makeGummy(d) {
  if (!geoCache.has(d.id)) geoCache.set(d.id, sigilGeometry(d));
  const g = new THREE.Group(), skin = new THREE.Group(), mesh = new THREE.Mesh(geoCache.get(d.id), gummyMaterial(d));
  mesh.castShadow = true;                          // no self-shadowing: on something this thin it only shows up as speckle
  skin.matrixAutoUpdate = false; skin.add(mesh);
  const base = new THREE.Mesh(hitGeo, hitMat); base.visible = false; base.position.z = 0.05;   // invisible, generous touch target
  g.add(skin, base); g.scale.setScalar(G_SCALE);
  g.userData = { demon: d, base, skin, mesh, bites: 0, own: null, leader: null, stack: [], twist: 0, pool: makePool(d.color), stretch: { dir: new THREE.Vector3(1, 0, 0), amt: 0, v: 0, pulling: false } };
  return g;
}

/* ───────────────────────── the bag ───────────────────────── */
const BW = 2.0, BH = 2.9, NU = 36, TEAR_V = 0.84, TEAR_Y = (TEAR_V * BH) / 2;
const ROUND = '"Arial Rounded MT Bold","Avenir Next","Trebuchet MS",sans-serif';
function labelBase(g, w, h) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1a0308'); bg.addColorStop(0.45, '#8e0b1f'); bg.addColorStop(1, '#12020a');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h * 0.52, 20, w / 2, h * 0.52, w * 0.62); glow.addColorStop(0, 'rgba(255,120,40,.55)'); glow.addColorStop(1, 'rgba(255,60,20,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  // foil seal bands
  for (const y of [0, h * 0.92]) { const s = g.createLinearGradient(0, y, 0, y + h * 0.08); s.addColorStop(0, '#f8dd8a'); s.addColorStop(0.5, '#b8862a'); s.addColorStop(1, '#f3d27a'); g.fillStyle = s; g.fillRect(0, y, w, h * 0.08); }
  g.strokeStyle = 'rgba(60,30,0,.35)'; g.lineWidth = 2;
  for (let x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.08); g.moveTo(x, h * 0.92); g.lineTo(x, h); g.stroke(); }
}
const frontTex = canvasTex(1024, 1484, (g, w, h) => {
  labelBase(g, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#2a1200'; g.font = `900 44px ${ROUND}`; g.fillText('✂ - - - -  TEAR HERE  - - - - ✂', w / 2, h * 0.045);
  // wordmark
  g.save(); g.translate(w / 2, h * 0.2); g.rotate(-0.045);
  g.font = `900 250px ${ROUND}`; g.lineJoin = 'round';
  g.lineWidth = 34; g.strokeStyle = '#2a0006'; g.strokeText('DIANA', 0, 0);
  g.lineWidth = 14; g.strokeStyle = '#fff3c4'; g.strokeText('DIANA', 0, 0);
  const gold = g.createLinearGradient(0, -110, 0, 110); gold.addColorStop(0, '#fff2a8'); gold.addColorStop(0.5, '#f5b722'); gold.addColorStop(1, '#c97a08');
  g.fillStyle = gold; g.fillText('DIANA', 0, 0); g.restore();
  g.fillStyle = '#fff3d6'; g.font = `800 74px ${ROUND}`; g.fillText('INFERNAL GUMMIES', w / 2, h * 0.325);
  g.font = `600 34px ${ROUND}`; g.fillStyle = '#ffd98a'; g.fillText('★  72 LEGIONS OF FLAVOUR  ★', w / 2, h * 0.375);
  // starburst sticker
  g.save(); g.translate(w * 0.83, h * 0.455); g.rotate(0.22); g.fillStyle = '#ffe14a'; g.beginPath(); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 96 : 118; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  g.fillStyle = '#7a0012'; g.font = `900 40px ${ROUND}`; g.fillText('NEW!', 0, -34); g.font = `900 30px ${ROUND}`; g.fillText('22 SPIRITS', 0, 4); g.font = `800 23px ${ROUND}`; g.fillText('STACK ’EM', 0, 38); g.restore();
  // window medallion with gummies
  const cy = h * 0.62, R = 300;
  g.fillStyle = 'rgba(10,0,4,.78)'; g.beginPath(); g.arc(w / 2, cy, R, 0, 7); g.fill();
  g.strokeStyle = '#f5c24a'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, cy, R, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(w / 2, cy, R - 18, 0, 7); g.stroke();
  const spots = [[0, -120, 0], [-150, 20, 4], [150, 20, 17], [-80, 170, 21], [80, 170, 10]];
  spots.forEach(([x, y, i]) => {
    const d = DEMONS[i], px = w / 2 + x, py = cy + y, r = 86;
    g.shadowColor = d.color; g.shadowBlur = 26; drawSigil(g, d, px, py, r, d.color, 0.2); g.shadowBlur = 0;
    drawSigil(g, d, px - 3, py - 4, r, 'rgba(255,255,255,.55)', 0.05);
  });
  g.fillStyle = '#fff3d6'; g.font = `700 32px ${ROUND}`; g.fillText('FRUIT GUM SEALS OF THE ARS GOETIA', w / 2, h * 0.855);
  g.font = `600 26px ${ROUND}`; g.fillStyle = '#ffd98a'; g.fillText('9 SPIRITS INSIDE  ·  SUMMON RESPONSIBLY  ·  175 g', w / 2, h * 0.888);
});
const backTex = canvasTex(1024, 1484, (g, w, h) => {
  labelBase(g, w, h);
  g.textAlign = 'center'; g.fillStyle = '#ffe9b8'; g.font = `800 60px ${ROUND}`; g.fillText('DIANA INFERNAL GUMMIES', w / 2, h * 0.17);
  g.font = `500 30px ${ROUND}`; g.fillStyle = '#fff3d6';
  ['INGREDIENTS: glucose syrup, sugar, gelatine,', 'brimstone (trace), fruit juice from concentrate,', 'citric acid, one (1) binding circle,', 'natural and unnatural flavourings.', '', 'MAY CONTAIN: kings, dukes, princes,', 'marquises, earls and presidents of Hell.', '', 'Stacking gummies may cause COMBOS.', 'Store in a cool, dry, consecrated place.', 'Do not chew counter-clockwise.'].forEach((s, i) => g.fillText(s, w / 2, h * 0.26 + i * 46));
  drawSigil(g, DEMONS[4], w / 2, h * 0.73, 150, '#f5c24a', 0.1);
});

function bagZ(u, v, sign, open) {
  const au = Math.abs(u), av = Math.abs(v), x = (u * BW) / 2;
  const edge = Math.pow(1 - Math.pow(au, 2.3), 0.55), fv = 1 - smooth(0.6, 0.86, av);
  let z = 0.36 * edge * fv;
  z += (0.016 * Math.sin(u * 7 + v * 5.3 + sign) + 0.012 * Math.sin(u * 13 - v * 9)) * edge * fv;
  z += 0.02 * edge * smooth(0.55, 0.8, av) * (1 - smooth(0.8, 0.86, av)) * Math.sin(x * 16 + sign);     // gathers near the seals
  let zz = sign * z;
  zz += 0.006 * Math.sin(x * 62) * smooth(0.85, 0.88, av);                                                // crimp ribs
  if (v > 0.2) zz += sign * open * 0.27 * Math.sqrt(1 - u * u) * Math.exp(-Math.pow((v - TEAR_V) / 0.28, 2));
  return zz;
}
function sheet(vA, vB, nv, sign) {
  const pos = [], uv = [], idx = [], uvs = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= NU; i++) {
    const u = -1 + (2 * i) / NU, v = vA + ((vB - vA) * j) / nv;
    pos.push((u * BW) / 2, (v * BH) / 2, bagZ(u, v, sign, 0)); uvs.push(u, v);
    uv.push(sign > 0 ? (u + 1) / 2 : 1 - (u + 1) / 2, (v + 1) / 2);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
    sign > 0 ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.userData = { uvs, sign };
  return g;
}
const foil = (map) => new THREE.MeshPhysicalMaterial({ map, color: 0xa8a8a8, roughness: 0.46, metalness: 0.2, clearcoat: 0.3, clearcoatRoughness: 0.4, envMapIntensity: 0.6, side: THREE.DoubleSide });
const bag = new THREE.Group(), strip = new THREE.Group();
const bagMats = [foil(frontTex), foil(backTex)];
const bodySheets = [sheet(-1, TEAR_V, 46, 1), sheet(-1, TEAR_V, 46, -1)];
const stripSheets = [sheet(TEAR_V, 1, 4, 1), sheet(TEAR_V, 1, 4, -1)];
bodySheets.forEach((g, i) => { const m = new THREE.Mesh(g, bagMats[i]); m.castShadow = true; bag.add(m); });
stripSheets.forEach((g, i) => { const m = new THREE.Mesh(g, bagMats[i]); m.castShadow = true; strip.add(m); });
bag.add(strip); scene.add(bag);

function setBagOpen(open) {
  for (const g of bodySheets) {
    const p = g.attributes.position, { uvs, sign } = g.userData;
    for (let i = 0; i < p.count; i++) p.setZ(i, bagZ(uvs[i * 2], uvs[i * 2 + 1], sign, open));
    p.needsUpdate = true; g.computeVertexNormals();
  }
}
function setTear(p, dir) {
  const K = 1.25, frontX = (dir > 0 ? -1 + 2 * p : 1 - 2 * p) * (BW / 2);
  for (const g of stripSheets) {
    const pos = g.attributes.position, { uvs, sign } = g.userData;
    for (let i = 0; i < pos.count; i++) {
      const u = uvs[i * 2], v = uvs[i * 2 + 1], s = dir > 0 ? (u + 1) / 2 : (1 - u) / 2;
      const x = (u * BW) / 2, y = (v * BH) / 2, z = bagZ(u, v, sign, 0);
      if (s < p) {
        const d = (p - s) * BW, a = Math.min(K * d, 2.6), hgt = y - TEAR_Y;
        pos.setXYZ(i, frontX - (dir * Math.sin(a)) / K + hgt * dir * Math.sin(a), TEAR_Y + (1 - Math.cos(a)) / K + hgt * Math.cos(a), z + d * 0.3);
      } else pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true; g.computeVertexNormals();
  }
}

/* ───────────────────────── tweens ───────────────────────── */
const tweens = [];
const tween = (dur, update, { ease = easeInOut, delay = 0 } = {}) => new Promise((res) => tweens.push({ t: -delay, dur, update, ease, res }));
const wait = (s) => tween(s, () => {});
function moveTo(obj, pos, quat, dur, opts) {
  const p0 = obj.position.clone(), q0 = obj.quaternion.clone(), s0 = obj.scale.x, s1 = opts?.scale ?? s0;
  return tween(dur, (k) => { obj.position.lerpVectors(p0, pos, k); if (quat) obj.quaternion.slerpQuaternions(q0, quat, k); obj.scale.setScalar(s0 + (s1 - s0) * k); }, opts);
}

/* ───────────────────────── layout ───────────────────────── */
let W = 1, H = 1; const camBase = new THREE.Vector3();
const bagHome = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: 1 };
const AREA = { x: 1.75, z0: -2.35, z1: 2.0 };
function layout() {
  W = canvas.clientWidth; H = canvas.clientHeight;
  renderer.setPixelRatio(pixelRatio); renderer.setSize(W, H, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(W, H);
  bloom.resolution.set(W * pixelRatio * 0.5, H * pixelRatio * 0.5);
  camera.aspect = W / H; camera.fov = W < H ? 44 : 36; camera.updateProjectionMatrix();
  // back the camera off until the play area fits inside the safe part of the screen
  const corners = [[-AREA.x, AREA.z0], [AREA.x, AREA.z0], [-AREA.x, AREA.z1], [AREA.x, AREA.z1]], v = new THREE.Vector3();
  for (let dist = 4; dist < 22; dist += 0.2) {
    camera.position.copy(CAM_DIR).multiplyScalar(dist).add(CAM_TARGET); camera.lookAt(CAM_TARGET); camera.updateMatrixWorld();
    if (corners.every(([x, z]) => { v.set(x, 0, z).project(camera); return Math.abs(v.x) < 0.97 && v.y < 0.8 && v.y > -0.72; })) break;
  }
  camBase.copy(camera.position);
  // sealed bag floats in front of the camera
  const d = camera.position.distanceTo(CAM_TARGET) * 0.62;
  const visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visW = visH * camera.aspect;
  bagHome.scale = Math.min((visW * 0.68) / BW, (visH * 0.6) / BH);
  bagHome.pos.set(0, 0.02 * visH, -d).applyMatrix4(camera.matrixWorld);
  bagHome.quat.copy(camera.quaternion);
  if (state === 'sealed' && !bagBusy) { bag.position.copy(bagHome.pos); bag.quaternion.copy(bagHome.quat); bag.scale.setScalar(bagHome.scale); }
  placeSwipeHint();
}
function toScreen(v3) { const v = v3.clone().project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; }
function bagScreen() {
  bag.updateMatrixWorld();
  const p = (x, y) => toScreen(new THREE.Vector3(x, y, 0.05).applyMatrix4(bag.matrixWorld));
  const l = p(-BW / 2, TEAR_Y), r = p(BW / 2, TEAR_Y), top = p(0, BH / 2), bot = p(0, -BH / 2);
  return { l, r, top, bot };
}
function placeSwipeHint() {
  const el = $('swipe');
  if (state !== 'sealed' || tear.p > 0.02 || bagBusy) { el.classList.remove('on'); return; }
  const s = bagScreen(), y = (s.l[1] + s.top[1]) / 2 + 4;
  el.style.left = s.l[0] + 12 + 'px'; el.style.top = y + 'px'; el.style.setProperty('--dx', s.r[0] - s.l[0] - 24 + 'px'); el.classList.add('on');
}

/* ───────────────────────── game state ───────────────────────── */
let state = 'boot', bagBusy = true;          // sealed | pouring | table | inspect
const tear = { p: 0, dir: 1, active: false };
const gummies = [];
let inspected = null;
const TABLE_HINT = 'Tap to inspect · drag onto another to stack · drop on the mouth to eat';
const MAX_STACK = 5, LAYER = 0.047;
const hint = (t) => { const h = $('hint'); h.style.opacity = t ? 1 : 0; if (t) h.textContent = t; };
function updateHud() { $('bookCount').textContent = `${Object.keys(save.found).length}/${DEMONS.length}`; $('muteBtn').textContent = save.muted ? '🔇' : '🔊'; }

function pickPack(n = 9) {
  const total = DEMONS.reduce((s, d) => s + RARITY[d.rarity].weight, 0), out = [];
  while (out.length < n) {
    let r = Math.random() * total, i = 0;
    while ((r -= RARITY[DEMONS[i].rarity].weight) > 0) i++;
    if (out.filter((d) => d === DEMONS[i]).length < 2) out.push(DEMONS[i]);
  }
  return out;
}

async function newPack() {
  state = 'sealed'; bagBusy = true; tear.p = 0; tear.active = false;
  $('again').classList.add('hidden');
  // sweep leftovers away
  for (const g of gummies.splice(0)) tween(0.35, (k) => g.scale.setScalar(G_SCALE * (1 - k)), { ease: easeOut }).then(() => dropGummy(g));
  bag.add(strip); strip.position.set(0, 0, 0); strip.rotation.set(0, 0, 0); strip.scale.setScalar(1); strip.visible = true;
  setTear(0, 1); setBagOpen(0); bag.visible = true;
  bag.position.copy(bagHome.pos).add(new THREE.Vector3(0, 6, 0)); bag.quaternion.copy(bagHome.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 1.2, 0.3))); bag.scale.setScalar(bagHome.scale);
  sfx.whoosh();
  await moveTo(bag, bagHome.pos.clone(), bagHome.quat.clone(), 0.9, { ease: easeOut });
  sfx.crinkle(); bagBusy = false;
  hint('Swipe across the top to tear the pack open'); placeSwipeHint();
}

const POUR_Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -0.86, 0.51).normalize(), new THREE.Vector3(0, 0.51, 0.86).normalize()));
async function openPack() {
  state = 'pouring'; bagBusy = true; hint(''); $('swipe').classList.remove('on');
  sfx.rip(); buzz([20, 30, 40]);
  // strip flies off
  scene.attach(strip);
  const v = new THREE.Vector3(tear.dir * -2.5, 3.5, 1.5), sp0 = strip.position.clone();
  tween(0.9, (k) => { const t = k * 0.9; strip.position.set(sp0.x + v.x * t, sp0.y + v.y * t - 6 * t * t, sp0.z + v.z * t); strip.rotation.z += 0.12 * tear.dir; strip.rotation.x += 0.07; }, { ease: (t) => t }).then(() => { strip.visible = false; });
  tween(0.5, (k) => setBagOpen(k), { ease: easeOut });
  const S = 0.78, mouth = new THREE.Vector3(0, 1.7, -0.25);
  const pourPos = mouth.clone().sub(new THREE.Vector3(0, TEAR_Y * S, 0).applyQuaternion(POUR_Q));
  await moveTo(bag, pourPos, POUR_Q, 0.7, { scale: S });
  const pack = pickPack();
  save.packs++; let anyNew = false;
  for (let i = 0; i < pack.length; i++) {
    const d = pack[i], g = makeGummy(d);
    g.position.copy(mouth).add(new THREE.Vector3(rand(-0.25, 0.25), rand(-0.1, 0.1), rand(-0.1, 0.1)));
    g.quaternion.setFromEuler(new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)));
    const a = (i / pack.length) * Math.PI * 2 + rand(-0.4, 0.4);
    Object.assign(g.userData, { vel: new THREE.Vector3(Math.cos(a) * rand(0.8, 1.9), rand(-1, 0.5), Math.sin(a) * rand(0.8, 1.9) + 0.5), ang: new THREE.Vector3(rand(-7, 7), rand(-7, 7), rand(-7, 7)), sleep: 0, isNew: !save.found[d.id], held: false });
    anyNew ||= g.userData.isNew;
    save.found[d.id] = (save.found[d.id] || 0) + 1;
    scene.add(g); gummies.push(g); sfx.crinkle(); buzz(8);
    // shake
    const p0 = bag.position.clone();
    tween(0.14, (k) => bag.position.set(p0.x + Math.sin(k * 9) * 0.05, p0.y + Math.sin(k * Math.PI) * 0.12, p0.z));
    await wait(0.13);
  }
  persist(); updateHud();
  sfx.whoosh();
  moveTo(bag, bag.position.clone().add(new THREE.Vector3(-3, 7, -3)), null, 0.8, { ease: (t) => t * t }).then(() => { bag.visible = false; });
  await wait(0.9);
  if (anyNew) sfx.fresh(pack.some((d) => d.rarity === 'legendary' && gummies.find((g) => g.userData.demon === d)?.userData.isNew));
  const leg = pack.find((d) => d.rarity === 'legendary');
  if (leg) { flareState.color.set(leg.color); flareState.amt = 1; banner(`LEGENDARY · ${leg.name.toUpperCase()}`, leg.color, 1700); buzz([30, 40, 30, 40, 90]); }
  state = 'table'; hint(TABLE_HINT); $('again').classList.remove('hidden');
}

/* ───────────────────────── gummy physics ───────────────────────── */
const _q2 = new THREE.Quaternion();
const _n = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3();
const BOUND = { x: 1.3, z0: -1.4, z1: 1.6 };
function physics(dt) {
  for (const g of gummies) {
    const u = g.userData; if (u.held || u.sleep > 0.6) continue;
    u.vel.y -= 17 * dt; g.position.addScaledVector(u.vel, dt);
    const w = u.ang.length();
    if (w > 1e-4) { _q.setFromAxisAngle(_n.copy(u.ang).divideScalar(w), w * dt); g.quaternion.premultiply(_q); }
    _n.set(0, 0, 1).applyQuaternion(g.quaternion);
    const floorH = G_HALF * Math.abs(_n.y) + G_R * Math.sqrt(Math.max(0, 1 - _n.y * _n.y));
    if (g.position.y <= floorH) {
      g.position.y = floorH;
      if (u.vel.y < 0) { const imp = -u.vel.y; if (imp > 1.6) { sfx.plop(imp / 6); buzz(6); const a = rand(0, 6.28); u.stretch.dir.set(Math.cos(a), 0, Math.sin(a)); u.stretch.amt = 0.2 * Math.min(1, imp / 5); u.stretch.v = 0; } u.vel.y = imp > 1 ? imp * 0.32 : 0; }
      const f = Math.exp(-4 * dt); u.vel.x *= f; u.vel.z *= f; u.ang.multiplyScalar(Math.exp(-9 * dt));
      // settle face-up, keeping the current heading
      _x.set(1, 0, 0).applyQuaternion(g.quaternion); _x.y = 0;
      if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize();
      _z.crossVectors(_up, _x);                       // local Y = Z(up) × X
      _m.makeBasis(_x, _z, _up); _q.setFromRotationMatrix(_m);
      g.quaternion.slerp(_q, 1 - Math.exp(-11 * dt));
      if (u.vel.lengthSq() < 0.02 && _n.y > 0.995) u.sleep += dt; else u.sleep = 0;
    }
    if (g.position.x < -BOUND.x) { g.position.x = -BOUND.x; u.vel.x = Math.abs(u.vel.x) * 0.4; }
    if (g.position.x > BOUND.x) { g.position.x = BOUND.x; u.vel.x = -Math.abs(u.vel.x) * 0.4; }
    if (g.position.z < BOUND.z0) { g.position.z = BOUND.z0; u.vel.z = Math.abs(u.vel.z) * 0.4; }
    if (g.position.z > BOUND.z1) { g.position.z = BOUND.z1; u.vel.z = -Math.abs(u.vel.z) * 0.4; }
  }
  for (let i = 0; i < gummies.length; i++) for (let j = i + 1; j < gummies.length; j++) {
    const a = gummies[i], b = gummies[j]; if (a.userData.held || b.userData.held) continue;
    if (Math.abs(a.position.y - b.position.y) > 0.3) continue;
    const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz), min = G_R * 2.04;
    if (d < min) {
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, push = (min - d) / 2;
      a.position.x -= nx * push; a.position.z -= nz * push; b.position.x += nx * push; b.position.z += nz * push;
      const rel = (b.userData.vel.x - a.userData.vel.x) * nx + (b.userData.vel.z - a.userData.vel.z) * nz;
      if (rel < 0) { a.userData.vel.x += nx * rel * 0.6; a.userData.vel.z += nz * rel * 0.6; b.userData.vel.x -= nx * rel * 0.6; b.userData.vel.z -= nz * rel * 0.6; }
      a.userData.sleep = b.userData.sleep = 0;
    }
  }
}

/* ───────────────────────── inspect ───────────────────────── */
const dim = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x030104, transparent: true, opacity: 0, depthWrite: false, fog: false }));
dim.visible = false; camera.add(dim);
const lamp = new THREE.PointLight(0xfff4e6, 0, 8, 2); lamp.position.set(0.7, 0.9, 0.3); camera.add(lamp);
const lamp2 = new THREE.PointLight(0xff5a7a, 0, 8, 2); lamp2.position.set(-0.9, -0.5, -0.6); camera.add(lamp2);
const spin = { yaw: 0, pitch: 0, vy: 0, vp: 0, idle: 0 };
function inspectPose() {
  const hf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = Math.max((G_R * 2) / (0.5 * 2 * hf * camera.aspect), (G_R * 2) / (0.3 * 2 * hf));
  return { d, pos: new THREE.Vector3(0, hf * d * (W < H ? 0.3 : 0.2), -d).applyMatrix4(camera.matrixWorld) };
}
async function inspect(g) {
  if (state !== 'table') return;
  state = 'inspect'; inspected = g; const u = g.userData, d = u.demon;
  u.held = true; u.drag = null; u.home = { pos: g.position.clone(), quat: g.quaternion.clone() }; u.vel.set(0, 0, 0); u.ang.set(0, 0, 0);
  spin.yaw = spin.pitch = spin.vy = spin.vp = spin.idle = 0;
  hint(''); $('again').classList.add('hidden'); sfx.pick(); buzz(10);
  $('cName').textContent = d.name; $('card').style.setProperty('--c', d.color);
  $('cRarity').textContent = RARITY[d.rarity].label; $('cRarity').className = 'badge ' + d.rarity;
  $('cNew').classList.toggle('hidden', !u.isNew); $('eat').textContent = u.bites ? `Bite 😈 (${3 - u.bites} left)` : 'Bite 😈';
  $('cMeta').textContent = `Seal № ${d.no} · ${d.rank} · ${d.legions} legions`;
  $('cFlavor').textContent = '🍬 ' + d.flavor; $('cLore').textContent = d.lore;
  const pairs = COMBOS.filter((c) => c.ids.includes(d.id)).map((c) => { const o = DEMONS.find((x) => x.id === c.ids.find((i) => i !== d.id)); return save.combos[c.name] || save.found[o.id] ? `${ICON[o.id]} ${o.name}` : '❓'; });
  $('cPair').textContent = pairs.length ? 'Stacks well with: ' + pairs.join(' · ') : 'Stack it on any other gummy for a combo';
  $('card').classList.add('show'); $('card').style.pointerEvents = 'auto';
  const pose = inspectPose();
  dim.position.z = -(pose.d + 0.9); dim.visible = true;
  tween(0.4, (k) => { dim.material.opacity = 0.72 * k; lamp.intensity = 7 * k; lamp2.intensity = 4 * k; });
  u.flying = true;
  await moveTo(g, pose.pos, camera.quaternion.clone(), 0.55, { ease: easeOut, scale: G_SCALE });
  u.flying = false;
  if (u.isNew) { sfx.fresh(d.rarity === 'legendary'); }
}
async function putBack() {
  if (state !== 'inspect' || !inspected || inspected.userData.flying) return;
  const g = inspected, u = g.userData; inspected = null; u.isNew = false;
  closeCard(); sfx.put(); u.flying = true;
  await moveTo(g, u.home.pos.clone().setY(u.home.pos.y + 0.6), u.home.quat, 0.45, { ease: easeOut });
  u.flying = false; u.held = false; u.sleep = 0; u.vel.set(0, -1, 0);
  state = 'table'; afterTable();
}
function dropGummy(g) { scene.remove(g); const u = g.userData; scene.remove(u.pool); u.pool.material.dispose(); u.own?.dispose(); }
function removeGummy(g, silent = false) {
  const i = gummies.indexOf(g); if (i >= 0) gummies.splice(i, 1);
  dropGummy(g); save.eaten++; persist();
  if (!silent) { audio(); setTimeout(() => eatFx(g.userData.demon), 180); }       // every spirit has its own after-taste
}
/* stacks: drop one gummy on another and they stick together; eat the stack for a combo */
const leaderOf = (g) => g.userData.leader || g;
const members = (g) => { const l = leaderOf(g); return [l, ...l.userData.stack]; };
function stackOnto(a, b) {                       // a (and whatever is stuck to it) lands on top of b
  const add = [a, ...a.userData.stack]; a.userData.stack = [];
  for (const f of add) { const u = f.userData; u.leader = b; u.held = true; u.drag = null; u.stretch.pulling = false; u.twist = rand(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1); u.vel.set(0, 0, 0); u.ang.set(0, 0, 0); b.userData.stack.push(f); }
  b.userData.sleep = 0; b.userData.stretch.dir.set(1, 0, 0).applyQuaternion(b.quaternion); b.userData.stretch.amt = -0.22; b.userData.stretch.v = 0;
  sfx.squish(); buzz(18);
  const all = members(b), r = findCombo(all.map((g) => g.userData.demon));
  hint(r && !save.combos[r.name] ? `Secret recipe… feed the stack to the mouth!` : `Stack of ${all.length} — drop it on the mouth for a combo · tap to unstack`);
}
function unstack(l) {
  const fs = l.userData.stack.splice(0); if (!fs.length) return;
  fs.forEach((f, i) => { const u = f.userData, a = (i / fs.length) * 6.28 + rand(0, 1); u.leader = null; u.held = false; u.sleep = 0; u.vel.set(Math.cos(a) * 1.5, 2.6, Math.sin(a) * 1.5); u.ang.set(rand(-4, 4), rand(-4, 4), rand(-4, 4)); });
  sfx.pop(); buzz(10); l.userData.sleep = 0; afterTable();
}
const crumbGeo = new THREE.SphereGeometry(1, 8, 6);
function crumbs(g, n = 10) {
  const mat = new THREE.MeshStandardMaterial({ color: g.userData.demon.color, emissive: g.userData.demon.color, emissiveIntensity: 0.5, roughness: 0.3, transparent: true });
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(g.quaternion), o = g.position.clone().addScaledVector(right, G_R * 0.6), bits = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(crumbGeo, mat); m.scale.setScalar(rand(0.012, 0.03)); m.position.copy(o); scene.add(m); bits.push({ m, v: new THREE.Vector3(rand(-1, 1), rand(0.5, 2.2), rand(-1, 1)).addScaledVector(right, rand(0.5, 1.6)).multiplyScalar(0.7) }); }
  tween(0.7, (k, t) => { for (const b of bits) b.m.position.set(o.x + b.v.x * t * 0.7, o.y + b.v.y * t * 0.7 - 3.2 * (t * 0.7) ** 2, o.z + b.v.z * t * 0.7); mat.opacity = 1 - t * t; }, { ease: (t) => t }).then(() => { bits.forEach((b) => scene.remove(b.m)); mat.dispose(); });
}
// three tooth-dents per bite, in the gummy's own space
const BITE_MARKS = [[[1.02, -0.5, 0.5], [1.08, 0, 0.56], [1.02, 0.5, 0.5]], [[0.34, -0.55, 0.56], [0.42, 0, 0.62], [0.34, 0.55, 0.56]]];
function bite() {
  if (state !== 'inspect' || !inspected || inspected.userData.flying) return;
  const g = inspected, u = g.userData; u.bites++;
  sfx.chomp(); buzz(30); crumbs(g);
  u.stretch.dir.set(1, 0, 0).applyQuaternion(g.quaternion); u.stretch.amt = -0.28; u.stretch.v = 0;   // squash, then wobble back
  if (u.bites >= 3) { inspected = null; removeGummy(g); closeCard(); state = 'table'; afterTable(); return; }
  if (!u.own) { u.own = jellyShader(gummyMaterial(u.demon).clone(), noBites.map((v) => v.clone())); u.own.side = THREE.DoubleSide; u.mesh.material = u.own; }
  BITE_MARKS[u.bites - 1].forEach((b, i) => u.own.userData.bites[(u.bites - 1) * 3 + i].set(...b));
  $('eat').textContent = `Bite 😈 (${3 - u.bites} left)`;
}
// eaten straight off the table by dropping it on the mouth
async function gobble(g) {
  const all = members(g), combo = all.length > 1;
  for (const m of all) { const u = m.userData; u.held = true; u.flying = true; u.drag = null; u.stretch.pulling = false; }
  for (let i = 0; i < 2; i++) {
    sfx.chomp(); buzz(combo ? 45 : 25);
    const a = g.scale.x, b = i ? 0.001 : a * 0.55;
    for (const m of all) { m.userData.stretch.amt = -0.3; m.userData.stretch.v = 0; if (!i) crumbs(m, combo ? 5 : 8); }
    await tween(0.17, (k) => all.forEach((m) => m.scale.setScalar(a + (b - a) * k)), { ease: easeOut });
  }
  if (!combo) removeGummy(g);
  else {
    const demons = all.map((m) => m.userData.demon); all.forEach((m) => removeGummy(m, true)); g.userData.stack = [];
    audio(); setTimeout(() => {
      const r = comboFx(demons), fresh = !save.combos[r.name];
      save.combos[r.name] = (save.combos[r.name] || 0) + 1; save.best = Math.max(save.best, demons.length); persist(); updateHud();
      if (fresh) setTimeout(() => { sfx.fresh(r.recipe); banner(r.recipe ? 'SECRET RECIPE DISCOVERED' : 'NEW COMBO', '#f5c24a', 1500); }, 2700);
    }, 180);
  }
  if (state === 'table') afterTable();
}
function closeCard() { $('card').classList.remove('show'); $('card').style.pointerEvents = 'none'; tween(0.35, (k) => { dim.material.opacity = 0.72 * (1 - k); lamp.intensity = 7 * (1 - k); lamp2.intensity = 4 * (1 - k); }).then(() => { if (state !== 'inspect') dim.visible = false; }); }
function afterTable() {
  $('again').classList.remove('hidden');
  hint(gummies.length ? TABLE_HINT : `Pack devoured. ${save.eaten} spirits eaten so far.`);
  $('mouth').firstElementChild.textContent = 'drop here to eat';
}

/* ───────────────────────── input ───────────────────────── */
const ray = new THREE.Raycaster(), ptr = { down: false, x: 0, y: 0, sx: 0, sy: 0, t: 0, moved: 0, grab: null, dragging: false, pull: false };
const _ndc = new THREE.Vector2(), dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4), _hit = new THREE.Vector3();
function pick(e, list) { ray.setFromCamera(_ndc.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1), camera); return ray.intersectObjects(list, false)[0]?.object.parent || null; }
// the gummy under the finger that the dragged group could be stuck onto (picked in screen space, where the finger actually is)
function stackTarget(e, g) {
  const mine = members(g), t = pick(e, gummies.filter((o) => !mine.includes(o) && !o.userData.flying).map((o) => o.userData.base));
  if (!t) return null; const l = leaderOf(t); return l.userData.flying || members(l).length + mine.length > MAX_STACK ? null : l;
}
const inMouth = (e) => e.clientY > H - 150;
canvas.addEventListener('pointerdown', (e) => {
  audio(); canvas.setPointerCapture?.(e.pointerId);
  Object.assign(ptr, { down: true, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0, grab: null, dragging: false, pull: false });
  if (state === 'sealed' && !bagBusy) {
    const s = bagScreen(), band = Math.abs(s.bot[1] - s.top[1]) * 0.3;
    if (e.clientY > s.top[1] - band * 0.6 && e.clientY < s.l[1] + band) {
      tear.active = true;
      if (tear.p < 0.02) tear.dir = e.clientX < (s.l[0] + s.r[0]) / 2 ? 1 : -1;
    }
  } else if (state === 'table') { const hit = pick(e, gummies.filter((g) => !g.userData.flying).map((g) => g.userData.base)); ptr.grab = hit && leaderOf(hit); ptr.over = null; }
  else if (state === 'inspect' && inspected && !inspected.userData.flying) ptr.pull = !!pick(e, [inspected.userData.base]);
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptr.down) return;
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.abs(dx) + Math.abs(dy);
  if (state === 'sealed' && tear.active && !bagBusy) {
    const s = bagScreen(), w = s.r[0] - s.l[0];
    const p = clamp(tear.dir > 0 ? (e.clientX - s.l[0]) / w : (s.r[0] - e.clientX) / w, 0, 1.05);
    if (p > tear.p) {
      if (Math.floor(p * 22) !== Math.floor(tear.p * 22)) { sfx.crinkle(); buzz(5); }
      tear.p = p; setTear(Math.min(p, 1), tear.dir); $('swipe').classList.remove('on');
      if (p >= 0.97) { tear.active = false; setTear(1, tear.dir); openPack(); }
    }
  } else if (state === 'table' && ptr.grab) {
    const g = ptr.grab, u = g.userData;
    if (!ptr.dragging && ptr.moved > 10) { ptr.dragging = true; u.held = true; u.sleep = 0; u.drag = g.position.clone(); sfx.pick(); buzz(8); const n = members(g).length; $('mouth').firstElementChild.textContent = n > 1 ? `eat ×${n} combo` : 'drop here to eat'; $('mouth').classList.add('show'); $('again').classList.add('hidden'); hint(''); }
    if (ptr.dragging) {
      ray.setFromCamera(_ndc.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1), camera);
      if (ray.ray.intersectPlane(dragPlane, _hit)) u.drag.copy(_hit);
      $('mouth').classList.toggle('hot', inMouth(e));
      const over = inMouth(e) ? null : stackTarget(e, g);
      if (over !== ptr.over) { ptr.over = over; if (over) { over.userData.stretch.amt = 0.14; over.userData.stretch.v = 0; over.userData.sleep = 0; buzz(6); hint('Release to stack'); } else hint(''); }
    }
  } else if (state === 'inspect' && inspected) {
    if (ptr.pull) {
      const st = inspected.userData.stretch, px = e.clientX - ptr.sx, py = e.clientY - ptr.sy, len = Math.hypot(px, py);
      if (len > 4) { st.pulling = true; st.dir.set(px / len, -py / len, 0).applyQuaternion(camera.quaternion); const a = clamp(len / (Math.min(W, H) * 0.32), 0, 1.7); if (Math.floor(a * 6) !== Math.floor(st.amt * 6)) buzz(4); st.amt = a; st.v = 0; }
    } else { spin.vy = dx * 0.012; spin.vp = dy * 0.012; spin.yaw += spin.vy; spin.pitch = clamp(spin.pitch + spin.vp, -1.3, 1.3); spin.idle = 0; }
  }
});
const up = (e) => {
  audio();
  if (!ptr.down) return; ptr.down = false; tear.active = false;
  const tap = ptr.moved < 12 && performance.now() - ptr.t < 450;
  if (state === 'sealed' && !bagBusy && tear.p > 0.02 && tear.p < 0.97) hint('Keep tearing — swipe all the way across');
  if (tap && state === 'sealed' && !bagBusy && tear.p < 0.02) { sfx.crinkle(); const q = bag.quaternion.clone(); tween(0.4, (k) => bag.quaternion.copy(q).multiply(_q.setFromAxisAngle(_up.clone().set(0, 0, 1), Math.sin(k * Math.PI * 3) * 0.06 * (1 - k)))); }
  if (ptr.dragging && ptr.grab) {
    const g = ptr.grab, u = g.userData; $('mouth').classList.remove('show', 'hot');
    const over = inMouth(e) ? null : stackTarget(e, g);
    if (inMouth(e)) gobble(g);
    else if (over) { stackOnto(g, over); $('again').classList.remove('hidden'); }
    else { u.vel.copy(u.drag).sub(g.position).multiplyScalar(6); u.vel.y = 0; u.drag = null; u.held = false; u.sleep = 0; u.stretch.pulling = false; sfx.put(); if (state === 'table') afterTable(); }
  } else if (tap && state === 'table' && ptr.grab) { if (ptr.grab.userData.stack.length) unstack(ptr.grab); else inspect(ptr.grab); }
  if (ptr.pull && inspected) { const st = inspected.userData.stretch; if (st.pulling && st.amt > 0.25) { sfx.boing(st.amt); buzz(12); } st.pulling = false; }
  ptr.grab = null; ptr.dragging = false; ptr.pull = false; ptr.over = null;
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
for (const t of ['pointerup', 'touchend', 'click']) document.addEventListener(t, () => audio(), { passive: true });   // touch browsers only unlock sound on release
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

$('back').onclick = putBack; $('eat').onclick = bite;
$('again').onclick = () => { audio(); if (state === 'table') newPack(); };
$('muteBtn').onclick = () => { audio(); save.muted = !save.muted; if (master) master.gain.value = save.muted ? 0 : 0.7; persist(); updateHud(); };

/* grimoire */
function openBook() {
  const grid = $('grid'); grid.innerHTML = '';
  const have = Object.keys(save.found).length;
  const got = COMBOS.filter((c) => save.combos[c.name]).length;
  $('bookStats').textContent = `${have} of ${DEMONS.length} seals · ${got} of ${COMBOS.length} secret recipes · ${save.packs} packs · ${save.eaten} devoured`;
  for (const d of DEMONS) {
    const n = save.found[d.id] || 0, el = document.createElement('button');
    el.className = 'slot ' + (n ? 'have' : 'locked'); el.style.setProperty('--c', d.color);
    const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d');
    g.strokeStyle = n ? d.color : 'rgba(255,255,255,.3)'; g.lineWidth = 4; g.beginPath(); g.arc(80, 80, 74, 0, 7); g.stroke();
    if (n) drawSigil(g, d, 80, 80, 62, d.color, 0.1); else { g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '700 70px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 80, 84); }
    el.append(c);
    el.insertAdjacentHTML('beforeend', `<div class="n">${n ? d.name : '???'}</div><div class="q">№ ${d.no} · ${RARITY[d.rarity].label}</div>${n ? `<div class="x">×${n}</div>` : ''}`);
    el.onclick = () => { $('detail').innerHTML = n ? `<b>${d.name}</b> — ${d.rank}, ${d.legions} legions · <i>${d.flavor}</i><br>${d.lore}` : `<b>Seal № ${d.no}</b> is still sealed. Keep opening packs.`; };
    grid.append(el);
  }
  const byId = Object.fromEntries(DEMONS.map((d) => [d.id, d]));
  grid.insertAdjacentHTML('beforeend', `<h3 class="sec">Secret recipes <small>stack two gummies, then eat the stack</small></h3>`);
  for (const c of COMBOS) {
    const n = save.combos[c.name] || 0, [a, b] = c.ids.map((i) => byId[i]), el = document.createElement('button');
    const show = (d) => (n || save.found[d.id] ? `${ICON[d.id]} ${d.name}` : '❓ ???');
    el.className = 'recipe ' + (n ? 'have' : 'locked'); el.style.setProperty('--c', c.color);
    el.innerHTML = `<b>${n ? c.name : '? ? ?'}</b><span>${show(a)} + ${show(b)}</span>${n ? `<em>×${n}</em>` : ''}`;
    el.onclick = () => { $('detail').innerHTML = n ? `<b>${c.name}</b> — ${a.name} + ${b.name}<br>${c.line}` : `<b>Undiscovered recipe.</b> Stack ${save.found[a.id] ? a.name : 'a spirit you have not met'} with ${save.found[b.id] ? b.name : 'a spirit you have not met'} and eat them together.`; };
    grid.append(el);
  }
  const other = Object.keys(save.combos).filter((k) => !COMBOS.some((c) => c.name === k));
  if (other.length) grid.insertAdjacentHTML('beforeend', `<div class="sec note">Also performed: ${other.map((k) => `${k} ×${save.combos[k]}`).join(' · ')} · biggest stack: ${save.best}</div>`);
  $('book').classList.remove('hidden'); requestAnimationFrame(() => $('book').classList.remove('fade'));
}
$('bookBtn').onclick = () => { audio(); openBook(); };
$('bookClose').onclick = () => { $('book').classList.add('fade'); setTimeout(() => $('book').classList.add('hidden'), 300); };

/* ───────────────────────── main loop ───────────────────────── */
const clock = new THREE.Clock(); let time = 0, frames = 0, slowT = 0, lowQ = false;
function frame() { requestAnimationFrame(frame); tick(clock.getDelta()); }
function tick(raw) {
  const dt = Math.min(raw, 1 / 30); time += dt;
  // adaptive quality: if the first seconds run slow, trade resolution and bloom for frame rate
  if (!lowQ && time > 1.5 && time < 9) { if (raw < 0.1 && !document.hidden) { frames++; slowT += raw; } if (frames >= 45) { if (slowT / frames > 1 / 34) { lowQ = true; pixelRatio = Math.min(pixelRatio, 1.25); bloom.enabled = false; key.shadow.mapSize.set(512, 512); key.shadow.map?.dispose(); key.shadow.map = null; layout(); } frames = 0; slowT = 0; } }

  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i]; t.t += dt; if (t.t < 0) continue;
    const k = Math.min(t.t / t.dur, 1); t.update(t.ease(k), k);
    if (k >= 1) { tweens.splice(i, 1); t.res(); }
  }
  physics(dt / 2); physics(dt / 2);

  if (state === 'sealed' && !bagBusy) {
    const bob = Math.sin(time * 1.4) * 0.035 * bagHome.scale;
    bag.position.copy(bagHome.pos).addScaledVector(_up.set(0, 1, 0), bob);
    bag.quaternion.copy(bagHome.quat).multiply(_q.setFromEuler(new THREE.Euler(Math.sin(time * 0.9) * 0.06 - 0.05, Math.sin(time * 0.7) * 0.22, Math.sin(time * 1.1) * 0.025)));
  }
  for (const g of gummies) {
    const u = g.userData, st = u.stretch;
    if (u.drag) {                                   // follow the finger, stretching toward it like real gummy
      _n.copy(u.drag).sub(g.position); const len = _n.length();
      if (len > 1e-3) st.dir.copy(_n).divideScalar(len);
      st.pulling = true; st.amt += (clamp(len * 2.6, 0, 1.1) - st.amt) * 0.35; st.v = 0;
      g.position.addScaledVector(_n, 1 - Math.exp(-13 * dt));
      _x.set(1, 0, 0).applyQuaternion(g.quaternion); _x.y = 0; if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize();
      _z.crossVectors(_up.set(0, 1, 0), _x); _m.makeBasis(_x, _z, _up); g.quaternion.slerp(_q.setFromRotationMatrix(_m), 1 - Math.exp(-10 * dt));
    }
    if (u.leader) {                                 // stuck on a stack: ride the leader with a little jelly lag
      const l = u.leader, i = l.userData.stack.indexOf(g) + 1, a = i * 2.4;
      _n.set(Math.cos(a) * 0.07 * Math.min(i, 2), i * LAYER, Math.sin(a) * 0.07 * Math.min(i, 2)).add(l.position);
      g.position.lerp(_n, 1 - Math.exp(-(26 - i * 3) * dt));
      g.quaternion.slerp(_q.copy(l.quaternion).multiply(_q2.setFromAxisAngle(_z.set(0, 0, 1), u.twist * i)), 1 - Math.exp(-16 * dt));
      const ls = l.userData.stretch; st.pulling = ls.pulling; if (ls.pulling) { st.dir.copy(ls.dir); st.amt = ls.amt * 0.8; st.v = 0; } else if (Math.abs(ls.amt) > Math.abs(st.amt) + 0.05) { st.dir.copy(ls.dir); st.amt = ls.amt; st.v = ls.v; }
    }
    if (!st.pulling) { st.v += (-210 * st.amt - 8.5 * st.v) * dt; st.amt += st.v * dt; }
    if (!st.pulling && Math.abs(st.amt) < 0.002 && Math.abs(st.v) < 0.02) { if (!u.rest) { u.skin.matrix.identity(); u.rest = true; st.amt = st.v = 0; } }
    else {
      u.rest = false;
      _n.copy(st.dir).applyQuaternion(_q.copy(g.quaternion).invert());
      const th = Math.atan2(_n.y, _n.x), c = Math.cos(th), s = Math.sin(th), sx = Math.max(0.55, 1 + st.amt), sy = 1 / Math.sqrt(sx);
      u.skin.matrix.set(c * c * sx + s * s * sy, c * s * (sx - sy), 0, 0, c * s * (sx - sy), s * s * sx + c * c * sy, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1);
    }
  }
  for (const g of gummies) {                         // the pool of coloured light under each jelly
    const u = g.userData, p = u.pool; p.position.set(g.position.x, 0.006, g.position.z);
    const want = u.leader || state === 'inspect' && g === inspected ? 0 : 0.2 * clamp(1 - g.position.y / 0.9, 0, 1) * (g.scale.x / G_SCALE) * (u.demon.rarity === 'legendary' ? 1.5 + Math.sin(time * 3) * 0.3 : 1);
    p.material.opacity += (want - p.material.opacity) * 0.15;
  }
  if (inspected && !inspected.userData.flying) {
    if (!ptr.down) { spin.yaw += spin.vy; spin.pitch = clamp(spin.pitch + spin.vp, -1.3, 1.3); spin.vy *= 0.94; spin.vp *= 0.9; spin.idle += dt; }
    const idle = ptr.pull ? 0 : smooth(1, 3, spin.idle);
    _q.setFromEuler(new THREE.Euler(spin.pitch + Math.sin(time * 1.1) * 0.12 * idle, spin.yaw + Math.sin(time * 0.8) * 0.45 * idle, 0, 'YXZ'));
    inspected.quaternion.copy(camera.quaternion).multiply(_q);
    const pose = inspectPose(); const ist = inspected.userData.stretch; pose.pos.addScaledVector(ist.dir, Math.max(0, ist.amt) * G_R * 0.45);
    inspected.position.lerp(pose.pos.addScaledVector(_up.set(0, 1, 0), Math.sin(time * 1.7) * 0.02), 0.2);
  }
  const fl = flareState.amt; flareState.amt *= Math.exp(-1.7 * dt); if (flareState.amt < 0.004) flareState.amt = 0;
  for (const f of flames) { const n = Math.sin(time * 11 + f.seed) * 0.5 + Math.sin(time * 23.7 + f.seed * 3) * 0.3; f.pl.intensity = (5 + n * 1.3) * (1 + fl * 1.2); f.fl.scale.set(1 + n * 0.08 + fl * 0.25, 2.2 + n * 0.35 + fl * 1.6, 1 + n * 0.08 + fl * 0.25); f.fl.position.x = n * 0.008; f.fl.position.y = f.base + fl * 0.09; }
  chalk.material.color.copy(CHALK_BASE).lerp(flareState.color, Math.min(1, fl)); rim.color.copy(RIM_BASE).lerp(flareState.color, Math.min(1, fl * 0.8));
  const active = state === 'pouring' || state === 'table' || state === 'inspect';
  chalk.material.opacity += ((active ? 0.85 : 0.35) + Math.sin(time * 2) * 0.08 + fl * 0.5 - chalk.material.opacity) * (fl > 0.05 ? 0.3 : 0.04);
  rim.intensity = 30 + Math.sin(time * 0.8) * 6;
  for (let i = 0; i < EMB; i++) {
    const v = embVel[i]; embPos[i * 3] += (v[0] + Math.sin(time * v[2] + i) * 0.12) * dt; embPos[i * 3 + 1] += v[1] * dt * (1 + fl * 5);
    if (embPos[i * 3 + 1] > 6.5) { embPos[i * 3] = rand(-4, 4); embPos[i * 3 + 1] = 0; embPos[i * 3 + 2] = rand(-4, 3); }
  }
  embGeo.attributes.position.needsUpdate = true;
  if (!ptr.down) { camera.position.set(camBase.x + Math.sin(time * 0.31) * 0.05, camBase.y, camBase.z + Math.cos(time * 0.23) * 0.04); camera.lookAt(CAM_TARGET); }
  composer.render(dt);
}

addEventListener('resize', layout);
addEventListener('orientationchange', () => setTimeout(layout, 250));
document.addEventListener('visibilitychange', () => { if (!document.hidden) clock.getDelta(); });

layout(); updateHud(); frame();
window.__ready = true;
window.__game = { EAT_FX, audio, step: async (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) { tick(dt); await null; } }, get state() { return state; }, tear, gummies, save, bagScreen, stackOnto, unstack, gobble, COMBOS, DEMONS, makeGummy, scene, camera, renderer, parts: () => DEMONS.map((d) => d.id + ':' + sigilGeometry(d).userData.parts).join(' ') };
$('load').style.opacity = 0; setTimeout(() => $('load').remove(), 700);
newPack();
