/* Hoppel site: tek klasik script (defer). 3B havuç ayrı modül (carrot.js, 3. aşama).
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
  ].map((c, i) => [c[0], c[1], [-5, 6, 4, -6, -3, 5, 3, -5, 4, -4, 5, -3, 4, -4][i], -.75 + ((i * 5) % 14) / 13 * 1.3]);
  const FLY_MOB = [ // mobilde sadece data-m="1" kartları (8 tane)
    [-.80, -1.10], [.90, -.75], [.60, 1.15], [-.90, .90], [.10, -1.40], [-.20, 1.35], [-1.30, -.10], [1.35, .20]
  ].map((c, i) => [c[0], c[1], [-5, 6, 4, -6, -3, 5, 3, -5][i], -.7 + ((i * 3) % 8) / 7 * 1.2]);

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
      const P = mob ? 800 : 1000, ZFAR = -1200, ZNEAR = P * .5, SPAN = mob ? 1.4 : 1.25, floor = mob ? .42 : .22;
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
          const c = cards[i], d = cfg[i], u = d[3] + p * SPAN;
          if (u <= 0 || u >= 1) { if (c._on) { c._on = false; c.style.visibility = 'hidden'; c.style.opacity = 0; } continue; }
          const z = ZFAR + u * (ZNEAR - ZFAR), k = P / (P - z);
          const x = d[0] * W / 2, y = d[1] * H / 2, sx = x * k, sy = y * k;
          // Okunur kalsın: yazı kutusunun üstüne binen kart solar (kart yazının ARKASINDAN geçer).
          const sep = Math.max(Math.abs(sx) - sizes[i][0] * k - hw, Math.abs(sy) - sizes[i][1] * k - hh);
          const o = smooth(u / .2) * (1 - smooth((u - .8) / .2)) * (floor + (1 - floor) * smooth((sep + 50) / 110));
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

    // menü bağlantıları: sabitlenmiş (pin) bölümde doğru başlangıca kaydır
    function goTo(id, behavior) {
      const el = document.getElementById(id); if (!el) return;
      const pinned = ScrollTrigger.getAll().find((s) => s.pin === el);
      const y = pinned ? pinned.start : el.getBoundingClientRect().top + scrollY;
      scrollTo({ top: Math.max(0, y), behavior: behavior || (reduce ? 'auto' : 'smooth') });
    }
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
    const modes = initModes();
    initFaq();
    initWave();
    initReveal();
    initDock();

    let rz;
    addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { hero.relayout(); tunnel.relayout(); modes.relayout(); }, 150);
    });
    addEventListener('load', () => ScrollTrigger.refresh());
    loaderDone.then(() => hero.play());
  });
})();
