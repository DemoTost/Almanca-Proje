// Hoppel tavsan cizici (surum B: duz, ciziksiz, tombul). Kaynak: style-guide-v2/app.js 'bunny generator' bolumu (A, C, D surumleri atildi).
// Calistir:  node tool/gen_sprite.js   ->  web/index.html sprite bolumu (tool/sprite.svg.txt + tavsan) + lib/src/hoppel_svg.dart (uzak tepedeki Hoppel)
const fs = require('fs'), path = require('path');
const f1 = n => Math.round(n * 100) / 100;
const K = { ink: '#2E2433', pink: '#FFA9BA', blush: '#FF8FA6', nose: '#E9788F', mouth: '#C9455F', tongue: '#FF8FA6', org: '#FF9F1C', orgL: '#DD7A00', leaf: '#7CCB4E', leafL: '#4FA83A', sun: '#FFC93C' };
const GEO_B = {
  head: 'M 25 113 C 25 76 60 52 100 52 C 140 52 175 76 175 113 C 175 146 142 170 100 170 C 58 170 25 146 25 113 Z',
  torso: 'M 52 154 C 30 188 34 242 100 244 C 166 242 170 188 148 154 Z',
  belly: { d: 'M 100 172 C 126 172 142 196 142 218 C 142 238 122 244 100 244 C 78 244 58 238 58 218 C 58 196 74 172 100 172 Z' },
  ear: { cx: 78, cy: 37, rx: 18, ry: 33, rot: -8, px: 84, py: 72, icy: 41, irx: 9, iry: 22 },
  feet: { cy: 236.5, dx: 31, rx: 24, ry: 11.5 },
  tail: { cx: 160, cy: 224, r: 15 },
  face: { ex: 29, ey: 119, erx: 6, ery: 6.6, hi: 0, my: 129, ny: 123, bx: 48, by: 134, brx: 12, bry: 7.4, ms: 1.05 },
  arm: { sh: [54, 178], hold: [86, 205], nib: [83, 182], down: [40, 214], out: [27, 204], up: [18, 138], w: 11.5, pr: 13 },
  carrot: { x: 102, y: 204, rot: 28, s: .95 }
};
const CFG = {
  b: { g: GEO_B, body: '#FFF1D4', bodyLip: '#EBCB98', tail: '#FFFAEB', line: null, lip: true, lipDy: 4.5,
    mk: { kind: 'flower', x: 68, y: 63 } },
};
const POSES = {
  idle:  { carrot: 1, eyes: 'dot',  mouth: 'w',      arm: 'hold', ear: 0,  lift: 0,  sp: 0 },
  happy: { carrot: 1, eyes: 'joy',  mouth: 'open',   arm: 'hold', ear: 8,  lift: -4, sp: 1 },
  play:  { carrot: 0, eyes: 'dot',  mouth: 'w',      arm: 'down', ear: 0,  lift: 0,  sp: 0 },
  hop:   { carrot: 0, eyes: 'dot',  mouth: 'o',      arm: 'out',  ear: 12, lift: 0,  sp: 0 },
  sad:   { carrot: 0, eyes: 'sad',  mouth: 'frown',  arm: 'down', ear: 17, lift: 2,  sp: 0 },
  win:   { carrot: 0, eyes: 'joy',  mouth: 'open',   arm: 'up',   ear: 9,  lift: -3, sp: 1 }
};
const POSE_LIST = ['idle', 'happy', 'play', 'hop', 'sad', 'win'];
const NIB_LIST = ['nib0', 'nib1', 'nib2', 'nib3'];
NIB_LIST.forEach((n, i) => { POSES[n] = { carrot: 1, nib: 1, bite: i, eyes: 'joy', mouth: i ? 'open' : 'w', arm: 'nib', ear: 6, lift: 0, sp: 0 }; });
const NIB_CUT = [38, 29, 20, 11];
function carrotBodyD(cut) {
  if (cut >= 38) return 'M -16 -22 C -16 -32 16 -32 16 -22 C 15 -4 7 22 0 38 C -7 22 -15 -4 -16 -22 Z';
  const P = [[16, -22], [15, -4], [7, 22], [0, 38]], lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const split = t => { const a = lerp(P[0], P[1], t), b = lerp(P[1], P[2], t), c = lerp(P[2], P[3], t), d = lerp(a, b, t), e = lerp(b, c, t), m = lerp(d, e, t); return [a, d, m]; };
  const yAt = t => { const q = split(t); return q[2][1]; };
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (yAt(mid) < cut) lo = mid; else hi = mid; }
  const [q1, q2, q3] = split((lo + hi) / 2), rx = q3[0], w = rx * 2 / 3;
  let d = `M -16 -22 C -16 -32 16 -32 16 -22 C ${f1(q1[0])} ${f1(q1[1])} ${f1(q2[0])} ${f1(q2[1])} ${f1(rx)} ${f1(cut)}`;
  for (let k = 1; k <= 3; k++) d += ` A ${f1(w / 2)} ${f1(w * .62)} 0 0 0 ${f1(rx - w * k)} ${f1(cut)}`;
  return d + ` C ${f1(-q2[0])} ${f1(q2[1])} ${f1(-q1[0])} ${f1(q1[1])} -16 -22 Z`;
}

function drawBunny(vk, pn, withMarker) {
  const c = CFG[vk], p = POSES[pn], g = c.g, L = c.line, F = g.face;
  const st = L ? ` stroke="${L.c}" stroke-width="${L.w}" stroke-linejoin="round" stroke-linecap="round"` : '';
  const shape = (tag, geom) => fill => `<${tag} ${geom} fill="${fill}"${st}/>`;
  const part = (fn, fill, lipFill) => (c.lip && lipFill ? `<g transform="translate(0 ${c.lipDy})">${fn(lipFill)}</g>` : '') + fn(fill);
  const mirror = x => 200 - x;

  const puffs = (list, fill, lipFill) => `<g transform="translate(0 ${c.lipDy})">${list.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${lipFill}"/>`).join('')}</g>` + list.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${fill}"/>`).join('');

  /* tail (behind everything): a single ball, or a cotton-ball cluster for the fluffy version */
  let o = c.fluff ? puffs(g.puff, c.tail, c.bodyLip) : part(shape('circle', `cx="${g.tail.cx}" cy="${g.tail.cy}" r="${g.tail.r}"`), c.tail, c.bodyLip);

  /* ears */
  const noodle = (n, side) => {
    const piv = n.pivot || [side < 0 ? 60 : 140, 68];
    const rot = side * p.ear;
    const inner = L ? `<path d="${n.d}" fill="none" stroke="${L.c}" stroke-width="${n.w + 2 * L.w}" stroke-linecap="round" stroke-linejoin="round"/>` : '';
    return `<g data-ear="${side < 0 ? 'l' : 'r'}" data-pv="${piv[0]} ${piv[1]}"><g transform="rotate(${rot} ${piv[0]} ${piv[1]})">${inner}<path d="${n.d}" fill="none" stroke="${c.body}" stroke-width="${n.w}" stroke-linecap="round" stroke-linejoin="round"/><path d="${n.id}" fill="none" stroke="${K.pink}" stroke-width="${n.iw}" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  };
  const ellipseEar = side => {
    const e = g.ear, cx = side < 0 ? e.cx : mirror(e.cx), px = side < 0 ? e.px : mirror(e.px);
    const rot = (side < 0 ? e.rot : -e.rot) + side * p.ear;
    const tr = `transform="rotate(${f1(rot)} ${px} ${e.py})"`;
    const inner = c.fluff
      ? `<g ${tr}><ellipse cx="${cx}" cy="${e.icy}" rx="${e.irx + 3}" ry="${e.iry + 3}" fill="#FFE6EB"/><ellipse cx="${cx}" cy="${e.icy + 1.5}" rx="${e.irx}" ry="${e.iry - .5}" fill="${K.pink}"/>`
        + `<circle cx="${cx}" cy="${f1(e.icy - e.iry - 1)}" r="4.2" fill="#FFE6EB"/><circle cx="${f1(cx - e.irx * .62)}" cy="${f1(e.icy - e.iry + 5)}" r="3.6" fill="#FFE6EB"/><circle cx="${f1(cx + e.irx * .62)}" cy="${f1(e.icy - e.iry + 5)}" r="3.6" fill="#FFE6EB"/></g>`
      : `<ellipse cx="${cx}" cy="${e.icy}" rx="${e.irx}" ry="${e.iry}" ${tr} fill="${K.pink}"/>`;
    return `<g data-ear="${side < 0 ? 'l' : 'r'}" data-pv="${px} ${e.py}">` + part(shape('ellipse', `cx="${cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" ${tr}`), c.body, c.bodyLip) + inner + `</g>`;
  };
  if (g.noodle) o += noodle(g.noodle.r, 1);
  else o += ellipseEar(-1) + ellipseEar(1);

  /* torso, feet, belly */
  o += part(shape('path', `d="${g.torso}"`), c.body, c.bodyLip);
  const fe = g.feet;
  for (const s of [-1, 1]) {
    const cx = 100 + s * fe.dx;
    o += part(shape('ellipse', `cx="${cx}" cy="${fe.cy}" rx="${fe.rx}" ry="${fe.ry}"`), c.body, c.bodyLip);
    o += `<ellipse cx="${cx}" cy="${f1(fe.cy + fe.ry * .2)}" rx="${f1(fe.rx * .42)}" ry="${f1(fe.ry * .36)}" fill="${K.pink}"/>`;
  }
  if (g.belly) o += g.belly.d ? `<path d="${g.belly.d}" fill="#FFF9EA"/>` : `<ellipse cx="${g.belly.cx}" cy="${g.belly.cy}" rx="${g.belly.rx}" ry="${g.belly.ry}" fill="#FFF9EA"/>`;
  if (c.fluff) o += puffs(g.ruff, c.tail, c.bodyLip);

  /* arms */
  const arms = target => {
    const S = g.arm.sh, P = g.arm[target];
    let limbs = '', paws = '';
    for (const s of [-1, 1]) {
      const sx = s < 0 ? S[0] : mirror(S[0]), px = s < 0 ? P[0] : mirror(P[0]);
      const sy = S[1], py = P[1];
      const dx = px - sx, dy = py - sy, len = Math.hypot(dx, dy), ang = -Math.atan2(dx, dy) * 180 / Math.PI;
      const mx = (sx + px) / 2, my = (sy + py) / 2;
      limbs += part(shape('ellipse', `cx="${f1(mx)}" cy="${f1(my)}" rx="${g.arm.w}" ry="${f1(len / 2 + g.arm.w * .7)}" transform="rotate(${f1(ang)} ${f1(mx)} ${f1(my)})"`), c.body, L ? null : c.bodyLip);
      paws += part(shape('circle', `cx="${f1(px)}" cy="${f1(py)}" r="${g.arm.pr}"`), c.body, L ? null : c.bodyLip);
    }
    return limbs + paws;
  };
  if (p.arm === 'up') o += arms('up');

  /* head */
  if (c.fluff) {
    const cheeks = [];
    for (const q of g.cheeks) for (const s of [-1, 1]) { const a = q[0] * Math.PI / 180; cheeks.push([f1(100 + s * 64 * Math.cos(a)), f1(111 + 51 * Math.sin(a)), q[1]]); }
    o += `<g transform="translate(0 ${c.lipDy})">${shape('path', `d="${g.head}"`)(c.bodyLip)}${cheeks.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${c.bodyLip}"/>`).join('')}</g>`
      + shape('path', `d="${g.head}"`)(c.body) + cheeks.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="${c.body}"/>`).join('') + puffs(g.tuft, c.body, c.bodyLip);
  } else o += part(shape('path', `d="${g.head}"`), c.body, c.bodyLip);
  if (g.noodle) o += noodle(g.noodle.l, -1);

  /* face */
  const ex = [100 - F.ex, 100 + F.ex], ey = F.ey;
  const BL = c.blush || { c: K.blush, o: null, k: 1 }, bo = BL.o != null ? BL.o + (p.eyes === 'joy' ? .1 : 0) : (p.eyes === 'joy' ? .95 : .75);
  for (const s of [-1, 1]) o += `<ellipse cx="${100 + s * F.bx}" cy="${F.by}" rx="${f1(F.brx * BL.k)}" ry="${f1(F.bry * BL.k)}" fill="${BL.c}" opacity="${bo}"/>`;
  o += '<g data-eyes>';
  if (p.eyes === 'joy') {
    const aw = Math.max(7, F.erx * 1.2);
    for (const x of ex) o += `<path d="M ${f1(x - aw)} ${ey + 3} Q ${x} ${f1(ey - aw * 1.15)} ${f1(x + aw)} ${ey + 3}" fill="none" stroke="${K.ink}" stroke-width="${f1(Math.max(3.4, F.erx * .62))}" stroke-linecap="round"/>`;
  } else {
    const dy = p.eyes === 'sad' ? 2.5 : 0;
    for (const x of ex) {
      o += `<ellipse cx="${x}" cy="${ey + dy}" rx="${F.erx}" ry="${F.ery}" fill="${K.ink}"/>`;
      if (F.hi) o += `<circle cx="${f1(x + F.erx * .34)}" cy="${f1(ey + dy - F.ery * .36)}" r="${f1(F.erx * .4)}" fill="#fff"/><circle cx="${f1(x - F.erx * .38)}" cy="${f1(ey + dy + F.ery * .4)}" r="${f1(F.erx * .2)}" fill="#fff" opacity=".9"/>`;
    }
    if (p.eyes === 'sad') {
      o += `<path d="M ${ex[0] - F.erx * 1.6} ${ey - F.ery - 3} L ${ex[0] + F.erx * 1.4} ${ey - F.ery - 8}" stroke="${K.ink}" stroke-width="3" stroke-linecap="round"/><path d="M ${ex[1] + F.erx * 1.6} ${ey - F.ery - 3} L ${ex[1] - F.erx * 1.4} ${ey - F.ery - 8}" stroke="${K.ink}" stroke-width="3" stroke-linecap="round"/>`;
    }
  }
  o += '</g>';
  const ms = F.ms, my = F.my;
  o += `<ellipse cx="100" cy="${F.ny}" rx="${f1(3.6 * ms)}" ry="${f1(2.5 * ms)}" fill="${K.nose}"/>`;
  if (p.mouth === 'w') o += `<path d="M ${f1(100 - 8 * ms)} ${my} q ${f1(4 * ms)} ${f1(6.5 * ms)} ${f1(8 * ms)} 0 q ${f1(4 * ms)} ${f1(6.5 * ms)} ${f1(8 * ms)} 0" fill="none" stroke="${K.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (p.mouth === 'open') o += `<path d="M ${f1(100 - 11 * ms)} ${my - 2} Q 100 ${f1(my + 19 * ms)} ${f1(100 + 11 * ms)} ${my - 2} Z" fill="${K.mouth}" stroke="${K.ink}" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="100" cy="${f1(my + 9 * ms)}" rx="${f1(5.2 * ms)}" ry="${f1(3 * ms)}" fill="${K.tongue}"/>`;
  else if (p.mouth === 'o') o += `<ellipse cx="100" cy="${my + 3}" rx="${f1(4.2 * ms)}" ry="${f1(5.2 * ms)}" fill="${K.mouth}" stroke="${K.ink}" stroke-width="2" />`;
  else o += `<path d="M ${f1(100 - 7 * ms)} ${f1(my + 6)} Q 100 ${f1(my - 1)} ${f1(100 + 7 * ms)} ${f1(my + 6)}" fill="none" stroke="${K.ink}" stroke-width="2.6" stroke-linecap="round"/>`;

  /* held carrot, then the paws on top of it */
  if (p.carrot) {
    const cr = p.nib ? { x: 100, y: g.arm.nib[1] - 4, rot: 158, s: g.carrot.s * 1.15 } : g.carrot, s = cr.s, cut = p.nib ? NIB_CUT[p.bite] : 38;
    const body = carrotBodyD(cut);
    const marks = [[-7, -8, 8], [1, 6, 7], [-4, 20, 5]].filter(q => q[1] < cut - 7).map(q => `M ${q[0]} ${q[1]} h ${q[2]}`).join(' ');
    const leaves = ['M 0 -27 C -8 -42 -6 -56 0 -66 C 6 -56 8 -42 0 -27 Z', 'M -4 -27 C -18 -36 -26 -48 -24 -58 C -14 -54 -6 -42 -4 -27 Z', 'M 4 -27 C 18 -36 26 -48 24 -58 C 14 -54 6 -42 4 -27 Z'];
    const sw = L ? ` stroke="${L.c}" stroke-width="${f1(L.w * .8 / s)}" stroke-linejoin="round" stroke-linecap="round"` : '';
    const carrot = lip => `<g transform="translate(${cr.x} ${cr.y}) rotate(${cr.rot}) scale(${s})">`
      + leaves.map((d, i) => `<path d="${d}" fill="${lip ? K.leafL : (i === 0 ? K.leafL : K.leaf)}"${sw}/>`).join('')
      + `<path d="${body}" fill="${lip ? K.orgL : K.org}"${sw}/>`
      + (lip || !marks ? '' : `<path d="${marks}" stroke="${K.orgL}" stroke-width="3" stroke-linecap="round" fill="none"/>`)
      + `</g>`;
    o += (c.lip && !L) ? `<g transform="translate(0 ${c.lipDy * .7})">${carrot(true)}</g>${carrot(false)}` : carrot(false);
  }
  if (p.arm !== 'up') o += arms(p.arm);

  /* player marker: a scarf or a flower, drawn with currentColor so CSS color tints it */
  if (withMarker) {
    const m = c.mk;
    if (m.kind === 'scarf') {
      o += `<path d="${m.band}" fill="#000" opacity=".2" transform="translate(0 3.5)"/><path d="${m.tail}" fill="#000" opacity=".2" transform="translate(0 3.5)"/>`
        + `<path d="${m.tail}" fill="currentColor"${st}/>` + m.stripes.map(d => `<path d="${d}" stroke="#fff" stroke-opacity=".6" stroke-width="3.4" stroke-linecap="round" fill="none"/>`).join('')
        + `<path d="${m.band}" fill="currentColor"${st}/><path d="M 62 160 Q 100 180 138 160" stroke="#fff" stroke-opacity=".5" stroke-width="3.2" stroke-linecap="round" fill="none"/>`;
    } else {
      const pet = [];
      for (let i = 0; i < 5; i++) { const a = (-90 + i * 72) * Math.PI / 180; pet.push([f1(Math.cos(a) * 10.5), f1(Math.sin(a) * 10.5)]); }
      const fs = L ? ` stroke="${L.c}" stroke-width="2.6" stroke-linejoin="round"` : '';
      o += `<g transform="translate(${m.x} ${m.y})">`
        + `<g transform="translate(0 2.8)" fill="#000" opacity=".2">${pet.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="9"/>`).join('')}</g>`
        + pet.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="9" fill="currentColor"${fs}/>`).join('')
        + `<circle r="6.2" fill="#FFD54F"${fs}/><circle cx="-1.6" cy="-1.8" r="1.8" fill="#fff" opacity=".7"/></g>`;
    }
  }
  if (p.sp) {
    const star = (x, y, s, col) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -9 Q1.2 -1.2 9 0 Q1.2 1.2 0 9 Q-1.2 1.2 -9 0 Q-1.2 -1.2 0 -9 Z" fill="${col}"/>`;
    o += star(20, 46, 1.1, K.sun) + star(182, 64, .9, K.sun) + star(176, 150, .7, '#fff') + star(26, 150, .6, '#fff');
  }
  return p.lift ? `<g transform="translate(0 ${p.lift})">${o}</g>` : o;
}

const root = path.join(__dirname, '..');
let sym = '';
for (const pn of [...POSE_LIST, ...NIB_LIST]) {
  sym += `<symbol id="b-${pn}" viewBox="0 0 200 252">${drawBunny('b', pn, false)}</symbol>
`;
  if (!POSES[pn].carrot || POSES[pn].nib) sym += `<symbol id="b-${pn}-m" viewBox="0 0 200 252">${drawBunny('b', pn, true)}</symbol>
`;
}

fs.writeFileSync(path.join(root, 'lib', 'src', 'hoppel_svg.dart'),
  `/// UretilmisDosya: node tool/gen_sprite.js. Uzak tepedeki Hoppel (idle); kulak ve goz animasyonu icin icerigi data-ear / data-eyes isaretli.
library;

const hoppelIdleSvg = r'''${drawBunny('b', 'idle', false)}''';
`);
console.log('symbols', sym.length);

const idxPath = path.join(root, 'web', 'index.html');
const stat = fs.readFileSync(path.join(root, 'tool', 'sprite.svg.txt'), 'utf8');
let idx = fs.readFileSync(idxPath, 'utf8');
idx = idx.replace(/<!-- sprite:start -->[\s\S]*<!-- sprite:end -->/, () => '<!-- sprite:start -->\n' + stat.trimEnd() + '\n' + sym.trimEnd() + '\n<!-- sprite:end -->');
fs.writeFileSync(idxPath, idx);
console.log('index.html sprite yazildi');
