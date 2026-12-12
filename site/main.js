/* Hoppel site: tek klasik script (defer). 3B havuç ayrı modül (carrot.js), tembel yüklenir.
   Her bölümün kendi init fonksiyonu var; dışarıya sadece window.Hoppel açılır. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  // GSAP yüklenemezse sayfa yine de okunur kalsın (perde kalksın, her şey statik).
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') { root.classList.remove('loading', 'js'); return; }
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const clamp = gsap.utils.clamp;
  const smooth = (x) => { x = clamp(0, 1, x); return x * x * (3 - 2 * x); };

  /* ------------------------------------------------------------------
     Ortak: sadece ekrandayken ve sekme görünürken çalışan rAF döngüsü
     ------------------------------------------------------------------ */
  function visibleLoop(el, fn) {
    let vis = false, raf = 0;
    const tick = (t) => { raf = 0; if (!vis || document.hidden) return; fn(t); raf = requestAnimationFrame(tick); };
    const kick = () => { if (!raf && vis && !document.hidden) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; kick(); }, { rootMargin: '120px' }).observe(el);
    document.addEventListener('visibilitychange', kick);
    return kick;
  }

  // Sabitlenmiş (pin) bölümlerde doğru başlangıca kaydırır; diğerlerinde bölümün üstüne.
  // Pin'in içindeki alt bölümler (örn. #s-shots) data-pin-u ile pin ilerlemesinin o noktasına gider.
  function scrollToSection(id, behavior) {
    const el = document.getElementById(id); if (!el) return;
    const host = ScrollTrigger.getAll().find((st) => st.pin && (st.pin === el || st.pin.contains(el)));
    const u = host && host.pin !== el ? parseFloat(el.dataset.pinU) || 0 : 0;
    const y = host ? host.start + (host.end - host.start) * u : el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: Math.max(0, y), behavior: behavior || (reduce ? 'auto' : 'smooth') });
  }

  /* ------------------------------------------------------------------
     Dil: TR / EN
     ------------------------------------------------------------------ */
  const META = {
    tr: { title: 'Hoppel — Almanca kelime oyunu', desc: 'Hoppel: resme bak, Almanca kelimeyi bul. Windows için ücretsiz indir.', loc: 'tr_TR' },
    en: { title: 'Hoppel — German word game', desc: 'Hoppel: look at the picture, find the German word. Free download for Windows.', loc: 'en_US' }
  };
  const langCbs = [];
  const curLang = () => (root.lang === 'en' ? 'en' : 'tr');
  let whereUpdate = () => {};
  const whereSub = { on: false };   // #s-rip içinde resim aşamasına geçildi mi (dock etiketi)

  function initLang() {
    const setMeta = (sel, attr, v) => { const el = $(sel); if (el) el.setAttribute(attr, v); };
    const apply = (l, save) => {
      const m = META[l], K = l === 'tr' ? 'Tr' : 'En';
      root.lang = l;
      document.title = m.title;
      setMeta('meta[name="description"]', 'content', m.desc);
      setMeta('meta[property="og:title"]', 'content', m.title);
      setMeta('meta[property="og:description"]', 'content', m.desc);
      setMeta('meta[property="og:locale"]', 'content', m.loc);
      setMeta('meta[name="twitter:title"]', 'content', m.title);
      setMeta('meta[name="twitter:description"]', 'content', m.desc);
      $('#lang').textContent = l === 'tr' ? 'EN' : 'TR';
      $$('[data-aria-tr]').forEach((el) => el.setAttribute('aria-label', el.dataset['aria' + K]));
      $$('[data-alt-tr]').forEach((el) => el.setAttribute('alt', el.dataset['alt' + K]));
      if (save) { try { localStorage.setItem('hoppel-site-lang', l); } catch (e) { /* özel mod */ } }
      whereUpdate();
      langCbs.forEach((cb) => cb(l));
    };
    apply(curLang(), false);
    $('#lang').addEventListener('click', () => {
      apply(curLang() === 'tr' ? 'en' : 'tr', true);
      // Metin uzunlukları değişti: pin/tetik konumlarını yeniden hesapla.
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    // 3B havuç modülü için küçük köprü
    window.Hoppel = { reduce, lang: curLang, onLang: (cb) => { langCbs.push(cb); } };
  }

  /* ------------------------------------------------------------------
     Yükleme perdesi
     ------------------------------------------------------------------ */
  function initLoader(fontsReady) {
    const loader = $('#loader');
    return new Promise((resolve) => {
      if (reduce || !loader || !root.classList.contains('loading')) { root.classList.remove('loading'); resolve(); return; }
      const wait = new Promise((r) => setTimeout(r, 700));
      const cap = new Promise((r) => setTimeout(r, 2500));
      Promise.race([Promise.all([fontsReady, wait]), cap]).then(() => {
        const letters = $$('#loader-mark span');
        const tl = gsap.timeline({
          onComplete: () => {
            root.classList.remove('loading');
            gsap.set(loader, { clearProps: 'all' });
            ScrollTrigger.refresh();
          }
        });
        tl.to(letters, { y: -34, rotation: () => gsap.utils.random(-8, 8), duration: .2, ease: 'power2.out', stagger: .05 })
          .to(letters, { y: 0, rotation: 0, duration: .5, ease: 'bounce.out', stagger: .05 }, '<+=.2')
          .to(loader, { yPercent: -100, duration: .9, ease: 'power3.inOut' }, '+=.1')
          .call(resolve, null, '<+=.4'); // intro, perde yarı yoldayken başlasın
      });
    });
  }

  /* ------------------------------------------------------------------
     01 · Hero
     ------------------------------------------------------------------ */
  function initHero() {
    const bunny = $('#bunny'), letters = $$('#wordmark span');

    // Tavşan "O" harfinin üstünde. offset* değerleri transformdan etkilenmez (giriş animasyonu sırasında da doğru).
    function placeBunny() {
      const o = letters[1], w = bunny.offsetWidth;
      bunny.style.left = (o.offsetLeft + o.offsetWidth / 2 - w / 2) + 'px';
      bunny.style.top = (o.offsetTop - w * 1.26 + o.offsetHeight * 0.16) + 'px';
    }
    placeBunny();

    let hopping = false;
    bunny.addEventListener('click', () => {
      if (hopping) return; hopping = true;
      const use = $('use', bunny); use.setAttribute('href', '#b-happy');
      const tl = gsap.timeline({ onComplete: () => { hopping = false; use.setAttribute('href', '#b-play'); } });
      tl.to(bunny, { scaleY: .82, scaleX: 1.12, duration: .12, ease: 'power2.out' })
        .to(bunny, { y: '-=70%', scaleY: 1.08, scaleX: .94, rotation: -6, duration: .32, ease: 'power2.out' })
        .to(bunny, { y: 0, scaleY: 1, scaleX: 1, rotation: 0, duration: .34, ease: 'bounce.out' })
        .to(letters[1], { scaleY: .9, duration: .08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, '-=.2');
    });
    letters.forEach((el) => el.addEventListener('pointerenter', () => {
      if (reduce || gsap.isTweening(el)) return;
      gsap.timeline().to(el, { y: '-6%', scaleY: 1.05, duration: .16, ease: 'power2.out' }).to(el, { y: 0, scaleY: 1, duration: .5, ease: 'elastic.out(1, .4)' });
    }));

    // Çıkartmalar: sürükle ve fırlat
    $$('.sticker').forEach((el, i) => {
      gsap.set(el, { rotation: [-8, 6, -4][i] });
      let sx, sy, ox, oy, lx, vx = 0;
      el.addEventListener('pointerdown', (e) => {
        el.setPointerCapture(e.pointerId); gsap.killTweensOf(el);
        sx = e.clientX; sy = e.clientY; ox = gsap.getProperty(el, 'x'); oy = gsap.getProperty(el, 'y'); lx = e.clientX;
        gsap.to(el, { scale: 1.08, duration: .15 }); el.style.zIndex = 5;
      });
      el.addEventListener('pointermove', (e) => {
        if (!el.hasPointerCapture(e.pointerId)) return;
        vx = e.clientX - lx; lx = e.clientX;
        gsap.set(el, { x: ox + e.clientX - sx, y: oy + e.clientY - sy, rotation: clamp(-25, 25, vx * 1.5) });
      });
      el.addEventListener('pointerup', () => {
        gsap.to(el, { scale: 1, rotation: gsap.utils.random(-10, 10), duration: .7, ease: 'elastic.out(1, .45)' });
        el.style.zIndex = '';
      });
    });

    // Fareden kaçan çimen
    const grassSvg = $('#grass'), NS = 'http://www.w3.org/2000/svg';
    let blades = [], gw = 0, gh = 0, mx = -9999, my = -9999;
    const cols = ['var(--grass)', 'var(--grass-deep)', 'var(--grass-lip)'];
    function buildGrass() {
      gw = grassSvg.clientWidth; gh = grassSvg.clientHeight;
      grassSvg.setAttribute('viewBox', `0 0 ${gw} ${gh}`);
      grassSvg.innerHTML = ''; blades = [];
      const n = Math.round(gw / 7);
      for (let i = 0; i < n; i++) {
        const p = document.createElementNS(NS, 'path');
        const back = i % 3 !== 0;
        const b = { x: (i + Math.random()) * (gw / n), h: gh * (back ? .38 + Math.random() * .3 : .55 + Math.random() * .45), w: 5 + Math.random() * 5, lean: 0, v: 0, ph: Math.random() * 6.28, el: p };
        p.setAttribute('fill', cols[back ? (i % 2 ? 2 : 1) : 0]);
        (back ? grassSvg.insertBefore(p, grassSvg.firstChild) : grassSvg.appendChild(p));
        blades.push(b);
      }
      if (reduce) drawGrass(0);
    }
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    root.addEventListener('pointerleave', () => { mx = my = -9999; });
    const t0 = performance.now();
    function drawGrass(now) {
      const r = grassSvg.getBoundingClientRect();
      const px = mx - r.left, py = my - r.top, t = (now - t0) / 1000;
      for (const b of blades) {
        let target = reduce ? 0 : Math.sin(t * 1.4 + b.ph + b.x * .004) * b.h * .08;
        const dx = b.x - px, near = 190;
        if (!reduce && Math.abs(dx) < near && py > gh - b.h - 60 && py < gh + 40) target += Math.sign(dx || 1) * (1 - Math.abs(dx) / near) * b.h * .38;
        b.v += (target - b.lean) * .05; b.v *= .82; b.lean += b.v;
        const tipX = b.x + b.lean, tipY = gh - Math.sqrt(Math.max(b.h * b.h - b.lean * b.lean * .6, b.h * b.h * .2));
        b.el.setAttribute('d', `M${b.x - b.w} ${gh} Q${b.x - b.w * .3 + b.lean * .3} ${gh - b.h * .55} ${tipX} ${tipY} Q${b.x + b.w * .5 + b.lean * .35} ${gh - b.h * .5} ${b.x + b.w} ${gh}Z`);
      }
    }
    buildGrass();
    if (!reduce) visibleLoop($('#s-start'), drawGrass);

    // Giriş animasyonu: duraklatılmış kurulur (başlangıç hali hemen uygulanır), perde kalkarken oynar.
    const intro = gsap.timeline({ paused: true });
    if (!reduce) {
      intro.from(letters, { yPercent: 110, rotation: () => gsap.utils.random(-14, 14), duration: .9, ease: 'back.out(1.5)', stagger: .07 }, 0)
        .from(bunny, { yPercent: 60, scaleY: .3, opacity: 0, duration: .7, ease: 'back.out(2.2)' }, .75)
        .from('.sticker', { scale: 0, rotation: '+=40', duration: .7, ease: 'back.out(2)', stagger: .1 }, .9)
        .from('.hero-copy > *', { y: 24, opacity: 0, duration: .6, stagger: .08, ease: 'power2.out', clearProps: 'transform' }, .6)
        .from('#dock', { y: 120, duration: .8, ease: 'back.out(1.4)' }, 1.1);
    }

    return { play: () => intro.play(), relayout: () => { placeBunny(); buildGrass(); } };
  }

  /* ------------------------------------------------------------------
     02b · Oyundan kareler: yırtığın ardından kartlar üstüne uçar
     Kendi pin'i yok: #s-rip'in pin'i sürer (initRip her güncellemede ctl.set(p, copyO) çağırır).
     p: 0..1 uçuş ilerlemesi · copyO: başlık + düğmenin görünürlüğü (kağıt düşünce açılır).
     ------------------------------------------------------------------ */
  // Kart başına: x/y (yarım sahne genişliği/yüksekliği oranı), eğim, derinlik kayması.
  // Kart sırası HTML'deki sırayla aynı. Konum, perspektifte kameraya yaklaştıkça dışa doğru akar.
  const FLY_DESK = [
    [-1.25, -.45], [1.05, .85], [1.35, -.70], [-1.30, .75], [.60, -1.30], [-.60, 1.25], [-1.50, .05],
    [1.45, .20], [-.75, -1.25], [.80, 1.25], [1.00, -1.05], [-1.00, 1.00], [-.25, -1.40], [.30, 1.35]
  ].map((c, i) => [c[0], c[1], [-5, 6, 4, -6, -3, 5, 3, -5, 4, -4, 5, -3, 4, -4][i], ((i * 5) % 14) / 14]); // başlangıç fazı: 14 kart yolda eşit aralıklı
  const FLY_MOB = [ // mobilde sadece data-m="1" kartları (8 tane)
    [-.80, -1.10], [.90, -.75], [.60, 1.15], [-.90, .90], [.10, -1.40], [-.20, 1.35], [-1.30, -.10], [1.35, .20]
  ].map((c, i) => [c[0], c[1], [-5, 6, 4, -6, -3, 5, 3, -5][i], ((i * 3) % 8) / 8]);

  function initShots() {
    const sec = $('#s-shots'), stage = $('#shots-stage'), copy = $('.shots-copy-in', sec || document), wrap = $('.shots-copy', sec || document);
    const ctl = { set() {} };
    if (!sec || !stage || !copy) return ctl;
    const all = $$('.shot-card', stage);
    const mm = gsap.matchMedia();

    mm.add({
      desk: '(prefers-reduced-motion: no-preference) and (min-width: 821px)',
      mob: '(prefers-reduced-motion: no-preference) and (max-width: 820px)'
    }, (ctx) => {
      const mob = !!ctx.conditions.mob;
      const cards = mob ? all.filter((c) => c.dataset.m === '1') : all;
      const cfg = (mob ? FLY_MOB : FLY_DESK).slice(0, cards.length);
      // SPAN: pin boyunca kartın tamamladığı yol sayısı (pin uzun olduğu için eski 1,5'tan büyük: hız aynı kalsın)
      const P = mob ? 800 : 1000, ZFAR = -1200, ZNEAR = P * .5, SPAN = mob ? 2.2 : 2.6, floor = mob ? .42 : .22;
      stage.style.perspective = P + 'px';

      let W = 0, H = 0, hw = 0, hh = 0, sizes = [], pCur = 0, copyO = 0;
      const measure = () => {
        W = stage.clientWidth; H = stage.clientHeight;
        hw = copy.offsetWidth / 2 + 28; hh = copy.offsetHeight / 2 + 28;
        sizes = cards.map((c) => [c.offsetWidth / 2, c.offsetHeight / 2]);
      };

      function render() {
        const p = pCur;
        for (let i = 0; i < cards.length; i++) {
          // Her kart yolunu döngüyle tekrarlar (faz sarar): ekranda hep benzer yoğunlukta kart olur; uçlarda opaklık 0 olduğundan sıçrama görünmez.
          const c = cards[i], d = cfg[i], u = (d[3] + p * SPAN) % 1;
          if (u <= 0.001) { if (c._on) { c._on = false; c.style.visibility = 'hidden'; c.style.opacity = 0; } continue; }
          const z = ZFAR + u * (ZNEAR - ZFAR), k = P / (P - z);
          const x = d[0] * .86 * W / 2, y = d[1] * .9 * H / 2, sx = x * k, sy = y * k;
          // Okunur kalsın: yazı kutusunun üstüne binen kart solar (kart yazının ARKASINDAN geçer). Başlık görünmeden önce (copyO=0) solma yok.
          const sep = Math.max(Math.abs(sx) - sizes[i][0] * k - hw, Math.abs(sy) - sizes[i][1] * k - hh);
          const fade = floor + (1 - floor) * smooth((sep + 50) / 110);
          const o = smooth(u / .12) * (1 - smooth((u - .88) / .12)) * (1 - copyO * (1 - fade));
          c._on = true;
          c.style.visibility = o > .003 ? 'visible' : 'hidden';
          c.style.opacity = o.toFixed(3);
          c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(0)}px) translate(-50%,-50%) rotate(${d[2]}deg)`;
        }
      }
      function paintCopy() {
        wrap.style.opacity = copyO.toFixed(3);
        wrap.style.visibility = copyO > .01 ? 'visible' : 'hidden';   // kağıdın altındayken odak/tık almasın
      }

      ctl.set = (p, c) => { pCur = p; copyO = c; paintCopy(); render(); };
      measure(); paintCopy(); render();
      const onRefresh = () => { measure(); render(); };
      ScrollTrigger.addEventListener('refresh', onRefresh);

      return () => {
        ctl.set = () => {};
        ScrollTrigger.removeEventListener('refresh', onRefresh);
        stage.style.perspective = '';
        wrap.style.cssText = '';
        all.forEach((c) => { c._on = false; c.style.cssText = ''; });
      };
    });
    return ctl;
  }

  /* ------------------------------------------------------------------
     03 · der / die / das tüneli (preview'dan taşındı)
     ------------------------------------------------------------------ */
  function initTunnel() {
    const stage = $('#stage'), room = $('#room'), tunnel = $('#s-tunnel'), box = $('#tunnel-box');
    const words = ['der', 'die', 'das'];
    let walls = [];
    const unitHTML = (offset) => words.map((w, i) => { const x = words[(i + offset) % 3]; return `<span class="w-${x}">${x}</span>`; }).join('');

    // Birim ölçüsü kesirli olmalı (tamsayı scrollWidth/scrollHeight her sarmada 0-1 px kayma bırakır).
    // Duvarlar 3B dönüşümlü olduğundan ölçüm dönüşümsüz geçici bir şeritte yapılır; #room lang="de" (Türkçe i → İ olmasın).
    function measure(cls, fs, html, width) {
      const m = document.createElement('div');
      m.className = cls;
      m.style.cssText = `visibility:hidden;pointer-events:none;font-size:${fs}px;` + (width ? `width:${width}px` : '');
      m.innerHTML = html;
      room.appendChild(m);
      const r = m.getBoundingClientRect();
      m.remove();
      return r;
    }

    function build() {
      const W = stage.clientWidth, H = stage.clientHeight, D = Math.max(W, H) * 2.6;
      walls = [];
      $$('.wall', room).forEach((wall, wi) => {
        const side = wall.dataset.wall, horiz = side === 'left' || side === 'right';
        const ww = horiz ? D : W, wh = horiz ? H : D;
        Object.assign(wall.style, { width: ww + 'px', height: wh + 'px', left: -ww / 2 + 'px', top: -wh / 2 + 'px' });
        wall.style.transform = {
          left: `translate3d(${-W / 2}px,0,${-D / 2}px) rotateY(90deg)`,
          right: `translate3d(${W / 2}px,0,${-D / 2}px) rotateY(-90deg)`,
          top: `translate3d(0,${-H / 2}px,${-D / 2}px) rotateX(-90deg)`,
          bottom: `translate3d(0,${H / 2}px,${-D / 2}px) rotateX(90deg)`
        }[side];
        const fade = { left: 'to right', right: 'to left', top: 'to bottom', bottom: 'to top' }[side];
        wall.style.webkitMaskImage = wall.style.maskImage = `linear-gradient(${fade}, #000 8%, rgba(0,0,0,.5) 45%, transparent 85%)`;
        wall.innerHTML = '';
        // Şerit reps birimden oluşur; sarma noktasının iki yanında da en az bir birim fazladan içerik kalır.
        // Sol/üst: konum (-unit, 0]. Sağ/alt: base bir birim ileri alınır, konum [base, base+unit).
        if (horiz) {
          const rows = 2, fs = H / rows * 1.08;
          for (let r = 0; r < rows; r++) {
            const unitHtml = unitHTML(r + wi);
            const u = measure('strip', fs, unitHtml).width, reps = Math.ceil(D / u) + 3;
            const s = document.createElement('div'); s.className = 'strip'; s.style.fontSize = fs + 'px'; s.style.top = (r * H / rows - fs * .04) + 'px';
            s.innerHTML = unitHtml.repeat(reps);
            wall.appendChild(s);
            walls.push({ el: s, unit: u, axis: 'x', dir: side === 'left' ? -1 : 1, base: side === 'left' ? 0 : -(reps * u - D) + u });
          }
        } else {
          const fs = W / 6.2;
          const line = (k) => `<div>${unitHTML(k)}</div>`;
          const u = measure('strip col', fs, line(wi) + line(wi + 1) + line(wi + 2), W).height, reps = Math.ceil(D / u) + 3;   // 3 satır = bir birim
          const s = document.createElement('div'); s.className = 'strip col'; s.style.fontSize = fs + 'px'; s.style.width = W + 'px';
          s.innerHTML = Array.from({ length: reps * 3 }, (_, k) => line(k + wi)).join('');
          wall.appendChild(s);
          walls.push({ el: s, unit: u, axis: 'y', dir: side === 'bottom' ? 1 : -1, base: side === 'bottom' ? -(reps * u - D) + u : 0 });
        }
      });
    }

    // Kaydırma hedefe her karede yumuşakça yaklaşır (üstel sönüm, kare hızından bağımsız); üstüne yavaş sabit akış biner.
    // Fare tekerinin tek tıkı kelimeleri bir anda ~90 px sıçratmasın diye.
    let cur = 0, drift = 0, prevT = 0;
    function draw(now) {
      let p = 0;
      if (!reduce) { const r = tunnel.getBoundingClientRect(); p = clamp(0, 1, -r.top / (r.height - innerHeight)); }
      const target = p * 2600;
      const raw = prevT ? (now - prevT) / 1000 : 0;
      prevT = now;
      if (reduce || !raw || raw > .25) cur = target;          // ilk kare / uzun ara (ekran dışından dönüş) / hareket azaltma: sönümsüz hizala
      else {
        const dt = Math.min(raw, .1);
        cur += (target - cur) * (1 - Math.exp(-dt * 8));
        drift += dt * 40;                                      // 40 px/sn
      }
      const travel = cur + drift;
      for (const w of walls) {
        const off = w.base + w.dir * (travel % w.unit);
        w.el.style.transform = w.axis === 'x' ? `translate3d(${off}px,0,0)` : `translate3d(0,${off}px,0)`;
      }
      const a = reduce ? 1 : clamp(0, 1, (p - .12) / .25), b = reduce ? 1 : 1 - clamp(0, 1, (p - .9) / .1);
      box.style.opacity = Math.min(a, b); box.style.transform = `scale(${.86 + a * .14})`;
    }

    build(); draw(performance.now());
    if (!reduce) visibleLoop(tunnel, draw);
    return { relayout: () => { build(); prevT = 0; draw(performance.now()); } };
  }


  /* ------------------------------------------------------------------
     02 · Konular: havuç bütün sayfayı baştan sona yırtar, yarılar ayrılınca açıklıktan oyun resimleri uçar
     Tek pin, u = pin ilerlemesi (RIP tablosu):
       a0–a1  havuç sağdan girer, ucu yırtığı açar, soldan çıkar (yırtık ucun arkasında kama gibi genişler)
       a1–g1  iki yarı ayrılıp düşer
       s0–1   resimler katmanı (kağıdın ARKASINDA) uçmaya başlar: önce yırtığın içinden görünür, yarılar gidince ekranı devralır
       c0–c1  başlık + düğme belirir · f0–f1 havuç soldan çıkıp başlığın yanına uçar
     Her şey u'nun saf fonksiyonu (render); geri kaydırınca sayfa kendini dikiş gibi kapatır.
     3B havucun konumu ripState ile carrot.js'e verilir (init({ rip }) → her karede okunur).
     ------------------------------------------------------------------ */
  // w: 0..1 sahne ağırlığı · tip: yırtığın ucu (ekran px) · after: havuç sahneden çıktı (sol dışında bekler) · f: çıkıştan başlığa uçuş
  const ripState = { w: 0, after: false, tipX: 0, tipY: 0, h: 0, angle: 0, spin: 0, f: 0, exitX: 0, exitY: 0 };
  const RIP = { a0: .06, a1: .36, g1: .54, s0: .10, c0: .50, c1: .60, f0: .40, f1: .62, sub: .52 };
  const lerp = (a, b, t) => a + (b - a) * t;
  const D2R = Math.PI / 180;

  function initRip(shots) {
    const sec = $('#s-rip'), page = $('#rip-page'), top = $('#rip-top'), slot = $('#rip-slot'), fb = $('#rip-fb'), scrapBox = $('#rip-scraps');
    if (!sec || !page || !top) return;
    // Alt yarı: üst yarının aynı içerikli kopyası (ekran okuyucudan gizli). İkisi de tam sayfa boyunda, clip-path ile tamamlayıcı kesilir.
    const bot = top.cloneNode(true);
    bot.id = 'rip-bot'; bot.className = 'rip-half rip-bot'; bot.setAttribute('aria-hidden', 'true');
    $$('[id]', bot).forEach((el) => el.removeAttribute('id'));
    top.after(bot);
    const edgeTop = $('.rip-edge', top), edgeBot = $('.rip-edge', bot);
    const pathTop = $('path', edgeTop), pathBot = $('path', edgeBot);

    // Sabit tohumlu rastgelelik (mulberry32): yırtık her yüklemede aynı
    const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // Yırtık çizgisi: yaklaşık orta yükseklik, yüksekliğin %0,6–1,4'ü kadar zikzak (nokta aralığı ~22 px: dar sayfada çok sivri olmasın).
    // jt/jb: iki kenarın birbirinden bağımsız oynaklığı. Sayfa genişliği değişince yeniden üretilir (aynı tohum).
    let N = 46, P = [];
    function buildPoints() {
      const r = seeded(7421);
      N = clamp(16, 60, Math.round(pw / 26));
      P = Array.from({ length: N }, (_, i) => ({
        fx: i / (N - 1) + (i === 0 || i === N - 1 ? 0 : (r() - .5) * .6 / (N - 1)),
        fy: (i % 2 ? 1 : -1) * (.006 + r() * .008),
        jt: (r() - .5) * .7, jb: (r() - .5) * .7
      }));
    }
    const rnd = seeded(913);
    // Yırtılan kağıt parçacıkları
    const SC = Array.from({ length: 16 }, (_, i) => {
      const k = 5 + Math.floor(rnd() * 3), pts = [];
      for (let m = 0; m < k; m++) { const an = (m / k) * 6.283 + rnd() * .5, r = 38 + rnd() * 12; pts.push(`${(50 + Math.cos(an) * r).toFixed(0)}% ${(50 + Math.sin(an) * r).toFixed(0)}%`); }
      const el = document.createElement('i'); el.className = 'rip-scrap'; el.style.clipPath = `polygon(${pts.join(',')})`;
      scrapBox.appendChild(el);
      return { el, on: false, fx: .05 + .9 * (i + rnd() * .8) / 16, up: i % 2 ? 1 : -1, sz: 11 + rnd() * 16, vx: -.3 + rnd() * 1.1, vy: .6 + rnd() * .8, r0: rnd() * 360, vr: (rnd() - .5) * 540 };
    });

    let pw = 0, ph = 0, cx0 = 0, cy0 = 0, h = 0, lead = 0, fh = 0, oMax = 0, oWide = 0, aStart = 0, aEnd = 0, fallTop = 0, fallBot = 0, sk = 1, xs = [], ys = [], lastKey = -1, lastG = -1;

    function layout() {
      pw = page.offsetWidth; ph = page.offsetHeight;                   // sayfa = bütün ekran (offset* dönüşümden etkilenmez)
      cx0 = page.offsetLeft + pw / 2; cy0 = page.offsetTop + ph / 2;
      h = Math.round(clamp(260, 760, Math.min(pw * (pw < 720 ? .72 : .5), ph * .8)));   // havuç boyu (px)
      lead = h * .012;
      oMax = clamp(8, 56, h * .07);                                    // ucun hemen arkasında yırtığın her yana açılması
      oWide = clamp(0, 60, ph * .035);                                 // ucun uzağında (eski yırtık) kama gibi ek açıklık
      aStart = pw / 2 + 10; aEnd = -(pw / 2 + h + 10);                 // uç: sayfa merkezinden uzaklık (ekranın sağ dışı → kuyruk da sol dışı)
      const over = pw * .09 + 40;
      fallTop = -(cy0 + over); fallBot = ph - cy0 + over;
      sk = clamp(.5, 1.3, pw / 1100);
      buildPoints();
      xs = P.map((p) => p.fx * pw); ys = P.map((p) => ph / 2 + p.fy * ph);
      [edgeTop, edgeBot].forEach((e) => e.setAttribute('viewBox', `0 0 ${pw} ${ph}`));
      SC.forEach((c) => { c.el.style.width = c.el.style.height = (c.sz * sk).toFixed(1) + 'px'; });
      // Havuç çapası: ekranın sağ dışında, sayfa merkezi yüksekliğinde (normal yolculuk havucu buraya getirir, sonra sahne devralır)
      slot.style.cssText = `left:${(pw + h * .8 - 5).toFixed(0)}px;top:${(cy0 - h / 2).toFixed(0)}px;width:10px;height:${h}px`;
      fh = h * .72;                                                    // SVG havuç 3B'den tombul: biraz küçük çizilir
      fb.style.width = (fh * 90 / 140).toFixed(0) + 'px'; fb.style.height = fh.toFixed(0) + 'px';
      lastKey = -1; lastG = -1;
    }

    const yAt = (x) => {
      let i = 1; while (i < N - 1 && xs[i] < x) i++;
      const d = xs[i] - xs[i - 1];
      return ys[i - 1] + (ys[i] - ys[i - 1]) * (d > 0 ? (x - xs[i - 1]) / d : 0);
    };
    // Ucun d px arkasında yarım açıklık: ucun arkasında hızla açılır, havucun gövdesi geçtikten sonra biraz kapanır, uzakta kama gibi yine genişler.
    const openAt = (d) => (d <= 0 ? 0 : oMax * smooth(d / (h * .2)) * (1 - .35 * smooth((d - h * .7) / (h * .5))) + oWide * smooth(d / (pw * .9)));
    // Bir nokta: [x, üst yarının alt kenarı, alt yarının üst kenarı]. Kapalıyken üst yarı 2 px taşar (clip kenarında ince çizgi kalmasın).
    const mk = (x, y, o, jt, jb) => { const k = Math.min(1, o / 2); return [x, y + 2 * (1 - k) - o * (1 + jt) * k, y + o * (1 + jb)]; };
    const f1 = (n) => n.toFixed(1);

    // xt: yırtığın ucu (sayfa içi x, px). Ucun önü kapalı (iki poligon aynı çizgide buluşur), arkası açık.
    function tear(x) {
      const xt = clamp(-h * 1.3, pw + 1, x), key = Math.round(xt * 2);   // aralığın dışında görüntü değişmez
      if (key === lastKey) return;
      lastKey = key;
      const pts = [];
      let from = xt <= 0 ? 0 : -1, done = !(xt > 0 && xt < pw);
      for (let i = 0; i < N; i++) {
        if (!done && xs[i] > xt) { from = pts.length; pts.push(mk(xt, yAt(xt), 0, 0, 0)); done = true; }
        pts.push(mk(xs[i], ys[i], openAt(xs[i] - xt), P[i].jt, P[i].jb));
      }
      let t = `0px 0px,${f1(pw)}px 0px`, b = '';
      for (let i = pts.length - 1; i >= 0; i--) t += `,${f1(pts[i][0])}px ${f1(pts[i][1])}px`;
      for (let i = 0; i < pts.length; i++) b += `${i ? ',' : ''}${f1(pts[i][0])}px ${f1(pts[i][2])}px`;
      b += `,${f1(pw)}px ${f1(ph)}px,0px ${f1(ph)}px`;
      top.style.setProperty('--clip', `polygon(${t})`);
      bot.style.setProperty('--clip', `polygon(${b})`);
      let dT = '', dB = '';
      if (from >= 0) for (let i = from; i < pts.length; i++) { const c = i === from ? 'M' : 'L'; dT += `${c}${f1(pts[i][0])} ${f1(pts[i][1])}`; dB += `${c}${f1(pts[i][0])} ${f1(pts[i][2])}`; }
      pathTop.setAttribute('d', dT); pathBot.setAttribute('d', dB);
    }

    // g: 0..1 yarılar ayrılıp düşer (üst: yukarı + sola eğik, alt: aşağı + sağa eğik, ikisi biraz büyür, yumuşak gölge)
    function fall(g) {
      if (g === lastG) return;
      lastG = g;
      const e = Math.pow(g, 1.7), sa = (.3 * smooth(g / .2)).toFixed(3);
      top.style.transform = g > 0 ? `translate3d(${(-.03 * pw * e).toFixed(1)}px,${(fallTop * e).toFixed(1)}px,0) rotate(${(-9 * e).toFixed(2)}deg) scale(${(1 + .07 * e).toFixed(3)})` : '';
      bot.style.transform = g > 0 ? `translate3d(${(.04 * pw * e).toFixed(1)}px,${(fallBot * e).toFixed(1)}px,0) rotate(${(8 * e).toFixed(2)}deg) scale(${(1 + .1 * e).toFixed(3)})` : '';
      [top, bot].forEach((el) => {
        el.classList.toggle('falling', g > 0 && g < 1);
        el.style.setProperty('--sa', sa);
        el.style.visibility = g >= 1 ? 'hidden' : '';
      });
    }

    // Uç bir parçacığın önünden geçince parça yırtıktan fırlar (uç geçtikten sonra t: 0→1)
    function scraps(xt, g) {
      const L = pw * .32;
      for (const c of SC) {
        const x0 = c.fx * pw, t = (x0 - xt) / L;
        if (g > 0 || t <= 0 || t >= 1) { if (c.on) { c.on = false; c.el.style.visibility = 'hidden'; } continue; }
        if (!c.on) { c.on = true; c.el.style.visibility = 'visible'; }
        const x = x0 + c.vx * t * 90 * sk, y = yAt(x0) + c.up * c.vy * t * 110 * sk + 190 * sk * t * t, s = c.sz * sk;
        c.el.style.opacity = (1 - smooth((t - .6) / .4)).toFixed(3);
        c.el.style.transform = `translate3d(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px,0) rotate(${(c.r0 + c.vr * t).toFixed(1)}deg)`;
      }
    }

    // SVG havuç (3B yoksa / hareket azaltmada): ucu sola bakar; sx/sy: bölüm içi uç koordinatı
    function placeFb(sx, sy) {
      const cx = sx + fh / 2, fw = fh * 90 / 140;
      fb.style.transform = `translate3d(${(cx - fw / 2).toFixed(1)}px,${(sy - fh / 2).toFixed(1)}px,0) rotate(90deg)`;
    }

    // Dock etiketi: resimler başlayınca "Konular" → "Oyundan kareler"
    let subOn = false;
    function setSub(on) { if (on !== subOn) { subOn = on; whereSub.on = on; whereUpdate(true); } }

    function render(u) {
      const q = clamp(0, 1, (u - RIP.a0) / (RIP.a1 - RIP.a0)), g = clamp(0, 1, (u - RIP.a1) / (RIP.g1 - RIP.a1));
      const a = lerp(aStart, aEnd, q);
      const xt = a + pw / 2 - lead;
      tear(xt); fall(g); scraps(xt, g);
      const tsx = cx0 + a, tsy = cy0;
      // 3B havuç: yırtığın ucu (ekran koordinatı). Bölümün ekrandaki üstü: pin'liyken 0.
      // Kaydırma konumundan hesaplanır (refresh sırasında DOM geçici durumda olabilir).
      const st = stRip, top0 = st ? (scrollY < st.start ? st.start - scrollY : scrollY > st.end ? st.end - scrollY : 0) : sec.getBoundingClientRect().top;
      const w0 = RIP.a0 - .015, w1 = RIP.a1 + .015;
      ripState.tipX = tsx; ripState.tipY = top0 + tsy; ripState.h = h; ripState.angle = 0; ripState.spin = .4 + q * 9.4;
      ripState.w = u > w0 && u < w1 ? smooth((u - w0) / .03) : 0;
      ripState.after = u >= w1;
      ripState.f = smooth((u - RIP.f0) / (RIP.f1 - RIP.f0));
      ripState.exitX = cx0 + aEnd + h / 2; ripState.exitY = top0 + cy0;
      if (root.classList.contains('no-3d')) placeFb(tsx, tsy);
      shots.set(clamp(0, 1, (u - RIP.s0) / (1 - RIP.s0)), smooth((u - RIP.c0) / (RIP.c1 - RIP.c0)));
      setSub(u >= RIP.sub);
    }

    // Hareket azaltma: sayfa yırtılmış ve hafif aralık, havuç yırtığın içinde duruyor
    function renderStatic() {
      layout();
      const xt = pw * .1;
      tear(xt);
      top.style.transform = 'translate3d(0,-5px,0) rotate(-.4deg)'; bot.style.transform = 'translate3d(0,5px,0) rotate(.4deg)';
      placeFb(cx0 + xt - pw / 2 + lead, cy0);
    }

    layout();
    if (reduce) {
      renderStatic();
      let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(renderStatic, 150); });
      return;
    }
    let stRip = null;
    render(0);
    const proxy = { u: 0 };
    const mobQ = matchMedia('(max-width: 820px)');
    gsap.to(proxy, {
      u: 1, ease: 'none', onUpdate: () => render(proxy.u),
      scrollTrigger: {
        id: 'rip', trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * (mobQ.matches ? 4.2 : 4.8)),
        pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true
      }
    });
    stRip = ScrollTrigger.getById('rip');
    ScrollTrigger.addEventListener('refresh', () => {
      layout();
      render(stRip.progress);
      requestAnimationFrame(() => render(stRip.progress));   // pin konumu oturduktan sonra bir kez daha
    });
  }

  /* ------------------------------------------------------------------
     Ortak: sayaç / çizgi / ileri-geri düğmeleri olan başlık satırı (Yorumlar)
     ------------------------------------------------------------------ */
  function makeStepper(sec, total) {
    const cur = $('.cur', sec), line = $('.line i', sec), prev = $('.prev', sec), next = $('.next', sec);
    const pad = (n) => String(n).padStart(2, '0');
    let shown = -1;
    return {
      prev, next,
      set(idx, frac, atEnd) { // idx: 1..total
        if (idx !== shown) { shown = idx; cur.textContent = pad(idx); }
        line.style.transform = `scaleX(${clamp(0, 1, frac).toFixed(3)})`;
        prev.disabled = idx <= 1 && frac <= 0.001;
        const was = next.classList.contains('end');
        next.classList.toggle('end', atEnd);
        if (was !== atEnd) {
          const tr = atEnd ? 'Sonraki bölüm' : 'Sonraki', en = atEnd ? 'Next section' : 'Next';
          next.dataset.ariaTr = tr; next.dataset.ariaEn = en;
          next.setAttribute('aria-label', curLang() === 'tr' ? tr : en);
        }
      }
    };
  }
  // Sonraki bölümün id'si; pin'li bölümler .pin-spacer içine sarıldığı için hem kendi hem komşu sarmalayıcı hesaba katılır.
  const nextSectionId = (sec) => {
    let n = (sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec).nextElementSibling;
    while (n) { const s = n.tagName === 'SECTION' ? n : $('section', n); if (s && s.id) return s.id; n = n.nextElementSibling; }
    return null;
  };

  /* ------------------------------------------------------------------
     Büyük cümleler (yeniden kullanılabilir; şimdilik sadece Yorumlar)
     ------------------------------------------------------------------ */
  const esc = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const bi = (o) => `<span lang="tr">${esc(o.tr)}</span><span lang="en">${esc(o.en)}</span>`;
  function quoteItemHTML(it) {
    const av = it.avatar
      ? `<span class="av"><img src="${esc(it.avatar)}" alt="" width="48" height="48" loading="lazy" decoding="async"></span>`
      : `<span class="av av-init" aria-hidden="true">${esc(it.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase())}</span>`;
    return `<li class="q-item"><p class="statement">${bi(it.text)}</p><div class="who">${av}<span class="who-t"><b>${esc(it.name)}</b><span>${bi(it.role)}</span></span></div></li>`;
  }

  // items verilirse .q-list içine çizer; verilmezse sayfadaki hazır .q-item'ları kullanır.
  function quoteReveal(sec, items) {
    const list = $('.q-list', sec);
    if (items) list.innerHTML = items.map(quoteItemHTML).join('');
    const els = $$('.q-item', list), n = els.length;
    if (!n) return;
    const stp = makeStepper(sec, n);
    $('.tot', sec).textContent = String(n).padStart(2, '0');
    const stage = $('.q-stage', sec), mob = matchMedia('(max-width: 719px)'), idStr = sec.id;
    let curT = 0, active = -1, widths = [];

    // Kutuyu en uzun satıra göre daralt: komşu ifadenin görünen ucu kutunun gerçek ucu olur (boş kenar kalmaz).
    function fit() {
      const rg = document.createRange();
      widths = els.map((el) => {
        el.style.width = '';
        const p = $('.statement', el) || el, box = el.getBoundingClientRect();
        rg.selectNodeContents(p);
        let r = 0; for (const q of rg.getClientRects()) r = Math.max(r, q.right);
        const w = Math.ceil((r - box.left) / ((box.width / el.offsetWidth) || 1)) + 3; // dönüşüm ölçeğini geri al
        el.style.width = w + 'px';
        return w;
      });
    }

    function render(t) {
      curT = t;
      const W = stage.clientWidth, m = mob.matches;
      if (widths.length !== n) fit();
      const x0 = W * (m ? .10 : .19), gap = W * (m ? .05 : .04);
      // Her ifadenin sol kenarı yan yana dizilir; geçerli konum t ile kaydırılır.
      const pos = []; let acc = 0;
      widths.forEach((w, i) => { pos[i] = acc; acc += w + gap; });
      const f = Math.floor(clamp(0, n - 1, t)), fr = clamp(0, n - 1, t) - f;
      const shift = pos[f] + (f < n - 1 ? (pos[f + 1] - pos[f]) * fr : 0);
      els.forEach((el, i) => {
        const d = i - t, ad = Math.min(1, Math.abs(d));
        el.style.transform = `translate3d(${(x0 + pos[i] - shift).toFixed(1)}px,-50%,0) scale(${(1 - .12 * ad).toFixed(3)})`;
        el.style.opacity = (1 - .7 * ad).toFixed(3);
        el.style.filter = ad > .01 ? `blur(${(5 * ad).toFixed(1)}px)` : 'none';
        el.style.zIndex = ad < .5 ? 2 : 1;
      });
      const c = clamp(0, n - 1, Math.round(t));
      if (c !== active) { active = c; els.forEach((el, i) => { if (i === c) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); }); }
      stp.set(c + 1, n > 1 ? t / (n - 1) : 1, t >= n - 1 - .02);
    }

    let go = () => {};
    stp.next.addEventListener('click', () => { const c = Math.round(curT); if (c >= n - 1) scrollToSection(nextSectionId(sec)); else go(c + 1); });
    stp.prev.addEventListener('click', () => go(Math.round(curT) - 1));
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const proxy = { t: 0 };
      render(0);
      const onRefresh = () => { fit(); render(proxy.t); };
      ScrollTrigger.addEventListener('refresh', onRefresh);
      Hoppel.onLang(() => { fit(); render(proxy.t); });
      gsap.to(proxy, {
        t: n - 1, ease: 'none', onUpdate: () => render(proxy.t),
        scrollTrigger: {
          id: idStr, trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * .7 * n),
          pin: true, scrub: .4, anticipatePin: 1, invalidateOnRefresh: true,
          snap: n > 1 ? { snapTo: 1 / (n - 1), inertia: false, directional: false, duration: { min: .2, max: .5 }, delay: .08, ease: 'power1.inOut' } : false
        }
      });
      go = (i) => {
        const st = ScrollTrigger.getById(idStr); i = clamp(0, n - 1, i);
        scrollTo({ top: st.start + (st.end - st.start) * i / Math.max(1, n - 1), behavior: 'smooth' });
      };
      return () => {
        ScrollTrigger.removeEventListener('refresh', onRefresh);
        widths = []; els.forEach((el) => { el.style.cssText = ''; el.removeAttribute('aria-current'); });
      };
    });
  }

  // GERÇEK YORUMLAR BURAYA / REAL REVIEWS GO HERE.
  // Only add quotes real teachers or students actually said, with their permission. Never invent any.
  // Shape: { text: {tr, en}, name: 'Ayşe K.', role: {tr: 'Almanca öğretmeni, ...', en: 'German teacher, ...'}, avatar: 'img/reviews/ayse.webp' | null }
  const reviews = [];

  function initQuotes() {
    // Yorum yoksa şablon hiç sayfaya girmez: ne bölüm, ne menü satırı.
    const tpl = $('#tpl-reviews'), modes = $('#s-modes');
    let sec = null;
    if (reviews.length && tpl && modes) {
      // Yorum bölümü oyun türlerinin hemen altına, kendi pin'i kurulmadan ÖNCE eklenir (yoksa pin-spacer'ın içine düşer).
      sec = tpl.content.firstElementChild.cloneNode(true);
      modes.after(sec);
      const menuLi = document.createElement('li');
      menuLi.innerHTML = '<a href="#s-reviews"><small></small><span lang="tr">Yorumlar</span><span lang="en">Reviews</span></a>';
      $('#menu a[href="#s-modes"]').closest('li').after(menuLi);
    }
    $$('#menu small').forEach((el, k) => { el.textContent = String(k + 1).padStart(2, '0'); });   // aralık kalmasın
    if (sec) quoteReveal(sec, reviews);
  }

  /* ------------------------------------------------------------------
     05 · Oyun türleri: taşlardan havuca zıplayan mini sahneler
     ------------------------------------------------------------------ */
  function makeTrack(scene) {
    const kind = scene.dataset.track; // solo | blue | red
    const track = $('.track', scene), stones = $$('.stone', track), hopper = $('.hopper', track), goal = $('.goal', track), use = $('use', hopper);
    const baseHref = kind === 'solo' ? '#b-play' : '#b-play-m';
    const n = stones.length, last = n - 1;
    let idx = 0, timer = 0, tl = null, running = false, vis = false;

    const centre = (el) => { const r = el.getBoundingClientRect(), t = track.getBoundingClientRect(); return r.left - t.left + r.width / 2; };
    const hopW = () => parseFloat(getComputedStyle(hopper).width) || 0;
    const stoneX = (i) => centre(stones[i]) - hopW() / 2;
    const goalX = () => centre(goal) - hopW() / 2;
    const lift = () => scene.clientWidth * (kind === 'solo' ? .07 : .12);
    const paint = () => stones.forEach((s, i) => s.classList.toggle('done', i < idx));
    const place = () => { gsap.set(hopper, { x: idx >= n ? goalX() : stoneX(idx), y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, transformOrigin: '50% 100%' }); paint(); };

    function hop(x, cb) {
      tl = gsap.timeline({ onComplete: cb });
      tl.to(hopper, { scaleY: .86, scaleX: 1.1, duration: .12, ease: 'power2.out' })
        .addLabel('go')
        .to(hopper, { x, duration: .55, ease: 'sine.inOut' }, 'go')
        .to(hopper, { y: -lift(), scaleY: 1.08, scaleX: .94, duration: .27, ease: 'power2.out' }, 'go')
        .to(hopper, { y: 0, scaleY: 1, scaleX: 1, duration: .28, ease: 'power2.in' }, 'go+=.27');
    }

    const gap = () => (kind === 'solo' ? 1200 : 800 + Math.random() * 1500);
    function step() {
      if (!running) return;
      if (idx < last) {
        // İki oyuncuda ara sıra yanlış cevap: bir taş geri
        const wrong = kind !== 'solo' && idx > 0 && Math.random() < .24;
        if (wrong) {
          gsap.timeline().to(hopper, { rotation: -9, duration: .06, yoyo: true, repeat: 3, ease: 'sine.inOut' }).to(hopper, { rotation: 0, duration: .05 });
          idx--; hop(stoneX(idx), paint);
        } else { idx++; hop(stoneX(idx), paint); }
        timer = setTimeout(step, gap());
      } else {
        // Son taştan havuca: kazandı, sevinç, sonra başa dön
        hop(goalX(), () => { use.setAttribute('href', '#b-happy'); idx = n; paint(); });
        timer = setTimeout(() => {
          gsap.to(hopper, { opacity: 0, duration: .25, onComplete: () => {
            idx = 0; use.setAttribute('href', baseHref); place(); gsap.set(hopper, { opacity: 0 }); gsap.to(hopper, { opacity: 1, duration: .3 });
            timer = setTimeout(step, 700);
          } });
        }, 2000);
      }
    }
    const start = () => { if (running) return; running = true; timer = setTimeout(step, 500); };
    const stop = () => { running = false; clearTimeout(timer); if (tl) tl.progress(1); gsap.killTweensOf(hopper, 'opacity'); gsap.set(hopper, { opacity: 1 }); };
    const sync = () => (vis && !document.hidden ? start() : stop());

    // Hareketsiz görünüm (hareket azaltma / ekran dışı): bir yerde duran tavşan
    idx = reduce ? { solo: 3, blue: 2, red: 3 }[kind] : 0;
    place();

    if (!reduce) {
      new IntersectionObserver(([e]) => { vis = e.isIntersecting; sync(); }, { threshold: .25 }).observe(scene);
      document.addEventListener('visibilitychange', sync);
    }
    return { relayout: () => { if (tl) tl.progress(1); place(); } };
  }

  function initModes() {
    const tracks = $$('[data-track]').map(makeTrack);
    return { relayout: () => tracks.forEach((t) => t.relayout()) };
  }

  /* ------------------------------------------------------------------
     06 · SSS akordeonu
     ------------------------------------------------------------------ */
  function initFaq() {
    const items = $$('.faq-item');
    items.forEach((item) => {
      const btn = $('.faq-q', item);
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        items.forEach((o) => { // aynı anda bir tanesi açık
          const b = $('.faq-q', o), isThis = o === item;
          const state = isThis ? open : false;
          b.setAttribute('aria-expanded', String(state));
          o.classList.toggle('open', state);
        });
        // Sayfa boyu değişti: animasyon bitince pin/tetikleri güncelle
        setTimeout(() => ScrollTrigger.refresh(), reduce ? 0 : 480);
      });
    });
  }

  /* ------------------------------------------------------------------
     07 · Dalga bölücü (CSS animasyonu; ekran dışında durur)
     ------------------------------------------------------------------ */
  function initWave() {
    const wave = $('#wave');
    if (!wave || reduce) return;
    new IntersectionObserver(([e]) => wave.classList.toggle('paused', !e.isIntersecting), { rootMargin: '80px' }).observe(wave);
  }

  /* Bölüm girişleri: aşağı doğru kayarak belirir */
  function initReveal() {
    const els = $$('[data-reveal]');
    if (reduce || !els.length) return;
    gsap.set(els, { y: 50, opacity: 0 });
    ScrollTrigger.batch(els, {
      start: 'top 92%', once: true,
      onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, duration: .7, stagger: .12, ease: 'power3.out', overwrite: true, clearProps: 'transform' })
    });
  }

  /* ------------------------------------------------------------------
     Dock + Menü + gece modu + "şu an buradasın"
     ------------------------------------------------------------------ */
  function initDock() {
    // gündüz / gece
    const nightBtn = $('#night'), themeMeta = $('meta[name="theme-color"]');
    nightBtn.addEventListener('click', () => {
      const on = root.classList.toggle('night');
      nightBtn.setAttribute('aria-pressed', String(on));
      if (themeMeta) themeMeta.setAttribute('content', on ? '#2B2238' : '#FFF6E0');
      gsap.to('#sun-rays', { opacity: on ? 0 : 1, rotation: on ? 90 : 0, transformOrigin: '12px 12px', duration: .4 });
      gsap.to('#sun-core', { attr: { r: on ? 7 : 5 }, fill: on ? '#FFF6E0' : '#FFC93C', duration: .4 });
    });

    // menü: Esc kapatır, açılınca odak içeri, kapanınca düğmeye döner
    const menu = $('#menu'), mb = $('#menu-btn');
    const isOpen = () => mb.getAttribute('aria-expanded') === 'true';
    function setMenu(open, refocus) {
      mb.setAttribute('aria-expanded', String(open));
      gsap.killTweensOf(menu);
      if (open) {
        gsap.set(menu, { visibility: 'visible' });
        gsap.fromTo(menu, { opacity: 0, y: 20, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: reduce ? 0 : .35, ease: 'back.out(1.6)' });
        $('a', menu).focus();
      } else {
        gsap.to(menu, { opacity: 0, y: 12, duration: reduce ? 0 : .2, onComplete: () => gsap.set(menu, { visibility: 'hidden' }) });
        if (refocus) mb.focus();
      }
    }
    mb.addEventListener('click', () => setMenu(!isOpen(), true));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) setMenu(false, true); });
    document.addEventListener('pointerdown', (e) => { if (isOpen() && !e.target.closest('#menu, #menu-btn')) setMenu(false, false); });
    menu.addEventListener('focusout', (e) => { if (isOpen() && e.relatedTarget && !e.relatedTarget.closest('#menu, #menu-btn')) setMenu(false, false); });

    // menü bağlantıları
    const goTo = scrollToSection;
    menu.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a) return;
      e.preventDefault();
      setMenu(false, false);
      const id = a.getAttribute('href').slice(1);
      goTo(id);
      history.replaceState(null, '', '#' + id);
    });
    if (/^#s-/.test(location.hash)) setTimeout(() => goTo(location.hash.slice(1), 'auto'), 60);

    // "şu an buradasın" etiketi
    const secs = $$('[data-name-tr]'), whereEl = $('#where');
    let current = secs[0];
    const nameOf = (el) => {
      const K = curLang() === 'tr' ? 'Tr' : 'En', sub = $('#s-shots');
      return whereSub.on && el.id === 's-rip' && sub ? sub.dataset['sub' + K] : el.dataset['name' + K];
    };
    whereUpdate = (anim) => {
      const t = nameOf(current);
      if (whereEl.textContent === t) return;
      whereEl.textContent = t;
      if (anim && !reduce) gsap.fromTo(whereEl, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .3 });
    };
    whereUpdate();
    const io = new IntersectionObserver((ens) => ens.forEach((en) => {
      if (!en.isIntersecting || en.target === current) return;
      current = en.target; whereUpdate();
      if (!reduce) gsap.fromTo(whereEl, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: .3 });
    }), { rootMargin: '-50% 0px -50% 0px' });
    secs.forEach((s) => io.observe(s));
  }

  /* ------------------------------------------------------------------
     Havuç: yakalama + kemirme (#s-close) ve 3B modülün tembel yüklenmesi
     ------------------------------------------------------------------ */
  let carrotCtl = null;   // carrot.js yüklenince dolar

  function initCatch() {
    const box = $('#catch-bunny');
    if (!box) return { arrive() {}, leave() {}, still() {} };
    const svg = $('svg', box), use = $('use', svg), CRUMB = ['#FF9F1C', '#DD7A00'];
    let tl = null;

    // Isırık kırıntıları: ağızdan fırlar, düşer (ağız ≈ simgenin %50, %51 noktası)
    function crumbs() {
      const mx = box.offsetWidth / 2, my = box.offsetWidth * 252 / 200 * .51;
      for (let i = 0, n = 4 + Math.floor(Math.random() * 3); i < n; i++) {
        const c = document.createElement('i');
        c.className = 'crumb';
        c.style.cssText = `left:${mx - 3}px;top:${my}px;background:${CRUMB[i % 2]}`;
        box.appendChild(c);
        const dx = (Math.random() - .5) * 70, rise = 10 + Math.random() * 16, fall = 50 + Math.random() * 40;
        gsap.to(c, { x: dx, duration: .8, ease: 'power1.out' });
        gsap.to(c, { y: -rise, duration: .16, ease: 'power2.out', onComplete: () => gsap.to(c, { y: fall, opacity: 0, duration: .6, ease: 'power2.in', onComplete: () => c.remove() }) });
      }
    }
    const squash = (t) => t.to(svg, { scaleY: .94, scaleX: 1.04, duration: .07, ease: 'power1.out' }).to(svg, { scaleY: 1, scaleX: 1, duration: .16, ease: 'back.out(3)' });

    return {
      arrive() {
        if (tl) tl.kill();
        gsap.set(svg, { transformOrigin: '50% 100%' });
        tl = gsap.timeline();
        // havuç pençelere değdi: küçük yakalama zıplaması; aynı anda 3B havuç gizlenir, tavşan havucu tutar
        tl.to(svg, { scaleY: .86, scaleX: 1.1, duration: .1, ease: 'power2.out' })
          .add(() => { if (carrotCtl) carrotCtl.hide(); use.setAttribute('href', '#b-nib0'); })
          .to(svg, { y: -24, scaleY: 1.07, scaleX: .95, duration: .2, ease: 'power2.out' })
          .to(svg, { y: 0, scaleY: 1, scaleX: 1, duration: .34, ease: 'bounce.out' });
        ['#b-nib1', '#b-nib2', '#b-nib3'].forEach((h, i) => {
          tl.add(() => { use.setAttribute('href', h); crumbs(); }, i === 0 ? '+=.2' : '+=.45');
          squash(tl);
        });
        tl.add(() => use.setAttribute('href', '#b-happy'), '+=.5');
      },
      leave() {
        if (tl) { tl.kill(); tl = null; }
        $$('.crumb', box).forEach((c) => { gsap.killTweensOf(c); c.remove(); });
        gsap.set(svg, { clearProps: 'transform' });
        use.setAttribute('href', '#b-play');
        if (carrotCtl) carrotCtl.show();
      },
      still() { use.setAttribute('href', '#b-nib1'); }   // hareket azaltma / WebGL yok: ısırılmış havuç tutan tavşan
    };
  }

  function webglOK() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const lose = gl && gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return !!gl;
    } catch (e) { return false; }
  }

  function initCarrot(loaderDone, catcher) {
    // Yedek: tuval yok. Hero'da durağan SVG havuç, kapanışta ısırılmış havuçlu tavşan.
    const fallback = () => {
      if (root.classList.contains('no-3d')) return;
      root.classList.add('no-3d');
      const cv = $('#carrot-canvas'); if (cv) cv.remove();
      const slot = $('.hero-slot');
      if (slot && !$('.carrot-fb', slot)) slot.insertAdjacentHTML('beforeend', '<svg class="carrot-fb" viewBox="0 0 90 140" aria-hidden="true" focusable="false"><use href="#carrot"/></svg>');
      carrotCtl = null;
      catcher.still();
    };
    if (reduce || !webglOK()) { fallback(); return; }
    const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 600));
    loaderDone.then(() => idle(() => {
      import('./carrot.js')
        .then((m) => m.init({ arrive: catcher.arrive, leave: catcher.leave, fail: fallback, rip: ripState }))
        .then((ctl) => { carrotCtl = ctl; window.Hoppel.carrot = ctl; })
        .catch(fallback);
    }));
  }

  /* ------------------------------------------------------------------
     Başlat
     ------------------------------------------------------------------ */
  initLang();
  const fontsReady = Promise.race([
    (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(),
    new Promise((r) => setTimeout(r, 2500))
  ]);
  const loaderDone = initLoader(fontsReady);

  fontsReady.then(() => {
    const hero = initHero();
    initRip(initShots());   // ScrollTrigger'lar sayfa sırasıyla oluşturulur (pin boşlukları doğru hesaplansın): yırtılan sayfa + resimler (tek pin) → (tünel: sticky) → yorumlar
    const tunnel = initTunnel();
    initQuotes();
    const modes = initModes();
    initFaq();
    initWave();
    initReveal();
    initDock();
    initCarrot(loaderDone, initCatch());

    let rz;
    addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { hero.relayout(); tunnel.relayout(); modes.relayout(); }, 150);
    });
    addEventListener('load', () => ScrollTrigger.refresh());
    loaderDone.then(() => hero.play());
  });
})();
