/* Hoppel site: tek klasik script (defer). 3B havuç ayrı modül (carrot.js), tembel yüklenir.
   Her bölümün kendi init fonksiyonu var; dışarıya sadece window.Hoppel açılır. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  // GSAP yüklenemezse sayfa yine de okunur kalsın (perde kalksın, her şey statik).
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') { root.classList.remove('loading'); return; }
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
  function scrollToSection(id, behavior) {
    const el = document.getElementById(id); if (!el) return;
    const pinned = ScrollTrigger.getAll().find((st) => st.pin === el);
    const y = pinned ? pinned.start : el.getBoundingClientRect().top + scrollY;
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
  function initClock() {
    const clock = $('#clock');
    const tick = () => { const d = new Date(); clock.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    tick(); setInterval(tick, 10000);
  }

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
        const dx = b.x - px, near = 130;
        if (!reduce && Math.abs(dx) < near && py > gh - b.h - 60 && py < gh + 40) target += Math.sign(dx || 1) * (1 - Math.abs(dx) / near) * b.h * .75;
        b.v += (target - b.lean) * .09; b.v *= .78; b.lean += b.v;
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
     02 · Oyundan kareler: kartlar üstüne uçar (sabitlenmiş, kaydırmayla sürülür)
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
    const sec = $('#s-shots'), stage = $('#shots-stage'), copy = $('.shots-copy-in', sec);
    if (!sec || !stage) return;
    const all = $$('.shot-card', stage);
    const mm = gsap.matchMedia();

    mm.add({
      desk: '(prefers-reduced-motion: no-preference) and (min-width: 821px)',
      mob: '(prefers-reduced-motion: no-preference) and (max-width: 820px)'
    }, (ctx) => {
      const mob = !!ctx.conditions.mob;
      const cards = mob ? all.filter((c) => c.dataset.m === '1') : all;
      const cfg = (mob ? FLY_MOB : FLY_DESK).slice(0, cards.length);
      const P = mob ? 800 : 1000, ZFAR = -1200, ZNEAR = P * .5, SPAN = mob ? 1.2 : 1.5, floor = mob ? .42 : .22;
      stage.style.perspective = P + 'px';

      let W = 0, H = 0, hw = 0, hh = 0, sizes = [];
      const measure = () => {
        W = stage.clientWidth; H = stage.clientHeight;
        hw = copy.offsetWidth / 2 + 28; hh = copy.offsetHeight / 2 + 28;
        sizes = cards.map((c) => [c.offsetWidth / 2, c.offsetHeight / 2]);
      };
      const proxy = { p: 0 };

      function render() {
        const p = proxy.p;
        for (let i = 0; i < cards.length; i++) {
          // Her kart yolunu döngüyle tekrarlar (faz sarar): ekranda hep benzer yoğunlukta kart olur; uçlarda opaklık 0 olduğundan sıçrama görünmez.
          const c = cards[i], d = cfg[i], u = (d[3] + p * SPAN) % 1;
          if (u <= 0.001) { if (c._on) { c._on = false; c.style.visibility = 'hidden'; c.style.opacity = 0; } continue; }
          const z = ZFAR + u * (ZNEAR - ZFAR), k = P / (P - z);
          const x = d[0] * .86 * W / 2, y = d[1] * .9 * H / 2, sx = x * k, sy = y * k;
          // Okunur kalsın: yazı kutusunun üstüne binen kart solar (kart yazının ARKASINDAN geçer).
          const sep = Math.max(Math.abs(sx) - sizes[i][0] * k - hw, Math.abs(sy) - sizes[i][1] * k - hh);
          const o = smooth(u / .12) * (1 - smooth((u - .88) / .12)) * (floor + (1 - floor) * smooth((sep + 50) / 110));
          c._on = true;
          c.style.visibility = o > .003 ? 'visible' : 'hidden';
          c.style.opacity = o.toFixed(3);
          c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(0)}px) translate(-50%,-50%) rotate(${d[2]}deg)`;
        }
      }

      measure(); render();
      const onRefresh = () => { measure(); render(); };
      ScrollTrigger.addEventListener('refresh', onRefresh);

      gsap.to(proxy, {
        p: 1, ease: 'none', onUpdate: render,
        scrollTrigger: {
          id: 'shots', trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * (mob ? 2 : 2.5)),
          pin: true, scrub: .5, anticipatePin: 1, invalidateOnRefresh: true
        }
      });

      return () => {
        ScrollTrigger.removeEventListener('refresh', onRefresh);
        stage.style.perspective = '';
        all.forEach((c) => { c._on = false; c.style.cssText = ''; });
      };
    });
  }

  /* ------------------------------------------------------------------
     03 · der / die / das tüneli (preview'dan taşındı)
     ------------------------------------------------------------------ */
  function initTunnel() {
    const stage = $('#stage'), room = $('#room'), tunnel = $('#s-tunnel'), box = $('#tunnel-box');
    const words = ['der', 'die', 'das'];
    let walls = [];
    const unitHTML = (offset) => words.map((w, i) => { const x = words[(i + offset) % 3]; return `<span class="w-${x}">${x}</span>`; }).join('');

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
        if (horiz) {
          const rows = 2, fs = H / rows * 1.08;
          for (let r = 0; r < rows; r++) {
            const s = document.createElement('div'); s.className = 'strip'; s.style.fontSize = fs + 'px'; s.style.top = (r * H / rows - fs * .04) + 'px';
            s.innerHTML = unitHTML(r + wi);
            wall.appendChild(s);
            const u = s.scrollWidth, reps = Math.ceil(D / u) + 2;
            s.innerHTML = Array.from({ length: reps }, () => unitHTML(r + wi)).join('');
            walls.push({ el: s, unit: u, axis: 'x', dir: side === 'left' ? -1 : 1, base: side === 'left' ? 0 : -(reps * u - D) });
          }
        } else {
          const fs = W / 6.2;
          const s = document.createElement('div'); s.className = 'strip col'; s.style.fontSize = fs + 'px'; s.style.width = W + 'px';
          const line = (k) => `<div>${unitHTML(k)}</div>`;
          s.innerHTML = line(wi);
          wall.appendChild(s);
          const u = s.scrollHeight * 3, reps = Math.ceil(D / u) + 2;
          s.innerHTML = Array.from({ length: reps * 3 }, (_, k) => line(k + wi)).join('');
          walls.push({ el: s, unit: u, axis: 'y', dir: side === 'bottom' ? 1 : -1, base: side === 'bottom' ? -(reps * u - D) : 0 });
        }
      });
    }

    const tStart = performance.now();
    function draw(now) {
      let p = 0;
      if (!reduce) { const r = tunnel.getBoundingClientRect(); p = clamp(0, 1, -r.top / (r.height - innerHeight)); }
      const travel = p * 2600 + (reduce ? 0 : (now - tStart) * .04);
      for (const w of walls) {
        const off = w.base + w.dir * (travel % w.unit);
        w.el.style.transform = w.axis === 'x' ? `translate3d(${off}px,0,0)` : `translate3d(0,${off}px,0)`;
      }
      const a = reduce ? 1 : clamp(0, 1, (p - .12) / .25), b = reduce ? 1 : 1 - clamp(0, 1, (p - .9) / .1);
      box.style.opacity = Math.min(a, b); box.style.transform = `scale(${.86 + a * .14})`;
    }

    build(); draw(performance.now());
    if (!reduce) visibleLoop(tunnel, draw);
    return { relayout: () => { build(); draw(performance.now()); } };
  }


  /* ------------------------------------------------------------------
     04 · Konular: halkalı klasör kitap (3B), sabitlenmiş + kaydırmayla sürülür
     ------------------------------------------------------------------ */
  // Ortak: sayaç / çizgi / ileri-geri düğmeleri olan başlık satırı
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
  const nextSectionId = (sec) => { let n = sec.nextElementSibling; while (n && n.tagName !== 'SECTION') n = n.nextElementSibling; return n && n.id; };

  function initBook() {
    const sec = $('#s-topics'), book = $('#book');
    if (!sec || !book) return;
    const STEPS = 5;                        // 0 kapak kapalı, 1 kapak açık (konu 1), 2..5 sayfa çevirme
    const sheets = $$('.sheet', book).sort((a, b) => a.dataset.k - b.dataset.k);   // [kapak, 1, 2, 3, 4]
    const stackL = $('.stack.l', book), tabs = $$('.tab', book);
    const stp = makeStepper(sec, STEPS), mob = matchMedia('(max-width: 719px)');
    const ease = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    const E = 1.6, N = sheets.length;
    let curT = 1, animated = false, shownTab = -1;

    function render(t) {
      curT = t;
      const m = mob.matches;
      sheets.forEach((sh, i) => {
        const a = ease(clamp(0, 1, t - i));
        // Z-fighting olmasın: her sayfanın kendi derinliği var; çevrilirken öne kalkar, sonra sol yığında ters sırada oturur.
        const z = m ? (N - i) * E : (a < .5 ? (N - i) : (i + 1)) * E + 16 * Math.sin(Math.PI * a);
        sh.style.transform = `translate3d(0,0,${z.toFixed(2)}px) rotateY(${(-a * (m ? 100 : 180)).toFixed(2)}deg)`;
        sh.style.opacity = m ? (1 - smooth((a - .5) / .5)).toFixed(3) : '';
        sh.style.visibility = m && a > .985 ? 'hidden' : '';
      });
      book.style.transform = m ? '' : `translate3d(${(-25 * (1 - ease(clamp(0, 1, t)))).toFixed(2)}%,0,0)`;
      stackL.style.opacity = m ? 0 : smooth((t - .35) / .45).toFixed(3);
      const c = clamp(1, STEPS, Math.round(t));
      if (c !== shownTab) { shownTab = c; tabs.forEach((tb, i) => { if (i + 1 === c) tb.setAttribute('aria-current', 'true'); else tb.removeAttribute('aria-current'); }); }
      stp.set(c, t / STEPS, t >= STEPS - .02);
    }

    let go = () => {};
    stp.next.addEventListener('click', () => { const c = Math.round(curT); if (c >= STEPS) scrollToSection(nextSectionId(sec)); else go(c + 1); });
    stp.prev.addEventListener('click', () => go(Math.round(curT) - 1));
    tabs.forEach((tb) => tb.addEventListener('click', () => go(+tb.dataset.step)));
    mob.addEventListener('change', () => { render(curT); ScrollTrigger.refresh(); });

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      animated = true;
      const proxy = { t: 0 };
      render(0);
      gsap.to(proxy, {
        t: STEPS, ease: 'none', onUpdate: () => render(proxy.t),
        scrollTrigger: {
          id: 'book', trigger: sec, start: 'top top', end: () => '+=' + Math.round(innerHeight * .7 * (STEPS + 1)),
          pin: true, scrub: .4, anticipatePin: 1, invalidateOnRefresh: true,
          snap: { snapTo: 1 / STEPS, inertia: false, directional: false, duration: { min: .2, max: .5 }, delay: .08, ease: 'power1.inOut' }
        }
      });
      go = (n) => {
        const st = ScrollTrigger.getById('book'); n = clamp(0, STEPS, n);
        scrollTo({ top: st.start + (st.end - st.start) * n / STEPS, behavior: 'smooth' });
      };
      return () => { animated = false; };
    });
    // Hareket azaltma: kitap 1. konuda açık, sekmeler ve ileri düğmesi anında geçirir
    mm.add('(prefers-reduced-motion: reduce)', () => {
      render(1);
      go = (n) => render(clamp(1, STEPS, n));
    });
  }

  /* ------------------------------------------------------------------
     05 · Büyük cümleler (yeniden kullanılabilir: Nasıl oynanır + Yorumlar)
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
          snap: { snapTo: 1 / (n - 1), inertia: false, directional: false, duration: { min: .2, max: .5 }, delay: .08, ease: 'power1.inOut' }
        }
      });
      go = (i) => {
        const st = ScrollTrigger.getById(idStr); i = clamp(0, n - 1, i);
        scrollTo({ top: st.start + (st.end - st.start) * i / (n - 1), behavior: 'smooth' });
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
    const how = $('#s-how');
    // Yorum yoksa şablon hiç sayfaya girmez: ne bölüm, ne menü satırı.
    const tpl = $('#tpl-reviews');
    let sec = null;
    if (reviews.length && tpl && how) {
      // Yorum bölümü, how'un pin'i kurulmadan ÖNCE eklenir (yoksa pin-spacer'ın içine düşüp yan yana dizilir).
      sec = tpl.content.firstElementChild.cloneNode(true);
      how.after(sec);
      const menuLi = document.createElement('li');
      menuLi.innerHTML = '<a href="#s-reviews"><small>·</small><span lang="tr">Yorumlar</span><span lang="en">Reviews</span></a>';
      $('#menu li a[href="#s-how"]').closest('li').after(menuLi);
    }
    if (how) quoteReveal(how);
    if (sec) quoteReveal(sec, reviews);
  }

  /* ------------------------------------------------------------------
     06 · Oyun türleri: taşlardan havuca zıplayan mini sahneler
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
    const place = () => { gsap.set(hopper, { x: stoneX(idx), y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, transformOrigin: '50% 100%' }); paint(); };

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
     07 · SSS akordeonu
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
     08 · Dalga bölücü (CSS animasyonu; ekran dışında durur)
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
    whereUpdate = () => { whereEl.textContent = current.dataset['name' + (curLang() === 'tr' ? 'Tr' : 'En')]; };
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
        .then((m) => m.init({ arrive: catcher.arrive, leave: catcher.leave, fail: fallback }))
        .then((ctl) => { carrotCtl = ctl; window.Hoppel.carrot = ctl; })
        .catch(fallback);
    }));
  }

  /* ------------------------------------------------------------------
     Başlat
     ------------------------------------------------------------------ */
  initLang();
  initClock();
  const fontsReady = Promise.race([
    (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(),
    new Promise((r) => setTimeout(r, 2500))
  ]);
  const loaderDone = initLoader(fontsReady);

  fontsReady.then(() => {
    const hero = initHero();
    initShots();            // ScrollTrigger'lar sayfa sırasıyla oluşturulur (pin boşlukları doğru hesaplansın)
    const tunnel = initTunnel();
    initBook();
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
