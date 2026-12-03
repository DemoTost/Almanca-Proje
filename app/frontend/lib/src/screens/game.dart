/// Oyun ekranı (tek ve iki oyuncu). Hareketler style-guide/app.js ile aynıdır:
/// uçak resmi getirir, tavşan taşlardan havuca zıplar.
library;

import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../sound.dart';
import '../state.dart';
import 'screen.dart';

const _feet = 0.988;

/// Bir oyuncunun şeridi: taşlar, tavşan, havuç.
class _Lane {
  _Lane(this.id, {required this.steps, required this.x0, required this.x1, required this.ground, required this.bw, required this.bh});

  final String id;
  /// Havuca kadar taş sayısı (ayarlardan). Her taş 5 puan.
  final int steps;
  final num x0, x1, ground, bw, bh;
  int score = 0;

  late web.HTMLElement bunny, dust, carrot;
  late web.Element pose, carrotUse;
  late List<web.HTMLElement> stones;

  num xFor(int s) => x0 + (x1 - x0) * s / (steps * 5) - bw * 0.5;
  num get top => ground - bh * _feet;
}

class GameScreen extends Screen {
  GameScreen(super.app, this.mode);

  final String mode;
  bool get versus => mode == 'iki';

  late List<_Lane> lanes;
  late List<web.HTMLElement> cards;
  late web.HTMLElement flight, bob, plane, img, chip, snd;
  web.HTMLElement? turnEl, confettiHost;

  bool locked = true;
  bool answered = false;
  bool _alive = true;
  int _qToken = 0;
  final _timers = <Timer>[];
  Timer? _watch;

  void _after(int ms, void Function() fn) {
    _timers.add(Timer(Duration(milliseconds: ms), () {
      if (_alive) fn();
    }));
  }

  _Lane lane(String id) => lanes.firstWhere((l) => l.id == id, orElse: () => lanes.first);

  // ------------------------------------------------------------------ çizim

  String _trackHtml(_Lane l, String cls) {
    final b = StringBuffer('<div class="track $cls" data-track="${l.id}">');
    for (var i = 0; i < l.steps; i++) {
      final x = l.x0 + (l.x1 - l.x0) * (i + 1) / l.steps;
      b.write('<i class="pebble p" style="--x:${x.toStringAsFixed(1)};--y:${l.ground}"></i>');
    }
    b.write('</div>');
    return b.toString();
  }

  @override
  void render() {
    final n = state.settings.adim;
    if (versus) {
      lanes = [
        _Lane('mavi', steps: n, x0: 230, x1: 1640, ground: 872, bw: 129, bh: 160),
        _Lane('kirmizi', steps: n, x0: 230, x1: 1640, ground: 1016, bw: 129, bh: 160),
      ];
    } else {
      lanes = [_Lane('tek', steps: n, x0: 230, x1: 1640, ground: 975, bw: 177, bh: 220)];
    }

    final cardsHtml = StringBuffer();
    for (var i = 1; i <= 4; i++) {
      cardsHtml.write('<button class="answer is-locked" data-k="$i"><span class="key k$i">$i</span><span class="word"></span>'
          '<svg class="mark mark-ok"><use href="#i-ok"/></svg><svg class="mark mark-no"><use href="#i-no"/></svg></button>');
    }

    final String hud, flightHtml, answersY, world;
    if (!versus) {
      final l = lanes[0];
      hud = '''
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<div class="pill p" style="--x:168;--y:40"><svg class="carrot-mini" viewBox="0 0 90 140" aria-hidden="true"><use href="#carrot"/></svg><span data-score="tek">0</span><small>${esc(t('stones', {'n': n}))}</small></div>
<div class="chip r p" data-chip data-fit style="--y:48"></div>
<button class="round p" data-snd style="--x:1776;--y:40"><svg><use href="#i-music"/></svg></button>''';
      flightHtml = '''
<svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M1074 190 L1181 348 L1074 510"/></svg>
<div class="sign p sz" style="--x:440;--y:140;--w:640;--h:420;--iw:580;--ih:360"><img data-img alt=""></div>
<div class="plane p sz" style="--x:1150;--y:262;--w:340;--h:170" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>''';
      answersY = '620';
      world = '''
${_trackHtml(l, '')}
<div class="carrot p sz" style="--x:1700;--y:815;--w:108;--h:168" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
<div class="dust p sz" data-dust="tek" style="--w:120;--h:55" aria-hidden="true"><svg viewBox="0 0 96 44" width="100%" height="100%"><use href="#dust"/></svg></div>
<div class="bunny p sz" data-bunny="tek" style="--x:${l.xFor(0)};--y:${l.top};--w:177;--h:220" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-idle"/></svg></div>''';
    } else {
      hud = '''
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<div class="pill p" style="--x:168;--y:40"><span class="dot" style="background:var(--b1)"></span>${esc(t('blue'))} <span data-score="mavi">0</span></div>
<div class="turn blue p" data-turn style="--x:960;--y:40"><span class="face"><svg viewBox="10 26 180 180" width="100%" height="100%" style="color:var(--b1)" aria-hidden="true"><use href="#b-happy" width="200" height="248"/></svg></span><span data-turn-text>${esc(t('turnBlue'))}</span></div>
<div class="pill p" style="--x:1500;--y:40"><span class="dot" style="background:var(--b4)"></span>${esc(t('red'))} <span data-score="kirmizi">0</span></div>''';
      flightHtml = '''
<svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M1024 230 L1138 348 L1024 470"/></svg>
<div class="sign p sz" style="--x:470;--y:180;--w:560;--h:340;--iw:500;--ih:290"><img data-img alt=""></div>
<div class="plane p sz" style="--x:1110;--y:272;--w:300;--h:150" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>''';
      answersY = '570';
      final b = lanes[0], r = lanes[1];
      world = '''
${_trackHtml(b, 'lane-blue')}
${_trackHtml(r, 'lane-red')}
<div class="carrot p sz" style="--x:1712;--y:752;--w:88;--h:137" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
<div class="carrot p sz" style="--x:1712;--y:896;--w:88;--h:137" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
<div class="dust p sz" data-dust="mavi" style="--w:96;--h:44" aria-hidden="true"><svg viewBox="0 0 96 44" width="100%" height="100%"><use href="#dust"/></svg></div>
<div class="dust p sz" data-dust="kirmizi" style="--w:96;--h:44" aria-hidden="true"><svg viewBox="0 0 96 44" width="100%" height="100%"><use href="#dust"/></svg></div>
<div class="bunny p sz" data-bunny="mavi" style="--x:${b.xFor(0)};--y:${b.top};--w:129;--h:160;color:var(--b1)" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-idle"/></svg></div>
<div class="bunny p sz" data-bunny="kirmizi" style="--x:${r.xFor(0)};--y:${r.top};--w:129;--h:160;color:var(--b4);opacity:.8" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-idle"/></svg></div>''';
    }

    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#${versus ? 'meadow-duo' : 'meadow'}"/></svg>
$hud
<div class="flight" data-flight><div class="bob">$flightHtml</div></div>
<div class="answers p" data-answers style="--x:112;--y:$answersY;width:calc(var(--u)*1696)">${cardsHtml.toString()}</div>
$world
''');

    cards = qa(root, '.answer');
    flight = q(root, '[data-flight]');
    bob = q(root, '.bob');
    plane = q(root, '.plane');
    img = q(root, '[data-img]');
    for (final l in lanes) {
      l.bunny = q(root, '[data-bunny="${l.id}"]');
      l.dust = q(root, '[data-dust="${l.id}"]');
      l.pose = l.bunny.querySelector('use')!;
      l.stones = qa(q(root, '[data-track="${l.id}"]'), '.pebble');
    }
    final carrots = qa(root, '.carrot');
    for (var i = 0; i < lanes.length; i++) {
      lanes[i].carrot = carrots[i];
      lanes[i].carrotUse = carrots[i].querySelector('use')!;
    }
    if (!versus) {
      chip = q(root, '[data-chip]');
      snd = q(root, '[data-snd]');
      onClick(snd, () {
        app.toggleMusic();
        _syncSound();
      });
      _syncSound();
    } else {
      turnEl = q(root, '[data-turn]');
    }
    onClick(q(root, '[data-back]'), onBack);
    for (var i = 0; i < cards.length; i++) {
      final k = i + 1;
      onClick(cards[i], () => _answer(k));
    }
  }

  void _syncSound() {
    final m = app.musicOff;
    snd.classList.toggle('is-off', m);
    snd.setAttribute('aria-label', m ? t('musicOff') : t('musicOn'));
    snd.setAttribute('title', m ? t('musicOff') : t('musicOn'));
  }

  @override
  void enter() {
    render();
    for (final l in lanes) {
      G.set(l.bunny, {'--x': l.xFor(0), '--y': l.top, 'scaleX': 1, 'scaleY': 1});
    }
    G.set(flight, {'xPercent': -110});
    if (!reducedMotion) {
      G.to(bob, {'yPercent': -0.9, 'duration': 1.3, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
    }
  }

  @override
  void refresh() => fitAll(root);

  @override
  void leave() {
    _alive = false;
    _watch?.cancel();
    for (final t in _timers) {
      t.cancel();
    }
    G.kill([flight, bob, plane, ...cards, for (final l in lanes) ...[l.bunny, l.dust, ...l.stones]]);
    confettiHost?.remove();
  }

  // ------------------------------------------------------------------ giriş

  @override
  void onButton(int button) => _answer(button);

  @override
  void onBack() => app.leaveGame();

  @override
  void onMessage(Map<String, dynamic> m) {
    switch (m['tip']) {
      case 'soru':
        _showQuestion(m);
      case 'sonuc':
        _onResult(m);
      case 'oyunBitti':
        app.toResults(m);
      case 'ayarlar':
        _syncSound();
    }
  }

  void _answer(int k) {
    if (locked || answered || !_alive) return;
    answered = true;
    G.fromTo(cards[k - 1], {'y': 7}, {'y': 0, 'duration': 0.2, 'ease': 'power2.out', 'clearProps': 'transform'});
    app.send({'tip': 'cevap', 'secim': k});
    // C# cevabı yok sayarsa (kilit) yeniden denenebilsin
    _watch?.cancel();
    _watch = Timer(const Duration(milliseconds: 1500), () => answered = false);
  }

  // ------------------------------------------------------------------ soru

  Future<void> _preload(String url) async {
    final im = web.HTMLImageElement()..src = url;
    try {
      await im.decode().toDart.timeout(const Duration(seconds: 2));
    } catch (_) {/* resim gecikirse yine de göster */}
  }

  Future<void> _showQuestion(Map<String, dynamic> m) async {
    final token = ++_qToken;
    locked = true;
    answered = false;
    _watch?.cancel();
    for (final c in cards) {
      c.classList.remove('is-correct');
      c.classList.remove('is-wrong');
      c.classList.add('is-locked');
    }
    final lockMs = (m['kilitMs'] as num?)?.toInt() ?? state.lockMs;
    final options = [for (final o in m['secenekler'] as List) '$o'];
    final turn = (m['sira'] as String?) ?? 'tek';

    await _preload(m['resim'] as String);
    if (!_alive || token != _qToken) return;

    // metinler
    img.setAttribute('src', m['resim'] as String);
    img.setAttribute('alt', t('picture'));
    for (var i = 0; i < 4; i++) {
      setWord(q(cards[i], '.word'), i < options.length ? options[i] : '');
    }
    fitWords(root);
    if (!versus) {
      chip.textContent = state.topic((m['konu'] as num).toInt())?.name ?? '';
      fitText(root);
    } else {
      _setTurn(turn);
    }

    // uçak soldan girer ve resmi getirir
    int arrive;
    G.kill([flight, plane]);
    if (reducedMotion) {
      G.set(flight, {'xPercent': 0, 'opacity': 0});
      G.set(plane, {'rotation': 0});
      G.to(flight, {'opacity': 1, 'duration': 0.25});
      arrive = 250;
    } else {
      G.set(plane, {'rotation': 0});
      G.set(flight, {'xPercent': -110, 'opacity': 1});
      G.to(flight, {'xPercent': 0, 'duration': 0.8, 'ease': 'back.out(1.1)'});
      G.fromTo(cards, {'y': 24}, {'y': 0, 'duration': 0.4, 'ease': 'power3.out', 'stagger': 0.05, 'delay': 0.4, 'clearProps': 'transform'});
      arrive = 800;
    }
    // 750 ms'lik cevap kilidi uçak vardıktan sonra başlar
    _after(arrive + lockMs, () {
      locked = false;
      for (final c in cards) {
        c.classList.remove('is-locked');
      }
      for (final l in lanes) {
        _pose(l, 'idle');
      }
    });
  }

  void _setTurn(String id) {
    final blue = id != 'kirmizi';
    final el = turnEl!;
    final changed = el.classList.contains('blue') != blue;
    el.classList.remove('blue');
    el.classList.remove('red');
    el.classList.add(blue ? 'blue' : 'red');
    q(el, '[data-turn-text]').textContent = blue ? t('turnBlue') : t('turnRed');
    q(el, '.face svg').style.color = blue ? 'var(--b1)' : 'var(--b4)';
    for (final l in lanes) {
      final active = l.id == (blue ? 'mavi' : 'kirmizi');
      if (reducedMotion) {
        G.set(l.bunny, {'opacity': active ? 1 : 0.8});
      } else {
        G.to(l.bunny, {'opacity': active ? 1 : 0.8, 'duration': 0.25});
      }
    }
    if (changed && !reducedMotion) {
      G.fromTo(el, {'scale': 0.8}, {'scale': 1, 'duration': 0.4, 'ease': 'back.out(2.5)'});
    }
  }

  // ------------------------------------------------------------------ sonuç

  void _pose(_Lane l, String mood) => l.pose.setAttribute('href', '#b-$mood');

  void _paintStones(_Lane l, bool animateNew) {
    final done = l.score ~/ 5;
    for (var i = 0; i < l.stones.length; i++) {
      final s = l.stones[i];
      final was = s.classList.contains('done');
      s.classList.toggle('done', i < done);
      if (animateNew && !was && i < done && !reducedMotion) {
        G.fromTo(s, {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(3)'});
      }
    }
    q(root, '[data-score="${l.id}"]').textContent = '$done';
  }

  void _hop(_Lane l, int next, int streak) {
    final fromX = l.xFor(l.score), toX = l.xFor(next);
    if (reducedMotion) {
      G.to(l.bunny, {'--x': toX, 'duration': 0.3, 'ease': 'power2.out'});
      _pose(l, 'happy');
      return;
    }
    final k = l.bh / 220;
    final height = (streak >= 3 ? 120 : 70) * k; // seri >= 3: daha yüksek "combo" zıplaması
    G.set(l.dust, {'--x': fromX + l.bw * 0.15, '--y': l.ground - 48 * k, 'opacity': 0.95, 'scale': 0.5});
    G.to(l.dust, {'scale': 1.15, 'opacity': 0, 'duration': 0.4, 'ease': 'power2.out'});
    _pose(l, 'hop');
    G
        .timeline()
        .to(l.bunny, {'--x': toX, 'duration': 0.38, 'ease': 'power1.inOut'}, 0)
        .to(l.bunny, {'--y': l.top - height, 'duration': 0.19, 'ease': 'power2.out'}, 0)
        .to(l.bunny, {'--y': l.top, 'duration': 0.19, 'ease': 'power2.in'}, 0.19)
        .run(() => _pose(l, 'happy'))
        .to(l.bunny, {'scaleY': 0.86, 'scaleX': 1.1, 'duration': 0.07, 'ease': 'power1.out'})
        .to(l.bunny, {'scaleY': 1, 'scaleX': 1, 'duration': 0.25, 'ease': 'back.out(3)'});
  }

  void _flyOut() {
    if (reducedMotion) {
      G.to(flight, {'opacity': 0, 'duration': 0.15});
    } else {
      // uçak hafifçe yatar, sağa çıkar
      G.to(plane, {'rotation': -7, 'duration': 0.2, 'ease': 'power1.out'});
      G.to(flight, {'xPercent': 110, 'duration': 0.5, 'ease': 'power2.in'});
    }
  }

  void _onResult(Map<String, dynamic> m) {
    _watch?.cancel();
    locked = true;
    answered = true;
    final k = (m['secim'] as num).toInt();
    final rightK = (m['dogruSecim'] as num).toInt();
    final ok = m['dogru'] == true;
    final pid = (m['oyuncu'] as String?) ?? 'tek';
    final scores = (m['puanlar'] as Map?) ?? {};
    final streak = (m['seri'] as num?)?.toInt() ?? 0;
    final finished = m['bitti'] == true;
    final l = lane(pid);
    final next = (scores[pid] as num?)?.toInt() ?? l.score;

    final picked = cards[k - 1], right = cards[rightK - 1];
    if (ok) {
      picked.classList.add('is-correct');
      if (!reducedMotion) G.fromTo(q(picked, '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
      sound.right();
      _hop(l, next, streak);
      l.score = next;
      _after(reducedMotion ? 300 : 400, () => _paintStones(l, true));
    } else {
      picked.classList.add('is-wrong');
      right.classList.add('is-correct');
      if (!reducedMotion) {
        G.fromTo(q(picked, '.mark-no'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
        G.fromTo(picked, {'x': 0}, {'keyframes': {'x': [0, -10, 10, -6, 6, 0]}, 'duration': 0.35, 'ease': 'none', 'clearProps': 'transform'});
      }
      sound.wrong();
      _pose(l, 'sad');
      G.to(l.bunny, {'--x': l.xFor(next), 'duration': reducedMotion ? 0.2 : 0.45, 'ease': 'power2.out'});
      l.score = next;
      _paintStones(l, false);
    }
    // öbür oyuncunun puanı değişmez ama sunucudaki değerle eşitle
    for (final o in lanes) {
      if (o != l && scores[o.id] != null) {
        o.score = (scores[o.id] as num).toInt();
        _paintStones(o, false);
      }
    }

    if (finished) {
      _after(600, () => _celebrate(l));
      _after(600 + 1600, () => app.send({'tip': 'devam'}));
    } else {
      _after(1100, _flyOut);
      _after(1100 + 520, () => app.send({'tip': 'devam'}));
    }
  }

  void _celebrate(_Lane l) {
    _pose(l, 'celebrate');
    l.carrotUse.setAttribute('href', '#carrot-bitten');
    _flyOut();
    if (reducedMotion) return;
    final host = h('<div class="confetti-host" aria-hidden="true"></div>');
    root.appendChild(host);
    confettiHost = host;
    // havucun ortası: --x/--y + yarım genişlik/yükseklik
    final cs = l.carrot.style;
    final cx = (double.tryParse(cs.getPropertyValue('--x')) ?? 1700) + (double.tryParse(cs.getPropertyValue('--w')) ?? 100) / 2;
    final cy = (double.tryParse(cs.getPropertyValue('--y')) ?? 800) + (double.tryParse(cs.getPropertyValue('--h')) ?? 150) / 2;
    final pieces = confetti(host, cx, cy - 40, 18, 120);
    G.from(pieces, {'--x': cx + 50, '--y': cy + 40, 'scale': 0, 'duration': 0.6, 'ease': 'power3.out', 'stagger': 0.01});
    G.to(pieces, {'opacity': 0, 'duration': 0.3, 'delay': 0.75});
    _after(1200, () => host.remove());
  }
}
