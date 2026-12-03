/* Hoppel style guide — drawings + playable solo demo (GSAP). */
(function () {
  'use strict';
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- Hoppel: one chunky front-facing shape, huge eyes, one folded ear,
     buck teeth and a beanie (beanie = currentColor, so versus can recolour it) ---------- */
  const W = '#FFFFFF', SH = '#E2EAF4', PINK = '#FFB3C1', NOSE = '#FF7E9A', INK = '#263049', MOUTH = '#8A2F45';
  function bunny(mood) {
    const hop = mood === 'hop', sad = mood === 'sad', cel = mood === 'celebrate';
    const glad = mood === 'happy' || cel;
    const lRot = { idle: -8, hop: -24, happy: -12, sad: -46, celebrate: -16 }[mood];
    const rRot = { idle: 8, hop: 20, happy: 12, sad: 48, celebrate: 16 }[mood];
    const earL = `<g transform="rotate(${lRot} 76 84)"><rect x="57" y="-8" width="38" height="104" rx="19" fill="${W}"/><rect x="67" y="6" width="18" height="74" rx="9" fill="${PINK}"/></g>`;
    const earR = `<g transform="rotate(${rRot} 124 84)"><rect x="105" y="14" width="38" height="82" rx="19" fill="${W}"/><rect x="115" y="40" width="18" height="42" rx="9" fill="${PINK}"/>
<g transform="rotate(118 124 30)"><rect x="105" y="-18" width="38" height="56" rx="19" fill="${SH}"/></g></g>`;
    const armY = cel ? 98 : hop ? 146 : 168;
    const armR = cel ? 34 : hop ? 74 : 22;
    const armX = cel ? 36 : hop ? 20 : 30;
    const arms = `<ellipse cx="${armX}" cy="${armY}" rx="13" ry="21" transform="rotate(${armR} ${armX} ${armY})" fill="${W}"/>
<ellipse cx="${200 - armX}" cy="${armY}" rx="13" ry="21" transform="rotate(${-armR} ${200 - armX} ${armY})" fill="${SH}"/>`;
    const fy = hop ? 204 : 214;
    const feet = `<ellipse cx="68" cy="${fy + 3}" rx="26" ry="12" fill="${SH}"/><ellipse cx="132" cy="${fy + 3}" rx="26" ry="12" fill="${SH}"/>
<ellipse cx="68" cy="${fy}" rx="25" ry="11" fill="${W}"/><ellipse cx="132" cy="${fy}" rx="25" ry="11" fill="${W}"/>
<ellipse cx="68" cy="${fy + 1}" rx="10" ry="5" fill="${PINK}"/><ellipse cx="132" cy="${fy + 1}" rx="10" ry="5" fill="${PINK}"/>`;
    const ey = sad ? 120 : 116, ery = sad ? 17 : 21, hy = sad ? 113 : 107, ly = sad ? 126 : 124;
    const eyes = glad
      ? `<path d="M60 122 Q76 100 92 122" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M108 122 Q124 100 140 122" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`
      : `<ellipse cx="76" cy="${ey}" rx="16" ry="${ery}" fill="${INK}"/><ellipse cx="124" cy="${ey}" rx="16" ry="${ery}" fill="${INK}"/>
<circle cx="81" cy="${hy}" r="6" fill="#fff"/><circle cx="129" cy="${hy}" r="6" fill="#fff"/><circle cx="71" cy="${ly}" r="2.6" fill="#fff"/><circle cx="119" cy="${ly}" r="2.6" fill="#fff"/>`;
    const brows = sad ? `<path d="M60 100 L88 91" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M112 91 L140 100" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>` : '';
    const teeth = `<rect x="93" y="145" width="6.6" height="8" rx="2" fill="#fff"/><rect x="100.4" y="145" width="6.6" height="8" rx="2" fill="#fff"/>`;
    const mouth = sad
      ? `<path d="M88 160 Q100 150 112 160" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`
      : (glad || hop)
        ? `<path d="M80 145 Q100 182 120 145 Z" fill="${MOUTH}"/><ellipse cx="100" cy="158" rx="10" ry="5.5" fill="${NOSE}"/>${teeth}`
        : `<path d="M86 145 Q100 168 114 145 Z" fill="${MOUTH}"/>${teeth}`;
    const sparkle = cel ? `<path d="M176 14 l5 11 l11 5 l-11 5 l-5 11 l-5 -11 l-11 -5 l11 -5 z" fill="#FFC531"/><path d="M22 20 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4 z" fill="#FFC531"/>` : '';
    return `<symbol id="b-${mood}" viewBox="0 -12 200 240">${sparkle}<g transform="${cel ? 'translate(0 -6)' : ''}">
${earR}${earL}${arms}
<path d="M100 62 C150 62 178 104 178 148 C178 192 146 212 100 212 C54 212 22 192 22 148 C22 104 50 62 100 62 Z" fill="${W}"/>
<path d="M178 148 C178 192 146 212 100 212 C136 202 162 182 170 150 C174 130 170 112 162 98 C172 112 178 128 178 148 Z" fill="${SH}"/>
${feet}
<path d="M40 88 C42 56 70 42 100 42 C130 42 158 56 160 88 Z" fill="currentColor"/>
<path d="M58 60 C66 52 78 48 90 47" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>
<rect x="36" y="76" width="128" height="18" rx="9" fill="currentColor"/><rect x="36" y="76" width="128" height="18" rx="9" fill="#000" opacity=".16"/>
<circle cx="100" cy="38" r="13" fill="currentColor"/><circle cx="100" cy="38" r="13" fill="#000" opacity=".16"/><circle cx="96" cy="34" r="4" fill="#fff" opacity=".4"/>
${eyes}${brows}
<ellipse cx="52" cy="142" rx="12" ry="7" fill="${PINK}" opacity=".8"/><ellipse cx="148" cy="142" rx="12" ry="7" fill="${PINK}" opacity=".8"/>
<path d="M90 133 Q100 126 110 133 Q106 141 100 142 Q94 141 90 133 Z" fill="${NOSE}"/>
${mouth}
</g></symbol>`;
  }
  const defs = document.getElementById('sprite');
  const tmp = document.createElementNS(SVGNS, 'svg');
  tmp.innerHTML = ['idle', 'hop', 'happy', 'sad', 'celebrate'].map(bunny).join('');
  [...tmp.children].forEach(n => defs.appendChild(n));

  /* ---------- stepping-stone tracks: 20 stones = 20 correct answers ---------- */
  const STEPS = 20;
  function buildTrack(el) {
    el.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    const x0 = +el.dataset.x0, x1 = +el.dataset.x1, y = +el.dataset.y, done = +el.dataset.done;
    for (let i = 0; i < STEPS; i++) {
      const s = document.createElement('i');
      s.className = 'pebble p' + (i < done ? ' done' : '');
      s.style.setProperty('--x', x0 + (x1 - x0) * (i + 1) / STEPS);
      s.style.setProperty('--y', y);
      el.appendChild(s);
    }
  }
  document.querySelectorAll('.track').forEach(buildTrack);

  /* ---------- results confetti (static layout, deterministic) ---------- */
  const COLORS = ['#1A9BF0', '#34BE62', '#FF5A4E', '#FF8A1F', '#FFFFFF'];
  function confetti(host, cx, cy, n, spread) {
    const pieces = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 3) * 0.4;
      const r = spread * (0.55 + ((i * 37) % 45) / 100);
      const p = document.createElement('i');
      const round = i % 3 === 0;
      p.className = 'p sz';
      p.style.cssText = `--x:${(cx + Math.cos(a) * r * 1.35).toFixed(0)};--y:${(cy + Math.sin(a) * r * 0.75).toFixed(0)};--w:${round ? 22 : 30};--h:${round ? 22 : 16};background:${COLORS[i % COLORS.length]};border-radius:${round ? '50%' : 'calc(var(--u)*4)'};transform:rotate(${(i * 47) % 180}deg)`;
      host.appendChild(p); pieces.push(p);
    }
    return pieces;
  }
  document.querySelectorAll('[data-confetti]').forEach(h => { h.style.cssText = 'position:absolute;inset:0;pointer-events:none'; confetti(h, 930, 640, 26, 300); });

  /* ---------- shrink long German words to fit their card ---------- */
  // "die Kartoffel" -> article on top, noun below, so every card has the same shape
  function setWord(w, text) {
    const m = /^(der|die|das)\s+(.+)$/.exec(text.trim());
    w.textContent = '';
    if (m) { const a = document.createElement('span'); a.className = 'art'; a.textContent = m[1]; w.appendChild(a); }
    const n = document.createElement('span'); n.className = 'noun'; n.textContent = m ? m[2] : text.trim(); w.appendChild(n);
  }
  function fitWords(root) {
    root.querySelectorAll('.answer .word').forEach(w => {
      if (!w.querySelector('.noun')) setWord(w, w.textContent);
      w.lang = 'de';
      w.style.fontSize = '';
      const noun = w.querySelector('.noun');
      let size = parseFloat(getComputedStyle(w).fontSize);
      const min = size * 0.62;
      while (noun.scrollWidth > w.clientWidth + 1 && size > min) { size -= 1; w.style.fontSize = size + 'px'; }
    });
  }
  const refit = () => fitWords(document);
  window.addEventListener('load', refit);
  window.addEventListener('resize', refit);

  /* ---------- playable solo screen ---------- */
  const solo = document.getElementById('solo');
  if (!solo || !window.gsap) return;
  const gsap = window.gsap;
  const sysReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* every towed banner bobs gently in the air */
  const bobs = [...document.querySelectorAll('[data-flight] .bob')];
  if (!sysReduced.matches) bobs.forEach((b, i) => gsap.to(b, { yPercent: -0.9, duration: 1.3 + i * 0.15, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  const IMG = p => '../game/sorular/de/' + encodeURI(p);
  const QUESTIONS = [
    { img: '2/die Zwiebel.png', options: ['die Kartoffel', 'die Zwiebel', 'die Tomate', 'der Apfel'], correct: 1 },
    { img: '5/die Katze.png', options: ['die Katze', 'der Hund', 'die Maus', 'das Pferd'], correct: 0 },
    { img: '1/der Hut.png', options: ['die Mütze', 'der Schuh', 'der Hut', 'die Jacke'], correct: 2 },
    { img: '3/der Feuerwehrmann.png', options: ['der Pilot', 'die Lehrerin', 'der Polizist', 'der Feuerwehrmann'], correct: 3 },
    { img: '2/die Erdbeere.png', options: ['die Kirsche', 'die Banane', 'die Erdbeere', 'die Orange'], correct: 2 }
  ];
  const X0 = 230, X1 = 1640, GROUND = 975, BW = 177, BH = 220, FEET = 0.988;
  const BUNNY_TOP = GROUND - BH * FEET;
  const bunnyEl = document.getElementById('solo-bunny');
  const pose = document.getElementById('solo-pose');
  const dust = document.getElementById('solo-dust');
  const carrot = solo.querySelector('#solo-carrot use');
  const img = document.getElementById('solo-img');
  const flight = img.closest('[data-flight]');
  const plane = flight.querySelector('.plane');
  const scoreEl = document.getElementById('solo-score');
  const cards = [...solo.querySelectorAll('#solo-answers .answer')];
  const stones = [...solo.querySelectorAll('.track[data-id="solo"] .pebble')];
  const motionBtn = document.querySelector('[data-demo="motion"]');

  let score = 45, q = 0, locked = false, streak = 0, userReduced = false, timer = 0;
  const reduced = () => userReduced || sysReduced.matches;
  const xFor = s => X0 + (X1 - X0) * s / 100 - BW * 0.5;
  const setPose = m => pose.setAttribute('href', '#b-' + m);

  function paintStones(animateNew) {
    const done = Math.floor(score / 5);
    stones.forEach((s, i) => {
      const was = s.classList.contains('done');
      s.classList.toggle('done', i < done);
      if (animateNew && !was && i < done && !reduced()) gsap.fromTo(s, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
    });
    scoreEl.textContent = done;
  }
  function place() {
    gsap.set(bunnyEl, { '--x': xFor(score), '--y': BUNNY_TOP, scaleX: 1, scaleY: 1 });
    paintStones(false);
  }

  function showQuestion(first) {
    const Q = QUESTIONS[q];
    cards.forEach((c, i) => { c.classList.remove('is-correct', 'is-wrong'); setWord(c.querySelector('.word'), Q.options[i]); });
    fitWords(solo);
    const swap = () => { img.src = IMG(Q.img); };
    // the 750 ms lock from the original game starts once the new picture is in place
    locked = true; cards.forEach(c => c.classList.add('is-locked'));
    let arrive = 0;
    if (first) { swap(); gsap.set(flight, { xPercent: 0, opacity: 1 }); }
    else if (reduced()) {
      gsap.timeline().to(flight, { opacity: 0, duration: 0.15, onComplete: swap }).to(flight, { opacity: 1, duration: 0.25 });
      arrive = 400;
    } else {
      // the plane leaves to the right, the next one flies in from the left with the new picture
      gsap.timeline()
        .to(plane, { rotation: -7, duration: 0.2, ease: 'power1.out' }, 0)
        .to(flight, { xPercent: 110, duration: 0.5, ease: 'power2.in' }, 0)
        .add(swap)
        .set(flight, { xPercent: -110 })
        .set(plane, { rotation: 0 })
        .to(flight, { xPercent: 0, duration: 0.8, ease: 'back.out(1.1)' });
      gsap.fromTo(cards, { y: 24 }, { y: 0, duration: 0.4, ease: 'power3.out', stagger: 0.05, delay: 0.5 });
      arrive = 1100;
    }
    setTimeout(() => { locked = false; cards.forEach(c => c.classList.remove('is-locked')); setPose('idle'); }, arrive + 750);
  }

  function hop(nextScore) {
    const fromX = xFor(score), toX = xFor(nextScore);
    if (reduced()) { gsap.to(bunnyEl, { '--x': toX, duration: 0.3, ease: 'power2.out' }); setPose('happy'); return; }
    const height = streak >= 3 ? 120 : 70;
    gsap.set(dust, { '--x': fromX + BW * 0.15, '--y': GROUND - 48, opacity: 0.95, scale: 0.5 });
    gsap.to(dust, { scale: 1.15, opacity: 0, duration: 0.4, ease: 'power2.out' });
    setPose('hop');
    gsap.timeline()
      .to(bunnyEl, { '--x': toX, duration: 0.38, ease: 'power1.inOut' }, 0)
      .to(bunnyEl, { '--y': BUNNY_TOP - height, duration: 0.19, ease: 'power2.out' }, 0)
      .to(bunnyEl, { '--y': BUNNY_TOP, duration: 0.19, ease: 'power2.in' }, 0.19)
      .add(() => setPose('happy'))
      .to(bunnyEl, { scaleY: 0.86, scaleX: 1.1, duration: 0.07, ease: 'power1.out' })
      .to(bunnyEl, { scaleY: 1, scaleX: 1, duration: 0.25, ease: 'back.out(3)' });
  }

  function finish() {
    setPose('celebrate'); carrot.setAttribute('href', '#carrot-bitten');
    if (!reduced()) {
      const host = document.createElement('div'); host.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      solo.querySelector('.stage').appendChild(host);
      const pieces = confetti(host, 1700, 780, 18, 120);
      gsap.from(pieces, { '--x': 1750, '--y': 860, scale: 0, duration: 0.6, ease: 'power3.out', stagger: 0.01 });
      gsap.to(pieces, { opacity: 0, duration: 0.3, delay: 0.75, onComplete: () => host.remove() });
    }
    setTimeout(() => { score = 0; streak = 0; carrot.setAttribute('href', '#carrot'); place(); next(); }, 2200);
  }

  function next() { q = (q + 1) % QUESTIONS.length; showQuestion(false); }

  function answer(k) {
    if (locked) return;
    locked = true;
    const Q = QUESTIONS[q];
    const picked = cards[k - 1], right = cards[Q.correct];
    gsap.fromTo(picked, { y: 7 }, { y: 0, duration: 0.2, ease: 'power2.out' });
    if (k - 1 === Q.correct) {
      streak++;
      picked.classList.add('is-correct');
      if (!reduced()) gsap.from(picked.querySelector('.mark-ok'), { scale: 0, duration: 0.3, ease: 'back.out(2.5)' });
      const ns = Math.min(100, score + 5);
      hop(ns); score = ns;
      setTimeout(() => paintStones(true), reduced() ? 300 : 400);
      if (score >= 100) { setTimeout(finish, 600); return; }
    } else {
      streak = 0;
      picked.classList.add('is-wrong'); right.classList.add('is-correct');
      if (!reduced()) {
        gsap.from(picked.querySelector('.mark-no'), { scale: 0, duration: 0.3, ease: 'back.out(2.5)' });
        gsap.fromTo(picked, { x: 0 }, { keyframes: { x: [0, -10, 10, -6, 6, 0] }, duration: 0.35, ease: 'none' });
      }
      setPose('sad');
      const ns = Math.max(0, score - 2);
      gsap.to(bunnyEl, { '--x': xFor(ns), duration: reduced() ? 0.2 : 0.45, ease: 'power2.out' });
      score = ns; paintStones(false);
    }
    timer = setTimeout(next, 1100);
  }

  cards.forEach((c, i) => c.addEventListener('click', () => answer(i + 1)));
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    const k = Number(e.key);
    if (k >= 1 && k <= 4) { e.preventDefault(); answer(k); }
  });
  document.querySelector('.demo-bar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset.demo;
    if (d === 'right') answer(QUESTIONS[q].correct + 1);
    if (d === 'wrong') answer(((QUESTIONS[q].correct + 1) % 4) + 1);
    if (d === 'motion') { userReduced = !userReduced; b.setAttribute('aria-pressed', String(userReduced)); }
    if (d === 'reset') { clearTimeout(timer); gsap.killTweensOf([flight, plane, bunnyEl, dust, ...cards]); gsap.set(flight, { xPercent: 0, opacity: 1 }); gsap.set(plane, { rotation: 0 }); locked = false; score = 45; streak = 0; q = 0; carrot.setAttribute('href', '#carrot'); place(); setPose('idle'); showQuestion(true); }
  });

  place();
  showQuestion(true);
})();
