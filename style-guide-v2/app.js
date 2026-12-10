/* Hoppel style guide v2 — bunny generator, palette tools, components, screens, the living garden (GSAP).
   Sections of this file:  1 utils + motion state · 2 bunny generator · 3 garden module (createGarden) · 4 guide sections · 5 screens · 6 boot */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const gsap = window.gsap;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const f1 = n => Math.round(n * 100) / 100;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------------------------------------------------------------- 1. motion state ---------------------------------------------------------------- */
  const Motion = {
    sys: window.matchMedia('(prefers-reduced-motion: reduce)'),
    user: false,
    subs: [],
    get reduced() { return this.sys.matches || this.user; },
    on(fn) { this.subs.push(fn); },
    notify() { document.documentElement.classList.toggle('reduce-motion', this.reduced); this.subs.forEach(fn => fn(this.reduced)); }
  };
  Motion.sys.addEventListener('change', () => Motion.notify());

  /* ---------------------------------------------------------------- 2. bunny generator ----------------------------------------------------------------
     200 x 252 viewBox, front view. Four versions share poses and face logic; only the geometry/line/lip config differs.
     A  kawaii, soft brown outline          B  same proportions, no outline, darker lip under each part
     C  chunky mascot, tan outline + lip    D  chibi: round head, tiny body, floppy ears (one folded), shiny eyes            */
  const K = { ink: '#2E2433', pink: '#FFA9BA', blush: '#FF8FA6', nose: '#E9788F', mouth: '#C9455F', tongue: '#FF8FA6', org: '#FF9F1C', orgL: '#DD7A00', leaf: '#7CCB4E', leafL: '#4FA83A', sun: '#FFC93C' };
  const ARM_KAWAII = { sh: [64, 172], hold: [87, 198], nib: [85, 178], down: [50, 208], out: [34, 198], up: [22, 136], w: 8.5, pr: 9.5 };
  const GEO_A = {
    head: 'M 31 112 C 31 78 62 56 100 56 C 138 56 169 78 169 112 C 169 142 139 166 100 166 C 61 166 31 142 31 112 Z',
    torso: 'M 60 156 C 48 186 54 236 100 238 C 146 236 152 186 140 156 Z',
    ear: { cx: 79, cy: 37, rx: 16.5, ry: 33, rot: -8, px: 84, py: 72, icy: 41, irx: 8, iry: 22 },
    feet: { cy: 235.5, dx: 26, rx: 21, ry: 10.5 },
    tail: { cx: 153, cy: 224, r: 12.5 },
    face: { ex: 28, ey: 118, erx: 5.6, ery: 6.2, hi: 0, my: 127, ny: 121, bx: 46, by: 132, brx: 11, bry: 6.8, ms: 1 },
    arm: ARM_KAWAII,
    carrot: { x: 102, y: 199, rot: 28, s: .9 }
  };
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
    a: { g: GEO_A, body: '#FFF4DD', bodyLip: null, tail: '#FFFCF3', line: { c: '#6F4A3A', w: 5 }, lip: false, lipDy: 0,
      mk: { kind: 'scarf', band: 'M 50 150 Q 100 176 150 150 L 153 166 Q 100 198 47 166 Z', tail: 'M 116 184 L 142 189 L 139 224 L 113 219 Z', stripes: ['M 115 199 L 141 204', 'M 114 210 L 140 215'] } },
    b: { g: GEO_B, body: '#FFF1D4', bodyLip: '#EBCB98', tail: '#FFFAEB', line: null, lip: true, lipDy: 4.5,
      mk: { kind: 'flower', x: 68, y: 63 } },
    c: { g: {
      head: 'M 28 112 C 28 76 60 52 100 52 C 140 52 172 76 172 112 C 172 146 140 170 100 170 C 60 170 28 146 28 112 Z',
      torso: 'M 52 150 C 36 190 44 238 100 240 C 156 238 164 190 148 150 Z',
      ear: { cx: 76, cy: 39, rx: 19, ry: 30, rot: -10, px: 84, py: 70, icy: 43, irx: 9.5, iry: 19 },
      feet: { cy: 237, dx: 29, rx: 24, ry: 11.5 },
      tail: { cx: 160, cy: 218, r: 14 },
      face: { ex: 29, ey: 119, erx: 6.6, ery: 7.2, hi: 1, my: 129, ny: 122, bx: 48, by: 134, brx: 12, bry: 7.5, ms: 1.1 },
      arm: { sh: [58, 176], hold: [84, 203], nib: [83, 182], down: [42, 211], out: [28, 204], up: [20, 138], w: 10, pr: 11 },
      carrot: { x: 102, y: 205, rot: 26, s: .98 }, belly: { cx: 100, cy: 205, rx: 34, ry: 30 }
    }, body: '#FFF0D2', bodyLip: '#F3D8A3', tail: '#FFF9EA', line: { c: '#C99A64', w: 5.5 }, lip: true, lipDy: 5,
      mk: { kind: 'scarf', band: 'M 46 154 Q 100 182 154 154 L 157 172 Q 100 207 43 172 Z', tail: 'M 114 190 L 141 195 L 138 230 L 111 225 Z', stripes: ['M 113 205 L 140 210', 'M 112 216 L 139 221'] } },
    d: { g: {
      head: 'M 26 120 C 26 82 58 56 100 56 C 142 56 174 82 174 120 C 174 156 142 182 100 182 C 58 182 26 156 26 120 Z',
      torso: 'M 68 174 C 62 200 66 236 100 238 C 134 236 138 200 132 174 Z',
      noodle: {
        l: { d: 'M 60 68 C 40 50 16 64 18 98 C 19 114 26 126 24 140', w: 25, id: 'M 56 72 C 42 62 29 73 31 96 C 32 106 36 114 35 126', iw: 10, front: true },
        r: { d: 'M 126 72 C 122 38 130 10 150 13 C 168 16 165 40 160 58', w: 25, id: 'M 128 66 C 125 40 132 22 146 24', iw: 10, front: false, pivot: [126, 70] }
      },
      feet: { cy: 236.5, dx: 19, rx: 16, ry: 8.5 },
      tail: { cx: 142, cy: 226, r: 10 },
      face: { ex: 30, ey: 126, erx: 10.5, ery: 12.5, hi: 1, my: 145, ny: 138, bx: 49, by: 148, brx: 11, bry: 6.5, ms: .9 },
      arm: { sh: [72, 190], hold: [88, 213], nib: [88, 194], down: [60, 221], out: [48, 214], up: [44, 150], w: 7.5, pr: 8.5 },
      carrot: { x: 102, y: 214, rot: 26, s: .7 }
    }, body: '#FFFAEE', bodyLip: null, tail: '#FFFDF6', line: { c: '#7B5645', w: 3.6 }, lip: false, lipDy: 0,
      mk: { kind: 'flower', x: 139, y: 61 } }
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

  function buildBunnySprite() {
    let s = '';
    for (const v of ['a', 'b', 'c', 'd']) for (const pn of [...POSE_LIST, ...NIB_LIST]) {
      s += `<symbol id="b-${v}-${pn}" viewBox="0 0 200 252">${drawBunny(v, pn, false)}</symbol>`;
      if (!POSES[pn].carrot || POSES[pn].nib) s += `<symbol id="b-${v}-${pn}-m" viewBox="0 0 200 252">${drawBunny(v, pn, true)}</symbol>`;
    }
    const tmp = document.createElementNS(NS, 'svg');
    tmp.innerHTML = s;
    const defs = $('#sprite');
    [...tmp.children].forEach(n => defs.appendChild(n));
  }
  buildBunnySprite();

  function applyBunny(v) {
    document.documentElement.dataset.bunny = v;
    $$('use[data-b]').forEach(u => u.setAttribute('href', `#b-${v}-${u.dataset.pose}${'mk' in u.dataset ? '-m' : ''}`));
    $$('.bcard').forEach(c => { const on = c.dataset.v === v; c.classList.toggle('is-picked', on); const b = $('[data-pick]', c); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'In use in the mockups' : 'Use this one in the mockups'; });
    const cur = $('#cur-bunny'); if (cur) cur.textContent = v.toUpperCase();
    gardens.forEach(g => g.garden && g.garden.setBunny(v));
  }


  /* ---------------------------------------------------------------- 3. the living garden ----------------------------------------------------------------
     createGarden(svgRoot, { bees, mood, pan, hoppel, bunny, reduced, seed })
       -> { start, stop, freeze, setMood, setPan, setHoppel, setBunny, hoppelPos, gust, setReduced, destroy }
     A panorama: the camera pans slowly to the right, so layers scroll LEFT at different speeds (parallax). Hills are periodic tiles, trees / flowers / tufts are
     "ring" items: when one leaves on the left it respawns on the right with a new colour or variant. Everything is drawn in a 1920x1080 user space and only
     transform / opacity are animated (GSAP tweens + one ticker callback that moves layers and bees). Leaves, sparkles, pollen and swooshes are small pools.   */
  const GC = { skyTop: '#79CFF5', skyMid: '#BDE9F8', skyLow: '#FFF0C8', sun: '#FFC93C', sunLip: '#F5A800', sunRay: '#FFD763', cream: '#FFF6E0', butter: '#FFE9A8', butterLip: '#EBC96B',
    grass: '#7CCB4E', grassLip: '#5BA938', grassDeep: '#4FA83A', grassDeepLip: '#38852B', hillFar: '#B6E38A', hillFarHi: '#CBEDA4', ink: '#3A2E4A', bark: '#B97B3D', barkLip: '#94592A',
    canopy: '#5DBB3E', canopyHi: '#7CCB4E', canopyLip: '#3F9231', coral: '#FF7164', orange: '#FF9F1C', white: '#FFFFFF', pink: '#FF9FB0',
    laneFill: '#A9DF7B', laneHi: '#C8EEA0', laneLip: '#86C85A', laneSpeck: '#7FC251' };
  const PETALS = { coral: ['#FF7164', '#D9483B'], orange: ['#FF9F1C', '#DD7A00'], sun: ['#FFC93C', '#DB9A00'], sky: ['#7FD3F7', '#4DB4E4'], white: ['#FFFFFF', '#E9D8B0'] };
  const FLOWER_KINDS = Object.keys(PETALS);
  const TREE_SKINS = [{ c: GC.canopy, hi: GC.canopyHi, lip: GC.canopyLip }, { c: '#49B05E', hi: '#76CF7E', lip: '#2F8A45' }, { c: '#9BCB3C', hi: '#BEE06A', lip: '#6F9C26' }, { c: '#FF9FB0', hi: '#FFC4CF', lip: '#E77C90' }];
  const TREE_SHAPES = [[[0, 0, 112], [-92, 36, 78], [92, 40, 80], [-40, -58, 70], [46, -52, 66]], [[0, -20, 92], [-60, 40, 70], [62, 44, 72], [0, -96, 64]], [[-70, 10, 86], [70, 16, 90], [0, -10, 104], [0, 56, 60]]];
  /* pan = px/s of the nearest layer at 1920 px width (the layers behind move at their own fraction of it) */
  const MOODS = {
    menu:    { bees: 4, spark: 9,  shaft: .85, glow: 1,    sun: 1,    sx: 1655, sy: 172, pan: 14, hoppel: 1 },
    game:    { bees: 3, spark: 6,  shaft: .6,  glow: .9,   sun: .42,  sx: 770,  sy: 8,  pan: 10, hoppel: 0 },
    versus:  { bees: 2, spark: 5,  shaft: .5,  glow: .9,   sun: .42,  sx: 770,  sy: 8,  pan: 10, hoppel: 0 },
    results: { bees: 4, spark: 16, shaft: 1,   glow: 1.25, sun: 1.15, sx: 1655, sy: 172, pan: 6,  hoppel: 0 }
  };
  /* light shafts: [angle from straight down °, half width °, length, peak opacity]; the fan opens down-left, down and down-right, soft and faint */
  const SHAFT_FAN = [[-36, 5, 1800, .20], [-18, 4, 1700, .24], [0, 5.5, 1900, .28], [18, 4, 1700, .24], [36, 6, 1800, .20]];
  /* fan rotation (deg): the direction from the sun to (cx, cy), the horizontal centre of the view low down over the lawn (80 % of its height), clamped to 50°..130° below the horizon; 0 = straight down, + = to the left */
  const shaftAim = (sx, sy, cx, cy) => Math.min(130, Math.max(50, Math.atan2(cy - sy, cx - sx) * 180 / Math.PI)) - 90;
  const SUN_R = 182;
  const mod = (a, n) => ((a % n) + n) % n;
  const hillFn = (P, base, amps) => x => { let y = base; for (let k = 0; k < amps.length; k++) y += amps[k][0] * Math.sin(2 * Math.PI * (k + 1) * x / P + amps[k][1]); return y; };
  const smoothD = (pts, cmd) => { let d = `${cmd || 'M'} ${f1(pts[0][0])} ${f1(pts[0][1])}`; for (let i = 1; i < pts.length - 1; i++) d += ` Q ${f1(pts[i][0])} ${f1(pts[i][1])} ${f1((pts[i][0] + pts[i + 1][0]) / 2)} ${f1((pts[i][1] + pts[i + 1][1]) / 2)}`; const l = pts[pts.length - 1]; return d + ` L ${f1(l[0])} ${f1(l[1])}`; };
  const edge = (fn, P, off) => { const pts = []; for (let x = 0; x <= 2 * P + .01; x += 48) pts.push([x, fn(x) + off]); return pts; };
  const fillD = (fn, P) => smoothD(edge(fn, P, 0)) + ' V 1300 H 0 Z';
  const bandD = (fn, P, off) => smoothD(edge(fn, P, 0)) + ' ' + smoothD(edge(fn, P, off).reverse(), 'L') + ' Z';
  const HILLS = (() => { const mk = (P, f, base, amps, fill, hi) => ({ P, f, fn: hillFn(P, base, amps), fill, hi }); return {
    far: mk(2400, .12, 722, [[26, .4], [14, 2.1], [7, 4.0]], GC.hillFar, GC.hillFarHi),
    mid: mk(2100, .4, 806, [[22, 1.2], [11, .3], [6, 2.2]], GC.grass, '#9ADB6C'),
    near: mk(2000, .7, 872, [[10, .9], [6, 2.6]], '#64B83E', GC.grass),
    lane: mk(1920, 1, 905, [[5, .5], [3, 1.9]]) }; })();
  const HOPPEL_S = .3;
  let gardenCount = 0;

  function createGarden(svg, opts = {}) {
    const W = 1920, H = 1080;
    const uid = 'gd' + (++gardenCount);
    let mood = MOODS[opts.mood] ? opts.mood : 'menu';
    const beesOpt = opts.bees, FG = opts.fg !== false, MEAD = opts.meadow || null, MAXL = 2;
    let userPan = typeof opts.pan === 'number' ? opts.pan : null;
    let hoppelOpt = typeof opts.hoppel === 'boolean' ? opts.hoppel : null;
    let bunnyV = opts.bunny || document.documentElement.dataset.bunny || 'b';
    const isReduced = () => (typeof opts.reduced === 'function' ? opts.reduced() : !!opts.reduced);
    const sr0 = mulberry(opts.seed || 11);
    const sr = (a, b) => a + sr0() * (b - a);
    let ctx = null, running = false, frozen = false, gustCall = null, last = 0, cam = sr(0, 2400);
    const wind = { x: 0 }, pan = { speed: 0 };

    const make = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
    const root = make('g', { 'data-garden-root': uid }, svg);
    const defs = make('defs', {}, root);
    const grad = (id, type, a, stops) => { const gr = make(type, Object.assign({ id: uid + id }, a), defs); stops.forEach(s => make('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] === undefined ? 1 : s[2] }, gr)); return gr; };
    grad('-sky', 'linearGradient', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, GC.skyTop], [.55, GC.skyMid], [.78, GC.skyLow], [1, GC.skyLow]]);
    grad('-glow', 'radialGradient', { cx: .5, cy: .5, r: .5 }, [[0, '#FFE27A', .85], [.5, '#FFE27A', .3], [1, '#FFE27A', 0]]);
    grad('-veil', 'radialGradient', { gradientUnits: 'userSpaceOnUse', cx: 0, cy: 0, r: 1, gradientTransform: 'translate(960 900) scale(940 250)' }, [[0, GC.grass, .8], [.55, GC.grass, .5], [1, GC.grass, 0]]);

    /* ---- sky, sun, shafts, clouds (the sky never scrolls; clouds drift on their own) ---- */
    make('rect', { width: W, height: H, fill: `url(#${uid}-sky)` }, root);
    const sunPos = make('g', {}, root);
    const sunScale = make('g', {}, sunPos);
    make('circle', { r: SUN_R, fill: 'none', class: 'sun-ext' }, sunScale);
    const glow = make('circle', { r: 390, fill: `url(#${uid}-glow)` }, sunScale);
    const rays = make('g', {}, sunScale);
    for (let i = 0; i < 12; i++) make('path', { d: 'M -17 -124 L 0 -176 L 17 -124 Z', fill: GC.sunRay, stroke: GC.sunRay, 'stroke-width': 12, 'stroke-linejoin': 'round', transform: `rotate(${i * 30})`, opacity: .9 }, rays);
    make('circle', { r: 86, cy: 6, fill: GC.sunLip }, sunScale);
    make('circle', { r: 86, fill: GC.sun }, sunScale);
    make('ellipse', { cx: -44, cy: 14, rx: 12, ry: 7.5, fill: GC.coral, opacity: .5 }, sunScale);
    make('ellipse', { cx: 44, cy: 14, rx: 12, ry: 7.5, fill: GC.coral, opacity: .5 }, sunScale);
    make('circle', { cx: -26, cy: -6, r: 6, fill: GC.ink }, sunScale); make('circle', { cx: 26, cy: -6, r: 6, fill: GC.ink }, sunScale);
    make('path', { d: 'M -13 14 Q 0 30 13 14', fill: 'none', stroke: GC.ink, 'stroke-width': 4.6, 'stroke-linecap': 'round' }, sunScale);

    /* shafts are drawn as a fan pointing straight down (90°); shaftsAim turns the fan from the sun's current spot towards the middle of the view (see shaftAim) */
    const shaftsPos = make('g', {}, root);
    const shaftsAim = make('g', {}, shaftsPos);
    const shaftsG = make('g', {}, shaftsAim);
    const shafts = SHAFT_FAN.map((s, i) => {
      const a = (90 + s[0]) * Math.PI / 180, w = s[1] * Math.PI / 180, L = s[2];
      const p1 = [Math.cos(a - w) * L, Math.sin(a - w) * L], p2 = [Math.cos(a + w) * L, Math.sin(a + w) * L];
      const gid = uid + '-sh' + i;
      const gr = make('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: Math.cos(a) * L, y2: Math.sin(a) * L }, defs);
      make('stop', { offset: 0, 'stop-color': '#FFF6C2', 'stop-opacity': s[3] }, gr); make('stop', { offset: 1, 'stop-color': '#FFF6C2', 'stop-opacity': 0 }, gr);
      return make('path', { d: `M 0 0 L ${f1(p1[0])} ${f1(p1[1])} L ${f1(p2[0])} ${f1(p2[1])} Z`, fill: `url(#${gid})` }, shaftsG);
    });

    const cloudsG = make('g', {}, root);
    const clouds = [[120, 1.15, -80], [230, .8, 600], [70, .9, 1150], [300, .62, 1680]].map(c => {
      const g = make('g', {}, cloudsG), inner = make('g', {}, g), k = c[1];
      inner.innerHTML = `<g transform="translate(0 ${c[0]}) scale(${k})"><g fill="#DDF0FA" transform="translate(0 5)"><circle cx="52" cy="58" r="30"/><circle cx="98" cy="44" r="42"/><circle cx="148" cy="58" r="30"/><rect x="52" y="56" width="96" height="34" rx="12"/></g>`
        + `<g fill="#fff"><circle cx="52" cy="58" r="30"/><circle cx="98" cy="44" r="42"/><circle cx="148" cy="58" r="30"/><rect x="52" y="56" width="96" height="30" rx="12"/></g></g>`;
      return { g, x: c[2], v: rand(5, 8) };
    });

    /* ---- parallax layers (periodic hill tiles) and ring items ---- */
    const layers = [];
    const hillLayer = (key, extra) => {
      const Hh = HILLS[key], g = make('g', {}, root), d = fillD(Hh.fn, Hh.P);
      make('path', { d, fill: Hh.hi, transform: 'translate(0 -9)' }, g); make('path', { d, fill: Hh.fill }, g);
      if (extra) extra(g, Hh);
      layers.push({ g, f: Hh.f, P: Hh.P }); return g;
    };
    const items = [];
    const ring = o => { items.push(o); return o; };

    /* far hill + Hoppel, who lives far away on it */
    hillLayer('far');
    const hoppelG = make('g', {}, root);
    const hopSc = make('g', { transform: `translate(${f1(-100 * HOPPEL_S)} ${f1(-246 * HOPPEL_S)}) scale(${HOPPEL_S})` });
    const hopRoot = make('g', {}, hoppelG);
    hopRoot.appendChild(hopSc);
    const hop = { hb: make('g', {}, hopSc), ears: {}, eyes: null, on: false };
    const drawHoppel = () => { hop.hb.innerHTML = drawBunny(bunnyV, 'idle', false); hop.ears = { l: $('[data-ear="l"]', hop.hb), r: $('[data-ear="r"]', hop.hb) }; hop.eyes = $('[data-eyes]', hop.hb); };
    drawHoppel();
    const hoppelItem = ring({ g: hopRoot, f: HILLS.far.f, wx: cam * HILLS.far.f + (opts.hoppelX || 1150), RL: 1900, M: 140, y: it => HILLS.far.fn(it.wx) + 5 });

    /* mid hill + trees */
    hillLayer('mid');
    const treesG = make('g', {}, root);
    function buildTree(t) {
      if (t.can) gsap.killTweensOf(t.can);
      t.g.innerHTML = '';
      const sk = Math.random() < .16 ? TREE_SKINS[3] : TREE_SKINS[Math.floor(Math.random() * 3)], sh = TREE_SHAPES[Math.floor(Math.random() * TREE_SHAPES.length)], s = rand(.7, .96);
      t.s = s; t.canY = f1(-262 * s); t.pv = `0 ${f1(-170 * s)}`;
      make('rect', { x: -15 * s, y: -190 * s, width: 30 * s, height: 200 * s, rx: 15 * s, fill: GC.bark }, t.g);
      make('rect', { x: 2 * s, y: -170 * s, width: 13 * s, height: 180 * s, rx: 6.5 * s, fill: GC.barkLip, opacity: .7 }, t.g);
      const can = make('g', {}, t.g), cy = -262 * s;
      sh.forEach(b => make('circle', { cx: b[0] * s, cy: cy + b[1] * s + 10, r: b[2] * s, fill: sk.lip }, can));
      sh.forEach(b => make('circle', { cx: b[0] * s, cy: cy + b[1] * s, r: b[2] * s, fill: sk.c }, can));
      [[-44, -40, 26], [34, 8, 20], [-70, 40, 16], [60, -44, 14]].forEach(b => make('circle', { cx: b[0] * s, cy: cy + b[1] * s, r: b[2] * s, fill: sk.hi, opacity: .8 }, can));
      t.can = can;
    }
    const trees = [0, 1, 2].map(i => {
      const t = ring({ g: make('g', {}, treesG), f: HILLS.mid.f, wx: cam * HILLS.mid.f + 240 + i * 970 + sr(-110, 110), RL: 2900, M: 280, can: null, y: it => HILLS.mid.fn(it.wx) + 8, onWrap: it => buildTree(it) });
      buildTree(t); return t;
    });

    /* near hill: grass tufts (no flowers here: this is the bunny lane) */
    hillLayer('near');
    const tuftPath = h => `M -8 0 Q -9 ${-h * .5} -14 ${-h} Q -2 ${-h * .55} 1 0 Z M -5 0 Q -3 ${-h * .7} 0 ${-h * 1.28} Q 3 ${-h * .7} 6 0 Z M -1 0 Q 2 ${-h * .55} 15 ${-h * .95} Q 9 ${-h * .4} 9 0 Z`;
    const tufts = [];
    const makeTufts = (parent, n, f, RL, yFn, fill, h0, h1, band) => { for (let i = 0; i < n; i++) {
      const g = make('g', {}, parent), p = make('path', { d: tuftPath(rand(h0, h1)), fill }, g); p._k = .6 + sr(0, .8);
      tufts.push(ring({ g, p, f, wx: cam * f + i * RL / n + sr(-30, 30) - 40, RL, M: 70, y: yFn, by: band ? sr(band[0], band[1]) : 0, onWrap: it => { it.p.setAttribute('d', tuftPath(rand(h0, h1))); if (band) it.by = rand(band[0], band[1]); } })); } };
    const tuftsBack = make('g', {}, root);
    makeTufts(tuftsBack, 12, HILLS.near.f, 2300, it => HILLS.near.fn(it.wx) + 4, GC.grassLip, 24, 40);

    /* flowers with faces. NEVER in the bunny lane (answer cards to just below the track, y 745-950 in the game layouts): they grow in the foreground strip under the track (heads centred y >= 1040, cropped by the bottom edge) and, when the screen has a free meadow band (opts.meadow = [y0, y1]), in that band */
    const flowersG = make('g', {}, root);
    function buildFlower(f) {
      gsap.killTweensOf([f.head, f.grin, f.smile, f.eyes].filter(Boolean));
      f.idle.innerHTML = '';
      f.kind = FLOWER_KINDS[Math.floor(Math.random() * FLOWER_KINDS.length)];
      const [pc, pl] = PETALS[f.kind];
      if (f.mode === 'fg') { f.r = rand(28, 40); f.lk = .62; const ch = Math.max(rand(1022, 1062), 1000 + .62 * f.r); f.by = ch + rand(47, 60); f.h = f.by - ch; }
      else { f.lk = .98; f.r = rand(24, 32); f.h = rand(70, 112); let lo = MEAD[0] + f.h + 1.06 * f.r; if (lo > MEAD[1] - 4) { f.h = Math.max(40, MEAD[1] - 4 - MEAD[0] - 1.06 * f.r); lo = MEAD[0] + f.h + 1.06 * f.r; } f.by = rand(lo, MEAD[1]); }
      const r = f.r, s = r * .55 / 27, lean = rand(-16, 16), hx = rand(-5, 5), hy = -f.h;
      f.s = s; f.hx = hx; f.hy = hy;
      make('path', { d: `M 0 6 Q ${f1(lean)} ${f1(-f.h * .5)} ${f1(hx)} ${f1(hy + r * .4)}`, fill: 'none', stroke: GC.grassDeepLip, 'stroke-width': 8, 'stroke-linecap': 'round' }, f.idle);
      const qx = t => 2 * (1 - t) * t * lean + t * t * hx, qy = t => (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * (-f.h * .5) + t * t * (hy + r * .4);
      const lf = (t, side) => { make('path', { d: `M ${f1(qx(t))} ${f1(qy(t))} q ${side * 30} -22 ${side * 46} -5 q ${-side * 16} 19 ${-side * 46} 5 Z`, fill: GC.grass, stroke: GC.grassDeepLip, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, f.idle); };
      if (f.mode === 'fg') { lf(.78, 1); lf(.6, -1); } else { lf(.3, 1); lf(.52, -1); }
      const head = make('g', {}, f.idle);
      const np = r >= 29 ? 7 : 6, orb = r * .6, pr = r * .46, pet = [];
      for (let i = 0; i < np; i++) { const a = (i / np) * Math.PI * 2 - Math.PI / 2; pet.push([hx + Math.cos(a) * orb, hy + Math.sin(a) * orb]); }
      pet.forEach(p => make('circle', { cx: f1(p[0]), cy: f1(p[1] + r * .09), r: f1(pr), fill: pl }, head));
      pet.forEach(p => make('circle', { cx: f1(p[0]), cy: f1(p[1]), r: f1(pr), fill: pc }, head));
      const dc = f.kind === 'sun' ? GC.orange : GC.butter, dl = f.kind === 'sun' ? '#DD7A00' : GC.butterLip;
      make('circle', { cx: hx, cy: hy + r * .05, r: r * .55, fill: dl }, head);
      make('circle', { cx: hx, cy: hy, r: r * .55, fill: dc }, head);
      [-1, 1].forEach(sd => make('ellipse', { cx: f1(hx + sd * 17 * s), cy: f1(hy + 6.5 * s), rx: f1(5.6 * s), ry: f1(3.4 * s), fill: GC.pink, opacity: .8 }, head));
      const eyes = make('g', {}, head);
      [-1, 1].forEach(sd => make('ellipse', { cx: f1(hx + sd * 9.5 * s), cy: f1(hy - 2 * s), rx: f1(3.4 * s), ry: f1(3.9 * s), fill: GC.ink }, eyes));
      const smile = make('path', { d: `M ${f1(hx - 5.5 * s)} ${f1(hy + 5 * s)} Q ${f1(hx)} ${f1(hy + 11 * s)} ${f1(hx + 5.5 * s)} ${f1(hy + 5 * s)}`, fill: 'none', stroke: GC.ink, 'stroke-width': f1(2.4 * s + .6), 'stroke-linecap': 'round' }, head);
      const grin = make('g', { opacity: 0 }, head);
      make('path', { d: `M ${f1(hx - 7 * s)} ${f1(hy + 4 * s)} Q ${f1(hx)} ${f1(hy + 17 * s)} ${f1(hx + 7 * s)} ${f1(hy + 4 * s)} Z`, fill: '#C9455F', stroke: GC.ink, 'stroke-width': f1(1.8 * s + .4), 'stroke-linejoin': 'round' }, grin);
      make('ellipse', { cx: f1(hx), cy: f1(hy + 11 * s), rx: f1(3.4 * s), ry: f1(2 * s), fill: '#FF8FA6' }, grin);
      Object.assign(f, { head, eyes, smile, grin, oHead: `${f1(hx)} ${f1(hy)}`, oGrin: `${f1(hx)} ${f1(hy + 8 * s)}`, oEyes: `${f1(hx)} ${f1(hy - 2 * s)}`, taken: null });
      f.g._k = .5 + f.h / 150;
    }
    const flowers = [];
    const spawnFlowers = (parent, n, mode, f, RL, x0, step) => { for (let i = 0; i < n; i++) {
      const rt = make('g', {}, parent), g = make('g', {}, rt), idle = make('g', {}, g);
      const fl = ring({ g: rt, sway: g, idle, mode, f, wx: cam * f + x0 + i * step + sr(-60, 60), RL, M: 160, taken: null, last: null, by: 900, y: it => it.by, onWrap: it => buildFlower(it) });
      buildFlower(fl); flowers.push(fl); } };
    const meadowG = make('g', {}, root), fgG = make('g', {}, root);
    const meadowStuff = [];

    /* soft cream/green veil keeps the centre and the bottom band calm, then the lane (a clean lawn strip) sits in front of every flower */
    make('rect', { x: 0, y: 690, width: W, height: 390, fill: `url(#${uid}-veil)` }, root);
    const laneG = make('g', {}, root);
    {
      const L = HILLS.lane, g = make('g', {}, laneG);
      make('path', { d: fillD(L.fn, L.P), fill: GC.grassDeep }, g);
      make('path', { d: bandD(L.fn, L.P, 104), fill: GC.laneLip }, g);
      make('path', { d: bandD(L.fn, L.P, 96), fill: GC.laneFill }, g);
      make('path', { d: bandD(L.fn, L.P, 12), fill: GC.laneHi, opacity: .85 }, g);
      for (let i = 0; i < 24; i++) { const x = sr(0, 2 * L.P); make('ellipse', { cx: f1(x), cy: f1(L.fn(x) + sr(34, 84)), rx: f1(sr(8, 15)), ry: 3, fill: GC.laneSpeck, opacity: .45 }, g); }
      layers.push({ g, f: L.f, P: L.P });
    }
    root.appendChild(meadowG); root.appendChild(fgG);
    if (MEAD) {
      spawnFlowers(meadowG, 7, 'meadow', 1, 2700, -60, 390);
      makeTufts(meadowG, 14, 1, 2700, it => it.by, GC.grassLip, 18, 34, [MEAD[0] + 30, MEAD[1] + 6]);
      for (let i = 0; i < 3; i++) {
        const g = make('g', {}, meadowG);
        make('ellipse', { cx: 0, cy: -4, rx: 30, ry: 19, fill: '#B5AD98' }, g); make('ellipse', { cx: 0, cy: -10, rx: 30, ry: 19, fill: '#D9D2C0' }, g); make('ellipse', { cx: -9, cy: -17, rx: 11, ry: 5, fill: '#F2EEE2', opacity: .8 }, g);
        ring({ g, f: 1, wx: cam + 200 + i * 900 + sr(-80, 80), RL: 2700, M: 80, by: rand(MEAD[0] + 60, MEAD[1]), y: it => it.by, onWrap: it => { it.by = rand(MEAD[0] + 60, MEAD[1]); } });
      }
      for (let i = 0; i < 3; i++) {
        const g = make('g', {}, meadowG), cap = i % 2 ? GC.coral : GC.orange;
        make('rect', { x: -8, y: -28, width: 16, height: 30, rx: 7, fill: '#E8D3A0' }, g); make('rect', { x: -8, y: -28, width: 16, height: 30, rx: 7, fill: GC.cream }, g).setAttribute('transform', 'translate(-1.5 -1)');
        make('path', { d: 'M -30 -26 Q 0 -72 30 -26 Q 0 -16 -30 -26 Z', fill: i % 2 ? '#D9483B' : '#DD7A00', transform: 'translate(0 4)' }, g); make('path', { d: 'M -30 -26 Q 0 -72 30 -26 Q 0 -16 -30 -26 Z', fill: cap }, g);
        [[-11, -42, 4.6], [9, -48, 4], [14, -34, 3.2]].forEach(q => make('circle', { cx: q[0], cy: q[1], r: q[2], fill: '#fff' }, g));
        ring({ g, f: 1, wx: cam + 560 + i * 880 + sr(-80, 80), RL: 2640, M: 80, by: rand(MEAD[0] + 70, MEAD[1]), y: it => it.by, onWrap: it => { it.by = rand(MEAD[0] + 70, MEAD[1]); } });
      }
    }
    if (FG) spawnFlowers(fgG, 6, 'fg', 1.25, 2700, -80, 450);
    const tuftsFront = make('g', {}, root);
    makeTufts(tuftsFront, 12, 1.4, 2300, () => 1078, GC.grass, 16, 26);

    /* ---- front pools: pollen, bees, leaves, sparkles, swooshes ---- */
    const frontG = make('g', {}, root);
    const leavesG = make('g', {}, frontG), pollenG = make('g', {}, frontG), beeG = make('g', {}, frontG), sparkG = make('g', {}, frontG), swooshG = make('g', {}, frontG);
    const pollen = Array.from({ length: 16 }, () => make('circle', { r: 3.6, fill: '#FFD54A', opacity: 0 }, pollenG));
    let pollenI = 0;
    const leaves = Array.from({ length: 8 }, (_, i) => {
      const g = make('g', { opacity: 0 }, leavesG);
      const col = [GC.grass, GC.canopy, GC.canopyHi, GC.orange, GC.sun][i % 5];
      make('path', { d: 'M0 0 C 7 -10 22 -10 29 0 C 22 10 7 10 0 0 Z', fill: col }, g);
      make('path', { d: 'M3 0 L 24 0', stroke: 'rgb(0 0 0 / .22)', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, g);
      return { g, busy: false };
    });
    const swooshes = Array.from({ length: 3 }, () => make('path', { d: 'M0 0 C 70 -16 140 16 210 0 S 340 -14 400 0 M 90 24 C 150 12 200 34 260 22', fill: 'none', stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0 }, swooshG));
    const sparks = Array.from({ length: 16 }, (_, i) => {
      const p = make('g', {}, sparkG), s = make('path', { d: 'M0 -11 Q1.4 -1.4 11 0 Q1.4 1.4 0 11 Q-1.4 1.4 -11 0 Q-1.4 -1.4 0 -11 Z', fill: i % 3 === 0 ? '#fff' : GC.sun, opacity: 0 }, p);
      return { p, s, i };
    });
    const bees = Array.from({ length: 5 }, () => {
      const g = make('g', { opacity: 1 }, beeG), flip = make('g', {}, g), tilt = make('g', {}, flip);
      const wA = make('g', {}, tilt), wB = make('g', {}, tilt);
      make('ellipse', { cx: -9, cy: -23, rx: 7.5, ry: 12, transform: 'rotate(-22 -9 -23)', fill: '#fff', 'fill-opacity': .88, stroke: '#CDEBF8', 'stroke-width': 1.5 }, wA);
      make('ellipse', { cx: 3, cy: -24, rx: 7, ry: 11, transform: 'rotate(16 3 -24)', fill: '#fff', 'fill-opacity': .88, stroke: '#CDEBF8', 'stroke-width': 1.5 }, wB);
      make('ellipse', { cx: 0, cy: 3, rx: 20, ry: 16, fill: '#DB9A00' }, tilt);
      make('ellipse', { cx: 0, cy: 0, rx: 20, ry: 16, fill: GC.sun }, tilt);
      make('path', { d: 'M -10 -14.4 Q -12.5 0 -10 14.4', fill: 'none', stroke: GC.ink, 'stroke-width': 5.2 }, tilt);
      make('path', { d: 'M -1 -15.6 Q -3.2 0 -1 15.6', fill: 'none', stroke: GC.ink, 'stroke-width': 5.2 }, tilt);
      make('path', { d: 'M -19 -3 L -28 0 L -19 3 Z', fill: GC.ink, stroke: GC.ink, 'stroke-width': 2, 'stroke-linejoin': 'round' }, tilt);
      make('path', { d: 'M 12 -14 Q 14 -22 21 -24', fill: 'none', stroke: GC.ink, 'stroke-width': 2, 'stroke-linecap': 'round' }, tilt);
      make('circle', { cx: 21.5, cy: -24, r: 2.4, fill: GC.ink }, tilt);
      make('ellipse', { cx: 6, cy: 5, rx: 3.6, ry: 2.4, fill: GC.pink, opacity: .85 }, tilt); make('ellipse', { cx: 18.5, cy: 5, rx: 3, ry: 2.2, fill: GC.pink, opacity: .85 }, tilt);
      make('circle', { cx: 8, cy: -2.5, r: 2.2, fill: GC.ink }, tilt); make('circle', { cx: 16, cy: -2.5, r: 2.2, fill: GC.ink }, tilt);
      make('path', { d: 'M 9.6 3 Q 12 6.4 14.4 3', fill: 'none', stroke: GC.ink, 'stroke-width': 1.6, 'stroke-linecap': 'round' }, tilt);
      const specks = [[-8, 18, 3.4], [2, 19, 3.1], [-15, 14, 2.8]].map(q => make('circle', { cx: q[0], cy: q[1], r: q[2], fill: GC.orange, opacity: 0 }, tilt));
      return { g, flip, tilt, wA, wB, specks, x: -300, y: 300, bob: 3, ph: Math.random() * 6.28, tiltDeg: 0, active: false, state: 'off', loaded: false, visits: 0, flower: null, last: null, side: 1, call: null, spark: null, back: null };
    });

    /* ---- helpers ---- */
    const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return { x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x, y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y }; };
    const nBees = () => clamp(beesOpt == null ? MOODS[mood].bees : beesOpt, 0, bees.length);
    const nSpark = () => MOODS[mood].spark;
    const hoppelOn = () => (hoppelOpt !== null ? hoppelOpt : !!MOODS[mood].hoppel);
    const panTarget = () => (userPan !== null ? userPan : MOODS[mood].pan);
    function run(fn) { if (!ctx) return; let ran = false; const r = ctx.add(() => { ran = true; return fn(); }); if (!ran && typeof r === 'function') r(); }
    const landing = (f, side) => ({ x: f.sx + f.hx + side * f.r * .5, y: f.by + f.hy - f.r * f.lk });

    /* ---- the camera: layers + ring items ---- */
    function layout() {
      for (const L of layers) L.g.setAttribute('transform', `translate(${f1(-mod(cam * L.f, L.P))} 0)`);
      for (const it of items) {
        let sx = it.wx - cam * it.f, n = 0;
        while (sx < -it.M && n++ < 8) { it.wx += it.RL + rand(-30, 30); if (it.onWrap) it.onWrap(it); sx = it.wx - cam * it.f; }
        it.sx = sx; it.cy = typeof it.y === 'function' ? it.y(it) : it.y;
        it.g.setAttribute('transform', `translate(${f1(sx)} ${f1(it.cy)})`);
      }
      for (const c of clouds) c.g.setAttribute('transform', `translate(${f1(c.x)} 0)`);
    }
    const tick = () => {
      const t = gsap.ticker.time, dt = clamp(t - last, 0, .1); last = t;
      cam += pan.speed * dt;
      for (const c of clouds) { c.x += (c.v - pan.speed * .1) * dt; if (c.x > W + 40) c.x = -440; }
      layout();
      for (const b of bees) {
        if (!b.active) continue;
        if (b.flower) {
          if (b.flower.sx < 110) run(() => leaveFlower(b));
          else { const p = landing(b.flower, b.side); b.x = p.x + Math.sin(t * 9 + b.ph) * 1.6; b.y = p.y; }
        }
        const wx = wind.x * (b.flower ? .12 : 1);
        b.g.setAttribute('transform', `translate(${f1(b.x + wx)} ${f1(b.y + Math.sin(t * 2.6 + b.ph) * b.bob)}) scale(1.3)`);
        b.tilt.setAttribute('transform', `rotate(${f1(b.tiltDeg)})`);
      }
    };

    /* ---- Hoppel in the far distance: nibbles his carrot, ears twitch, blinks ---- */
    function applyHoppel() {
      const on = hoppelOn(); hop.on = on;
      hoppelG.setAttribute('display', on ? 'inline' : 'none');
    }
    function nibble() { run(() => { gsap.timeline({ onComplete: () => gsap.delayedCall(rand(1.4, 2.8), () => run(nibble)) }).to(hop.hb, { scaleY: .95, scaleX: 1.025, duration: .09, ease: 'sine.inOut', yoyo: true, repeat: 7, svgOrigin: '100 246' }); }); }
    function twitch() { run(() => {
      const left = Math.random() < .5, ear = left ? hop.ears.l : hop.ears.r;
      if (ear) gsap.timeline({ onComplete: () => gsap.delayedCall(rand(1.2, 3.5), () => run(twitch)) }).to(ear, { rotation: left ? -10 : 10, duration: .07, yoyo: true, repeat: 3, ease: 'sine.inOut', svgOrigin: ear.dataset.pv });
      else gsap.delayedCall(2, () => run(twitch));
    }); }
    function hoppelBlink() { run(() => { if (hop.eyes) gsap.timeline({ onComplete: () => gsap.delayedCall(rand(2.5, 5.5), () => run(hoppelBlink)) }).to(hop.eyes, { scaleY: .1, duration: .07, ease: 'power1.in', svgOrigin: '100 119' }).to(hop.eyes, { scaleY: 1, duration: .1, ease: 'power1.out' }); else gsap.delayedCall(3, () => run(hoppelBlink)); }); }

    /* ---- flowers: blink, react to a visiting bee ---- */
    const blink = f => gsap.timeline().to(f.eyes, { scaleY: .1, duration: .07, ease: 'power1.in', svgOrigin: f.oEyes }).to(f.eyes, { scaleY: 1, duration: .1, ease: 'power1.out' });
    const schedBlink = f => gsap.delayedCall(rand(2, 6), () => run(() => { blink(f); schedBlink(f); }));
    function react(f, on, side, instant) {
      const T = instant ? gsap.set : gsap.to;
      T(f.head, { rotation: on ? side * 9 : 0, duration: on ? .5 : .6, ease: on ? 'back.out(2.2)' : 'sine.inOut', svgOrigin: f.oHead });
      T(f.grin, { opacity: on ? 1 : 0, scale: on ? 1 : .6, duration: .25, ease: 'back.out(2)', svgOrigin: f.oGrin });
      T(f.smile, { opacity: on ? 0 : 1, duration: .2 });
    }

    /* ---- bees: visit flowers that are on screen, travel with the world while landed ---- */
    function pollenBurst(x, y, n) {
      for (let i = 0; i < n; i++) {
        const d = pollen[pollenI++ % pollen.length];
        gsap.killTweensOf(d); gsap.set(d, { x, y, opacity: 1, scale: 1 });
        gsap.to(d, { x: x + rand(-34, 34), y: y + rand(-44, -8), opacity: 0, scale: .35, duration: rand(.7, 1.1), ease: 'power2.out' });
      }
    }
    /* A bee is always in one of three states: flying, landed on a flower, or off screen (in the hive). Flights are one smooth cubic curve with sine in-out easing,
       so take-off and landing are soft and there are no corners or speed jumps. At most MAXL bees are landed; a flower never takes two bees. */
    const HIVE = { x: -280, y: 150 };
    const taken = () => flowers.filter(f => f.taken).length;
    const present = () => bees.filter(b => b.state !== 'off').length;
    const enabled = b => bees.indexOf(b) < nBees();
    function freeFlower(b) {
      if (taken() >= MAXL) return null;
      const free = flowers.filter(f => !f.taken && f !== b.last && f.sx > 200 && f.sx < W - 200);
      return free.length ? free[Math.floor(Math.random() * free.length)] : null;
    }
    function flyPath(b, target, done, o) {
      o = o || {};
      const tf = typeof target === 'function' ? target : () => target;
      const s0 = { x: b.x, y: b.y }, t0 = tf(), dx = t0.x - s0.x, dist = Math.hypot(dx, t0.y - s0.y);
      const amp = clamp(dist * .2, 36, 120) * rand(.7, 1.05), up = Math.random() < .75 ? -1 : 1;
      const a1 = o.land ? up * amp * .8 : up * amp, a2 = o.land ? -amp * .7 : (Math.random() < .4 ? -up * amp * .75 : up * amp * .6);
      const k1 = rand(.28, .38), k2 = rand(.62, .72);
      const dur = clamp(dist / (o.speed || rand(110, 170)), 1.8, 10), dir = dx >= 0 ? 1 : -1;
      gsap.to(b.flip, { scaleX: dir, duration: .4, ease: 'sine.inOut' });
      const oo = { t: 0 };
      gsap.to(oo, { t: 1, duration: dur, ease: 'sine.inOut',
        onUpdate() {
          const p3 = tf(), ddx = p3.x - s0.x, ddy = p3.y - s0.y;
          const p1 = { x: s0.x + ddx * k1, y: s0.y + ddy * k1 + a1 }, p2 = { x: s0.x + ddx * k2, y: s0.y + ddy * k2 + a2 };
          const a = bez(s0, p1, p2, p3, oo.t), q = bez(s0, p1, p2, p3, Math.min(1, oo.t + .02));
          b.x = a.x; b.y = a.y;
          const want = clamp(Math.atan2(q.y - a.y, Math.abs(q.x - a.x) + .001) * 57.3 * .4, -16, 16);
          b.tiltDeg += (want - b.tiltDeg) * .1;
        },
        onComplete() { run(done); } });
    }
    function hide(b) { b.state = 'off'; b.active = false; b.flower = null; b.g.setAttribute('display', 'none'); }
    function toHive(b) {
      b.specks.forEach(sp => gsap.to(sp, { opacity: 1, duration: .3 }));
      flyPath(b, { x: HIVE.x, y: rand(60, 280) }, () => {
        hide(b); b.specks.forEach(sp => gsap.set(sp, { opacity: 0 })); b.loaded = false; b.visits = 0;
        b.back = gsap.delayedCall(rand(5, 14), () => run(() => comeBack(b)));
      }, rand(150, 210));
    }
    function comeBack(b) {
      if (!enabled(b) && present() >= 1) { b.back = gsap.delayedCall(3, () => run(() => comeBack(b))); return; }
      b.state = 'fly'; b.active = true; b.g.setAttribute('display', 'inline');
      b.x = HIVE.x; b.y = rand(60, 280); b.tiltDeg = 0; b.bob = 3; b.flower = null; b.last = null;
      gsap.set(b.flip, { scaleX: 1, svgOrigin: '0 0' });
      decide(b, true);
    }
    function leaveFlower(b) {
      const f = b.flower; if (!f) return;
      if (b.call) { b.call.kill(); b.call = null; } if (b.spark) { b.spark.kill(); b.spark = null; }
      gsap.killTweensOf(b);
      react(f, false, b.side); f.taken = null; b.flower = null; b.last = f; b.state = 'fly'; b.bob = 3;
      decide(b);
    }
    function decide(b, fresh) {
      if (!b.active || b.state === 'off') return;
      if (!enabled(b) && present() > 1) return toHive(b);
      const r = Math.random();
      if (!fresh && b.loaded && b.visits > 0 && present() > 1 && r < .3) return toHive(b);
      const f = r < .8 ? freeFlower(b) : null;
      if (f) return toFlower(b, f);
      wander(b);
    }
    function toFlower(b, f) {
      f.taken = b; const side = Math.random() < .5 ? -1 : 1; b.side = side;
      flyPath(b, () => landing(f, side), () => {
        b.flower = f; b.state = 'landed'; b.visits++; b.loaded = true;
        gsap.killTweensOf(b); gsap.set(b, { bob: 1.4 });
        gsap.fromTo(b, { tiltDeg: -3.5 }, { tiltDeg: 3.5, duration: rand(.3, .45), ease: 'sine.inOut', yoyo: true, repeat: -1 });
        react(f, true, side);
        const p = landing(f, side); pollenBurst(p.x, p.y + 6, 3);
        b.specks.forEach((sp, i) => gsap.to(sp, { opacity: 1, duration: .25, delay: .2 + i * .2 }));
        const puff = () => { b.spark = gsap.delayedCall(rand(1, 2), () => run(() => { if (b.flower) { const q = landing(b.flower, b.side); pollenBurst(q.x, q.y + 6, 1 + Math.floor(Math.random() * 2)); puff(); } })); };
        puff();
        b.call = gsap.delayedCall(rand(4, 9), () => run(() => leaveFlower(b)));
      }, { land: true, speed: rand(120, 180) });
    }
    function wander(b) {
      const dir = b.x > W * .6 ? -1 : b.x < W * .4 ? 1 : (Math.random() < .5 ? -1 : 1);
      const x = clamp(b.x + dir * rand(450, 1000), 140, W - 140);
      flyPath(b, { x, y: rand(120, 560) }, () => decide(b));
    }
    function startBee(b, delay) {
      b.state = 'fly'; b.active = true; b.g.setAttribute('display', 'inline');
      b.flower = null; b.bob = 3; b.tiltDeg = 0; b.last = null; b.loaded = false; b.visits = 0;
      b.x = rand(150, W - 150); b.y = rand(130, 520);
      b.specks.forEach(sp => gsap.set(sp, { opacity: 0 }));
      gsap.set(b.flip, { scaleX: Math.random() < .5 ? 1 : -1, svgOrigin: '0 0' });
      gsap.delayedCall(delay, () => run(() => decide(b, true)));
    }
    function syncBees(initial) {
      const n = nBees();
      if (initial) {
        const start = Math.min(n, 2 + Math.floor(Math.random() * 2));
        bees.forEach((b, i) => {
          gsap.killTweensOf([b.wA, b.wB]);
          gsap.to(b.wA, { scaleY: .3, duration: .05, ease: 'none', yoyo: true, repeat: -1, svgOrigin: '-4 -13' });
          gsap.to(b.wB, { scaleY: .3, duration: .06, ease: 'none', yoyo: true, repeat: -1, svgOrigin: '1 -13', delay: .02 });
          hide(b);
          if (i < start) startBee(b, rand(0, .3));
          else if (i < n) b.back = gsap.delayedCall(rand(3, 11), () => run(() => comeBack(b)));
        });
      } else if (!present() && n) comeBack(bees[0]);
    }

    /* ---- sparkles, wind ---- */
    function sparkSpot() { for (let k = 0; k < 12; k++) { const x = rand(40, W - 40), y = rand(40, 640); if (x > 380 && x < 1540 && y > 380) continue; return { x, y }; } return { x: 120, y: 200 }; }
    function twinkle(sp) {
      run(() => {
        if (sp.i >= nSpark()) { gsap.delayedCall(2, () => twinkle(sp)); return; }
        const z = sparkSpot(); sp.p.setAttribute('transform', `translate(${f1(z.x)} ${f1(z.y)})`);
        gsap.timeline({ delay: rand(0, 2.5), onComplete: () => twinkle(sp) })
          .fromTo(sp.s, { scale: 0, opacity: 0, rotation: -25 }, { scale: rand(.7, 1.5), opacity: 1, rotation: 0, duration: .45, ease: 'back.out(2.4)', svgOrigin: '0 0' })
          .to(sp.s, { scale: 0, opacity: 0, rotation: 25, duration: .55, ease: 'power2.in', svgOrigin: '0 0' }, '+=' + rand(.3, 1.2));
      });
    }
    function gust() {
      if (!ctx) return;
      run(() => {
        const dir = Math.random() < .8 ? 1 : -1, A = rand(6, 11) * dir, from = dir > 0 ? 'start' : 'end';
        const tp = tufts.slice().sort((a, b) => a.sx - b.sx).map(t => t.p);
        gsap.to(tp, { rotation: (i, t) => A * t._k, duration: .75, ease: 'sine.out', stagger: { amount: 1.1, from }, svgOrigin: '0 0' });
        gsap.to(tp, { rotation: 0, duration: 1.6, ease: 'elastic.out(1,0.3)', delay: .8, stagger: { amount: 1.1, from }, svgOrigin: '0 0' });
        const fl = flowers.slice().sort((a, b) => (dir > 0 ? a.sx - b.sx : b.sx - a.sx)).map(f => f.sway);
        gsap.to(fl, { rotation: (i, t) => A * .55 * t._k, duration: .8, ease: 'sine.out', stagger: { amount: .9 }, svgOrigin: '0 0' });
        gsap.to(fl, { rotation: 0, duration: 1.7, ease: 'elastic.out(1,0.3)', delay: .85, stagger: { amount: .9 }, svgOrigin: '0 0' });
        trees.forEach(t => {
          const d = (dir > 0 ? clamp(t.sx, 0, W) / W : 1 - clamp(t.sx, 0, W) / W) * 1.1;
          gsap.to(t.can, { rotation: A * .4, duration: .6, ease: 'sine.out', delay: d, svgOrigin: t.pv });
          gsap.to(t.can, { rotation: 0, duration: 1.8, ease: 'elastic.out(1,0.25)', delay: d + .65, svgOrigin: t.pv });
        });
        gsap.to(wind, { x: dir * 40, duration: .7, ease: 'sine.out' }); gsap.to(wind, { x: 0, duration: 1.5, ease: 'sine.inOut', delay: .7 });
        /* leaves from a tree that is on screen */
        const n = 3 + Math.floor(Math.random() * 4);
        const vis = trees.filter(t => t.sx > 80 && t.sx < W - 80), T = vis.length ? vis[Math.floor(Math.random() * vis.length)] : null;
        for (let i = 0; i < n; i++) {
          const lf = leaves.find(l => !l.busy); if (!lf) break;
          lf.busy = true;
          const p0 = T ? { x: T.sx + rand(-80, 80), y: T.cy + T.s * -262 + rand(-40, 60) } : { x: rand(200, 1700), y: rand(200, 420) };
          const p3 = { x: p0.x + dir * rand(800, 1500), y: p0.y + rand(80, 430) };
          const p1 = { x: p0.x + dir * rand(100, 400), y: p0.y - rand(60, 220) }, p2 = { x: p3.x - dir * rand(120, 400), y: p3.y - rand(80, 220) };
          const spin = rand(300, 800) * dir, r0 = rand(0, 180), amp = rand(8, 18), o = { t: 0 };
          gsap.to(o, { t: 1, duration: rand(3, 5), delay: rand(.05, 1.3), ease: 'power1.inOut',
            onUpdate() { const a = bez(p0, p1, p2, p3, o.t); const fl2 = Math.sin(o.t * 15) * amp; lf.g.setAttribute('transform', `translate(${f1(a.x)} ${f1(a.y + fl2)}) rotate(${f1(r0 + o.t * spin + Math.sin(o.t * 12) * 24)})`); lf.g.setAttribute('opacity', f1(Math.min(1, o.t * 9) * Math.min(1, (1 - o.t) * 6))); },
            onComplete() { lf.g.setAttribute('opacity', 0); lf.busy = false; } });
        }
        /* a faint swoosh line */
        const sw = swooshes[Math.floor(Math.random() * swooshes.length)], d = rand(1.5, 2.1);
        gsap.killTweensOf(sw);
        gsap.set(sw, { x: dir > 0 ? -460 : W + 460, y: rand(240, 760), scaleX: dir, opacity: 0, svgOrigin: '0 0' });
        gsap.to(sw, { x: dir > 0 ? W + 460 : -460, duration: d, ease: 'power1.inOut' });
        gsap.to(sw, { opacity: .6, duration: d * .3 }); gsap.to(sw, { opacity: 0, duration: d * .4, delay: d * .6 });
      });
    }
    const schedGust = first => { gustCall = gsap.delayedCall(first || rand(6, 10), () => run(() => { gust(); schedGust(); })); };

    /* ---- state changes ---- */
    function applyMoodStatic() {
      const M = MOODS[mood];
      gsap.set(sunScale, { scale: M.sun, svgOrigin: '0 0' });
      gsap.set([sunPos, shaftsPos], { x: M.sx, y: M.sy, svgOrigin: '0 0' });
      gsap.set(shaftsAim, { rotation: shaftAim(M.sx, M.sy, W / 2, H * .8), svgOrigin: '0 0' });
      gsap.set(shaftsG, { opacity: M.shaft });
      applyHoppel();
    }
    function killAll() {
      if (ctx) { ctx.kill(); ctx = null; }
      if (gustCall) { gustCall.kill(); gustCall = null; }
      gsap.ticker.remove(tick);
      bees.forEach(b => { b.call = b.spark = b.back = null; b.flower = null; b.state = 'off'; });
      const ft = flowers.flatMap(f => [f.head, f.grin, f.smile, f.eyes, f.sway, f.idle]);
      gsap.killTweensOf([...bees, ...bees.flatMap(b => [b.flip, b.wA, b.wB, ...b.specks]), ...pollen, ...leaves.map(l => l.g), ...swooshes, wind, pan, sunScale, sunPos, shaftsPos, shaftsAim, shaftsG, ...sparks.map(s => s.s), ...ft,
        ...tufts.map(t => t.p), ...trees.map(t => t.can), hop.hb, hop.ears.l, hop.ears.r, hop.eyes].filter(Boolean));
    }
    function resetPose() {
      tufts.forEach(t => gsap.set(t.p, { rotation: 0, svgOrigin: '0 0' }));
      flowers.forEach(f => {
        gsap.set(f.sway, { rotation: 0, svgOrigin: '0 0' }); gsap.set(f.idle, { rotation: 0, svgOrigin: '0 0' });
        gsap.set(f.head, { rotation: 0, svgOrigin: f.oHead }); gsap.set(f.grin, { opacity: 0, scale: 1, svgOrigin: f.oGrin });
        gsap.set(f.smile, { opacity: 1 }); gsap.set(f.eyes, { scaleY: 1, svgOrigin: f.oEyes }); f.taken = null;
      });
      trees.forEach(t => gsap.set(t.can, { rotation: 0, svgOrigin: t.pv }));
      gsap.set(hop.hb, { scaleX: 1, scaleY: 1, svgOrigin: '100 246' });
      [hop.ears.l, hop.ears.r].forEach(e => e && gsap.set(e, { rotation: 0, svgOrigin: e.dataset.pv })); if (hop.eyes) gsap.set(hop.eyes, { scaleY: 1, svgOrigin: '100 119' });
      leaves.forEach(l => { l.busy = false; l.g.setAttribute('opacity', 0); });
      pollen.forEach(p => gsap.set(p, { opacity: 0 }));
      swooshes.forEach(s => gsap.set(s, { opacity: 0, svgOrigin: '0 0' }));
      wind.x = 0;
    }
    function start() {
      if (isReduced()) return freeze();
      if (running) return;
      killAll(); resetPose(); running = true; frozen = false; last = gsap.ticker.time;
      ctx = gsap.context(() => {});
      run(() => {
        const M = MOODS[mood];
        applyMoodStatic();
        pan.speed = 0; gsap.to(pan, { speed: panTarget(), duration: 1.6, ease: 'sine.inOut' });
        gsap.to(rays, { rotation: 360, duration: 60, ease: 'none', repeat: -1, svgOrigin: '0 0' });
        gsap.fromTo(glow, { scale: 1, opacity: .78 * Math.min(1, M.glow) }, { scale: 1.09, opacity: Math.min(1, M.glow), duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1, svgOrigin: '0 0' });
        shafts.forEach((s, i) => {
          gsap.set(s, { opacity: 1 });
          gsap.to(s, { rotation: (i % 2 ? -1 : 1) * rand(4, 7), duration: rand(12, 20), ease: 'sine.inOut', yoyo: true, repeat: -1, svgOrigin: '0 0', delay: -rand(0, 8) });
          gsap.to(s, { opacity: .45, duration: rand(7, 12), ease: 'sine.inOut', yoyo: true, repeat: -1 });
        });
        flowers.forEach(f => {
          gsap.to(f.idle, { rotation: (Math.random() < .5 ? -1 : 1) * rand(1, 1.6), duration: rand(3, 5), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -rand(0, 4), svgOrigin: '0 0' });
          gsap.delayedCall(rand(.5, 4), () => run(() => { blink(f); schedBlink(f); }));
        });
        syncBees(true);
        sparks.forEach(sp => { gsap.set(sp.s, { scale: 0, opacity: 0, svgOrigin: '0 0' }); twinkle(sp); });
        gsap.delayedCall(rand(.4, 1.2), nibble); gsap.delayedCall(rand(.8, 2), twitch); gsap.delayedCall(rand(1.5, 3), hoppelBlink);
        schedGust(rand(2.5, 4));
        gsap.ticker.add(tick);
      });
    }
    function stop() { running = false; killAll(); }
    function freeze() {
      killAll(); resetPose(); running = false; frozen = true;
      const M = MOODS[mood];
      applyMoodStatic();
      pan.speed = 0;
      gsap.set(rays, { rotation: 0, svgOrigin: '0 0' }); gsap.set(glow, { scale: 1.03, opacity: .92 * Math.min(1, M.glow), svgOrigin: '0 0' });
      shafts.forEach((s, i) => gsap.set(s, { rotation: (i - (shafts.length - 1) / 2) * 2.5, opacity: .75, svgOrigin: '0 0' }));
      layout();
      const nb = nBees(), onScreen = flowers.filter(f => f.sx > 200 && f.sx < W - 200).sort((a, c) => a.sx - c.sx);
      bees.forEach((b, i) => {
        b.call = b.spark = b.back = null; b.flower = null; b.loaded = false;
        b.active = i < Math.min(nb, 3); b.state = b.active ? 'fly' : 'off'; b.g.setAttribute('display', b.active ? 'inline' : 'none');
        if (!b.active) return;
        gsap.set(b.flip, { scaleX: i % 2 ? -1 : 1, svgOrigin: '0 0' }); gsap.set([b.wA, b.wB], { scaleY: .55 }); gsap.set(b.wA, { svgOrigin: '-4 -13' }); gsap.set(b.wB, { svgOrigin: '1 -13' });
        b.bob = 0; b.tiltDeg = 0;
        const f = i < MAXL && onScreen.length ? onScreen[Math.floor((i + .5) * onScreen.length / Math.min(MAXL, nb))] : null;
        if (f && !f.taken) {
          const side = i % 2 ? 1 : -1, t = landing(f, side);
          b.side = side; b.x = t.x; b.y = t.y; b.flower = f; f.taken = b; b.state = 'landed';
          b.specks.forEach(sp => gsap.set(sp, { opacity: 1 }));
          react(f, true, side, true);
        } else { b.x = 330 + i * 370 + (i % 2) * 60; b.y = 150 + ((i * 131) % 330); b.specks.forEach(sp => gsap.set(sp, { opacity: 0 })); }
      });
      gsap.ticker.remove(tick); tick();
      sparks.forEach(sp => { if (sp.i < nSpark()) { const z = sparkSpot(); sp.p.setAttribute('transform', `translate(${f1(z.x)} ${f1(z.y)})`); gsap.set(sp.s, { scale: .55 + (sp.i % 3) * .25, opacity: .55 + (sp.i % 2) * .3, rotation: 0, svgOrigin: '0 0' }); } else gsap.set(sp.s, { opacity: 0 }); });
    }
    function setMood(m, dur) {
      if (!MOODS[m] || m === mood) return;
      mood = m; const M = MOODS[m];
      if (running) run(() => {
        const d = dur == null ? .8 : dur;
        gsap.to(sunScale, { scale: M.sun, duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to([sunPos, shaftsPos], { x: M.sx, y: M.sy, duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to(shaftsAim, { rotation: shaftAim(M.sx, M.sy, W / 2, H * .8), duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to(shaftsG, { opacity: M.shaft, duration: 1.2 });
        gsap.to(pan, { speed: panTarget(), duration: 1.6, ease: 'sine.inOut', overwrite: true });
        applyHoppel(); syncBees(false);
      });
      else if (frozen) freeze(); else applyMoodStatic();
    }
    function setPan(v, dur) {
      userPan = v == null ? null : v;
      if (running) run(() => gsap.to(pan, { speed: panTarget(), duration: dur == null ? 1.2 : dur, ease: 'sine.inOut', overwrite: true }));
    }
    function setHoppel(on) { hoppelOpt = on === null ? null : !!on; applyHoppel(); }
    function setBunny(v) { bunnyV = v; drawHoppel(); }
    const hoppelPos = clear => {
      if (clear) {
        let best = hoppelItem.sx, bd = -1;
        for (let x = 520; x <= 1400; x += 20) { const d = Math.min(...trees.map(t => Math.abs(t.sx - x))); if (d > bd) { bd = d; best = x; } }
        hoppelItem.wx += best - hoppelItem.sx; layout();
      }
      return { x: hoppelItem.sx, y: hoppelItem.cy, s: HOPPEL_S, h: 252 * HOPPEL_S };
    };
    function setReduced(on) { if (on) { if (!frozen) freeze(); } else if (frozen) { frozen = false; start(); } }
    function destroy() { stop(); root.remove(); }
    applyHoppel();
    freeze(); frozen = false;   // paint a still frame immediately; start() animates from it
    return { start, stop, freeze, setMood, setPan, setHoppel, setBunny, hoppelPos, gust, setReduced, destroy, get _dbg() { return { flowers: flowers.map(f => f.g), bees: bees.filter(b => b.active).map(b => ({ g: b.g, landed: !!b.flower })), states: bees.map(b => [b.state, Math.round(b.x), Math.round(b.y)]) }; }, get running() { return running; }, get frozen() { return frozen; }, get mood() { return mood; }, get pan() { return pan.speed; } };
  }


  /* ---------------------------------------------------------------- 4. guide sections ---------------------------------------------------------------- */
  const tokRGB = name => { const el = document.createElement('i'); el.style.color = `var(--${name})`; document.body.appendChild(el); const m = getComputedStyle(el).color.match(/[\d.]+/g).slice(0, 3).map(Number); el.remove(); return m; };
  const toHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lum = ([r, g, b]) => { const c = [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  const SWATCHES = [
    ['cream', 'Page paper, calm panels, toast text', 1], ['butter', 'Chips, tracks, soft panels', 1], ['white', 'Cards, pills, round buttons: always on a lip', 1],
    ['sun', 'Key 3, sun, results, coins', 1], ['orange', 'Buttons, carrot, solo pebbles', 1], ['coral', 'Wrong feedback, logo tile', 1],
    ['grass', 'Progress fill, hills, pebbles', 1], ['grass-deep', 'Front hill, undone pebbles', 1], ['sky', 'Sky, speaker coin, menu icon coins', 1],
    ['ink', 'All text, back tile, selected state', 1], ['b1', 'Key 1 · player 1 (blue)', 1], ['b2', 'Key 2 (green) · correct', 1], ['b3', 'Key 3 (yellow)', 1], ['b4', 'Player 2 (red)', 1],
    ['bark', 'Tree trunks', 1], ['ink-soft', 'Secondary text (article, captions)', 0], ['orange-text', 'Orange used as text', 0], ['coral-text', 'Coral used as text', 0],
    ['grass-text', 'Green used as text', 0], ['correct-tint', 'Correct card / tile fill', 0], ['wrong-tint', 'Wrong card fill', 0]
  ];
  function buildSwatches() {
    const host = $('#swatches');
    host.innerHTML = SWATCHES.map(([n, use, lip]) => {
      const rgb = tokRGB(n), ink = tokRGB('ink'), cream = tokRGB('cream');
      const fg = ratio(rgb, ink) >= 4.5 ? 'var(--ink)' : 'var(--cream)';
      const lipTxt = lip ? `<br><span class="hex">lip --${n}-lip ${toHex(tokRGB(n + '-lip'))}</span>` : '';
      return `<div class="swatch"><div class="chip" style="background:var(--${n});--lip:${lip ? `var(--${n}-lip)` : 'rgb(58 46 74 / .16)'};color:${fg}">Aa</div><div class="meta"><b>--${n}</b> <span class="hex">${toHex(rgb)}</span>${lipTxt}<br><span class="use">${use}</span></div></div>`;
    }).join('');
  }
  const PAIRS = [
    ['ink', 'cream', 'Body text on the page', 0], ['ink', 'white', 'German words on answer cards', 0], ['ink', 'butter', 'Chips, soft panels', 0],
    ['ink-soft', 'cream', 'Secondary text on the page', 0], ['ink-soft', 'white', 'Article (der / die / das), sub-labels on cards', 0], ['ink-soft', 'butter', 'Sub-labels on chips', 0],
    ['ink', 'orange', 'Primary button label', 0], ['ink', 'coral', 'Logo tile letter', 0], ['ink', 'sky', 'Speaker coin, menu icon coin', 0], ['ink', 'grass', 'Text on grass panels', 0],
    ['ink', 'sun', 'Key 3 digit (48 u bold)', 1], ['ink', 'b1', 'Key 1 digit (48 u bold)', 1], ['ink', 'b2', 'Key 2 digit (48 u bold)', 1],
    ['cream', 'ink', 'Toast, selected value, back tile', 0], ['white', 'b1-lip', 'Blue player banner (44 u)', 1], ['white', 'b4-lip', 'Red player banner (44 u)', 1],
    ['orange-text', 'cream', 'Warm links and warnings on paper', 0], ['orange-text', 'white', 'Warm warning on a card', 0], ['orange-text', 'butter', 'Warm warning on a chip', 0],
    ['coral-text', 'white', 'Wrong label on a card', 0], ['coral-text', 'wrong-tint', 'Wrong label on a wrong card', 0],
    ['grass-text', 'correct-tint', 'Correct label on a correct card', 0], ['grass-text', 'cream', 'Correct label on paper', 0],
    ['ink', 'correct-tint', 'Word on a correct card', 0], ['ink', 'wrong-tint', 'Word on a wrong card', 0]
  ];
  const REJECTED = [['white', 'orange', 'Would-be white label on orange'], ['white', 'coral', 'Would-be white label on coral'], ['white', 'sky', 'Would-be white label on sky'], ['white', 'b1', 'Would-be white digit on blue'], ['white', 'sun', 'Would-be white label on sun']];
  function buildContrast() {
    const row = (fg, bg, use, large, rejected) => {
      const r = ratio(tokRGB(fg), tokRGB(bg)), need = large ? 3 : 4.5, ok = r >= need;
      const badge = rejected ? '<span class="badge dec">rejected: use ink</span>' : `<span class="badge ${ok ? 'pass' : 'fail'}">${ok ? 'pass' : 'FAIL'}</span>`;
      return `<tr><td><span class="sample" style="color:var(--${fg});background:var(--${bg})">Aa Almanca</span></td><td>--${fg} on --${bg}</td><td>${use}</td><td class="ratio">${r.toFixed(2)}:1 ${badge}</td><td>${large ? '3:1 (large)' : '4.5:1'}</td></tr>`;
    };
    $('#contrast-body').innerHTML = PAIRS.map(p => row(p[0], p[1], p[2], p[3])).join('') + REJECTED.map(p => row(p[0], p[1], p[2], 0, 1)).join('');
  }

  /* ---- bunny picker ---- */
  const BUNNY_INFO = {
    a: ['Soft outline', 'Closest to the reference: cream body, soft dark-brown rounded outline, pink ears and cheeks, dot eyes, tiny w mouth, hugging the carrot.', 'Marker: scarf'],
    b: ['Flat, no outline', 'The working pick. A plump, huggable build with no outline: round wide body, pear belly, short thick legs and chunky paws. Flat fills, every part sits on a darker cream lip, like the UI cards.', 'Marker: flower behind the ear'],
    c: ['Chunky mascot', 'Rounder, chunkier game-mascot body and short fat ears, kawaii face with eye highlights, tan outline plus a lip.', 'Marker: scarf'],
    d: ['Chibi', 'Very round head on a tiny body, long floppy ears (one folded), big shiny eyes, thin cocoa outline.', 'Marker: flower behind the ear']
  };
  function buildBunnies() {
    $('#bunnies').innerHTML = ['a', 'b', 'c', 'd'].map(v => {
      const [name, desc, mk] = BUNNY_INFO[v];
      const fig = (pose, label) => `<figure><svg viewBox="0 0 200 252" role="img" aria-label="Version ${v.toUpperCase()}, ${label}"><use href="#b-${v}-${pose}" width="200" height="252"/></svg><figcaption>${label}</figcaption></figure>`;
      const vs = (col, nm) => `<svg viewBox="0 0 200 252" style="color:var(${col})" role="img" aria-label="Version ${v.toUpperCase()} with ${nm} marker"><use href="#b-${v}-play-m" width="200" height="252"/></svg>`;
      return `<article class="bcard" data-v="${v}"><div class="bhead"><span class="bletter" aria-hidden="true">${v.toUpperCase()}</span><div><h4>${name}</h4><p>${desc}</p></div></div>
        <div class="bstage">${fig('idle', 'idle')}${fig('happy', 'happy')}</div>
        <div class="bversus">${vs('--b1', 'blue')}<span class="vs">vs</span>${vs('--b4', 'red')}</div><p class="mk-note">${mk} · <code>fill="currentColor"</code></p>
        <button type="button" class="gbtn primary" data-pick="${v}" aria-pressed="false">Use this one in the mockups</button></article>`;
    }).join('');
    $('#bunnies').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) applyBunny(b.dataset.pick); });
    $('#moods').innerHTML = POSE_LIST.map(p => `<figure><svg viewBox="0 0 200 252" role="img" aria-label="Pose ${p}"><use data-b data-pose="${p}" href="#b-a-${p}" width="200" height="252"/></svg><figcaption>${p}</figcaption></figure>`).join('');
  }

  /* ---- components: interactions ---- */
  function initSlider(el) {
    const out = el.parentElement.querySelector('output');
    const set = v => { v = clamp(Math.round(v), 0, 100); el.style.setProperty('--v', v); el.setAttribute('aria-valuenow', v); if (out) out.textContent = v + '%'; };
    const fromPtr = e => { const r = el.getBoundingClientRect(), pad = r.width * (24 / 340); set((e.clientX - r.left - pad) / (r.width - 2 * pad) * 100); };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fromPtr(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) fromPtr(e); });
    el.addEventListener('keydown', e => { const v = +el.getAttribute('aria-valuenow'); if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(v + 5); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(v - 5); e.preventDefault(); } else if (e.key === 'Home') set(0); else if (e.key === 'End') set(100); });
  }
  function initControls(root) {
    $$('[data-slider]', root).forEach(initSlider);
    $$('.toggle', root).forEach(t => t.addEventListener('click', () => t.setAttribute('aria-checked', String(t.getAttribute('aria-checked') !== 'true'))));
    $$('.lang', root).forEach(l => l.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', l).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); l.dispatchEvent(new CustomEvent('lang', { detail: b.textContent.trim(), bubbles: true })); }));
    $$('.tile:not(.is-off):not(.is-back)', root).forEach(t => t.addEventListener('click', () => { const on = !t.classList.contains('is-on'); t.classList.toggle('is-on', on); t.setAttribute('aria-pressed', String(on)); if (!t.querySelector('.mark-ok')) t.insertAdjacentHTML('beforeend', '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg>'); if (on && !Motion.reduced) gsap.fromTo(t.querySelector('.mark-ok'), { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(2.5)' }); }));
  }
  const FONTS = [['Uygulama', 'f-app', ''], ['OpenDyslexic', 'f-dys', 'font-opendyslexic'], ['Sistem', 'f-sys', 'font-sistem']];
  function initFontRow() {
    const b = $('#font-val'); let i = 0;
    b.addEventListener('click', () => { i = (i + 1) % FONTS.length; b.textContent = FONTS[i][0]; b.className = 'val ' + FONTS[i][1]; document.documentElement.classList.remove('font-opendyslexic', 'font-sistem'); if (FONTS[i][2]) document.documentElement.classList.add(FONTS[i][2]); });
  }
  /* the one answer feedback, right or wrong: pop to 1.1, settle to 1. No downward press, no shake. Only the tint and badge tell right from wrong. */
  const popCard = el => { if (Motion.reduced) return; gsap.killTweensOf(el); gsap.set(el, { clearProps: 'transform' }); gsap.timeline({ onComplete: () => gsap.set(el, { clearProps: 'transform' }) }).to(el, { scale: 1.1, duration: .12, ease: 'power2.out' }).to(el, { scale: 1, duration: .28, ease: 'back.out(3)' }); };
  function initAnswerDemo() {
    const host = $('#demo-answers'), cards = $$('.answer', host);
    let busy = false;
    cards.forEach((c, i) => c.addEventListener('click', () => {
      if (busy) return; busy = true;
      cards.forEach(x => x.classList.remove('is-correct', 'is-wrong'));
      if (i === 0) { c.classList.add('is-correct'); if (!Motion.reduced) gsap.from($('.mark-ok', c), { scale: 0, duration: .3, ease: 'back.out(2.5)' }); popCard(c); }
      else { c.classList.add('is-wrong'); cards[0].classList.add('is-correct'); if (!Motion.reduced) gsap.from($('.mark-no', c), { scale: 0, duration: .3, ease: 'back.out(2.5)' }); popCard(c); }
      setTimeout(() => { cards.forEach(x => x.classList.remove('is-correct', 'is-wrong')); busy = false; }, 1500);
    }));
    $('#wrong-demo').addEventListener('click', e => popCard(e.currentTarget));
    $('#right-demo').addEventListener('click', e => popCard(e.currentTarget));
    const toast = $('#toast-demo');
    toast.setAttribute('tabindex', '0');
    const poke = () => { if (!Motion.reduced) gsap.fromTo(toast, { y: -18, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'back.out(2)' }); };
    toast.addEventListener('click', poke); toast.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') poke(); });
  }
  const STEPS = 20;
  function trackHTML(x0, x1, y, steps, done) {
    let s = '';
    for (let i = 0; i < steps; i++) s += `<i class="pebble${i < done ? ' done' : ''}" style="--x:${f1(x0 + (x1 - x0) * (i + 1) / steps)};--y:${y}"></i>`;
    return s;
  }
  const BW = 130, BH = 164;
  function buildTrackDemos() {
    $$('[data-demo-track]').forEach(h => {
      const kind = h.dataset.demoTrack, solo = kind === 'solo', steps = solo ? 20 : 15, done = solo ? 9 : kind === 'blue' ? 9 : 6;
      const x0 = 260, x1 = 1640, y = solo ? 250 : 170, bw = solo ? 130 : 96, bh = solo ? 164 : 121;
      const bx = x0 + (x1 - x0) * done / steps - bw / 2;
      const col = kind === 'blue' ? 'color:var(--b1)' : kind === 'red' ? 'color:var(--b4)' : '';
      h.innerHTML = `<div class="track ${solo ? '' : 'sm ' + kind}">${trackHTML(x0, x1, y, steps, done)}</div>
        <div class="bunny" style="--x:${f1(bx)};--y:${y - bh + 8};--w:${bw};--h:${bh};${col}"><svg viewBox="0 0 200 252" aria-hidden="true"><use data-b data-pose="play" ${solo ? '' : 'data-mk'} href="#b-a-play${solo ? '' : '-m'}" width="200" height="252"/></svg></div>
        <div class="carrot" style="--x:1706;--y:${y - (solo ? 140 : 100) + 8};--w:${solo ? 90 : 64};--h:${solo ? 140 : 100}"><svg viewBox="0 0 90 140" aria-hidden="true"><use href="#carrot"/></svg></div>`;
    });
  }

  /* ---- plane flights: the plane arrives, then slams the brakes (nose dips, rocks back, wobbles; the banner swings; smoke puffs) ---- */
  function ensurePuffs(flight, plane) {
    const ps = $$('.puff', flight);
    if (ps.length) return ps;
    const px = parseFloat(plane.style.getPropertyValue('--x')), py = parseFloat(plane.style.getPropertyValue('--y')), pw = parseFloat(plane.style.getPropertyValue('--w')), ph = parseFloat(plane.style.getPropertyValue('--h'));
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i'); p.className = 'fx puff';
      p.style.cssText = `--x:${f1(px + pw * .05)};--y:${f1(py + ph * (.5 + (i % 3) * .08))};--w:${[30, 38, 26, 34, 24, 32][i]};--c:${i % 2 ? '#F4F1F7' : '#E1DDE8'};--cl:${i % 2 ? '#D6D1E0' : '#C6C0D4'}`;
      flight.appendChild(p); ps.push(p);
    }
    return ps;
  }
  function planeBrake(flight, tl, at) {
    const plane = $('.plane', flight), sign = $('.sign', flight), ps = ensurePuffs(flight, plane);
    const u = flight.getBoundingClientRect().width / 1920 || .5;
    tl.to(plane, { rotation: 10, transformOrigin: '46% 52%', duration: .3, ease: 'power2.out' }, at)
      .to(plane, { rotation: -5, duration: .2, ease: 'power2.inOut' }, at + .3)
      .to(plane, { rotation: 2.4, duration: .18, ease: 'sine.inOut' }, at + .5)
      .to(plane, { rotation: -1, duration: .16, ease: 'sine.inOut' }, at + .68)
      .to(plane, { rotation: 0, duration: .16, ease: 'sine.out' }, at + .84);
    tl.to(sign, { x: 26 * u, rotation: -4, transformOrigin: '100% 30%', duration: .26, ease: 'power2.out' }, at + .08)
      .to(sign, { x: -10 * u, rotation: 2.2, duration: .3, ease: 'sine.inOut' }, at + .34)
      .to(sign, { x: 4 * u, rotation: -.8, duration: .26, ease: 'sine.inOut' }, at + .64)
      .to(sign, { x: 0, rotation: 0, duration: .3, ease: 'sine.out' }, at + .9);
    ps.forEach((p, i) => {
      tl.fromTo(p, { x: 0, y: 0, scale: .35 }, { x: -(34 + i * 16) * u, y: ((i % 2 ? -1 : 1) * (6 + i * 7) - 14) * u, scale: 1.25 + (i % 3) * .2, duration: .75, ease: 'power2.out', immediateRender: false }, at + .04 + i * .045)
        .fromTo(p, { opacity: .9 }, { opacity: 0, duration: .7, ease: 'power2.in', immediateRender: false }, at + .04 + i * .045);
    });
  }
  function planeArrival(flight) {
    const plane = $('.plane', flight), tl = gsap.timeline();
    tl.set(flight, { xPercent: -110, opacity: 1 }).set(plane, { rotation: 0 });
    if (Motion.reduced) return tl.set(flight, { xPercent: 0, opacity: 0 }).to(flight, { opacity: 1, duration: .3 });
    tl.to(flight, { xPercent: 0, duration: .85, ease: 'power3.out' });
    planeBrake(flight, tl, .5);
    return tl;
  }
  function flightTimeline(flight) {
    const plane = $('.plane', flight);
    if (Motion.reduced) return gsap.timeline().set(flight, { xPercent: 0, opacity: 0 }).to(flight, { opacity: 1, duration: .3 }).to(flight, { opacity: 0, duration: .3 }, '+=2');
    return gsap.timeline().add(planeArrival(flight)).to(plane, { rotation: -7, duration: .2, ease: 'power1.out' }, '+=1.4').to(flight, { xPercent: 110, duration: .5, ease: 'power2.in' }, '<');
  }
  /* ---- tow ropes: both ends are read from the LIVE transformed positions of the hook knob (plane tail) and the two eyelet rings (picture card) on every ticker frame, so they stay attached through the brake, the wobble and the swing ---- */
  const ROPES = [];
  const cssNum = (el, n) => parseFloat(el.style.getPropertyValue(n));
  function wireRopes(root, visEl) {
    $$('svg.rope', root).forEach(svg => {
      const host = svg.parentElement, hook = $('.hook', host), eyes = $$('.eye', host), vb = svg.viewBox.baseVal;
      if (!hook || !eyes.length || !vb) return;
      const r = { svg, hook, eyes, paths: $$('path', svg), vw: vb.width, vh: vb.height, vis: false, nom: [], slack: [] };
      const sg = $('.sign', host), pl = $('.plane', host);
      if (sg && pl) {
        const hx = cssNum(pl, '--x') + cssNum(pl, '--w') * .0444, hy = cssNum(pl, '--y') + cssNum(pl, '--h') * .523;
        r.nom = eyes.map(e => Math.hypot(cssNum(sg, '--x') + cssNum(sg, '--w') - hx, cssNum(sg, '--y') + cssNum(sg, '--h') * parseFloat(e.style.top) / 100 - hy));
      }
      r.mini = !r.nom.length;
      ROPES.push(r);
      onVisible(visEl || svg.closest('.screen, .canvas, .demo') || svg, v => { r.vis = v; });
    });
  }
  function ropePath(r, i, hx, hy, ax, ay) {
    const len = Math.hypot(hx - ax, hy - ay), nom = r.nom[i] || len;
    const sag = len * .06 + Math.max(0, nom - len) * .55 + (r.mini ? 0 : 3);
    return `M${f1(ax)} ${f1(ay)} Q${f1((ax + hx) / 2)} ${f1((ay + hy) / 2 + Math.max(sag, 1.5))} ${f1(hx)} ${f1(hy)}`;
  }
  function drawRopes() {
    for (let k = 0; k < ROPES.length; k++) {
      const r = ROPES[k]; if (!r.vis) continue;
      const sr = r.svg.getBoundingClientRect(); if (!sr.width) continue;
      const kx = r.vw / sr.width, ky = r.vh / sr.height, h = r.hook.getBoundingClientRect(), hx = (h.left - sr.left) * kx, hy = (h.top - sr.top) * ky;
      for (let i = 0; i < r.eyes.length; i++) { const b = r.eyes[i].getBoundingClientRect(); r.paths[i].setAttribute('d', ropePath(r, i, hx, hy, (b.left - sr.left) * kx, (b.top - sr.top) * ky)); }
    }
  }
  gsap.ticker.add(drawRopes);

  function initPlaneDemo() {
    const flight = $('[data-flight="plane-demo"]'); if (!flight) return;
    const bob = $('.bob', flight);
    wireRopes(flight, $('#plane-canvas')); wireRopes($('#demo-brake'));
    const loopBob = () => { gsap.killTweensOf(bob); if (!Motion.reduced) gsap.to(bob, { yPercent: -.9, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 }); else gsap.set(bob, { yPercent: 0 }); };
    let tl; const play = () => { if (tl) tl.kill(); loopBob(); tl = flightTimeline(flight); };
    $('#plane-replay').addEventListener('click', play);
    onVisible($('#plane-canvas'), v => { if (v && !tl) play(); if (!v) { gsap.killTweensOf(bob); if (tl) tl.pause(); } else if (tl) { tl.play(); loopBob(); } });
    Motion.on(() => { gsap.set(flight, { xPercent: 0, opacity: 1 }); play(); });
  }

  /* ---- motion demos ---- */
  function initMotionDemos() {
    const buns = $('#demo-hop .bun'), plane = $('#demo-plane .mini-plane'), cards = $$('#demo-cards .answer'), wrong = $('#demo-wrong .answer'), right = $('#demo-correct .answer'), conf = $('#demo-confetti');
    const COLS = ['var(--b1)', 'var(--b2)', 'var(--coral)', 'var(--orange)', 'var(--white)', 'var(--sun)'];
    $('#demo-hop').insertAdjacentHTML('beforeend', [1500, 1560, 1440].map((x, i) => `<i class="fx dust" style="--x:${x};--y:708;--w:${[22, 16, 18][i]}"></i>`).join(''));
    const play = {
      plane() { gsap.killTweensOf(plane); if (Motion.reduced) { gsap.fromTo(plane, { opacity: 0, x: 80 }, { opacity: 1, duration: .3 }); return; } gsap.timeline().fromTo(plane, { x: -110, opacity: 1, rotation: 0 }, { x: 80, duration: .85, ease: 'power3.out' }).to(plane, { rotation: -7, duration: .2 }, '+=.7').to(plane, { x: 300, duration: .5, ease: 'power2.in' }, '<').set(plane, { rotation: 0 }); },
      brake() {
        const mf = $('#demo-brake .mini-flight'), mp = $('#demo-brake .mini-plane'), bn = $('#demo-brake .mini-banner'), ps = $$('#demo-brake .fx');
        gsap.killTweensOf([mf, mp, bn, ...ps]); gsap.set(ps, { opacity: 0 });
        if (Motion.reduced) { gsap.fromTo(mf, { opacity: 0, x: 0 }, { opacity: 1, duration: .3 }); return; }
        const tl = gsap.timeline();
        tl.fromTo(mf, { x: -170, opacity: 1 }, { x: 0, duration: .85, ease: 'power3.out' }, 0).set([mp, bn], { rotation: 0, x: 0 }, 0)
          .to(mp, { rotation: 10, transformOrigin: '46% 52%', duration: .3, ease: 'power2.out' }, .5).to(mp, { rotation: -5, duration: .2, ease: 'power2.inOut' }, .8).to(mp, { rotation: 2.4, duration: .18, ease: 'sine.inOut' }, 1).to(mp, { rotation: -1, duration: .16, ease: 'sine.inOut' }, 1.18).to(mp, { rotation: 0, duration: .16, ease: 'sine.out' }, 1.34)
          .to(bn, { x: 5, rotation: -4, transformOrigin: '100% 30%', duration: .26, ease: 'power2.out' }, .58).to(bn, { x: -2, rotation: 2.2, duration: .3, ease: 'sine.inOut' }, .84).to(bn, { x: 1, rotation: -.8, duration: .26, ease: 'sine.inOut' }, 1.14).to(bn, { x: 0, rotation: 0, duration: .3, ease: 'sine.out' }, 1.4);
        ps.forEach((p, i) => tl.fromTo(p, { x: 0, y: 0, scale: .35 }, { x: -(14 + i * 9), y: (i % 2 ? -1 : 1) * (3 + i * 3) - 5, scale: 1.3 + i * .15, duration: .75, ease: 'power2.out', immediateRender: false }, .54 + i * .05).fromTo(p, { opacity: .9 }, { opacity: 0, duration: .7, ease: 'power2.in', immediateRender: false }, .54 + i * .05));
      },
      cards() { gsap.killTweensOf(cards); if (Motion.reduced) { gsap.fromTo(cards, { opacity: 0 }, { opacity: 1, duration: .25 }); return; } gsap.fromTo(cards, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out', stagger: .05 }); },
      hop() {
        const sv = $('svg', buns), dusts = $$('#demo-hop .fx'), pu = 260 / 1920;
        gsap.killTweensOf([buns, sv, ...dusts]); gsap.set(buns, { x: 0 }); gsap.set(sv, { y: 0, scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' }); gsap.set(dusts, { opacity: 0 });
        if (Motion.reduced) { gsap.to(buns, { x: 160, duration: .3, ease: 'power2.out' }); return; }
        const tl = gsap.timeline();
        hopSeq(tl, 0, { sv, height: 38, dur: .42, pose: () => {}, move: (t_, t, d) => t_.to(buns, { x: 160, duration: d, ease: 'none' }, t),
          land: () => dusts.forEach((d, i) => { gsap.fromTo(d, { x: 0, y: 0, scale: .4, opacity: .95 }, { x: (i ? 1 : -1) * 14 * (i + 1), y: -6 - i * 3, scale: 1.2, duration: .5, ease: 'power2.out' }); gsap.to(d, { opacity: 0, duration: .3, delay: .25 }); }) });
        tl.to(buns, { x: 0, duration: .5, ease: 'power2.out' }, '+=.7');
      },
      wrong() { popCard(wrong); },
      correct() { popCard(right); },
      confetti() {
        if (Motion.reduced) return;
        conf.innerHTML = ''; const ps = [];
        for (let i = 0; i < 18; i++) { const p = document.createElement('i'); p.className = 'conf'; p.style.background = COLS[i % COLS.length]; conf.appendChild(p); ps.push(p); }
        ps.forEach((p, i) => { const a = i / ps.length * Math.PI * 2; gsap.fromTo(p, { x: 0, y: 0, scale: 0, opacity: 1, rotation: 0 }, { x: Math.cos(a) * rand(40, 100), y: Math.sin(a) * rand(24, 56) - 10, rotation: rand(-200, 200), scale: 1, duration: .6, ease: 'power3.out', delay: i * .01 }); gsap.to(p, { opacity: 0, duration: .3, delay: .75 }); });
      }
    };
    $$('[data-play]').forEach(b => b.addEventListener('click', () => play[b.dataset.play]()));
    $('#motion-gust').addEventListener('click', () => { const g = $('#garden-main')._ctl; if (g && g.garden) g.garden.gust(); });
  }


  /* ---------------------------------------------------------------- 5. screens ---------------------------------------------------------------- */
  function onVisible(el, cb, margin) {
    const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin || '0px', threshold: .12 });
    io.observe(el); return io;
  }
  const at = (x, y, html, style) => `<div class="p" style="--x:${x};--y:${y};${style || ''}">${html}</div>`;
  const wordHTML = t => { const m = /^(der|die|das)\s+(.+)$/.exec(t); return `<span class="word" lang="de">${m ? `<span class="art">${m[1]}</span><span class="noun">${m[2]}</span>` : `<span class="noun">${t}</span>`}</span>`; };
  const MARKS = '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg><svg class="mark mark-no" aria-hidden="true"><use href="#i-no"/></svg>';
  const card = (k, t, cls) => `<button type="button" class="answer ${cls || ''}" data-k="${k}"><span class="key k${k}">${k}</span>${wordHTML(t)}${MARKS}</button>`;
  const bunnyEl = (pose, x, y, w, o) => { o = o || {}; const h = f1(w * 252 / 200); return `<div class="bunny ${o.cls || ''}" style="--x:${x};--y:${y};--w:${w};--h:${h}${o.color ? ';color:' + o.color : ''}" aria-hidden="true"><svg viewBox="0 0 200 252"><use data-b data-pose="${pose}"${o.mk ? ' data-mk' : ''} href="#b-b-${pose}${o.mk ? '-m' : ''}" width="200" height="252"/></svg></div>`; };
  const carrotEl = (x, y, w, h, sym, cls) => `<div class="carrot ${cls || ''}" style="--x:${x};--y:${y};--w:${w};--h:${h}" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#${sym || 'carrot'}"/></svg></div>`;
  const roundBtn = (x, y, icon, label, cls) => at(x, y, `<button type="button" class="round ${cls || ''}" aria-label="${label}"><svg aria-hidden="true"><use href="#${icon}"/></svg></button>`);
  const logo = (x, y, cls, flow) => `<div class="logo ${cls || ''} ${flow ? 'flow' : 'p'}"${flow ? '' : ` style="--x:${x};--y:${y}"`} role="img" aria-label="Hoppel"><span class="t1">H</span><span class="t2">O</span><span class="t3">P</span><span class="t4">P</span><span class="t5">E</span><span class="t6">L</span></div>`;
  const legend = (x, y, w) => `<div class="legend p" style="--x:${x};--y:${y};width:calc(var(--u)*${w})" aria-label="Düğmeler: 1 önceki, 2 seç, 3 sonraki">
    <div class="answer"><span class="key k1">1</span><svg aria-hidden="true"><use href="#i-prev"/></svg><b>Önceki</b></div>
    <div class="answer"><span class="key k2">2</span><svg aria-hidden="true"><use href="#i-check"/></svg><b>Seç</b></div>
    <div class="answer"><span class="key k3">3</span><svg aria-hidden="true"><use href="#i-next"/></svg><b>Sonraki</b></div></div>`;
  const langHTML = (x, y) => at(x, y, '<div class="lang" role="group" aria-label="Dil"><button type="button" class="on" aria-pressed="true">TR</button><button type="button" aria-pressed="false">EN</button></div>');
  const PIC = { apple: ['0 0 100 110', 222, 244], carrot: ['0 0 90 140', 157, 244] };
  const flight = (sx, sy, sw, sh, px, py, pw, ph, pic, cls) => {
    const P = PIC[pic], ih = cls === 'sm' ? 214 : P[2], iw = cls === 'sm' ? 194 : P[1];
    return `<div class="flight" data-flight><div class="bob"><svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d=""/><path d=""/></svg>
      <div class="sign p sz" style="--x:${sx};--y:${sy};--w:${sw};--h:${sh};--iw:${iw};--ih:${ih}"><svg viewBox="${P[0]}" role="img" aria-label="Soru resmi (örnek)"><use href="#${pic}"/></svg><i class="eye" style="top:22%"></i><i class="eye" style="top:78%"></i></div>
      <div class="plane p sz" style="--x:${px};--y:${py};--w:${pw};--h:${ph}" aria-hidden="true"><svg viewBox="0 0 270 130"><use href="#plane"/></svg><i class="hook"></i></div></div></div>`;
  };
  const scorePill = (x, y, n, tot) => at(x, y, `<div class="pill"><svg class="carrot-mini" viewBox="0 0 90 140" aria-hidden="true"><use href="#carrot"/></svg><span data-score>${n}</span><small>/ ${tot}</small></div>`);
  const qpill = (x, y, w) => at(x, y, '<div class="qpill"><button type="button" class="spk" aria-label="Kelimeyi dinle"><svg aria-hidden="true"><use href="#i-speaker"/></svg></button>Bu ne?</div>', `width:calc(var(--u)*${w});display:flex;justify-content:center`);

  const SOLO_X0 = 230, SOLO_X1 = 1640, SOLO_Y = 925, SOLO_BH = 164, GOAL_X = 1720;
  const poseOf = (el, p) => { const u = $('use[data-pose]', el); u.dataset.pose = p; u.setAttribute('href', `#b-${document.documentElement.dataset.bunny}-${p}${'mk' in u.dataset ? '-m' : ''}`); };
  const soloHTML = o => {
    o = o || {};
    const dn = o.done == null ? 9 : o.done;
    return `
    ${roundBtn(48, 36, 'i-back', 'Geri')}${roundBtn(168, 36, 'i-pause', 'Duraklat')}
    ${at(316, 44, '<span class="chip-top">Yiyecekler</span>')}
    ${scorePill(1478, 34, dn, 20)}${roundBtn(1776, 36, 'i-speaker', 'Ses', 'sun')}
    ${flight(650, 130, 600, 270, 1350, 179, 340, 164, 'apple')}
    ${qpill(650, 444, 600)}
    ${at(112, 585, ['der Apfel', 'die Katze', 'das Haus'].map((w, i) => card(i + 1, w)).join(''), 'width:calc(var(--u)*1696)').replace('class="p"', 'class="p answers"')}
    <div class="track" data-track>${trackHTML(SOLO_X0, SOLO_X1, SOLO_Y, 20, dn)}</div>
    ${carrotEl(GOAL_X, SOLO_Y - 155, 100, 155, 'carrot', 'goal')}
    ${o.dust === false ? '' : '<i class="fx dust"></i>'.repeat(8)}
    ${o.bunny === false ? '' : bunnyEl('play', f1(SOLO_X0 + (SOLO_X1 - SOLO_X0) * dn / 20 - 65), SOLO_Y - SOLO_BH, 130, { cls: 'solo-bunny' })}`;
  };

  const titleHTML = t => [...t].map(c => c === ' ' ? '<span class="ch sp"> </span>' : `<span class="ch">${c}</span>`).join('');
  const confettiHTML = () => {
    const cols = ['var(--b1)', 'var(--b2)', 'var(--coral)', 'var(--orange)', 'var(--white)', 'var(--sun)'];
    let s = '';
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * Math.PI * 2 + (i % 3) * .35, k = .55 + ((i * 37) % 45) / 100, round = i % 3 === 0;
      s += `<i style="--x:${f1(960 + Math.cos(a) * 780 * k)};--y:${f1(500 + Math.sin(a) * 330 * k)};--w:${round ? 26 : 36};--h:${round ? 26 : 18};background:${cols[i % cols.length]};border-radius:${round ? '50%' : 'calc(var(--u)*5)'};transform:rotate(${(i * 47) % 180}deg)"></i>`;
    }
    return `<div class="confetti" data-confetti aria-hidden="true">${s}</div>`;
  };

  const SCREENS = {
    intro: { mood: 'menu', hoppelX: 1180, fg: false, meadow: [790, 955], html: () => `${logo(470, 210)}
      <p class="tagline p" style="--x:0;--y:420;width:calc(var(--u)*1920);text-align:center">Resme bak, Almanca kelimeyi bul.</p>
      ${at(0, 970, '<span class="hint"><span class="key k1">1</span><span class="key k2">2</span><span class="key k3">3</span>Başlamak için bir düğmeye bas</span>', 'width:calc(var(--u)*1920);display:flex;justify-content:center')}`,
      onVisible(fig, v) {
        if (!v || Motion.reduced) return;
        gsap.fromTo($$('.logo span', fig), { y: -140, opacity: 0, scale: .6 }, { y: 0, opacity: 1, scale: 1, duration: .6, ease: 'back.out(2.2)', stagger: .09 });
        gsap.fromTo($('.tagline', fig), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: 'power3.out', delay: .6 });
      } },
    menu: { mood: 'menu', hoppelX: 1420, html: () => `${logo(120, 70)}
      <p class="tagline p" style="--x:124;--y:250">Resme bak, Almanca kelimeyi bul.</p>
      <div class="menu tall p" style="--x:120;--y:330;width:calc(var(--u)*1680)">
        <button type="button" class="answer is-focus"><span class="key ico"><svg aria-hidden="true"><use href="#i-user"/></svg></span><span class="label"><b>Tek oyuncu</b><i>Havuca kadar zıpla</i></span></button>
        <button type="button" class="answer"><span class="key ico"><svg aria-hidden="true"><use href="#i-users"/></svg></span><span class="label"><b>İki oyuncu</b><i>Havuca yarışın</i></span></button>
        <button type="button" class="answer"><span class="key ico"><svg aria-hidden="true"><use href="#i-sliders"/></svg></span><span class="label"><b>Ayarlar</b><i>Ses, müzik, dil, düğmeler</i></span></button></div>
      ${legend(360, 800, 1200)}${langHTML(1500, 44)}${roundBtn(1776, 36, 'i-music', 'Müzik', 'sun')}` },
    topics: { mood: 'menu', hoppel: false, html: () => {
      const T = [['Giysiler', '12 soru', 1], ['Yiyecekler', '16 soru', 1], ['Meslekler', '14 soru', 1], ['Hayvanlar', '18 soru', 0, 1], ['Renkler', '14 soru', 1], ['Eşyalar', 'yakında', 2], ['Tarihler', 'yakında', 2], ['Sayılar', 'yakında', 2], ['Taşıtlar', 'yakında', 2], ['Mobilya', 'yakında', 2]];
      const tiles = T.map(t => `<button type="button" class="tile ${t[2] === 1 ? 'is-on' : t[2] === 2 ? 'is-off' : ''} ${t[3] ? 'is-focus' : ''}"${t[2] === 2 ? ' aria-disabled="true" tabindex="-1"' : ` aria-pressed="${t[2] === 1}"`}><b>${t[0]}</b><i>${t[1]}</i>${t[2] === 1 ? '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg>' : ''}</button>`).join('')
        + '<button type="button" class="tile is-back"><b><svg class="nav-ico" aria-hidden="true"><use href="#i-back"/></svg>Geri</b><i>Ana menü</i></button>'
        + '<button type="button" class="tile is-go"><b>Devam<svg class="nav-ico" aria-hidden="true"><use href="#i-next"/></svg></b><i>Adım sayısına geç</i></button>';
      return `<h2 class="title p" style="--x:120;--y:56">Konular</h2><p class="leadtxt p" style="--x:124;--y:164">Bu tur için konuları seç. En az bir konu gerekli.</p>
        ${at(1480, 74, '<span class="chip-top">4 konu seçili</span>')}
        <div class="tiles p" style="--x:120;--y:250;width:calc(var(--u)*1680)">${tiles}</div>${legend(360, 836, 1200)}`;
    } },
    settings: { mood: 'menu', hoppel: false, html: () => {
      const sl = (v, lab) => `<span class="setvol"><span class="slider" role="slider" tabindex="0" aria-label="${lab}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" style="--v:${v}" data-slider><span class="rail"><span class="fillr"></span></span><span class="thumb"></span></span><output>${v}%</output></span>`;
      const tg = (on, lab) => `<button type="button" class="toggle" role="switch" aria-checked="${on}" aria-label="${lab}"></button>`;
      const row = (l, c, cls) => `<div class="setrow ${cls || ''}"><span class="lbl">${l}</span>${c}</div>`;
      return `<h2 class="title p" style="--x:120;--y:56">Ayarlar</h2>
        <div class="rows p" style="--x:120;--y:200;width:calc(var(--u)*1680);grid-template-rows:repeat(5,auto);grid-auto-flow:column">
          ${row('Müzik', sl(60, 'Müzik'), 'is-focus')}${row('Ses efektleri', sl(80, 'Ses efektleri'))}${row('Sesli okuma', tg(true, 'Sesli okuma'))}${row('Hareketi azalt', tg(false, 'Hareketi azalt'))}${row('Yazı tipi', '<span class="val f-app">Uygulama</span>')}
          ${row('Dil', '<span class="val">TR</span>')}
          ${row('Düğmeler', '<span class="caps"><span class="capset blue"><span class="keycap k1">1</span><span class="keycap k2">2</span><span class="keycap k3">3</span></span><span class="capset red"><span class="keycap k1">4</span><span class="keycap k2">5</span><span class="keycap k3">6</span></span></span>')}
          ${row('Düğmeleri tanıt', '<span class="val dark">Başla</span>')}${row('Adım sayısı', '<span class="val">20</span>')}
          <button type="button" class="setrow is-back"><span class="lbl"><svg aria-hidden="true" style="width:.6em;height:.6em;display:inline;margin-right:.3em"><use href="#i-back"/></svg>Geri</span></button></div>`;
    } },
    keymap: { mood: 'menu', hoppel: false, html: () => `<h2 class="results-title p" style="--x:0;--y:100;font-size:calc(var(--u)*84)">Mavi takım · 1. düğmeye bas</h2>
      <div class="km-big k1" aria-hidden="true">1</div>
      <div class="km-row"><div class="km-group blue"><b>Mavi</b><span class="keycap big k1 now">1</span><span class="keycap big k2">2</span><span class="keycap big k3">3</span></div><div class="km-group red"><b>Kırmızı</b><span class="keycap big k1">4</span><span class="keycap big k2">5</span><span class="keycap big k3">6</span></div></div>
      <p class="km-help">Düğmeye bastığında ekranda yeşil bir tik görürsün.</p>` },
    steps: { mood: 'menu', hoppelX: 1760, html: () => `<h2 class="title p" style="--x:0;--y:60;width:calc(var(--u)*1920);text-align:center">Havuca kaç adım?</h2>
      <div class="steps-num" aria-label="20 adım">20</div>
      <div class="steps-opts"><button type="button" class="back"><svg aria-hidden="true" style="width:.7em;height:.7em"><use href="#i-back"/></svg>Geri</button><span class="gap"></span>${[5, 10, 15, 20, 25, 30].map(n => `<button type="button" class="${n === 20 ? 'on' : ''}">${n}</button>`).join('')}<span class="gap"></span><button type="button" class="go">Başla<svg aria-hidden="true" style="width:.6em;height:.6em"><use href="#i-next"/></svg></button></div>
      <div class="track">${trackHTML(SOLO_X0, SOLO_X1, SOLO_Y, 20, 0)}</div>${carrotEl(GOAL_X, SOLO_Y - 155, 100, 155, 'carrot', 'goal')}
      ${legend(360, 700, 1200)}` },
    solo: { mood: 'game', html: soloHTML },
    versus: { mood: 'versus', html: () => {
      const half = (ox, cls, col, pic, words, done, st) => `
        ${flight(ox + 110, 178, 400, 262, ox + 600, 242, 250, 121, pic, 'sm')}
        ${qpill(ox + 110, 484, 400)}
        <div class="answers sm p" style="--x:${ox + 40};--y:620;width:calc(var(--u)*880)">${words.map((w, i) => card(i + 1, w, st === i ? 'is-correct' : '')).join('')}</div>
        <div class="track sm ${cls}">${trackHTML(ox + 150, ox + 790, SOLO_Y, 15, done)}</div>
        ${carrotEl(ox + 838, SOLO_Y - 108, 70, 108, 'carrot', 'goal')}
        ${bunnyEl('play', f1(ox + 150 + 640 * done / 15 - 52), SOLO_Y - 131, 104, { mk: true, color: col })}`;
      return `${roundBtn(48, 36, 'i-back', 'Geri')}${at(170, 36, '<div class="pill blue"><span class="dot"></span>Mavi <span>9</span></div>')}${at(1000, 36, '<div class="pill red"><span class="dot"></span>Kırmızı <span>6</span></div>')}${roundBtn(1776, 36, 'i-speaker', 'Ses', 'sun')}
        <div class="half-split" aria-hidden="true"></div>${'<i class="fx dust"></i>'.repeat(10)}
        ${half(0, 'blue', 'var(--b1)', 'apple', ['der Apfel', 'die Katze', 'das Haus'], 9, 0)}
        ${half(960, 'red', 'var(--b4)', 'carrot', ['die Gurke', 'die Karotte', 'der Kohl'], 6, -1)}`;
    } },
    results: { mood: 'results', html: () => `<div class="rays" aria-hidden="true"></div>${confettiHTML()}${'<i class="fx dust"></i>'.repeat(8)}
      <h2 class="results-title big p" style="--x:0;--y:40" data-title>${titleHTML('Mavi kazandı!')}</h2>
      ${bunnyEl('nib0', 790, 228, 340, { mk: true, color: 'var(--b1)', cls: 'win-bunny' })}
      ${[[560, 330, 96, 'var(--sun)'], [1262, 306, 84, '#fff'], [506, 520, 70, '#fff'], [1340, 520, 100, 'var(--sun)'], [612, 150, 0, ''], [1180, 640, 64, 'var(--sun)'], [690, 640, 60, '#fff']].filter(q => q[2]).map(q => `<svg class="twinkle p sz" style="--x:${q[0]};--y:${q[1]};--w:${q[2]};--h:${q[2]};color:${q[3]}" aria-hidden="true"><use href="#sparkle"/></svg>`).join('')}
      <div class="statrow p" style="--x:0;--y:678;width:calc(var(--u)*1920)">
        <div class="stat"><svg class="badge" aria-hidden="true"><use href="#i-ok"/></svg><b>15</b><span>doğru</span></div>
        <div class="stat"><svg class="badge" aria-hidden="true"><use href="#i-no"/></svg><b>4</b><span>yanlış</span></div>
        <div class="stat"><svg class="badge" viewBox="0 0 64 64" aria-hidden="true"><circle cx="13" cy="48" r="8" style="fill:var(--grass-deep-lip)"/><circle cx="32" cy="38" r="10" style="fill:var(--orange-lip)"/><circle cx="32" cy="35" r="10" style="fill:var(--orange)"/><circle cx="52" cy="22" r="12" style="fill:var(--orange-lip)"/><circle cx="52" cy="19" r="12" style="fill:var(--orange)"/></svg><b>20</b><span>adım</span></div></div>
      ${at(0, 806, '<button type="button" class="cta"><svg aria-hidden="true"><use href="#i-replay"/></svg>Tekrar</button><button type="button" class="cta ghost"><svg aria-hidden="true"><use href="#i-home"/></svg>Menü</button>', 'width:calc(var(--u)*1920);display:flex;justify-content:center;gap:calc(var(--u)*40)').replace('class="p"', 'class="p ctas"')}`,
      onVisible(fig, v) { if (fig._results) fig._results.visible(v); } },
    hero: { mood: 'menu', hoppel: false, html: () => `
      <div class="site-nav">${logo(0, 0, 'sm', 1)}<ul><li><a href="#" data-tr="Oyun" data-en="Game">Oyun</a></li><li><a href="#" data-tr="Nasıl oynanır" data-en="How it works">Nasıl oynanır</a></li><li><a href="#" data-tr="İndir" data-en="Download">İndir</a></li></ul>
        <div class="lang" role="group" aria-label="Dil"><button type="button" class="on" aria-pressed="true">TR</button><button type="button" aria-pressed="false">EN</button></div></div>
      <h1 class="hero-h p" style="--x:110;--y:170;width:calc(var(--u)*1080)" data-tr="Resme bak,&#10;Almanca&#10;kelimeyi bul." data-en="Look at the&#10;picture, find&#10;the German word." >Resme bak,
Almanca
kelimeyi bul.</h1>
      <p class="hero-p p" style="--x:114;--y:538" data-tr="Hoppel, havuca giden yolda der, die ve das öğreten bir resim oyunu. Sınıfta projeksiyonla, iki takım ve altı renkli düğmeyle oynanır." data-en="Hoppel teaches der, die and das on the way to a carrot. Played in class on a projector, two teams, six coloured buttons.">Hoppel, havuca giden yolda der, die ve das öğreten bir resim oyunu. Sınıfta projeksiyonla, iki takım ve altı renkli düğmeyle oynanır.</p>
      ${at(114, 732, '<button type="button" class="cta xl"><svg aria-hidden="true"><use href="#i-download"/></svg><span data-tr="Windows için indir" data-en="Download for Windows">Windows için indir</span></button>')}
      ${at(114, 890, '<div class="hero-badges"><span data-tr="Windows 10 / 11" data-en="Windows 10 / 11">Windows 10 / 11</span><span data-tr="Projeksiyona uygun" data-en="Made for projectors">Projeksiyona uygun</span><span data-tr="Resimli sorular" data-en="Picture questions">Resimli sorular</span></div>')}
      ${bunnyEl('happy', 1260, 300, 500, { cls: 'hero-bunny' })}`,
      onBuild(fig) {
        const apply = l => $$('[data-tr]', fig).forEach(e => { e.textContent = e.dataset[l]; });
        fig.addEventListener('lang', e => apply(e.detail === 'EN' ? 'en' : 'tr'));
        apply('tr');
      } }
  };

  /* confetti: bursts out of the carrot in the bunny's paws, then flutters down and fades. Returns the timeline. */
  function confettiBurst(fig, ox, oy) {
    const ps = $$('.confetti i', fig); if (!ps.length || Motion.reduced) return null;
    gsap.killTweensOf(ps);
    const u = $('.ui', fig).clientWidth / 1920, num = (t, n) => parseFloat(t.style.getPropertyValue(n));
    const tl = gsap.timeline();
    tl.fromTo(ps, { x: (i, t) => (ox - (num(t, '--x') + num(t, '--w') / 2)) * u, y: (i, t) => (oy - (num(t, '--y') + num(t, '--h') / 2)) * u, scale: 0, opacity: 1, rotation: 0 },
      { x: 0, y: 0, scale: 1, rotation: i => (i % 2 ? 1 : -1) * (160 + (i * 29) % 200), duration: .85, ease: 'power3.out', stagger: .008 }, 0)
      .to(ps, { y: 90 * u, rotation: '+=120', duration: 2.6, ease: 'sine.inOut', stagger: .006 }, 1.3)
      .to(ps, { opacity: 0, duration: .7, ease: 'power1.in', stagger: .01 }, 3.2);
    return tl;
  }

  /* garden host: lazily builds a garden for a screen and runs it only while the screen is in view */
  const gardens = [];
  let seedN = 0;
  function gardenHost(fig, mood, extra) {
    const svg = $('svg.garden', fig); let garden = null, vis = false;
    const seed = 7 + (seedN++) * 13;
    const ctl = { get garden() { return garden; }, fig, get visible() { return vis; } };
    fig._ctl = ctl;
    const sync = () => { if (!garden) return; if (Motion.reduced) garden.freeze(); else if (vis) garden.start(); else garden.stop(); };
    ctl.setMood = m => { mood = m; if (garden) garden.setMood(m); };
    ctl.sync = sync;
    onVisible(fig, v => {
      vis = v;
      if (v && !garden) garden = createGarden(svg, { mood, seed, reduced: () => Motion.reduced, hoppel: extra && typeof extra.hoppel === 'boolean' ? extra.hoppel : undefined, hoppelX: extra && extra.hoppelX, fg: extra && extra.fg, meadow: extra && extra.meadow });
      sync();
      if (extra && extra.onVisible) extra.onVisible(fig, v);
    }, '80px');
    gardens.push(ctl);
    return ctl;
  }
  Motion.on(() => gardens.forEach(g => g.sync()));

  function buildScreens() {
    $$('figure.screen[data-screen]').forEach(fig => {
      const def = SCREENS[fig.dataset.screen]; if (!def) return;
      $('.ui', fig).outerHTML = `<div class="ui" style="position:absolute;inset:0">${def.html()}</div>`;
      wireRopes($('.ui', fig), fig);
      if (def.onBuild) def.onBuild(fig);
      gardenHost(fig, def.mood, def);
    });
  }

  /* ---- the flow strip at the top of Screens ---- */
  const FLOW = [
    ['Intro', 's-intro', [[16, 16, 68, 22, 'm'], [28, 48, 44, 6], [30, 84, 40, 8]]],
    ['Start menu', 's-menu', [[8, 10, 36, 10, 'm'], [8, 34, 26, 38], [37, 34, 26, 38], [66, 34, 26, 38], [22, 82, 56, 9]]],
    ['Konular', 's-topics', [[8, 8, 24, 9], ...[0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => [8 + c * 22, 24 + r * 22, 20, 18, (r + c) % 3 === 0 ? 'g' : '']))]],
    ['Adım sayısı', 's-steps', [[38, 10, 24, 38, 'r'], [12, 56, 76, 11], [8, 86, 84, 4, 'd']]],
    ['Hoppel gelir', 's-transition', [[8, 20, 22, 20, 'o'], [34, 30, 14, 14, 'o'], [56, 38, 36, 18], [8, 86, 84, 4, 'd']]],
    ['Tek oyuncu', 's-solo', [[22, 12, 38, 32], [64, 22, 18, 10, 'o'], [26, 50, 30, 8], [6, 62, 28, 15], [36, 62, 28, 15], [66, 62, 28, 15], [8, 90, 84, 4, 'd']]],
    ['İki oyuncu', 's-versus', [[6, 14, 36, 26], [58, 14, 36, 26], [6, 52, 40, 14], [54, 52, 40, 14], [8, 90, 36, 4, 'd'], [56, 90, 36, 4, 'd']]],
    ['Sonuç', 's-results', [[18, 12, 64, 14], [36, 34, 28, 36, 'r'], [24, 80, 22, 10, 'o'], [54, 80, 22, 10]]]
  ];
  function buildFlow() {
    const host = $('#flow'); if (!host) return;
    host.innerHTML = '<ol>' + FLOW.map((f, i) => `<li><a href="#${f[1]}"><span class="th" aria-hidden="true">${f[2].map(r => `<i class="${r[4] || ''}" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%"></i>`).join('')}</span><b>${i + 1} · ${f[0]}</b></a></li>`
      + (i < FLOW.length - 1 ? '<li class="arr" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-arrow-r"/></svg></li>' : '')).join('') + '</ol>'
      + '<p class="flow-side">Yan dal: Start menu → <b>Ayarlar</b> → Düğmeleri tanıt, sonra geri.</p>';
  }

  /* ---- game-start transitions: the small Hoppel from the far background comes to the start of the track ---- */
  /* ---- shared hop: anticipation squash, stretch going up, a real arc (x linear, y power2.out up / power2.in down), landing squash and dust ---- */
  const HOP_DUST = ['#F7EBD0', '#E3D0A6'];
  function makeDust(ui, getU) {
    const fx = $$('.fx.dust', ui); let n = 0;
    return (x, y, cnt, w, col, lift) => {
      const u = getU();
      for (let i = 0; i < cnt; i++) {
        const d = fx[n++ % fx.length]; if (!d) return;
        gsap.killTweensOf(d);
        d.style.setProperty('--x', f1(x + rand(-14, 14) * w / 30)); d.style.setProperty('--y', f1(y)); d.style.setProperty('--w', f1(w * rand(.7, 1.2))); d.style.setProperty('--c', col[0]); d.style.setProperty('--cl', col[1]);
        const dir = i % 2 ? 1 : -1;
        gsap.fromTo(d, { x: 0, y: 0, scale: .4, opacity: .95 }, { x: dir * rand(26, 70) * u * (w / 30), y: -rand(10, lift || 50) * u, scale: 1.3, duration: .55, ease: 'power2.out' });
        gsap.to(d, { opacity: 0, duration: .35, delay: .25, ease: 'power1.in' });
      }
    };
  }
  function hopSeq(tl, at, o) {
    const A = .09, D = o.dur, up = D / 2;
    tl.to(o.sv, { scaleY: .85, scaleX: 1.1, transformOrigin: '50% 100%', duration: A, ease: 'power1.out' }, at)
      .add(() => o.pose('hop'), at + A)
      .to(o.sv, { scaleY: 1.12, scaleX: .92, duration: up * .7, ease: 'power1.out' }, at + A)
      .to(o.sv, { y: -o.height, duration: up, ease: 'power2.out' }, at + A)
      .to(o.sv, { scaleY: 1, scaleX: 1, duration: up * .5, ease: 'sine.inOut' }, at + A + up * .7)
      .to(o.sv, { y: 0, duration: up, ease: 'power2.in' }, at + A + up);
    o.move(tl, at + A, D);
    const L = at + A + D;
    tl.add(() => { o.pose('play'); if (o.land) o.land(); }, L)
      .to(o.sv, { scaleY: .86, scaleX: 1.1, duration: .07, ease: 'power1.out' }, L)
      .to(o.sv, { scaleY: 1, scaleX: 1, duration: .3, ease: 'back.out(3)' }, L + .07);
    return L + .37 - at;
  }
  function hopIn(o) {
    const sv = $('svg', o.bun), N = 4, durs = [.3, .32, .34, .38], u = o.u, from = o.from, end = o.end;
    const P = i => { const e = Math.pow(i / N, 1.25); return { x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e, s: Math.pow(from.s, 1 - i / N) }; };
    const off = p => ({ x: (p.x - end.x) * u, y: (p.y - end.y) * u, s: p.s });
    const tl = gsap.timeline(), a0 = off(P(0));
    tl.set(o.bun, { opacity: 1, x: a0.x, y: a0.y, scale: a0.s }, 0).set(sv, { scaleX: 1, scaleY: 1, y: 0, transformOrigin: '50% 100%' }, 0);
    let at = .05;
    for (let i = 0; i < N; i++) {
      const b = off(P(i + 1)), pe = P(i + 1);
      at += hopSeq(tl, at, { sv, height: 62 * b.s * u, dur: durs[i], pose: o.pose, move: (t_, t, d) => t_.to(o.bun, { x: b.x, y: b.y, scale: b.s, duration: d, ease: 'none' }, t), land: () => o.dust(pe.x, pe.y, 3, 30 * pe.s + 8, HOP_DUST, 40) }) + .08;
    }
    return tl;
  }

  /* the win hop: the reverse of hopIn. From the carrot the bunny hops back toward the far hill, smaller with every hop, nibbling on landing:
     o.set(k) shows nibble pose k, o.crumbs() flicks the crumbs, o.dust(x, y, n, w, col, lift) puffs dust. */
  function hopOut(o) {
    const sv = $('svg', o.bun), N = 4, durs = [.38, .34, .32, .3], u = o.u, from = o.from, cur = o.cur;
    const P = i => { const e = Math.pow(i / N, 1.25); return { x: from.x + (cur.x - from.x) * e, y: from.y + (cur.y - from.y) * e, s: Math.pow(from.s, 1 - i / N) }; };
    const off = p => ({ x: (p.x - cur.x) * u, y: (p.y - cur.y) * u, s: p.s });
    const tl = gsap.timeline();
    tl.set(sv, { scaleX: 1, scaleY: 1, y: 0, transformOrigin: '50% 100%' }, 0);
    let at = .05, k = 0;
    for (let j = 0; j < N; j++) {
      const i = N - 1 - j, b = off(P(i)), pe = P(i), sm = (P(i).s + P(i + 1).s) / 2;
      at += hopSeq(tl, at, { sv, height: 62 * sm * u, dur: durs[j], pose: () => o.set(k), move: (t_, t, d) => t_.to(o.bun, { x: b.x, y: b.y, scale: b.s, duration: d, ease: 'none' }, t),
        land: () => { k = Math.min(3, k + 1); o.set(k); o.crumbs(); o.dust(pe.x, pe.y, 3, 30 * pe.s + 8, HOP_DUST, 40); } }) + .1;
    }
    return tl;
  }

  const DUST = HOP_DUST, DIRT = ['#A8743C', '#7E5128'];
  function transFx(k) {
    const fx = Array.from({ length: 10 }, () => '<i class="fx dust"></i>').join('');
    if (k === 'b') return `<div class="hole" style="--x:230;--y:925" aria-hidden="true"></div>
      <div class="tb-clip" style="--x:105;--y:661;--w:250;--h:268"><div class="bunny tb" style="--x:60;--y:100;--w:130;--h:164" aria-hidden="true"><svg viewBox="0 0 200 252"><use data-b data-pose="idle" href="#b-b-idle" width="200" height="252"/></svg></div></div>
      ${bunnyEl('idle', 165, 761, 130, { cls: 'tbf' })}<div class="mound" style="--x:230;--y:925" aria-hidden="true"></div>${fx}`;
    return bunnyEl('idle', 165, 761, 130, { cls: 'tb' }) + fx;
  }
  const TRANS = {
    a: { hoppelX: 725, desc: 'The camera pushes in on the faraway bunny (the scene scales up around his feet), then pulls back out to the game layout while he hops to the start of the track. About 2.1 s.' },
    b: { hoppelX: 725, desc: 'He digs a hole far away (dirt puffs) and vanishes; a mound runs toward the viewer, growing, and he pops out of a hole at the start of the track. About 2.2 s.' },
    c: { hoppelX: 725, desc: 'He hops toward the camera, bigger with every hop (anticipation squash, stretch, a real arc, landing squash, dust puffs) and lands on the start of the track. About 2 s.' }
  };
  function initTransition(fig, k, ctl) {
    const ui = $('.ui', fig), svg = $('svg.garden', fig), fx = $$('.fx.dust', ui);
    const bun = $('.tb', ui), bunFar = $('.tbf', ui), hole = $('.hole', ui), mound = $('.mound', ui);
    const topEls = $$('.round, .pill, .chip-top', ui).map(e => e.closest('.p') || e);
    const cards = $$('.answers .answer', ui), pebbles = $$('.pebble', ui), carrot = $('.carrot', ui), flightEl = $('[data-flight]', ui), qp = $('.qpill', ui).closest('.p');
    const ALL = [...topEls, ...cards, ...pebbles, carrot, flightEl, qp];
    const END = { x: 230, y: SOLO_Y };
    let tl = null, started = false;
    const U = () => fig.clientWidth / 1920;
    const bsvg = () => $('svg', bun);

    const reset = g => {
      if (tl) tl.kill(); tl = null;
      gsap.killTweensOf([svg, bun, bunFar, hole, mound, bsvg(), ...fx, ...ALL].filter(Boolean));
      gsap.set(svg, { scale: 1, clearProps: 'transform' });
      gsap.set(ALL, { opacity: 0, y: 0, scale: 1 });
      gsap.set(bun, { opacity: 0, x: 0, y: 0, scale: 1 }); gsap.set(bsvg(), { scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' });
      if (bunFar) gsap.set(bunFar, { opacity: 0 });
      if (hole) gsap.set(hole, { opacity: 0, scale: 1 });
      if (mound) gsap.set(mound, { opacity: 0, x: 0, y: 0, scale: 1 });
      gsap.set(fx, { opacity: 0 });
      poseOf(bun, 'idle');
      if (g) { g.setMood('menu'); g.setHoppel(null); }
    };
    const dustAt = makeDust(ui, U);
    const px = (p, u) => ({ x: (p.x - END.x) * u, y: (p.y - END.y) * u, s: p.s });
    const reveal = at => {
      tl.fromTo(topEls, { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'back.out(1.6)', stagger: .05 }, at)
        .fromTo(pebbles, { scale: 0, opacity: 1 }, { scale: 1, duration: .3, ease: 'back.out(3)', stagger: .012 }, at + .1)
        .fromTo(carrot, { scale: 0, opacity: 1, transformOrigin: '50% 100%' }, { scale: 1, duration: .4, ease: 'back.out(2.5)' }, at + .3)
        .fromTo(qp, { scale: .8, opacity: 0 }, { scale: 1, opacity: 1, duration: .4, ease: 'back.out(1)' }, at + .6)
        .set(flightEl, { opacity: 1 }, at + .2).add(planeArrival(flightEl), at + .2)
        .fromTo(cards, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'power3.out', stagger: .07 }, at + .75);
    };
    const play = () => {
      const g = ctl.garden; if (!g) return;
      reset(g);
      const u = U(), pos = g.hoppelPos(true), s0 = pos.h / SOLO_BH;
      if (Motion.reduced) {
        g.setHoppel(false); g.setMood('game');
        tl = gsap.timeline().to(bun, { opacity: 1, duration: .3 }, 0).to([...topEls, ...cards, ...pebbles, carrot, flightEl, qp], { opacity: 1, duration: .3 }, 0).add(() => poseOf(bun, 'play'));
        return;
      }
      tl = gsap.timeline();
      if (k === 'a') {
        const Z = 3.2;
        gsap.set(svg, { transformOrigin: `${f1(pos.x * u)}px ${f1(pos.y * u)}px` });
        tl.to(svg, { scale: Z, duration: 1, ease: 'power2.inOut' }, 0)
          .add(() => { g.setHoppel(false); g.setMood('game', .25); const a = px({ x: pos.x, y: pos.y, s: s0 * Z }, u); gsap.set(bun, { opacity: 1, x: a.x, y: a.y, scale: a.s }); gsap.set(bsvg(), { transformOrigin: '50% 100%' }); }, 1)
          .to(svg, { scale: 1, duration: 1.1, ease: 'power3.inOut' }, 1);
        hopSeq(tl, 1.0, { sv: bsvg(), height: 150 * u, dur: 1.0, pose: p => poseOf(bun, p), move: (t_, t, d) => t_.to(bun, { x: 0, y: 0, scale: 1, duration: d, ease: 'none' }, t), land: () => dustAt(END.x, END.y, 4, 44, DUST, 40) });
        reveal(1.3);
      } else if (k === 'c') {
        tl.add(() => { g.setHoppel(false); g.setMood('game'); }, 0);
        tl.add(hopIn({ bun, from: { x: pos.x, y: pos.y, s: s0 }, end: END, u, pose: p => poseOf(bun, p), dust: dustAt }), 0);
        reveal(.8);
      } else {
        const a0 = px({ x: pos.x, y: pos.y, s: s0 }, u);
        tl.add(() => { g.setHoppel(false); g.setMood('game'); gsap.set(bunFar, { opacity: 1, x: a0.x, y: a0.y, scale: a0.s, transformOrigin: '50% 100%' }); poseOf(bunFar, 'idle'); }, 0)
          .to(bunFar, { rotation: 6, duration: .06, yoyo: true, repeat: 5, ease: 'sine.inOut' }, .02)
          .add(() => dustAt(pos.x, pos.y, 4, 22, DIRT, 40), .08).add(() => dustAt(pos.x, pos.y, 4, 22, DIRT, 40), .26)
          .to(bunFar, { scaleY: .04, scaleX: a0.s * 1.25, opacity: 0, duration: .18, ease: 'power2.in' }, .38)
          .add(() => dustAt(pos.x, pos.y, 5, 26, DIRT, 46), .38)
          .set(mound, { opacity: 1, x: a0.x, y: a0.y, scale: .3 }, .45)
          .to(mound, { scale: 1, duration: .85, ease: 'sine.inOut' }, .45);
        const mo = { t: 0 };
        tl.to(mo, { t: 1, duration: .85, ease: 'sine.inOut', onUpdate() { const t = mo.t; gsap.set(mound, { x: a0.x * (1 - t), y: a0.y * (1 - t) - Math.sin(t * 26) * 5 * u * t }); if (Math.random() < .22) dustAt(pos.x + (END.x - pos.x) * t, pos.y + (END.y - pos.y) * t, 1, 14 + 12 * t, DIRT, 24); } }, .45)
          .to(hole, { opacity: 1, scale: 1, duration: .2, ease: 'back.out(2)' }, 1.2)
          .to(mound, { scaleY: .15, opacity: 0, duration: .22, ease: 'power2.in' }, 1.3)
          .add(() => dustAt(END.x, END.y, 7, 28, DIRT, 70), 1.3)
          .add(() => poseOf(bun, 'hop'), 1.32)
          .fromTo(bun, { opacity: 1, y: 176 * u, scale: 1 }, { y: 0, duration: .5, ease: 'back.out(1.8)', immediateRender: false }, 1.32)
          .fromTo(bsvg(), { scaleY: 1.12, scaleX: .94, transformOrigin: '50% 100%' }, { scaleY: 1, scaleX: 1, duration: .35, ease: 'back.out(3)', immediateRender: false }, 1.72)
          .add(() => poseOf(bun, 'play'), 1.86)
          .to(hole, { opacity: 0, duration: .35 }, 2.1);
        tl.set(bun, { opacity: 1 }, 1.32);
        reveal(1.1);
      }
    };
    reset(null);
    $(`[data-trans-replay="${k}"]`).addEventListener('click', play);
    Motion.on(() => { if (started) play(); });
    return { play, onVisible(f, v) { if (v && !started) { started = true; play(); } } };
  }
  function buildTransitions() {
    $$('figure.screen[data-trans]').forEach(fig => {
      const k = fig.dataset.trans;
      $('.ui', fig).outerHTML = `<div class="ui" style="position:absolute;inset:0">${soloHTML({ bunny: false, done: 0, dust: false })}${transFx(k)}</div>`;
      wireRopes($('.ui', fig), fig);
      const holder = { hoppelX: TRANS[k].hoppelX };
      const ctl = gardenHost(fig, 'menu', holder);
      const t = initTransition(fig, k, ctl);
      holder.onVisible = t.onVisible;
    });
  }

  /* ---- versus: each team's bunny can hop one pebble (same hop as solo) ---- */
  function initVersus(fig) {
    const ui = $('.ui', fig), U = () => ui.clientWidth / 1920, dustAt = makeDust(ui, U);
    const T = [{ ox: 0, done: 9, pill: $('.pill.blue > span:last-child', ui) }, { ox: 960, done: 6, pill: $('.pill.red > span:last-child', ui) }];
    const buns = $$('.bunny', ui), tracks = $$('.track', ui);
    T.forEach((t, i) => { t.bun = buns[i]; t.sv = $('svg', t.bun); t.stones = $$('.pebble', tracks[i]); t.busy = false; });
    const xFor = (t, d) => t.ox + 150 + 640 * d / 15 - 52;
    const paint = t => t.stones.forEach((st, i) => st.classList.toggle('done', i < t.done));
    const hop = i => {
      const t = T[i]; if (t.busy) return; t.busy = true;
      const from = t.done, nd = from >= 15 ? 0 : from + 1, setPose = p => poseOf(t.bun, p);
      if (Motion.reduced) { t.done = nd; gsap.set(t.bun, { '--x': xFor(t, nd) }); paint(t); t.pill.textContent = nd; t.busy = false; return; }
      const u = U(), tl = gsap.timeline({ onComplete: () => { t.busy = false; } });
      if (nd === 0) { t.done = 0; gsap.to(t.bun, { '--x': xFor(t, 0), duration: .6, ease: 'power2.inOut' }); paint(t); t.pill.textContent = 0; t.busy = false; return; }
      gsap.killTweensOf(t.sv); gsap.set(t.sv, { y: 0, scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' });
      hopSeq(tl, 0, { sv: t.sv, height: 58 * u, dur: .4, pose: setPose, move: (t_, tt, d) => t_.to(t.bun, { '--x': xFor(t, nd), duration: d, ease: 'none' }, tt), land: () => { dustAt(xFor(t, nd) + 52, SOLO_Y, 3, 26, HOP_DUST, 32); t.done = nd; paint(t); t.pill.textContent = nd; if (!Motion.reduced) gsap.fromTo(t.stones[nd - 1], { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(3)' }); } });
    };
    $('#versus-blue').addEventListener('click', () => hop(0));
    $('#versus-red').addEventListener('click', () => hop(1));
  }

  /* ---- the playable solo screen ---- */
  function initSolo(fig) {
    const ST = 20, BWd = 130, BHd = SOLO_BH, QS = [
      { pic: 'apple', opts: ['der Apfel', 'die Katze', 'das Haus'], c: 0 }, { pic: 'carrot', opts: ['das Brot', 'die Karotte', 'der Kuchen'], c: 1 },
      { pic: 'apple', opts: ['die Birne', 'der Pilz', 'der Apfel'], c: 2 }, { pic: 'carrot', opts: ['die Karotte', 'die Gurke', 'der Kohl'], c: 0 }];
    const ui = $('.ui', fig), bun = $('.solo-bunny', ui), cards = $$('.answers .answer', ui), stones = $$('.pebble', ui), flightEl = $('[data-flight]', ui), plane = $('.plane', flightEl), sign = $('.sign', flightEl), signSvg = $('svg', sign), signUse = $('use', signSvg);
    const scoreEl = $('[data-score]', ui), bobEl = $('.bob', flightEl);
    let done = 9, q = 0, locked = false, vis = false, timers = [];
    const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
    const xFor = d => SOLO_X0 + (SOLO_X1 - SOLO_X0) * d / ST - BWd / 2;
    const setPose = p => poseOf(bun, p);
    const paint = anim => {
      stones.forEach((s, i) => { const was = s.classList.contains('done'); s.classList.toggle('done', i < done); if (anim && !was && i < done && !Motion.reduced) gsap.fromTo(s, { scale: 0 }, { scale: 1, duration: .3, ease: 'back.out(3)' }); });
      scoreEl.textContent = done;
    };
    const place = () => { gsap.set(bun, { '--x': xFor(done), '--y': SOLO_Y - BHd, x: 0, y: 0, scale: 1, opacity: 1 }); paint(false); };
    const showQ = first => {
      const Q = QS[q];
      cards.forEach((c, i) => { c.classList.remove('is-correct', 'is-wrong'); c.replaceChild(new DOMParser().parseFromString(wordHTML(Q.opts[i]), 'text/html').body.firstChild, $('.word', c)); });
      const swap = () => { const P = PIC[Q.pic]; signSvg.setAttribute('viewBox', P[0]); signUse.setAttribute('href', '#' + Q.pic); sign.style.setProperty('--iw', P[1]); sign.style.setProperty('--ih', P[2]); };
      locked = true; cards.forEach(c => c.classList.add('is-locked'));
      let arrive = 0;
      if (first) { swap(); gsap.set(flightEl, { xPercent: 0, opacity: 1 }); }
      else if (Motion.reduced) { gsap.timeline().to(flightEl, { opacity: 0, duration: .15, onComplete: swap }).to(flightEl, { opacity: 1, duration: .25 }); arrive = 400; }
      else {
        gsap.timeline().to(plane, { rotation: -7, duration: .2, ease: 'power1.out' }, 0).to(flightEl, { xPercent: 110, duration: .5, ease: 'power2.in' }, 0).add(swap).add(planeArrival(flightEl));
        gsap.fromTo(cards, { y: 24 }, { y: 0, duration: .4, ease: 'power3.out', stagger: .05, delay: .5 }); arrive = 1400;
      }
      later(() => { locked = false; cards.forEach(c => c.classList.remove('is-locked')); setPose('play'); }, arrive + 750);
    };
    const U = () => ui.clientWidth / 1920, dustAt = makeDust(ui, U), bsv = $('svg', bun);
    const hop = nd => {
      if (Motion.reduced) { gsap.to(bun, { '--x': xFor(nd), duration: .3, ease: 'power2.out' }); setPose('happy'); return; }
      const u = U(), x0 = xFor(done), cx = xFor(nd) + BWd / 2;
      gsap.killTweensOf(bsv); gsap.set(bsv, { y: 0, scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' });
      const tl = gsap.timeline();
      hopSeq(tl, 0, { sv: bsv, height: 70 * u, dur: .42, pose: setPose, move: (t_, t, d) => t_.to(bun, { '--x': xFor(nd), duration: d, ease: 'none' }, t), land: () => dustAt(cx, SOLO_Y, 3, 30, HOP_DUST, 36) });
    };
    /* wrong answer: the same arc as a right hop, lower and shorter, back one pebble (or a small hop in place at 0), sad pose throughout.
       He is drawn front-on, so he keeps facing forward. The way back runs on transform x and is committed to --x on landing. */
    const hopBack = nd => {
      setPose('sad');
      if (Motion.reduced) { gsap.killTweensOf(bun); gsap.set(bun, { '--x': xFor(nd), x: 0 }); return; }
      const u = U(), x0 = xFor(done), dx = (xFor(nd) - x0) * u, cx = xFor(nd) + BWd / 2;
      gsap.killTweensOf([bun, bsv]); gsap.set(bsv, { y: 0, scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' }); gsap.set(bun, { '--x': x0, x: 0 });
      hopSeq(gsap.timeline(), 0, { sv: bsv, height: (dx ? 38 : 21) * u, dur: dx ? .34 : .26, pose: () => setPose('sad'),
        move: (t_, t, d) => { if (dx) t_.to(bun, { x: dx, duration: d, ease: 'none' }, t); },
        land: () => { gsap.set(bun, { '--x': xFor(nd), x: 0 }); dustAt(cx, SOLO_Y, 2, 24, HOP_DUST, 26); } });
    };
    const goal = $('.carrot.goal', ui), goalSvg = $('svg', goal), qpEl = $('.qpill', ui).closest('.p');
    let winTl = null;
    const startRound = quick => {
      timers.forEach(clearTimeout); timers = [];
      if (winTl) { winTl.kill(); winTl = null; }
      gsap.killTweensOf([flightEl, plane, sign, bun, bsv, goalSvg, goal, qpEl, ...cards, ...$$('.puff', flightEl)]);
      gsap.set([...cards, qpEl], { clearProps: 'opacity' });
      goal.classList.remove('taken'); gsap.set(goalSvg, { clearProps: 'transform,opacity' }); gsap.set(goal, { clearProps: 'transform' });
      if (!Motion.reduced && vis) gsap.fromTo(goal, { scale: 0, transformOrigin: '50% 100%' }, { scale: 1, duration: .5, ease: 'back.out(2.5)', delay: .3, immediateRender: false, clearProps: 'transform' });
      gsap.set(flightEl, { xPercent: 0, opacity: 1 }); gsap.set(plane, { rotation: 0 }); gsap.set(sign, { x: 0, rotation: 0 }); gsap.set($$('.puff', flightEl), { opacity: 0 }); gsap.set(cards, { y: 0, x: 0 });
      done = 0; q = 0; place(); setPose('idle');
      if (!Motion.reduced && !quick) hopIn({ bun, from: { x: 760, y: 735, s: .46 }, end: { x: xFor(0) + BWd / 2, y: SOLO_Y }, u: U(), pose: setPose, dust: dustAt });
      else setPose('play');
      showQ(!!quick);
    };
    /* win: the last hop lands beside the carrot, he picks it up, then hops back toward the far hill (the reverse of the start hop), smaller each time, nibbling on every landing */
    const finish = () => {
      if (Motion.reduced) { setPose('nib2'); gsap.set(goalSvg, { opacity: 0 }); goal.classList.add('taken'); later(startRound, 2300); return; }
      const u = U(), gx = GOAL_X + 50 - 80, bx = gx - BWd / 2, k = { v: 0 };
      gsap.killTweensOf(bsv); gsap.set(bsv, { y: 0, scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' });
      winTl = gsap.timeline({ onComplete: startRound });
      const t = hopSeq(winTl, 0, { sv: bsv, height: 64 * u, dur: .45, pose: setPose, move: (t_, tt, d) => t_.to(bun, { '--x': bx, duration: d, ease: 'none' }, tt), land: () => dustAt(gx, SOLO_Y, 4, 28, HOP_DUST, 36) });
      winTl.to([...cards, qpEl, flightEl], { opacity: 0, duration: .35, ease: 'power1.in', stagger: .04 }, t)
        .add(() => setPose('win'), t)
        .to(goalSvg, { x: -78 * u, y: 10 * u, scale: .5, transformOrigin: '50% 50%', duration: .42, ease: 'power2.in' }, t + .08)
        .add(() => { goal.classList.add('taken'); setPose('nib0'); gsap.set(goalSvg, { opacity: 0 }); }, t + .5)
        .to(bsv, { scaleY: .92, scaleX: 1.06, duration: .1, ease: 'power1.out' }, t + .5).to(bsv, { scaleY: 1, scaleX: 1, duration: .32, ease: 'back.out(3)' }, t + .6)
        .add(hopOut({ bun, from: { x: 760, y: 735, s: .46 }, cur: { x: gx, y: SOLO_Y }, u, set: n => setPose('nib' + n), crumbs: () => crumbsAt(dustAt, bun, ui), dust: dustAt }), t + 1.0);
      winTl.to({}, { duration: .6 });
    };
    const answer = k => {
      if (locked) return; locked = true;
      const Q = QS[q], picked = cards[k - 1], right = cards[Q.c];
      if (k - 1 === Q.c) {
        picked.classList.add('is-correct');
        if (!Motion.reduced) { gsap.from($('.mark-ok', picked), { scale: 0, duration: .3, ease: 'back.out(2.5)' }); popCard(picked); }
        const nd = Math.min(ST, done + 1); hop(nd); done = nd; later(() => paint(true), 400);
        if (done >= ST) { later(finish, 700); return; }
      } else {
        picked.classList.add('is-wrong'); right.classList.add('is-correct');
        if (!Motion.reduced) { gsap.from($('.mark-no', picked), { scale: 0, duration: .3, ease: 'back.out(2.5)' }); popCard(picked); }
        const nd = Math.max(0, done - 1);
        hopBack(nd); done = nd; paint(false);
      }
      later(() => { q = (q + 1) % QS.length; showQ(false); }, 1200);
    };
    cards.forEach((c, i) => c.addEventListener('click', () => answer(i + 1)));
    document.addEventListener('keydown', e => { if (!vis || e.target.closest('input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const k = +e.key; if (k >= 1 && k <= 3) { e.preventDefault(); answer(k); } });
    $('#solo-right').addEventListener('click', () => answer(QS[q].c + 1));
    $('#solo-wrong').addEventListener('click', () => answer(((QS[q].c + 1) % 3) + 1));
    $('#solo-reset').addEventListener('click', () => { startRound(); });
    $('#solo-win').addEventListener('click', () => {
      startRound(true); timers.forEach(clearTimeout); timers = [];
      cards.forEach(c => c.classList.remove('is-locked', 'is-correct', 'is-wrong'));
      done = ST - 1; place(); setPose('play'); locked = false; answer(QS[q].c + 1);
    });
    const bobTween = () => { gsap.killTweensOf(bobEl); if (!Motion.reduced && vis) gsap.to(bobEl, { yPercent: -.9, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 }); else gsap.set(bobEl, { yPercent: 0 }); };
    onVisible(fig, v => { vis = v; bobTween(); });
    Motion.on(bobTween);
    place(); showQ(true);
  }

  /* ---- the results screen: rays, title letters, sparkles, confetti burst, and the bunny nibbling the carrot it holds ---- */
  const CRUMB = ['#FF9F1C', '#DD7A00'];
  function mouthOf(bun, ui) {
    const r = bun.getBoundingClientRect(), ur = ui.getBoundingClientRect(), u = ui.clientWidth / 1920;
    return { x: (r.left + r.width * .5 - ur.left) / u, y: (r.top + r.height * .53 - ur.top) / u, w: r.width / u };
  }
  const crumbsAt = (dustAt, bun, ui) => { const m = mouthOf(bun, ui); dustAt(m.x, m.y + m.w * .06, 5, Math.max(8, m.w * .04), CRUMB, Math.max(24, m.w * .12)); };
  function initResults(fig) {
    const ui = $('.ui', fig), bun = $('.win-bunny', ui), bsv = $('svg', bun), rays = $('.rays', ui), title = $('[data-title]', ui);
    const sparks = $$('.twinkle', ui), stats = $$('.stat', ui), ctas = $('.ctas', ui);
    const U = () => ui.clientWidth / 1920, dustAt = makeDust(ui, U), setPose = p => poseOf(bun, p);
    const WIN = { blue: { t: 'Mavi kazandı!', c: 'var(--b1)', l: 'var(--b1-lip)', mk: true }, red: { t: 'Kırmızı kazandı!', c: 'var(--b4)', l: 'var(--b4-lip)', mk: true }, solo: { t: 'Kazandın!', c: 'var(--orange)', l: 'var(--orange-lip)', mk: false } };
    let vis = false, cur = 'blue', tl = null, loops = [], confCall = null;
    const letters = () => $$('.ch:not(.sp)', title), parts = () => [rays, ...letters(), bsv, ...sparks, ...stats, ctas, ...$$('.confetti i', ui)];
    const stop = () => {
      if (tl) tl.kill(); tl = null; loops.forEach(l => l.kill()); loops = []; if (confCall) confCall.kill(); confCall = null;
      gsap.killTweensOf(parts()); gsap.set(parts(), { clearProps: 'transform,opacity' });
    };
    const nibbleLoop = () => {
      const t = gsap.timeline({ repeat: -1 }), g = (k, i) => 1.2 + i * .95;
      t.add(() => setPose('nib0'), 0);
      [1, 2, 3].forEach((k, i) => {
        const a = g(k, i);
        t.to(bsv, { scaleY: .93, scaleX: 1.05, transformOrigin: '50% 100%', duration: .1, ease: 'power1.out' }, a - .1)
          .add(() => { setPose('nib' + k); crumbsAt(dustAt, bun, ui); }, a)
          .to(bsv, { scaleY: 1, scaleX: 1, duration: .32, ease: 'back.out(3)' }, a);
      });
      t.to(bsv, { scaleY: .9, scaleX: 1.08, duration: .14, ease: 'power2.out' }, 4.5).add(() => setPose('nib0'), 4.64).to(bsv, { scaleY: 1, scaleX: 1, duration: .5, ease: 'elastic.out(1,.4)' }, 4.64).set({}, {}, 5.4);
      return t;
    };
    const burstLoop = () => { const c = confettiBurst(fig, 960, 560); if (c) loops.push(c); confCall = gsap.delayedCall(7, burstLoop); };
    const enter = () => {
      stop(); const u = U();
      if (Motion.reduced) { setPose('nib1'); return; }
      tl = gsap.timeline();
      tl.fromTo(rays, { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1.1, ease: 'power2.out' }, 0)
        .fromTo(letters(), { y: -90 * u, scale: .3, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: .6, ease: 'back.out(2.2)', stagger: .05 }, .1)
        .fromTo(bsv, { scale: .5, opacity: 0, transformOrigin: '50% 100%' }, { scale: 1, opacity: 1, duration: .6, ease: 'back.out(2)' }, .3)
        .fromTo(sparks, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: .4, ease: 'back.out(3)', stagger: .07 }, .7)
        .fromTo(stats, { y: 50 * u, opacity: 0 }, { y: 0, opacity: 1, duration: .45, ease: 'back.out(1.7)', stagger: .1 }, .9)
        .fromTo(ctas, { y: 40 * u, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'power3.out' }, 1.25)
        .add(() => { confCall = gsap.delayedCall(0, burstLoop); }, .55)
        .add(() => {
          loops.push(gsap.to(rays, { rotation: 360, duration: 90, ease: 'none', repeat: -1 }));
          sparks.forEach((s, i) => loops.push(gsap.fromTo(s, { scale: .55, rotation: -10 }, { scale: 1.1, rotation: 14, duration: .9 + (i % 3) * .25, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .13 })));
          loops.push(nibbleLoop());
        }, 1.3);
    };
    const setWinner = k => {
      cur = k; const w = WIN[k];
      title.innerHTML = titleHTML(w.t); title.style.setProperty('--tc', w.c); title.style.setProperty('--tl', w.l);
      const use = $('use', bsv); use.toggleAttribute('data-mk', w.mk); bun.style.color = w.mk ? w.c : ''; poseOf(bun, Motion.reduced ? 'nib1' : 'nib0');
      if (vis) enter();
    };
    const sync = () => { if (!vis) return; enter(); };
    fig._results = { visible(v) { vis = v; if (v) enter(); else stop(); }, replay() { if (vis) enter(); } };
    Motion.on(sync);
    $$('[data-win]').forEach(b => b.addEventListener('click', () => { $$('[data-win]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); setWinner(b.dataset.win); }));
    $('#confetti-replay').addEventListener('click', () => fig._results.replay());
  }

  /* ---- the garden section: mood buttons, pan speed, gust, show-UI overlay ---- */
  function initGardenSection() {
    const wrap = $('#garden-main'), ui = $('#garden-ui');
    ui.innerHTML = soloHTML();
    wireRopes(ui, wrap);
    ui.setAttribute('aria-hidden', 'true'); ui.inert = true;
    const ctl = gardenHost(wrap, 'menu');
    $$('[data-mood]').forEach(b => b.addEventListener('click', () => { $$('[data-mood]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); ctl.setMood(b.dataset.mood); }));
    $$('[data-pan]').forEach(b => b.addEventListener('click', () => { $$('[data-pan]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (ctl.garden) ctl.garden.setPan(b.dataset.pan === 'auto' ? null : +b.dataset.pan); }));
    $('#garden-gust').addEventListener('click', () => { if (ctl.garden) ctl.garden.gust(); });
    $('#garden-ui-toggle').addEventListener('click', e => { const on = !wrap.classList.contains('show-ui'); wrap.classList.toggle('show-ui', on); e.currentTarget.setAttribute('aria-pressed', String(on)); });
  }

  /* ---------------------------------------------------------------- 6. boot ---------------------------------------------------------------- */
  buildSwatches(); buildContrast(); buildBunnies(); buildFlow();
  buildTrackDemos(); buildScreens(); buildTransitions(); initGardenSection();
  initControls(document); initFontRow(); initAnswerDemo(); initPlaneDemo(); initMotionDemos(); initSolo($('figure[data-screen="solo"]')); initVersus($('figure[data-screen="versus"]')); initResults($('figure[data-screen="results"]'));
  applyBunny('b');

  const mt = $('#motion-toggle');
  mt.addEventListener('click', () => { Motion.user = !Motion.user; mt.setAttribute('aria-pressed', String(Motion.user)); Motion.notify(); });
  Motion.sys.addEventListener('change', () => { mt.setAttribute('aria-pressed', String(Motion.reduced)); });
  if (Motion.sys.matches) mt.setAttribute('aria-pressed', 'true');
  Motion.notify();

  /* nav highlight */
  const links = $$('.gnav a');
  const secs = links.map(a => $(a.getAttribute('href')));
  const nio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-here', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(s => s && nio.observe(s));

  window.HoppelGuide = { createGarden, applyBunny, Motion };
})();
