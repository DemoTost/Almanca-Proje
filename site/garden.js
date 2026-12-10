/* Hoppel download site: the living garden (adapted from the approved style guide v2, Hoppel-in-the-distance removed).
   createGarden(svg, { mood, bees, seed, reduced }) draws a 1920x1080 panorama and animates it with GSAP: sun with turning rays and light shafts,
   drifting clouds, bees that visit flowers with faces, wind gusts with leaves, and a slow parallax pan. Only transform / opacity are animated. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const gsap = window.gsap;
  if (!gsap) return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const f1 = n => Math.round(n * 100) / 100;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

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
    site:    { bees: 3, spark: 5, shaft: .85, glow: 1,    sun: 1,    sx: 1655, sy: 172, pan: 14 },
    game:    { bees: 3, spark: 6,  shaft: .6,  glow: .9,   sun: .42,  sx: 770,  sy: 8,  pan: 10 },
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
  let gardenCount = 0;

  function createGarden(svg, opts = {}) {
    const W = 1920, H = 1080;
    const uid = 'gd' + (++gardenCount);
    let mood = MOODS[opts.mood] ? opts.mood : 'menu';
    const beesOpt = opts.bees, FG = opts.fg !== false, MEAD = opts.meadow || null, MAXL = 2;
    let userPan = typeof opts.pan === 'number' ? opts.pan : null;
    const isReduced = () => (typeof opts.reduced === 'function' ? opts.reduced() : !!opts.reduced);
    const sr0 = mulberry(opts.seed || 11);
    const sr = (a, b) => a + sr0() * (b - a);
    let ctx = null, running = false, frozen = false, gustCall = null, last = 0, cam = sr(0, 2400);
    let VX0 = 0, VX1 = W, VY0 = 0, VY1 = H, sunOv = null, BMIN = null;
    const beeY = (lo, hi) => BMIN == null ? VY0 + rand(lo, hi) : rand(BMIN, Math.max(BMIN + 60, 880));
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

    hillLayer('far');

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
      for (const c of clouds) c.g.setAttribute('transform', `translate(${f1(c.x)} ${f1(VY0)})`);
    }
    const tick = () => {
      const t = gsap.ticker.time, dt = clamp(t - last, 0, .1); last = t;
      cam += pan.speed * dt;
      for (const c of clouds) { c.x += (c.v - pan.speed * .1) * dt; if (c.x > VX1 + 40) c.x = VX0 - 440; }
      layout();
      for (const b of bees) {
        if (!b.active) continue;
        if (b.flower) {
          if (b.flower.sx < VX0 + 110) run(() => leaveFlower(b));
          else { const p = landing(b.flower, b.side); b.x = p.x + Math.sin(t * 9 + b.ph) * 1.6; b.y = p.y; }
        }
        const wx = wind.x * (b.flower ? .12 : 1);
        b.g.setAttribute('transform', `translate(${f1(b.x + wx)} ${f1(b.y + Math.sin(t * 2.6 + b.ph) * b.bob)}) scale(1.3)`);
        b.tilt.setAttribute('transform', `rotate(${f1(b.tiltDeg)})`);
      }
    };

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
    const HIVE = { get x() { return VX0 - 280; }, y: 150 };
    const taken = () => flowers.filter(f => f.taken).length;
    const present = () => bees.filter(b => b.state !== 'off').length;
    const enabled = b => bees.indexOf(b) < nBees();
    function freeFlower(b) {
      if (taken() >= MAXL) return null;
      const m = Math.min(200, (VX1 - VX0) * .14), free = flowers.filter(f => !f.taken && f !== b.last && f.sx > VX0 + m && f.sx < VX1 - m);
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
          b.x = a.x; b.y = BMIN == null ? a.y : Math.max(a.y, BMIN);
          const want = clamp(Math.atan2(q.y - a.y, Math.abs(q.x - a.x) + .001) * 57.3 * .4, -16, 16);
          b.tiltDeg += (want - b.tiltDeg) * .1;
        },
        onComplete() { run(done); } });
    }
    function hide(b) { b.state = 'off'; b.active = false; b.flower = null; b.g.setAttribute('display', 'none'); }
    function toHive(b) {
      b.specks.forEach(sp => gsap.to(sp, { opacity: 1, duration: .3 }));
      flyPath(b, { x: HIVE.x, y: beeY(60, 280) }, () => {
        hide(b); b.specks.forEach(sp => gsap.set(sp, { opacity: 0 })); b.loaded = false; b.visits = 0;
        b.back = gsap.delayedCall(rand(5, 14), () => run(() => comeBack(b)));
      }, rand(150, 210));
    }
    function comeBack(b) {
      if (!enabled(b) && present() >= 1) { b.back = gsap.delayedCall(3, () => run(() => comeBack(b))); return; }
      b.state = 'fly'; b.active = true; b.g.setAttribute('display', 'inline');
      b.x = HIVE.x; b.y = beeY(60, 280); b.tiltDeg = 0; b.bob = 3; b.flower = null; b.last = null;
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
      const VW = VX1 - VX0, mid = (VX0 + VX1) / 2;
      const dir = b.x > mid + VW * .1 ? -1 : b.x < mid - VW * .1 ? 1 : (Math.random() < .5 ? -1 : 1);
      const x = clamp(b.x + dir * rand(VW * .23, VW * .52), VX0 + VW * .07, VX1 - VW * .07);
      flyPath(b, { x, y: beeY(110, Math.max(200, (VY1 - VY0) * .5)) }, () => decide(b));
    }
    function startBee(b, delay) {
      b.state = 'fly'; b.active = true; b.g.setAttribute('display', 'inline');
      b.flower = null; b.bob = 3; b.tiltDeg = 0; b.last = null; b.loaded = false; b.visits = 0;
      b.x = rand(VX0 + (VX1 - VX0) * .1, VX1 - (VX1 - VX0) * .1); b.y = beeY(110, 440);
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
    function sparkSpot() { return { x: rand(VX0 + 40, VX1 - 40), y: VY0 + rand(40, Math.max(200, (VY1 - VY0) * .6)) }; }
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
        const vis = trees.filter(t => t.sx > VX0 + 80 && t.sx < VX1 - 80), T = vis.length ? vis[Math.floor(Math.random() * vis.length)] : null;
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
        gsap.set(sw, { x: dir > 0 ? VX0 - 460 : VX1 + 460, y: VY0 + rand(200, 600), scaleX: dir, opacity: 0, svgOrigin: '0 0' });
        gsap.to(sw, { x: dir > 0 ? VX1 + 460 : VX0 - 460, duration: d, ease: 'power1.inOut' });
        gsap.to(sw, { opacity: .6, duration: d * .3 }); gsap.to(sw, { opacity: 0, duration: d * .4, delay: d * .6 });
      });
    }
    const schedGust = first => { gustCall = gsap.delayedCall(first || rand(6, 10), () => run(() => { gust(); schedGust(); })); };

    /* ---- state changes ---- */
    function applyMoodStatic() {
      const M = MOODS[mood];
      const S = sunOv || M;
      gsap.set(sunScale, { scale: S.sun, svgOrigin: '0 0' });
      gsap.set([sunPos, shaftsPos], { x: S.sx, y: S.sy, svgOrigin: '0 0' });
      gsap.set(shaftsAim, { rotation: shaftAim(S.sx, S.sy, (VX0 + VX1) / 2, VY0 + (VY1 - VY0) * .8), svgOrigin: '0 0' });
      gsap.set(shaftsG, { opacity: M.shaft });
    }
    function killAll() {
      if (ctx) { ctx.kill(); ctx = null; }
      if (gustCall) { gustCall.kill(); gustCall = null; }
      gsap.ticker.remove(tick);
      bees.forEach(b => { b.call = b.spark = b.back = null; b.flower = null; b.state = 'off'; });
      const ft = flowers.flatMap(f => [f.head, f.grin, f.smile, f.eyes, f.sway, f.idle]);
      gsap.killTweensOf([...bees, ...bees.flatMap(b => [b.flip, b.wA, b.wB, ...b.specks]), ...pollen, ...leaves.map(l => l.g), ...swooshes, wind, pan, sunScale, sunPos, shaftsPos, shaftsAim, shaftsG, ...sparks.map(s => s.s), ...ft,
        ...tufts.map(t => t.p), ...trees.map(t => t.can)].filter(Boolean));
    }
    function resetPose() {
      tufts.forEach(t => gsap.set(t.p, { rotation: 0, svgOrigin: '0 0' }));
      flowers.forEach(f => {
        gsap.set(f.sway, { rotation: 0, svgOrigin: '0 0' }); gsap.set(f.idle, { rotation: 0, svgOrigin: '0 0' });
        gsap.set(f.head, { rotation: 0, svgOrigin: f.oHead }); gsap.set(f.grin, { opacity: 0, scale: 1, svgOrigin: f.oGrin });
        gsap.set(f.smile, { opacity: 1 }); gsap.set(f.eyes, { scaleY: 1, svgOrigin: f.oEyes }); f.taken = null;
      });
      trees.forEach(t => gsap.set(t.can, { rotation: 0, svgOrigin: t.pv }));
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
      const nb = nBees(), onScreen = flowers.filter(f => f.sx > VX0 + 120 && f.sx < VX1 - 120).sort((a, c) => a.sx - c.sx);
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
        } else { b.x = VX0 + (VX1 - VX0) * (.2 + .3 * i); b.y = BMIN == null ? VY0 + 150 + ((i * 131) % 330) : BMIN + 20 + ((i * 131) % 200); b.specks.forEach(sp => gsap.set(sp, { opacity: 0 })); }
      });
      gsap.ticker.remove(tick); tick();
      sparks.forEach(sp => { if (sp.i < nSpark()) { const z = sparkSpot(); sp.p.setAttribute('transform', `translate(${f1(z.x)} ${f1(z.y)})`); gsap.set(sp.s, { scale: .55 + (sp.i % 3) * .25, opacity: .55 + (sp.i % 2) * .3, rotation: 0, svgOrigin: '0 0' }); } else gsap.set(sp.s, { opacity: 0 }); });
    }
    function setMood(m, dur) {
      if (!MOODS[m] || m === mood) return;
      mood = m; const M = MOODS[m];
      if (running) run(() => {
        const d = dur == null ? .8 : dur;
        const S = sunOv || M;
        gsap.to(sunScale, { scale: S.sun, duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to([sunPos, shaftsPos], { x: S.sx, y: S.sy, duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to(shaftsAim, { rotation: shaftAim(S.sx, S.sy, (VX0 + VX1) / 2, VY0 + (VY1 - VY0) * .8), duration: d, ease: 'sine.inOut', svgOrigin: '0 0' });
        gsap.to(shaftsG, { opacity: M.shaft, duration: 1.2 });
        gsap.to(pan, { speed: panTarget(), duration: 1.6, ease: 'sine.inOut', overwrite: true });
        syncBees(false);
      });
      else if (frozen) freeze(); else applyMoodStatic();
    }
    function setPan(v, dur) {
      userPan = v == null ? null : v;
      if (running) run(() => gsap.to(pan, { speed: panTarget(), duration: dur == null ? 1.2 : dur, ease: 'sine.inOut', overwrite: true }));
    }
    function setView(x0, x1, y0, y1, sun, beeMin) {
      VX0 = x0; VX1 = x1; VY0 = y0; VY1 = y1; sunOv = sun || null; BMIN = beeMin == null ? null : beeMin;
      clouds.forEach((c, i) => { c.x = VX0 - 150 + i * (VX1 - VX0 + 300) / clouds.length; });
      if (frozen) freeze(); else { applyMoodStatic(); layout(); }
    }
    function hold(on) {
      if (!running) return;
      if (on) gsap.ticker.remove(tick);
      else { last = gsap.ticker.time; gsap.ticker.add(tick); }
    }
    function setReduced(on) { if (on) { if (!frozen) freeze(); } else if (frozen) { frozen = false; start(); } }
    function destroy() { stop(); root.remove(); }
    freeze(); frozen = false;   // paint a still frame immediately; start() animates from it
    return { start, stop, freeze, hold, setView, setMood, setPan, gust, setReduced, destroy, get running() { return running; }, get frozen() { return frozen; } };
  }


  /* ---------------------------------------------------------------- page wiring ---------------------------------------------------------------- */
  function boot() {
    const hero = document.querySelector('.hero'), heroSvg = document.getElementById('hero-garden'), shotSvg = document.getElementById('shot-garden');
    if (!hero || !heroSvg) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hg = createGarden(heroSvg, { mood: 'site', seed: 11, bees: window.innerWidth < 700 ? 2 : 3, reduced: () => mq.matches });
    if (shotSvg) createGarden(shotSvg, { mood: 'game', seed: 5, bees: 2 }).freeze();

    /* the svg is "xMidYMax slice": work out which part of the 1920x1080 world is on screen, then tell the garden (bees, clouds, sun stay inside it) */
    function fit() {
      const r = hero.getBoundingClientRect(); if (!r.width || !r.height) return;
      const s = Math.max(r.width / 1920, r.height / 1080), vw = r.width / s, vh = r.height / s, x0 = (1920 - vw) / 2, y0 = 1080 - vh, wide = vw > 1100;
      hero.style.setProperty('--gs', s.toFixed(4));
      const stacked = window.innerWidth <= 900, nav = hero.querySelector('.nav').getBoundingClientRect(), bd = hero.querySelector('.badges').getBoundingClientRect();
      /* stacked layout: the sun sits right of the headline, below the language toggle; bees stay in the band under the text */
      const sun = stacked ? { sun: .5, sx: x0 + vw - 80 / s, sy: y0 + (nav.bottom - r.top + 10) / s + 88 } : { sun: wide ? 1 : .6, sx: x0 + vw - (wide ? 270 : 75), sy: y0 + (wide ? 190 : 170) };
      hg.setView(x0, x0 + vw, y0, 1080, sun, stacked ? y0 + (bd.bottom - r.top + 24) / s : null);
    }
    fit();
    if (mq.matches) hg.freeze(); else hg.start();

    let heroSeen = true, held = false;
    function sync() {
      const hold = !(heroSeen && !document.hidden);
      document.documentElement.classList.toggle('tab-off', document.hidden);
      hero.classList.toggle('is-off', !heroSeen);
      if (hold === held) return;
      held = hold;
      gsap.globalTimeline.paused(hold);
      hg.hold(hold);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => { heroSeen = es[es.length - 1].isIntersecting; sync(); }).observe(hero);
      const watch = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '80px' });
      document.querySelectorAll('[data-watch]').forEach(el => watch.observe(el));
    }
    document.addEventListener('visibilitychange', sync);
    mq.addEventListener('change', () => { if (mq.matches) hg.freeze(); else hg.start(); sync(); });
    let raf = 0;
    const onSize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
    if ('ResizeObserver' in window) new ResizeObserver(onSize).observe(hero); else window.addEventListener('resize', onSize);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
