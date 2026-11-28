// Seals of twenty-two spirits from the Ars Goetia (Lesser Key of Solomon, 17th c., public domain).
// Each seal is hand-traced by eye from the traditional drawings into simple stroke primitives
// in a -1..1 box (x right, y up). They are simplified so they survive being cast in gummy.

const L = (...pts) => ({ t: 'poly', pts });                 // straight polyline
const P = (...pts) => ({ t: 'curve', pts });                // smooth curve through points
const C = (x, y, r = 0.08) => ({ t: 'circle', c: [x, y], r }); // ring
const D = (x, y, r = 0.045) => ({ t: 'dot', c: [x, y], r });   // solid dot

// arc, angles in degrees, counter-clockwise from +x
function A(cx, cy, r, a0, a1, n = 18) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + (a1 - a0) * (i / n)) * Math.PI) / 180;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return { t: 'curve', pts };
}

// cross pattée: two bars with flared (ticked) ends
function X(cx, cy, s = 0.2, rotDeg = 0) {
  const h = s / 2, k = s * 0.28, a = (rotDeg * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const R = ([x, y]) => [cx + x * ca - y * sa, cy + x * sa + y * ca];
  const seg = (p, q) => L(R(p), R(q));
  return [
    seg([-h, 0], [h, 0]), seg([0, -h], [0, h]),
    seg([-h, -k], [-h, k]), seg([h, -k], [h, k]),
    seg([-k, -h], [k, -h]), seg([-k, h], [k, h]),
  ];
}

// "I" bar: a bar with end ticks. vertical by default
function I(cx, cy, len, tick = 0.1, horizontal = false) {
  const h = len / 2;
  return horizontal
    ? [L([cx - h, cy], [cx + h, cy]), L([cx - h, cy - tick], [cx - h, cy + tick]), L([cx + h, cy - tick], [cx + h, cy + tick])]
    : [L([cx, cy - h], [cx, cy + h]), L([cx - tick, cy - h], [cx + tick, cy - h]), L([cx - tick, cy + h], [cx + tick, cy + h])];
}

// mirror strokes across the vertical axis (returns original + mirrored)
function mx(...strokes) {
  const flat = strokes.flat(Infinity);
  const m = flat.map((s) => s.pts ? { ...s, pts: s.pts.map(([x, y]) => [-x, y]) } : { ...s, c: [-s.c[0], s.c[1]] });
  return [...flat, ...m];
}

// mirror strokes across the horizontal axis (returns original + mirrored)
function my(...strokes) {
  const flat = strokes.flat(Infinity);
  const m = flat.map((s) => s.pts ? { ...s, pts: s.pts.map(([x, y]) => [x, -y]) } : { ...s, c: [s.c[0], -s.c[1]] });
  return [...flat, ...m];
}

const star = (cx, cy, r) => {
  const v = [0, 1, 2, 3, 4].map((i) => {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  return L(v[0], v[2], v[4], v[1], v[3], v[0]);
};

export const DEMONS = [
  {
    id: 'bael', no: 1, name: 'Bael', rank: 'King', legions: 66, rarity: 'legendary',
    flavor: 'Brimstone Cherry', color: '#ff1f3d',
    lore: 'First king of the East. Speaks hoarsely and teaches the art of going unseen — much like the last gummy in the bag.',
    strokes: [
      P([0, 0.62], [-0.13, 0.5], [-0.15, 0.37], [-0.13, 0.24], [0, 0.12]),
      P([0, 0.62], [0.13, 0.5], [0.15, 0.37], [0.13, 0.24], [0, 0.12]),
      L([0, 0.62], [0, -0.3]), L([-0.15, 0.37], [0.15, 0.37]),
      L([-0.52, 0.24], [0.52, 0.24]),
      mx(C(0.3, 0.24, 0.07), C(0.46, 0.24, 0.07)),
      mx(L([0.2, 0.3], [0.6, 0.7]), X(0.66, 0.76, 0.24, 45)),
      L([-0.24, 0.02], [0.24, 0.02]),
      mx(L([0.2, 0.02], [0.58, -0.6]), C(0.63, -0.69, 0.1)),
      mx(P([0, -0.06], [0.1, -0.1], [0.14, -0.2], [0.07, -0.26], [0.02, -0.19])),
    ],
  },
  {
    id: 'vassago', no: 3, name: 'Vassago', rank: 'Prince', legions: 26, rarity: 'rare',
    flavor: 'Oracle Blue Raspberry', color: '#2f7dff',
    lore: 'A prince of good nature who declares things past and to come, and finds whatever has been lost down the sofa.',
    strokes: [
      L([-0.3, 0.42], [0.3, 0.42], [0.3, 0.12], [0.5, 0.12], [0.5, -0.05], [0.3, -0.05], [0.3, -0.38], [-0.3, -0.38], [-0.3, -0.05], [-0.5, -0.05], [-0.5, 0.12], [-0.3, 0.12], [-0.3, 0.42]),
      L([-0.3, -0.5], [0.3, -0.5]),
      L([0, 0.86], [0, 0.04]), C(0, -0.05, 0.09),
      A(0, 0.84, 0.14, 195, 345, 10),
      mx(L([0.3, 0.42], [0.58, 0.66]), C(0.65, 0.73, 0.09)),
      mx(L([0.3, -0.38], [0.58, -0.62]), C(0.65, -0.69, 0.09)),
      C(0, -0.66, 0.08),
    ],
  },
  {
    id: 'samigina', no: 4, name: 'Samigina', rank: 'Marquis', legions: 30, rarity: 'common',
    flavor: 'Graveyard Grape', color: '#8a3dff',
    lore: 'A great marquis who teaches the liberal sciences and gives account of souls who died in sin.',
    strokes: [
      L([0, 0.72], [0, -0.14]),
      X(0, 0.8, 0.24),
      L([-0.44, 0.45], [0.44, 0.45]),
      mx(X(0.54, 0.45, 0.22)),
      I(0, 0.14, 0.4, 0.07, true),
      P([-0.6, -0.64], [-0.52, -0.38], [-0.3, -0.2], [0, -0.14], [0.3, -0.2], [0.52, -0.38], [0.6, -0.64]),
      L([-0.74, -0.64], [0.74, -0.64]),
      L([-0.55, -0.42], [0.55, -0.42]),
      mx(L([0.28, -0.2], [0.28, -0.64])),
      mx(L([0.74, -0.64], [0.62, -0.46])),
      C(0, -0.64, 0.075),
    ],
  },
  {
    id: 'marbas', no: 5, name: 'Marbas', rank: 'President', legions: 36, rarity: 'common',
    flavor: "Lion's Blood Orange", color: '#ff6a00',
    lore: 'Appears as a great lion. Answers truly of hidden things, and both causes and cures diseases.',
    strokes: [
      C(0, 0.45, 0.11),
      L([0, 0.34], [0, -0.5]), C(0, -0.6, 0.1),
      mx(L([0.06, 0.36], [0.55, -0.52]), C(0.6, -0.61, 0.1)),
      mx(L([0.09, 0.26], [0.58, 0.6]), X(0.65, 0.66, 0.28, 45)),
    ],
  },
  {
    id: 'paimon', no: 9, name: 'Paimon', rank: 'King', legions: 200, rarity: 'legendary',
    flavor: 'Royal Honey Gold', color: '#ffb300',
    lore: 'A crowned king riding a dromedary, heralded by trumpets. Teaches all arts and sciences and binds men to your will.',
    strokes: [
      L([-0.74, 0.02], [0.74, 0.02]),
      L([-0.6, -0.25], [0.6, -0.25]),
      mx(C(0.69, -0.25, 0.08)),
      ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => [
        P([x - 0.13, 0.02], [x - 0.14, 0.3], [x, 0.44], [x + 0.13, 0.32], [x + 0.1, 0.16], [x + 0.01, 0.15], [x - 0.02, 0.24]),
        C(x, 0.56, 0.085),
      ]),
      C(-0.12, -0.115, 0.07), C(0.14, -0.115, 0.07), C(0.4, -0.115, 0.07),
      mx(P([0.45, -0.25], [0.45, -0.5], [0.54, -0.65], [0.68, -0.6], [0.66, -0.47], [0.57, -0.48])),
      mx(P([0.74, 0.02], [0.85, 0.08], [0.84, 0.2], [0.73, 0.19], [0.74, 0.11])),
    ],
  },
  {
    id: 'buer', no: 10, name: 'Buer', rank: 'President', legions: 50, rarity: 'common',
    flavor: 'Healing Herb Apple', color: '#3fd42a',
    lore: 'Teaches philosophy and the virtues of all herbs, and heals every distemper. Technically a health food.',
    strokes: [
      C(-0.3, 0.35, 0.3),
      L([-0.6, 0.35], [0.7, 0.35]),
      L([-0.3, 0.65], [-0.3, -0.74]),
      C(-0.42, 0.47, 0.065), C(-0.18, 0.47, 0.065), C(-0.42, 0.23, 0.065), C(-0.18, 0.23, 0.065),
      C(-0.5, 0.7, 0.075), C(-0.7, 0.42, 0.075), C(-0.62, 0.12, 0.075),
      I(0.28, 0.35, 0.56, 0.12),
      P([0.7, 0.35], [0.82, 0.38], [0.85, 0.27], [0.76, 0.2], [0.68, 0.26]),
      P([0.7, 0.35], [0.8, 0.44], [0.76, 0.54], [0.67, 0.5]),
      I(-0.3, -0.25, 0.6, 0.14, true),
      L([-0.48, -0.74], [-0.12, -0.74]),
    ],
  },
  {
    id: 'gusion', no: 11, name: 'Gusion', rank: 'Duke', legions: 40, rarity: 'rare',
    flavor: 'Black Cola', color: '#b2501a',
    lore: 'A strong duke who answers all questions of past, present and future, and reconciles friends after the last-gummy argument.',
    strokes: [
      L([-0.74, 0.6], [0.74, 0.6]),
      mx(P([0.74, 0.6], [0.86, 0.5], [0.76, 0.4], [0.6, 0.4])),
      ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => [
        L([x, 0.6], [x, -0.3]), L([x - 0.09, 0.5], [x + 0.09, 0.5]), C(x, -0.38, 0.08),
      ]),
      L([-0.62, 0.6], [-0.62, -0.15]),
      L([-0.62, 0.05], [0.6, 0.05]), L([-0.62, -0.15], [0.6, -0.15]),
      mx(P([0.72, -0.6], [0.62, -0.76], [0.46, -0.72], [0.42, -0.58], [0.3, -0.52], [0.18, -0.6], [0.24, -0.72], [0.33, -0.66])),
    ],
  },
  {
    id: 'sitri', no: 12, name: 'Sitri', rank: 'Prince', legions: 60, rarity: 'rare',
    flavor: 'Forbidden Peach', color: '#ff6f8f',
    lore: 'A leopard-headed prince with griffin wings who enflames hearts with love. Pairs dangerously well with sparkling wine.',
    strokes: [
      L([-0.74, 0.15], [0.74, 0.15]),
      mx(C(0.83, 0.15, 0.09)),
      ...[-0.45, 0, 0.45].flatMap((x) => [X(x, 0.52, 0.3), L([x, 0.37], [x, 0.15])]),
      A(0, 0.15, 0.6, 180, 360, 22),
      mx(C(0.22, 0.05, 0.09)),
      C(0, -0.55, 0.1),
    ],
  },
  {
    id: 'astaroth', no: 29, name: 'Astaroth', rank: 'Duke', legions: 40, rarity: 'rare',
    flavor: 'Venom Lime', color: '#a8ee00',
    lore: 'A mighty duke astride an infernal dragon, viper in hand. Knows every secret, including who ate the green ones.',
    strokes: [
      star(0, 0.06, 0.6),
      mx(L([0.26, 0.74], [0.26, -0.7]), C(0.26, 0.83, 0.08), C(0.26, -0.79, 0.08)),
      C(0, 0.14, 0.08),
      L([0, 0.06], [0, -0.62]), X(0, -0.72, 0.24),
      mx(L([0.26, -0.14], [0.5, -0.14])),
      mx(P([0.5, -0.14], [0.7, -0.12], [0.8, -0.02], [0.72, 0.07], [0.63, 0.0])),
      mx(P([0.5, -0.14], [0.7, -0.2], [0.8, -0.32], [0.7, -0.39], [0.63, -0.3])),
      D(0, 0.97, 0.035), D(-0.07, 0.9, 0.035), D(0.07, 0.9, 0.035),
      mx(D(0.84, 0.36, 0.035), D(0.76, 0.42, 0.035), D(0.78, 0.3, 0.035)),
      mx(D(0.52, -0.6, 0.035), D(0.46, -0.68, 0.035)),
    ],
  },
  {
    id: 'malphas', no: 39, name: 'Malphas', rank: 'President', legions: 40, rarity: 'common',
    flavor: 'Raven Blackcurrant', color: '#c21cff',
    lore: 'Appears as a crow. Builds towers and strongholds, and gives good familiars — but deceives whoever offers him sacrifice.',
    strokes: [
      I(-0.45, 0, 1.6, 0.13),
      L([-0.45, 0.4], [0.45, 0.4], [0.45, -0.3], [-0.45, -0.3]),
      A(-0.45, 0.05, 0.35, 90, 270, 16),
      L([0, 0.4], [0, -0.3]),
      ...[-0.22, 0.22].flatMap((x) => [
        C(x, 0.22, 0.06), L([x, 0.16], [x - 0.11, -0.1]), L([x, 0.16], [x + 0.11, -0.1]),
        C(x - 0.12, -0.16, 0.055), C(x + 0.12, -0.16, 0.055),
      ]),
      C(-0.07, 0.48, 0.065), C(0.07, 0.48, 0.065),
      L([0.45, 0.1], [0.8, 0.1]), L([0.8, 0.0], [0.8, 0.2]),
      L([0.64, 0.28], [0.64, -0.08]), C(0.64, 0.35, 0.06), C(0.64, -0.15, 0.06),
      L([0.12, -0.3], [0.12, -0.58]), X(0.12, -0.7, 0.24),
    ],
  },
  {
    id: 'dantalion', no: 71, name: 'Dantalion', rank: 'Duke', legions: 36, rarity: 'rare',
    flavor: 'Thousand-Face Tutti Frutti', color: '#ff2fb0',
    lore: 'A duke with the faces of all men and women, holding a book. Knows the thoughts of everyone — tastes different every time.',
    strokes: [
      L([-0.15, 0.73], [-0.15, 0.3]), C(-0.15, 0.81, 0.07),
      L([-0.3, 0.61], [0.0, 0.61]),
      C(-0.37, 0.72, 0.065), C(-0.37, 0.5, 0.065), C(0.07, 0.72, 0.065), C(0.07, 0.5, 0.065),
      L([-0.4, -0.52], [-0.4, 0.3], [0.22, 0.3], [0.1, -0.36]),
      P([0.1, -0.36], [0.38, -0.35], [0.58, -0.2], [0.72, 0.1]),
      C(0.76, 0.2, 0.085),
      L([0.5, 0.02], [0.74, -0.1]), L([0.47, -0.05], [0.53, 0.09]), L([0.71, -0.17], [0.77, -0.03]),
      C(-0.4, -0.61, 0.09),
      L([-0.8, -0.2], [-0.05, -0.2]), L([-0.8, -0.08], [-0.8, -0.32]),
      X(-0.2, -0.2, 0.28),
    ],
  },
  {
    id: 'andromalius', no: 72, name: 'Andromalius', rank: 'Earl', legions: 36, rarity: 'common',
    flavor: "Thief's Watermelon", color: '#12d9a6',
    lore: 'The seventy-second spirit. Brings back both the thief and the goods stolen — ideal for shared-office snack drawers.',
    strokes: [
      L([0, 0.6], [0, -0.74]), C(0, -0.83, 0.085),
      P([0.15, 0.8], [0.02, 0.9], [-0.14, 0.8], [-0.06, 0.66], [0.08, 0.58], [0.15, 0.46], [0.02, 0.36], [-0.14, 0.44]),
      mx(L([0.16, 0.5], [0.68, 0.5]), C(0.77, 0.5, 0.085), I(0.46, 0.5, 0.32, 0.1)),
      L([-0.7, 0.08], [-0.22, 0.08], [-0.22, -0.05], [0.22, -0.05], [0.22, 0.08], [0.7, 0.08]),
      P([-0.7, 0.08], [-0.82, 0.15], [-0.88, 0.04], [-0.8, -0.04], [-0.74, 0.0]),
      P([0.7, 0.08], [0.82, 0.01], [0.88, 0.12], [0.8, 0.2], [0.74, 0.16]),
      L([-0.68, -0.38], [0.68, -0.38]),
      mx(C(0.77, -0.38, 0.085), I(0.46, -0.38, 0.32, 0.1)),
    ],
  },
  // ── second wave: ten more seals, traced against the classic engravings ──
  {
    id: 'agares', no: 2, name: 'Agares', rank: 'Duke', legions: 31, rarity: 'common',
    flavor: 'Crocodile Swamp Kiwi', color: '#86b62c',
    lore: 'An old man riding a crocodile with a goshawk on his fist. Teaches every language and causes earthquakes, mostly in your stomach.',
    strokes: [
      L([-0.52, 0.56], [0.52, 0.56]),
      mx(C(0.52, 0.67, 0.075)), C(0, 0.69, 0.075),
      L([0, 0.6], [0, 0.26]), X(0, 0.26, 0.3),
      mx(L([0.4, 0.56], [0.4, -0.06])),
      P([-0.62, 0.12], [-0.35, -0.12], [0, -0.2], [0.35, -0.12], [0.62, 0.12]),
      P([-0.62, -0.12], [-0.35, -0.38], [0, -0.47], [0.35, -0.38], [0.62, -0.12]),
      P([-0.5, -0.42], [-0.25, -0.62], [0, -0.68], [0.25, -0.62], [0.5, -0.42]),
      mx(P([0.62, 0.12], [0.72, -0.02], [0.62, -0.12], [0.6, -0.3], [0.5, -0.42])),
    ],
  },
  {
    id: 'amon', no: 7, name: 'Amon', rank: 'Marquis', legions: 40, rarity: 'common',
    flavor: 'Ashen Wolfberry', color: '#93a4d8',
    lore: 'A wolf with a serpent\'s tail, vomiting flames. Settles quarrels between friends, usually by eating the last gummy himself.',
    strokes: [
      L([-0.34, 0.62], [0.34, 0.62], [0.34, -0.62], [-0.34, -0.62], [-0.34, 0.62]),
      L([-0.78, 0], [0.78, 0]),
      mx(P([0.78, 0], [0.87, 0.08], [0.81, 0.19], [0.7, 0.15], [0.72, 0.07]), P([0.78, 0], [0.87, -0.08], [0.81, -0.19], [0.7, -0.15])),
      I(0, 0, 0.34, 0.07),
      my([-0.2, 0, 0.2].map((x) => P([x, 0.62], [x + 0.08, 0.52], [x - 0.07, 0.42], [x + 0.02, 0.33]))),
    ],
  },
  {
    id: 'barbatos', no: 8, name: 'Barbatos', rank: 'Duke', legions: 30, rarity: 'common',
    flavor: 'Birdsong Mint', color: '#38d6ff',
    lore: 'A hunter-duke who understands the singing of birds and the barking of dogs. The pigeons have opinions about you.',
    strokes: [
      mx(L([0.5, -0.1], [0.5, 0.5])),
      P([-0.5, 0.5], [-0.4, 0.66], [-0.15, 0.62], [0, 0.7], [0.15, 0.62], [0.4, 0.66], [0.5, 0.5]),
      mx(X(0.32, 0.4, 0.17), L([0.32, 0.48], [0.32, 0.65])),
      X(0, 0.2, 0.36), L([0, 0.38], [0, 0.7]),
      L([-0.5, -0.1], [0.5, -0.1]),
      mx(P([0.5, -0.1], [0.72, -0.1], [0.81, 0.0], [0.75, 0.11], [0.66, 0.05])),
      L([-0.5, -0.3], [0.5, -0.3]),
      ...[-0.5, -0.25, 0, 0.25, 0.5].flatMap((x) => [L([x, -0.1], [x, -0.52]), L([x - 0.07, -0.52], [x + 0.07, -0.52])]),
    ],
  },
  {
    id: 'beleth', no: 13, name: 'Beleth', rank: 'King', legions: 85, rarity: 'rare',
    flavor: 'Pale Horse Lychee', color: '#e9e2ff',
    lore: 'A terrible king on a pale horse, with trumpets and every kind of music playing before him. Arrives furious; leaves a jingle in your head.',
    strokes: [
      L([-0.6, -0.25], [0.56, -0.25]), X(0.68, -0.2, 0.24),
      P([-0.6, -0.25], [-0.6, -0.5], [-0.7, -0.62], [-0.8, -0.52]),
      P([-0.78, 0.3], [-0.56, 0.42], [-0.46, 0.62], [-0.6, 0.7], [-0.68, 0.55], [-0.5, 0.3], [-0.46, 0.05], [-0.6, -0.25]),
      L([-0.48, 0.5], [-0.34, 0.46]), C(-0.27, 0.45, 0.065),
      P([0.15, -0.25], [0.1, 0.2], [0.2, 0.6], [0.32, 0.72], [0.37, 0.56], [0.16, 0.26], [-0.08, 0.5], [-0.2, 0.42]),
      L([0.18, 0.08], [0.6, 0.42]), C(0.67, 0.48, 0.075),
      C(-0.28, -0.14, 0.085),
      X(-0.02, -0.1, 0.16), L([-0.02, -0.18], [-0.02, -0.25]),
      C(0.3, -0.14, 0.08), C(0.3, -0.37, 0.08), C(0.48, -0.36, 0.065),
    ],
  },
  {
    id: 'purson', no: 20, name: 'Purson', rank: 'King', legions: 22, rarity: 'rare',
    flavor: 'Bear-Claw Apricot', color: '#ff8a5c',
    lore: 'A lion-faced king riding a bear, a trumpet sounding before him. Knows where treasure is hidden — it was behind the sofa cushion.',
    strokes: [
      C(0, 0.72, 0.08), L([0, 0.64], [0, 0.0]),
      L([-0.42, 0.52], [0.42, 0.52]),
      mx(P([0.42, 0.52], [0.28, 0.42], [0.26, 0.3], [0.45, 0.2], [0.5, 0.08], [0.3, 0.0], [0.2, -0.15], [0.14, -0.32], [0, -0.38])),
      X(0, -0.12, 0.3),
      mx(C(0.27, -0.3, 0.06)),
      L([0, -0.38], [0, -0.56]),
      P([0, -0.56], [-0.25, -0.46], [-0.42, -0.56], [-0.25, -0.66], [0, -0.56], [0.25, -0.46], [0.42, -0.56], [0.25, -0.66], [0, -0.56]),
      C(0, -0.71, 0.07),
      L([0.2, -0.1], [0.72, 0.38]), L([0.6, 0.52], [0.84, 0.24]),
      L([0.6, 0.52], [0.74, 0.65]), L([0.72, 0.38], [0.86, 0.51]), L([0.84, 0.24], [0.9, 0.3]),
    ],
  },
  {
    id: 'asmoday', no: 32, name: 'Asmoday', rank: 'King', legions: 72, rarity: 'legendary',
    flavor: 'Three-Headed Dragonfruit', color: '#ff2e63',
    lore: 'A great king with three heads — bull, man and ram — riding a dragon and breathing fire. Gives the ring of virtues, and three opinions on everything.',
    strokes: [
      L([0, 0.82], [0, -0.82]), L([-0.07, 0.82], [0.07, 0.82]), L([-0.1, -0.82], [0.1, -0.82]),
      my(P([0.26, 0.6], [-0.4, 0.6], [-0.52, 0.52], [-0.4, 0.44], [0.2, 0.44])),
      A(0.1, 0, 0.62, -75, 75, 22),
      ...[58, 34, 10, -14, -38].map((a) => C(0.1 + Math.cos((a * Math.PI) / 180) * 0.74, Math.sin((a * Math.PI) / 180) * 0.74, 0.06)),
      X(0.38, 0.28, 0.2), L([0.48, 0.28], [0.65, 0.28]),
      I(0, 0.13, 0.36, 0.07, true), I(0, -0.15, 0.36, 0.07, true),
      P([0, -0.02], [-0.2, -0.08], [-0.35, 0.08], [-0.56, 0.14]), L([-0.45, 0.24], [-0.58, 0.15], [-0.47, 0.04]),
      P([0.26, -0.6], [0.4, -0.71], [0.5, -0.63], [0.44, -0.54]),
    ],
  },
  {
    id: 'furfur', no: 34, name: 'Furfur', rank: 'Earl', legions: 26, rarity: 'rare',
    flavor: 'Thunder Lemon', color: '#ffe21a',
    lore: 'A hart with a fiery tail who never speaks the truth unless compelled into a triangle. Raises lightning, thunder and great tempests.',
    strokes: [
      L([-0.62, 0.1], [0.62, 0.1]),
      mx(P([0.5, 0.5], [0.58, 0.58], [0.67, 0.5], [0.62, 0.3], [0.6, 0.1], [0.62, -0.2], [0.7, -0.42], [0.6, -0.5], [0.52, -0.42])),
      mx(P([0.88, 0.42], [0.8, 0.5], [0.72, 0.42], [0.62, 0.1], [0.72, -0.3], [0.8, -0.4], [0.88, -0.32])),
      mx(C(0.38, 0.1, 0.06)),
      L([-0.22, 0.3], [0.22, 0.3]), L([-0.22, -0.05], [0.22, -0.05]),
      ...[-0.2, -0.067, 0.067, 0.2].map((x) => L([x, 0.3], [x, -0.05])),
      L([0, -0.05], [0, -0.22]),
      L([-0.18, -0.22], [0.18, -0.22], [0, -0.54], [-0.18, -0.22]),
    ],
  },
  {
    id: 'marchosias', no: 35, name: 'Marchosias', rank: 'Marquis', legions: 30, rarity: 'common',
    flavor: 'Wolf-Wing Blackberry', color: '#5a4dff',
    lore: 'A she-wolf with griffin wings and a serpent\'s tail, spitting fire. A loyal fighter who still hopes to return to the Seventh Throne.',
    strokes: [
      L([-0.7, -0.05], [0.7, -0.05]), mx(C(0.78, -0.05, 0.07)),
      L([0, 0.72], [0, -0.5]), L([-0.09, 0.72], [0.09, 0.72]),
      I(0, 0.42, 0.34, 0.08, true),
      C(0, -0.58, 0.075),
      mx(L([0.2, -0.05], [0.2, -0.44]), L([0.13, -0.44], [0.27, -0.44])),
      mx(P([0.3, 0.6], [0.4, 0.68], [0.5, 0.56], [0.43, 0.2], [0.4, -0.05], [0.45, -0.4], [0.4, -0.6], [0.28, -0.68], [0.14, -0.64])),
      mx(P([0.72, 0.48], [0.64, 0.6], [0.56, 0.5], [0.62, 0.2], [0.66, -0.05], [0.6, -0.3], [0.5, -0.46])),
    ],
  },
  {
    id: 'stolas', no: 36, name: 'Stolas', rank: 'Prince', legions: 26, rarity: 'rare',
    flavor: 'Night Owl Lavender', color: '#b79cff',
    lore: 'A mighty prince who appears as an owl. Teaches astronomy and the virtues of herbs and precious stones, mostly after midnight.',
    strokes: [
      X(-0.58, 0.5, 0.2),
      L([-0.48, 0.5], [-0.3, 0.5], [-0.3, 0.66], [-0.08, 0.66], [-0.08, 0.5], [0.12, 0.5], [0.12, 0.66], [0.32, 0.66]),
      P([0.32, 0.66], [0.5, 0.6], [0.6, 0.4], [0.52, 0.26], [0.42, 0.32]),
      P([0.6, 0.4], [0.66, 0.15], [0.55, 0.0], [0.45, -0.05], [0.55, -0.15], [0.6, -0.35], [0.52, -0.5]),
      C(0.02, 0.58, 0.06),
      L([-0.7, 0.2], [0.36, 0.2]), C(0.44, 0.2, 0.07),
      L([-0.7, 0.42], [-0.7, -0.25]),
      L([-0.45, 0.2], [-0.45, -0.22]), C(-0.45, -0.3, 0.07),
      P([-0.7, -0.25], [-0.82, -0.36], [-0.78, -0.5], [-0.6, -0.5], [-0.5, -0.37]),
      L([-0.38, -0.3], [-0.2, -0.3], [-0.2, -0.5], [0, -0.5], [0, -0.3], [0.2, -0.3], [0.2, -0.5], [0.52, -0.5]),
      C(0.5, -0.6, 0.07),
      L([-0.2, -0.5], [-0.2, -0.62]), X(-0.2, -0.72, 0.2),
    ],
  },
  {
    id: 'belial', no: 68, name: 'Belial', rank: 'King', legions: 50, rarity: 'legendary',
    flavor: 'Lawless Black Cherry', color: '#c2103c',
    lore: 'Created next after Lucifer, he appears as two beautiful angels in a chariot of fire. Hands out titles and favours, and recognises no rules at all.',
    strokes: [
      L([-0.4, 0.45], [-0.4, 0.6], [-0.24, 0.6], [-0.24, 0.5], [-0.08, 0.5], [-0.08, 0.6], [0.08, 0.6], [0.08, 0.5], [0.24, 0.5], [0.24, 0.6], [0.4, 0.6], [0.4, 0.45]),
      mx(L([0.4, 0.45], [0.74, 0.16]), I(0.76, 0.14, 0.26, 0.06), L([0.74, 0.12], [0.52, -0.05])),
      mx(L([0.16, -0.05], [0.66, -0.05]), A(0.4, -0.05, 0.24, 180, 360, 14), C(0.68, 0.03, 0.06)),
      L([-0.16, -0.05], [-0.16, -0.4], [0.16, -0.4], [0.16, -0.05]),
      X(0, -0.22, 0.2), L([0, -0.3], [0, -0.6]), X(0, -0.68, 0.22),
      mx(L([0.4, -0.29], [0.4, -0.5]), C(0.4, -0.58, 0.065)),
      mx(L([0.66, -0.05], [0.72, -0.2]), X(0.72, -0.3, 0.18)),
    ],
  },
].map((d) => ({ ...d, strokes: d.strokes.flat(Infinity) }));

export const RARITY = {
  common: { label: 'Common', weight: 10 },
  rare: { label: 'Rare', weight: 5 },
  legendary: { label: 'Legendary', weight: 2 },
};

// centripetal Catmull-Rom sampling in 2D, used by the 2D icon renderer
export function sampleCurve(pts, per = 8) {
  if (pts.length < 3) return pts;
  const out = [];
  const g = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// draw a seal into a 2D canvas context (centered at cx,cy; `s` = half-size in px)
export function drawSigil(ctx, demon, cx, cy, s, color = '#fff', width = 0.09) {
  const tx = ([x, y]) => [cx + x * s, cy - y * s];
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineWidth = width * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const st of demon.strokes) {
    ctx.beginPath();
    if (st.t === 'poly' || st.t === 'curve') {
      const pts = (st.t === 'curve' ? sampleCurve(st.pts) : st.pts).map(tx);
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    } else if (st.t === 'circle') {
      const [x, y] = tx(st.c); ctx.arc(x, y, st.r * s, 0, Math.PI * 2); ctx.stroke();
    } else {
      const [x, y] = tx(st.c); ctx.arc(x, y, st.r * s * 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
