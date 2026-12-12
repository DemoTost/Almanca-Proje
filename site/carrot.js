/* Hoppel · yolculuk yapan 3B havuç (ES modülü, main.js tembel yükler).
   Tek sabit canvas; havuç her bölümdeki [data-carrot] çapasının o anki ekran dikdörtgenine yerleşir.
   Kaydırma, havuçu bir çapadan ötekine "kademeli" taşır (tarama değil: her kare çapaların güncel konumu okunur,
   böylece pin'li ve sticky bölümlerde de doğru çalışır). */
import * as THREE from './vendor/three.module.min.js';

/* ---------- Duruşlar ----------
   rx/ry/rz: radyan (ry: kendi ekseni etrafında dönüş, rz: ekran düzleminde eğim; rz>0 → uç sağa, rz<0 → uç sola).
   s: havuç boyunun çapa yüksekliğine oranı. spin: bu duruşa varırken eklenen tam tur (ry).
   dx/dy: çapa merkezinden piksel kayma (çapa yüksekliği oranı). m: mobil için üzerine yazılan alanlar. */
const POSES = {
  hero:   { rx: .12, ry: -.55, rz: -.34, s: 1,    spin: 0, m: { s: 1 } },
  shots:  { rx: .10, ry: 1.2,  rz: .62,  s: 1,    spin: 1 },
  tunnel: { rx: .25, ry: 2.4,  rz: -.9,  s: 1,    spin: 1 },
  rip:    { rx: 0,   ry: .4,   rz: -Math.PI / 2, s: 1, spin: 1 },   // yatay, ucu sola; çapa ekranın sağ dışında, sayfayı yırtmadan önceki bekleyiş
  modes:  { rx: .12, ry: .5,   rz: .38,  s: 1,    spin: 1 },
  faq:    { rx: .10, ry: -.7,  rz: -.45, s: 1,    spin: 0 },
  close:  { rx: 0,   ry: 0,    rz: -2.7, s: 1,   spin: 1 }   // uç yukarı-sola: #b-nib0'daki tutuş
};
// Bir çapaya varış: kaydırma mesafesi (ekran yüksekliği katı) boyunca ilerler.
// Bir sonraki çapa ekran altından görünür görünmez uçuş başlar (daha erken değil: önceki bölüm kendi yerinde sakin kalsın).
const RAMP = { hero: .6, rip: .62, shots: .62, tunnel: .62, modes: .62, faq: .62, close: .7 };
// Sayfa sırası (DOM sırası değil: resimler katmanı yırtılan sayfanın içinde, kağıdın arkasında durur).
const ORDER = ['hero', 'rip', 'shots', 'tunnel', 'modes', 'faq', 'close'];

const easeIO = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

/* ---------- Model (kodla üretilir) ---------- */
const BODY_LEN = 2.4, BODY_R = .42, LEAF_LEN = .95;
const MODEL_H = BODY_LEN + LEAF_LEN + .05;   // piksel ölçeği için toplam boy

function bodyRadius(t) {
  // t: 0 = omuz, 1 = uç. Yuvarlak omuz, küt (yumuşak) uç, sığ halkalar.
  const tc = .07;
  if (t < tc) return BODY_R * Math.sqrt(Math.max(0, 1 - Math.pow((tc - t) / tc, 2)));
  const u = (1 - t) / (1 - tc);
  const ridges = 1 + .03 * Math.sin(t * Math.PI * 13);
  return BODY_R * Math.pow(u, .72) * ridges;
}

function buildCarrot() {
  const css = getComputedStyle(document.documentElement);
  const col = (name, fb) => (css.getPropertyValue(name).trim() || fb);
  const orange = col('--orange', '#FF9F1C'), lip = col('--orange-lip', '#DD7A00');
  const grass = col('--grass', '#7CCB4E'), grassDeep = col('--grass-deep', '#4FA83A');

  // 3 basamaklı gradyan: düz (flat) çizgi film gölgesi
  const gm = new THREE.DataTexture(Uint8Array.from([24, 135, 238]), 3, 1, THREE.RedFormat);
  gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
  const toon = (c) => new THREE.MeshToonMaterial({ color: new THREE.Color().setStyle(c), gradientMap: gm });

  const root = new THREE.Group();     // pivot: havucun ortası
  const inner = new THREE.Group();
  inner.position.y = BODY_LEN / 2 - (LEAF_LEN + .05) / 2 + 0;   // gövde+yaprak ortası orijine gelsin
  root.add(inner);

  // gövde (tepeden uca; Lathe y artan sırayla bekler → uçtan omuza ver)
  const pts = [];
  const N = 64;
  for (let i = N; i >= 0; i--) { const t = i / N; pts.push(new THREE.Vector2(Math.max(bodyRadius(t), .0001), -t * BODY_LEN)); }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), toon(orange));
  inner.add(body);

  // "Çıkartma" kenarı: krem renkli, hafif şişirilmiş arka yüz kabuğu (siyah çerçeve değil). Turuncu harfin üstünde havucu ayırır,
  // krem zeminde görünmez.
  const hullMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(col('--cream', '#FFF4DC')), side: THREE.BackSide });
  const HULL = .07;
  const hg = body.geometry.clone();
  { const p = hg.attributes.position, n = hg.attributes.normal; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + n.getX(k) * HULL, p.getY(k) + n.getY(k) * HULL, p.getZ(k) + n.getZ(k) * HULL); }
  inner.add(new THREE.Mesh(hg, hullMat));

  // koyu halkalar (oluklar)
  const gMat = toon(lip);
  [.13, .27, .41, .56, .71].forEach((t, i) => {
    const r = bodyRadius(t) * .985, tube = .02 + (i % 2) * .006;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 56), gMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = -t * BODY_LEN;
    inner.add(ring);
  });

  // yapraklar
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(.2, .22, .19, .62, 0, LEAF_LEN);
  leafShape.bezierCurveTo(-.19, .62, -.2, .22, 0, 0);
  const leafGeoBase = new THREE.ExtrudeGeometry(leafShape, { depth: .05, bevelEnabled: false, curveSegments: 14 });
  leafGeoBase.translate(0, 0, -.025);
  const leafMats = [toon(grass), toon(grassDeep)];
  const tops = new THREE.Group(); tops.position.y = -.03; inner.add(tops);
  const fan = [
    { y: 0, tilt: .1, len: 1.12 }, { y: 1.26, tilt: .42, len: .95 }, { y: 2.51, tilt: .5, len: 1 },
    { y: 3.77, tilt: .46, len: .9 }, { y: 5.03, tilt: .38, len: 1.02 }
  ];
  fan.forEach((f, i) => {
    const g = leafGeoBase.clone();
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + .22 * y * y); }   // dışa doğru hafif kavis
    g.computeVertexNormals();
    const leaf = new THREE.Mesh(g, leafMats[i % 2]);
    leaf.rotation.z = -f.tilt;
    leaf.scale.set(1, f.len, 1);
    const hull = new THREE.Mesh(g, hullMat);
    hull.rotation.z = -f.tilt; hull.scale.set(1.3, f.len * 1.07, 2.6);
    const arm = new THREE.Group(); arm.rotation.y = f.y; arm.add(leaf, hull);
    tops.add(arm);
  });
  // gövde-yaprak birleşimi: küçük koyu yeşil kapak
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(grassDeep));
  cap.position.y = -.01; cap.scale.y = .8; inner.add(cap);

  root.rotation.order = 'ZXY';
  return root;
}

/* ---------- Başlatma ---------- */
export async function init(api) {
  const gsap = window.gsap;
  if (!gsap || !gsap.ticker) throw new Error('no gsap');
  const ord = (n) => { const k = ORDER.indexOf(n); return k < 0 ? 99 : k; };
  const anchors = [...document.querySelectorAll('[data-carrot]')].map((el) => ({ el, name: el.dataset.carrot })).sort((a, b) => ord(a.name) - ord(b.name));
  if (!anchors.length) throw new Error('no anchors');
  const mobMQ = matchMedia('(max-width: 719px)');

  const canvas = document.createElement('canvas');
  canvas.id = 'carrot-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (e) { canvas.remove(); throw e; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const CAM_Z = 10;
  camera.position.set(0, 0, CAM_Z);

  // Işık: sıcak gökyüzü / krem zemin + sol-üstten tek yönlü ışık. Şiddetler π ile çarpılır (fiziksel ışık birimi).
  scene.add(new THREE.HemisphereLight(0xFFF1D6, 0xFFEAC8, Math.PI * .62));
  const sun = new THREE.DirectionalLight(0xFFFFFF, Math.PI * .45);
  sun.position.set(-3, 4, 5);
  scene.add(sun);

  const carrot = buildCarrot();
  scene.add(carrot);

  let W = 1, H = 1, wpp = 1;
  function resize() {
    W = document.documentElement.clientWidth || innerWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    wpp = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / H;   // z=0'da piksel başına dünya birimi
  }
  resize();
  addEventListener('resize', resize);

  /* ----- Hedef durumu hesapla (her kare) ----- */
  const spinTotals = [];
  { let acc = 0; anchors.forEach((a, i) => { acc += (POSES[a.name]?.spin || 0); spinTotals[i] = acc * Math.PI * 2; }); }
  const poseOf = (a) => { const p = POSES[a.name] || POSES.hero; return mobMQ.matches && p.m ? { ...p, ...p.m } : p; };

  // #s-rip sahnesi (main.js doldurur): { w: 0..1 ağırlık, tipX/tipY: yırtığın ucu (ekran px), h: havuç boyu, angle: sayfa eğimi (rad, saat yönü), spin,
  //   after: havuç sahneden çıktı, f: çıkıştan resimlerin başlığına uçuş ilerlemesi (0..1), exitX/exitY: çıkış anındaki havuç merkezi (ekran px) }
  const rip = api.rip || null;
  // Açılış sahnesi (main.js doldurur): { hold: havuç bekler (görünmez, etkileşim kapalı), drive: havuç açılış oyuncusu,
  //   w: 0..1 ağırlık (1 = uç tam (tipX, tipY)'de, 0 = normal çapa), tipX/tipY: uç (ekran px), h: boy, rx/ry/rz: duruş, sx/sy: ezilme, snap: bir kare yumuşatmasız }
  const intro = api.intro || null;
  const KEYS = ['x', 'y', 'h', 'rx', 'ry', 'rz'];
  const target = { x: 0, y: 0, h: 100, rx: 0, ry: 0, rz: 0, idle: 1, last: 0 };
  const rects = anchors.map(() => ({ x: 0, y: 0, h: 0 }));

  function computeTarget() {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const sy = scrollY;
    // her çapanın güncel merkezi
    anchors.forEach((a, i) => {
      const r = a.el.getBoundingClientRect();
      rects[i].x = r.left + r.width / 2; rects[i].y = r.top + r.height / 2; rects[i].h = r.height;
    });
    // Çapası ekrandan çıkan havuç onunla birlikte gider (içerik üstünde 'park etmez').
    // Mobilde uçuşlar sağ kenar şeridinden geçer: gövde metninin ortasından asla geçmez.
    const mob = mobMQ.matches;
    let P = null, lastE = 1;
    anchors.forEach((a, i) => {
      const pose = poseOf(a), c = rects[i];
      const ah = Math.max(8, c.h * pose.s);
      const A = { x: c.x, y: c.y, h: ah, rx: pose.rx, ry: pose.ry + spinTotals[i], rz: pose.rz };
      if (!P) { P = A; return; }
      // varış: çapa ekranın %40 çizgisine (veya sayfa sonunda duracağı yere) gelince tamamlanır
      const cyEnd = c.y + sy - maxScroll;
      const arriveY = Math.max(.4 * H, cyEnd + 6);
      const L = (RAMP[a.name] || 1) * H;
      let f = clamp01(1.04 * (1 - (c.y - arriveY) / L));
      if (a.name === 'shots' && rip) {
        // Resimler katmanı pin'in içinde: çapası hep ekranda. Uçuşu pin ilerlemesi sürer; havuç yırtıktan çıktığı yerden (sol dış) başlar.
        f = rip.f;
        if (rip.after) P = { x: rip.exitX, y: rip.exitY, h: rip.h, rx: 0, ry: rip.spin, rz: -Math.PI / 2 - rip.angle };
      }
      const e = easeIO(f);
      if (i === anchors.length - 1) lastE = f;
      if (e <= 0) return;
      const dx = A.x - P.x, dy = A.y - P.y, dist = Math.hypot(dx, dy) || 1;
      const arc = Math.sin(Math.PI * e) * Math.min(dist * .18, .16 * H);   // hafif kavisli uçuş
      const nx = -dy / dist, ny = dx / dist;
      const ph = lerp(Math.log(P.h), Math.log(A.h), e);
      const bell = Math.sin(Math.PI * e);
      let x = lerp(P.x, A.x, e) + nx * arc;
      let hh = Math.exp(ph) * (1 + .16 * bell);
      if (mob && !(a.name === 'shots' && rip)) {   // kenar şeridi: uçuşun ortasında merkez ekranın sağ kenarına yakın, küçük ölçek
        const h2 = Math.exp(ph) * (1 - .2 * bell);
        const lane = W + h2 * .1, w = Math.min(1, bell * 1.8);
        x = lerp(x, lane, w); hh = h2;
      }
      P = {
        x, y: lerp(P.y, A.y, e) + (mob ? 0 : ny * arc),
        h: hh,
        rx: lerp(P.rx, A.rx, e), ry: lerp(P.ry, A.ry, e), rz: lerp(P.rz, A.rz, e)
      };
    });
    Object.assign(target, P);
    target.idle = 1 - smooth((lastE - .5) / .5);   // yakalanma yaklaşırken bob/sallanma sönsün
    target.last = lastE;
    if (rip && rip.w > 0) {
      // Yırtma sahnesi havucun yerini alır: yatay, ucu sola, uç yırtığın ucuna tam oturur. Sahne dışında w = 0.
      const w = rip.w, ca = Math.cos(rip.angle), sa = Math.sin(rip.angle);
      const R = { x: rip.tipX + ca * rip.h / 2, y: rip.tipY + sa * rip.h / 2, h: rip.h, rx: 0, ry: rip.spin, rz: -Math.PI / 2 - rip.angle };
      KEYS.forEach((k) => { target[k] = lerp(target[k], R[k], w); });
      target.idle *= 1 - w;
    }
    if (intro && intro.drive && intro.w > 0) {
      // Açılış: uç ekrandaki çarpma noktasına oturur; w azalınca havuç hafif kavisle kahraman çapasına uçar.
      const w = intro.w, srz = Math.sin(intro.rz), crz = Math.cos(intro.rz);
      const R = { x: intro.tipX - srz * intro.h / 2, y: intro.tipY - crz * intro.h / 2, h: intro.h, rx: intro.rx, ry: intro.ry, rz: intro.rz };
      const dx = R.x - target.x, dy = R.y - target.y, dist = Math.hypot(dx, dy) || 1;
      const arc = Math.sin(Math.PI * w) * Math.min(dist * .15, .14 * H) * (w < 1 ? 1 : 0);
      KEYS.forEach((k) => { target[k] = lerp(target[k], R[k], w); });
      target.x += (-dy / dist) * arc; target.y += (dx / dist) * arc;
      target.idle *= 1 - w;
    }
  }

  /* ----- Yumuşatma + çizim ----- */
  const st = { x: 0, y: 0, h: 100, rx: 0, ry: 0, rz: 0, init: false };
  const fx = { vis: 1, enter: 0 };
  let t0 = performance.now(), prev = t0, on = false, ready = false, enterDone = false, introWas = false, lastDraw = 0, lastMoveT = 0, lastSy = -1, caught = false, running = true, ripWas = false;

  /* ----- Etkileşim: üzerine gel (titrer), tut ve sürükle (hıza göre eğilir/döner), bırak (fırlar, yaylanarak geri döner) -----
     Tuval pointer-events:none kalır; vuruş testi belge düzeyinde, son çizilen havucun ekran şekline (kapsül) karşı yapılır.
     Havucun asıl yeri (kaydırma koreografisi) st'de kalır; etkileşim üstüne binen bir ofset/açı katmanıdır (I). */
  const TAU = Math.PI * 2, html = document.documentElement;
  const I = { ox: 0, oy: 0, vx: 0, vy: 0, a: 0, av: 0, y: 0, yv: 0, g: 0, drag: false, pid: -1, gx: 0, gy: 0, px: 0, py: 0, sx: 0, sy: 0, t0: 0, moved: 0, wobT: -9, hover: false, cool: 0, active: false };
  const mouse = { x: -9999, y: -9999, ign: true };
  const view = { cx: -9999, cy: -9999, h: 0, rz: 0 };   // son karede çizilen havuç (ekran px)
  const blocked = () => !!(rip && (rip.w > 0 || ripWas)) || !!(intro && (intro.hold || intro.drive)) || caught || target.last >= .96 || fx.enter < 1 || fx.vis < 1 || !carrot.visible;
  const ignore = (t) => !!(t && t.closest && t.closest('#dock, #menu, #loader'));
  const nowT = () => (performance.now() - t0) / 1000;

  // Kapsül: eksen boyunca yarıçap profili (uçta ince, omuzda kalın, yaprakta daralır). Birim: havuç boyu.
  function hit(x, y, pad) {
    const hh = view.h; if (!hh) return false;
    const dx = x - view.cx, dy = y - view.cy, ax = -Math.sin(view.rz), ay = -Math.cos(view.rz);
    const s = (dx * ax + dy * ay) / hh, d = Math.abs(-dx * ay + dy * ax) / hh, pp = pad / hh;
    if (s < -.5 - pp || s > .5 + pp) return false;
    const r = s < .206 ? .03 + .105 * Math.pow(clamp01((s + .5) / .706), .72) : .03 + .115 * (1 - clamp01((s - .206) / .294));
    return d <= r + pp;
  }
  const setCursor = (mode) => { html.classList.toggle('carrot-grab', mode === 1); html.classList.toggle('carrot-grabbing', mode === 2); };

  function endDrag(e, thrown) {
    if (!I.drag) return;
    I.drag = false;
    try { html.releasePointerCapture(I.pid); } catch (err) { /* yakalama yok */ }
    document.body.style.userSelect = '';
    const click = e && e.type === 'pointerup' && I.moved < 7 && performance.now() - I.t0 < 450;
    if (thrown === false) { I.vx = I.vy = I.av = I.yv = 0; }
    else if (click) { I.yv += 26 * (I.vx < 0 ? -1 : 1); I.av += (Math.random() < .5 ? -1 : 1) * 2.4; I.vy -= 420; I.wobT = nowT(); }   // tık: hızlı dönüş + küçük zıplama
    else { I.av = clamp11(I.vx * .0042, 15); I.yv = clamp11(I.vx * .006 + I.vy * .0015, 22); }                                         // fırlatma: hıza göre dönüş
    setCursor(mouse.ign ? 0 : hit(mouse.x, mouse.y, 6) ? 1 : 0);
    kick();
  }
  const clamp11 = (v, m) => Math.max(-m, Math.min(m, v));

  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button > 0 || I.drag || blocked() || ignore(e.target)) return;
    if (!hit(e.clientX, e.clientY, e.pointerType === 'touch' ? 22 : 6)) return;
    e.preventDefault(); e.stopPropagation();
    I.drag = true; I.pid = e.pointerId;
    I.gx = e.clientX - view.cx; I.gy = e.clientY - view.cy;
    I.px = I.sx = e.clientX; I.py = I.sy = e.clientY; I.t0 = performance.now(); I.moved = 0;
    I.vx = I.vy = I.av = I.yv = 0;
    try { html.setPointerCapture(e.pointerId); } catch (err) { /* yakalama yok */ }
    document.body.style.userSelect = 'none';
    setCursor(2); kick();
  }, true);
  // Dokunmatikte havucun üstünden başlayan hareket sayfayı kaydırmasın
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || blocked() || ignore(e.target)) return;
    const t = e.touches[0];
    if (hit(t.clientX, t.clientY, 22)) e.preventDefault();
  }, { passive: false });
  addEventListener('pointermove', (e) => {
    if (I.drag) {
      if (e.pointerId !== I.pid) return;
      I.px = e.clientX; I.py = e.clientY; I.moved = Math.max(I.moved, Math.hypot(e.clientX - I.sx, e.clientY - I.sy));
      kick(); return;
    }
    if (e.pointerType === 'touch') return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.ign = ignore(e.target);
    kick();
  }, { passive: true });
  html.addEventListener('pointerleave', () => { mouse.ign = true; setCursor(0); I.hover = false; });
  addEventListener('pointerup', (e) => { if (e.pointerId === I.pid) endDrag(e); });
  addEventListener('pointercancel', (e) => { if (e.pointerId === I.pid) endDrag(e, true); });
  addEventListener('blur', () => endDrag(null, true));

  // Fizik (sabit adım): ofset yayı + açı yayı (en yakın tam tura çeker, böylece fırlatılan havuç birkaç tur atıp dik durur)
  function physics(dt) {
    if (I.drag) {
      const tx = I.px - I.gx - st.x, ty = I.py - I.gy - st.y, k = 1 - Math.exp(-dt * 26);
      const nx = I.ox + (tx - I.ox) * k, ny = I.oy + (ty - I.oy) * k, kv = 1 - Math.exp(-dt * 14);
      I.vx += ((nx - I.ox) / dt - I.vx) * kv; I.vy += ((ny - I.oy) / dt - I.vy) * kv;
      I.ox = nx; I.oy = ny;
      const kt = 1 - Math.exp(-dt * 10);
      I.a += (clamp11(I.vx * .00045, .7) - I.a) * kt;
      I.y += (clamp11(I.vx * .0007, 1) - I.y) * (1 - Math.exp(-dt * 8));
      I.g += (1 - I.g) * (1 - Math.exp(-dt * 14));
      return;
    }
    I.vx += (-40 * I.ox - 7.2 * I.vx) * dt; I.vy += (-40 * I.oy - 7.2 * I.vy) * dt;
    I.ox += I.vx * dt; I.oy += I.vy * dt;
    I.av += (-26 * (I.a - Math.round(I.a / TAU) * TAU) - 2.6 * I.av) * dt; I.a += I.av * dt;
    I.yv += (-20 * (I.y - Math.round(I.y / TAU) * TAU) - 2.2 * I.yv) * dt; I.y += I.yv * dt;
    I.g += (0 - I.g) * (1 - Math.exp(-dt * 10));
  }
  function settled() {
    const ta = Math.round(I.a / TAU) * TAU, ty = Math.round(I.y / TAU) * TAU;
    if (Math.abs(I.ox) + Math.abs(I.oy) < .3 && Math.abs(I.vx) + Math.abs(I.vy) < 4 && Math.abs(I.a - ta) < .004 && Math.abs(I.av) < .05 && Math.abs(I.y - ty) < .004 && Math.abs(I.yv) < .05 && I.g < .01) {
      I.ox = I.oy = I.vx = I.vy = I.a = I.av = I.y = I.yv = I.g = 0; return true;
    }
    return false;
  }

  // gsap.ticker üzerinde tek döngü: sekme gizliyken söner, kick() uyandırır
  function frame() {
    const now = performance.now();
    if (document.hidden || !running) { stop(); return; }
    if (!ready) return;
    const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    // giriş: açılışta (drive) havuç hazır belirir; açılış yoksa ya da bittiyse ölçekle + bir tur dönerek girer
    if (!enterDone) {
      if (intro && intro.drive) { enterDone = true; gsap.killTweensOf(fx, 'enter'); fx.enter = 1; }
      else if (!intro || !intro.hold) { enterDone = true; gsap.to(fx, { enter: 1, duration: 1.1, ease: 'back.out(1.5)', delay: .1 }); }
    }
    computeTarget();
    if (!st.init) { Object.assign(st, target); st.init = true; }
    // Yırtma sahnesinde (ve girişte/çıkışta bir kare) yumuşatma yok: uç yırtıkla birebir kalmalı. Geçişler havuç ekran dışındayken olur.
    const ripOn = !!(rip && rip.w > 0), introOn = !!(intro && intro.drive && intro.w > 0);
    if (ripOn || ripWas || introOn || introWas || (intro && intro.snap)) { KEYS.forEach((key) => { st[key] = target[key]; }); if (intro) intro.snap = false; }
    ripWas = ripOn; introWas = introOn;
    const k = 1 - Math.exp(-dt * 11);
    let moving = 0;
    for (const key of KEYS) { const d = target[key] - st[key]; moving += Math.abs(d) / (key === 'h' ? 40 : key.length === 1 ? 20 : .05); st[key] += d * k; }
    if (scrollY !== lastSy) { lastSy = scrollY; lastMoveT = now; }

    // etkileşim: engelliyse (yırtma sahnesi, yakalama, giriş) her şey sıfırlanır
    if (blocked()) {
      if (I.drag) endDrag(null, false);
      if (I.ox || I.oy || I.a || I.y || I.g || I.hover) { I.ox = I.oy = I.vx = I.vy = I.a = I.av = I.y = I.yv = I.g = 0; I.hover = false; setCursor(0); }
    } else {
      if (!I.drag && !mouse.ign) {   // üzerine gelme: imleç + küçük titreme
        const over = hit(mouse.x, mouse.y, 6);
        if (over !== I.hover) {
          I.hover = over; setCursor(over ? 1 : 0);
          if (over && nowT() - I.wobT > .6) I.wobT = nowT();
        }
      }
      let rest = dt; while (rest > 1e-4) { const sd = Math.min(rest, .016); physics(sd); rest -= sd; }
      if (!I.drag) settled();
    }
    const wt = nowT() - I.wobT, wob = wt < 1.6 ? Math.exp(-wt * 4.2) : 0;
    I.active = I.drag || I.g > 0 || I.ox !== 0 || I.oy !== 0 || I.a !== 0 || I.y !== 0 || wob > .01;

    const calm = moving < .02 && now - lastMoveT > 1500 && fx.vis === 1 && fx.enter === 1 && !I.active;
    // sakin durumda (sadece bob/sallanma) 30 fps yeter
    if (calm && now - lastDraw < 33) return;
    lastDraw = now;

    // yakalama: son çapaya tam varınca bir kez bildir, geri dönünce serbest bırak
    if (!caught && target.last >= 1) { caught = true; api.arrive && api.arrive(); }
    else if (caught && target.last < .9) { caught = false; api.leave && api.leave(); }

    const T = (now - t0) / 1000;
    const bob = Math.sin(T * 1.6) * 4 * target.idle * (1 - I.g);
    const sway = Math.sin(T * 1.1) * .2 * target.idle;
    const sc = Math.max(.0001, fx.vis * fx.enter) * (1 + .08 * I.g);
    const px = st.x + I.ox, py = st.y + I.oy + bob;
    const wz = Math.sin(wt * 17) * wob * .16, wy = Math.sin(wt * 13 + 1) * wob * .35;
    carrot.position.set((px - W / 2) * wpp, -(py - H / 2) * wpp, 0);
    const sk = st.h * wpp / MODEL_H * sc, isq = introOn && intro.sx ? intro.sx : 1, isy = introOn && intro.sy ? intro.sy : 1;
    carrot.scale.set(sk * isq, sk * isy, sk * isq);
    carrot.rotation.set(st.rx, st.ry + sway + I.y + wy + (1 - fx.enter) * Math.PI * 2, st.rz + I.a + wz);
    carrot.visible = sc > .002;
    view.cx = px; view.cy = py; view.h = st.h * sc; view.rz = st.rz + I.a + wz;
    renderer.render(scene, camera);
  }
  const kick = () => { if (!on && running && !document.hidden) { prev = performance.now(); on = true; gsap.ticker.add(frame); } };
  const stop = () => { if (on) { gsap.ticker.remove(frame); on = false; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else kick(); });
  addEventListener('scroll', kick, { passive: true });

  // WebGL bağlamı kaybolursa SVG yedeğe dön
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; stop(); canvas.remove(); api.fail && api.fail(); });

  // Gölgelendiriciler paralel derlensin: ana iş parçacığı ilk karede kilitlenmesin (>100 ms uzun görev olmasın).
  // (uzantı yoksa three konsola uyarı yazar; o durumda ilk karede senkron derlenir)
  if (renderer.extensions.has('KHR_parallel_shader_compile')) { try { await renderer.compileAsync(scene, camera); } catch (e) { /* senkron derlenir */ } }
  if (!running) throw new Error('context lost');

  ready = true;
  kick();

  return {
    hide() { gsap.to(fx, { vis: 0, duration: .15, ease: 'power2.in', overwrite: true }); kick(); },
    show() { gsap.to(fx, { vis: 1, duration: .3, ease: 'back.out(2)', overwrite: true }); kick(); },
    // test/hata ayıklama için anlık durum
    state: () => ({ ...st, target: { ...target }, W, H, caught, grab: { ox: I.ox, oy: I.oy, a: I.a, y: I.y, drag: I.drag, hover: I.hover }, view: { ...view } })
  };
}
