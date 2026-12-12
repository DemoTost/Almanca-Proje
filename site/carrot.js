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
  hero:   { rx: .12, ry: -.55, rz: -.52, s: 1,    spin: 0, m: { s: 1 } },
  shots:  { rx: .10, ry: 1.2,  rz: .62,  s: 1,    spin: 1 },
  tunnel: { rx: .25, ry: 2.4,  rz: -.9,  s: 1,    spin: 1 },
  rip:    { rx: 0,   ry: .4,   rz: -Math.PI / 2, s: 1, spin: 1 },   // yatay, ucu sola; çapa ekranın sağ dışında, sayfayı yırtmadan önceki bekleyiş
  modes:  { rx: .12, ry: .5,   rz: .38,  s: 1,    spin: 1 },
  faq:    { rx: .10, ry: -.7,  rz: -.45, s: 1,    spin: 0 },
  close:  { rx: 0,   ry: 0,    rz: -2.7, s: 1,   spin: 1 }   // uç yukarı-sola: #b-nib0'daki tutuş
};
// Bir çapaya varış: kaydırma mesafesi (ekran yüksekliği katı) boyunca ilerler.
// Bir sonraki çapa ekran altından görünür görünmez uçuş başlar (daha erken değil: önceki bölüm kendi yerinde sakin kalsın).
const RAMP = { hero: .6, shots: .62, tunnel: .62, rip: .62, modes: .62, faq: .62, close: .7 };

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
  const anchors = [...document.querySelectorAll('[data-carrot]')].map((el) => ({ el, name: el.dataset.carrot }));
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

  // #s-rip sahnesi (main.js doldurur): { w: 0..1 ağırlık, tipX/tipY: yırtığın ucu (ekran px), h: havuç boyu, angle: sayfa eğimi (rad, saat yönü), spin }
  const rip = api.rip || null;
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
      const f = clamp01(1.04 * (1 - (c.y - arriveY) / L));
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
      if (mob) {   // kenar şeridi: uçuşun ortasında merkez ekranın sağ kenarına yakın, küçük ölçek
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
  }

  /* ----- Yumuşatma + çizim ----- */
  const st = { x: 0, y: 0, h: 100, rx: 0, ry: 0, rz: 0, init: false };
  const fx = { vis: 1, enter: 0 };
  let t0 = performance.now(), prev = t0, raf = 0, lastDraw = 0, lastMoveT = 0, lastSy = -1, caught = false, running = true, ripWas = false;

  function frame(now) {
    raf = 0;
    if (document.hidden || !running) return;
    const dt = Math.min(.1, (now - prev) / 1000); prev = now;
    computeTarget();
    if (!st.init) { Object.assign(st, target); st.init = true; }
    // Yırtma sahnesinde (ve girişte/çıkışta bir kare) yumuşatma yok: uç yırtıkla birebir kalmalı. Geçişler havuç ekran dışındayken olur.
    const ripOn = !!(rip && rip.w > 0);
    if (ripOn || ripWas) KEYS.forEach((key) => { st[key] = target[key]; });
    ripWas = ripOn;
    const k = 1 - Math.exp(-dt * 11);
    let moving = 0;
    for (const key of KEYS) { const d = target[key] - st[key]; moving += Math.abs(d) / (key === 'h' ? 40 : key.length === 1 ? 20 : .05); st[key] += d * k; }
    if (scrollY !== lastSy) { lastSy = scrollY; lastMoveT = now; }
    const calm = moving < .02 && now - lastMoveT > 1500 && fx.vis === 1 && fx.enter === 1;
    // sakin durumda (sadece bob/sallanma) 30 fps yeter
    if (calm && now - lastDraw < 33) { raf = requestAnimationFrame(frame); return; }
    lastDraw = now;

    // yakalama: son çapaya tam varınca bir kez bildir, geri dönünce serbest bırak
    if (!caught && target.last >= 1) { caught = true; api.arrive && api.arrive(); }
    else if (caught && target.last < .9) { caught = false; api.leave && api.leave(); }

    const T = (now - t0) / 1000;
    const bob = Math.sin(T * 1.6) * 4 * target.idle;
    const sway = Math.sin(T * 1.1) * .2 * target.idle;
    const sc = Math.max(.0001, fx.vis * fx.enter);
    const px = st.x, py = st.y + bob;
    carrot.position.set((px - W / 2) * wpp, -(py - H / 2) * wpp, 0);
    carrot.scale.setScalar(st.h * wpp / MODEL_H * sc);
    carrot.rotation.set(st.rx, st.ry + sway + (1 - fx.enter) * Math.PI * 2, st.rz);
    carrot.visible = sc > .002;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && running && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', kick);
  addEventListener('scroll', kick, { passive: true });

  // WebGL bağlamı kaybolursa SVG yedeğe dön
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; canvas.remove(); api.fail && api.fail(); });

  // Gölgelendiriciler paralel derlensin: ana iş parçacığı ilk karede kilitlenmesin (>100 ms uzun görev olmasın).
  // (uzantı yoksa three konsola uyarı yazar; o durumda ilk karede senkron derlenir)
  if (renderer.extensions.has('KHR_parallel_shader_compile')) { try { await renderer.compileAsync(scene, camera); } catch (e) { /* senkron derlenir */ } }
  if (!running) throw new Error('context lost');

  // giriş: ölçekle + bir tur dönerek belir
  if (typeof gsap !== 'undefined') gsap.to(fx, { enter: 1, duration: 1.1, ease: 'back.out(1.5)', delay: .1 });
  else fx.enter = 1;
  kick();

  return {
    hide() { if (typeof gsap !== 'undefined') gsap.to(fx, { vis: 0, duration: .15, ease: 'power2.in', overwrite: true }); else fx.vis = 0; kick(); },
    show() { if (typeof gsap !== 'undefined') gsap.to(fx, { vis: 1, duration: .3, ease: 'back.out(2)', overwrite: true }); else fx.vis = 1; kick(); },
    // test/hata ayıklama için anlık durum
    state: () => ({ ...st, target: { ...target }, W, H, caught })
  };
}
