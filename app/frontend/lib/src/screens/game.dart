/// Oyun ekranı (tek ve iki oyuncu). Hareketler style-guide/app.js ile aynıdır:
/// uçak resmi getirir, tavşan taşlardan havuca zıplar.
///
/// İki oyunculu yarışta ekran ikiye bölünür: solda mavi, sağda kırmızı oyuncu. Her yarının
/// kendi uçağı, resmi, 3 cevabı ve taş yolu vardır; sorular birbirinden bağımsızdır.
/// Havuca ilk ulaşan kazanır.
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

/// Bir oyuncunun ekran parçası: kendi sorusu, uçağı, cevapları ve şeridi.
class _Side {
  _Side(this.lane);

  final _Lane lane;
  String get id => lane.id;

  late web.HTMLElement host, flight, bob, plane, img, score;
  late List<web.HTMLElement> cards;

  /// Cevap alınmıyor (uçak geliyor, kilit süresi ya da cevap verildi).
  bool locked = true;
  int token = 0;

  /// C#'tan sonucu beklenen cevap. C# yok sayarsa (kilit) 1.5 sn sonra yeniden denenebilir.
  Timer? pending;
}

class GameScreen extends Screen {
  GameScreen(super.app, this.mode);

  final String mode;
  bool get versus => mode == 'iki';

  late List<_Side> sides;
  web.HTMLElement? chip;
  web.HTMLElement? confettiHost;

  bool _alive = true;
  bool _finished = false;
  final _timers = <Timer>[];

  void _after(int ms, void Function() fn) {
    _timers.add(Timer(Duration(milliseconds: ms), () {
      if (_alive) fn();
    }));
  }

  _Side? side(String? id) => versus ? sides.where((s) => s.id == id).firstOrNull : sides.first;

  // ------------------------------------------------------------------ çizim

  String _trackHtml(_Lane l) {
    final b = StringBuffer('<div class="track" data-track>');
    for (var i = 0; i < l.steps; i++) {
      final x = l.x0 + (l.x1 - l.x0) * (i + 1) / l.steps;
      b.write('<i class="pebble p" style="--x:${x.toStringAsFixed(1)};--y:${l.ground}"></i>');
    }
    b.write('</div>');
    return b.toString();
  }

  String _cardsHtml() {
    final b = StringBuffer();
    for (var i = 1; i <= buttonsPerSet; i++) {
      b.write('<button class="answer is-locked" data-k="$i"><span class="key k$i">$i</span><span class="word"></span>'
          '<svg class="mark mark-ok"><use href="#i-ok"/></svg><svg class="mark mark-no"><use href="#i-no"/></svg></button>');
    }
    return b.toString();
  }

  /// Tek oyunculu ekran: tüm genişlik (style-guide ile aynı ölçüler).
  String _soloHtml(_Lane l) {
    final n = l.steps;
    return '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<div class="pill p" style="--x:168;--y:40"><svg class="carrot-mini" viewBox="0 0 90 140" aria-hidden="true"><use href="#carrot"/></svg><span data-score>0</span><small>${esc(t('stones', {'n': n}))}</small></div>
<div class="chip r p" data-chip data-fit style="--y:48"></div>
${volumeHtml(x: 1776, y: 40)}
<div class="side" data-side="tek">
  <div class="flight" data-flight><div class="bob">
    <svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M1074 190 L1181 348 L1074 510"/></svg>
    <div class="sign p sz" style="--x:440;--y:140;--w:640;--h:420;--iw:580;--ih:360"><img data-img alt=""></div>
    <div class="plane p sz" style="--x:1150;--y:262;--w:340;--h:170" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>
  </div></div>
  <div class="answers p" style="--x:112;--y:620;width:calc(var(--u)*1696)">${_cardsHtml()}</div>
  ${_trackHtml(l)}
  <div class="carrot p sz" style="--x:1700;--y:815;--w:108;--h:168" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
  <div class="dust p sz" style="--w:120;--h:55" aria-hidden="true"><svg viewBox="0 0 96 44" width="100%" height="100%"><use href="#dust"/></svg></div>
  <div class="bunny p sz" style="--x:${l.xFor(0)};--y:${l.top};--w:${l.bw};--h:${l.bh}" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-idle"/></svg></div>
</div>''';
  }

  /// Yarışta bir oyuncunun yarısı (960 birim genişlik; koordinatlar yarıya göre).
  String _halfHtml(_Lane l) {
    final blue = l.id == 'mavi';
    final color = blue ? 'var(--b1)' : 'var(--b4)';
    return '''
<div class="side half ${blue ? 'half-blue' : 'half-red'}" data-side="${l.id}">
  <div class="pill p side-pill${blue ? '' : ' r'}" style="--x:48;--y:40"><span class="dot" style="background:$color"></span>${esc(blue ? t('blue') : t('red'))}<span data-score>0</span><small>/ ${l.steps}</small></div>
  <div class="flight" data-flight><div class="bob">
    <svg class="rope" viewBox="0 0 960 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M574 196 L662 318 L574 440"/></svg>
    <div class="sign p sz" style="--x:58;--y:160;--w:520;--h:330;--iw:470;--ih:280"><img data-img alt=""></div>
    <div class="plane p sz" style="--x:636;--y:256;--w:250;--h:125" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>
  </div></div>
  <div class="answers p" style="--x:36;--y:560;width:calc(var(--u)*888)">${_cardsHtml()}</div>
  ${_trackHtml(l)}
  <div class="carrot p sz" style="--x:826;--y:838;--w:92;--h:143" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
  <div class="dust p sz" style="--w:100;--h:46" aria-hidden="true"><svg viewBox="0 0 96 44" width="100%" height="100%"><use href="#dust"/></svg></div>
  <div class="bunny p sz" style="--x:${l.xFor(0)};--y:${l.top};--w:${l.bw};--h:${l.bh};color:$color" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-idle"/></svg></div>
</div>''';
  }

  @override
  void render() {
    final n = state.settings.adim;
    if (versus) {
      final lanes = [
        for (final id in ['mavi', 'kirmizi']) _Lane(id, steps: n, x0: 110, x1: 790, ground: 975, bw: 120, bh: 149),
      ];
      sides = [for (final l in lanes) _Side(l)];
      setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
${lanes.map(_halfHtml).join()}
<i class="half-split" aria-hidden="true"></i>
<button class="round p" data-back style="--x:912;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
''');
    } else {
      final l = _Lane('tek', steps: n, x0: 230, x1: 1640, ground: 975, bw: 177, bh: 220);
      sides = [_Side(l)];
      setHtml(root, _soloHtml(l));
    }

    for (final s in sides) {
      final l = s.lane;
      s.host = q(root, '[data-side="${s.id}"]');
      s.cards = qa(s.host, '.answer');
      s.flight = q(s.host, '[data-flight]');
      s.bob = q(s.host, '.bob');
      s.plane = q(s.host, '.plane');
      s.img = q(s.host, '[data-img]');
      s.score = q(versus ? s.host : root, '[data-score]');
      l.bunny = q(s.host, '.bunny');
      l.dust = q(s.host, '.dust');
      l.pose = l.bunny.querySelector('use')!;
      l.stones = qa(q(s.host, '[data-track]'), '.pebble');
      l.carrot = q(s.host, '.carrot');
      l.carrotUse = l.carrot.querySelector('use')!;
      for (var i = 0; i < s.cards.length; i++) {
        final k = i + 1;
        // Fare: kartın hangi yarıda olduğu belli, o oyuncu adına cevap verir.
        onClick(s.cards[i], () => _answer(s, k));
      }
    }
    if (!versus) {
      chip = q(root, '[data-chip]');
      bindVolume(this);
    }
    onClick(q(root, '[data-back]'), onBack);
  }

  @override
  void enter() {
    render();
    for (final s in sides) {
      final l = s.lane;
      G.set(l.bunny, {'--x': l.xFor(0), '--y': l.top, 'scaleX': 1, 'scaleY': 1});
      G.set(s.flight, {'xPercent': -110});
      if (!reducedMotion) {
        G.to(s.bob, {'yPercent': -0.9, 'duration': 1.3, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
      }
    }
  }

  @override
  void refresh() => fitAll(root);

  @override
  void leave() {
    _alive = false;
    for (final t in _timers) {
      t.cancel();
    }
    for (final s in sides) {
      s.pending?.cancel();
      final l = s.lane;
      G.kill([s.flight, s.bob, s.plane, ...s.cards, l.bunny, l.dust, ...l.stones]);
    }
    confettiHost?.remove();
  }

  // ------------------------------------------------------------------ giriş

  /// Tek oyunculuda iki takımın düğmeleri de çalışır. Yarışta 1. takım (mavi) sol yarıyı,
  /// 2. takım (kırmızı) sağ yarıyı oynar.
  @override
  void onButton(int button, [int set = 0]) {
    if (button < 1 || button > buttonsPerSet) return;
    final s = !versus ? sides.first : (set == 2 ? sides[1] : sides[0]);
    // yarışta fare/dokunma (set 0) ekrandaki karta tıklanınca gelir; tuşsuz giriş yok
    if (versus && set == 0) return;
    _answer(s, button);
  }

  @override
  void onBack() => app.leaveGame();

  @override
  void onMessage(Map<String, dynamic> m) {
    switch (m['tip']) {
      case 'soru':
        final s = side(m['oyuncu'] as String? ?? 'tek');
        if (s != null) _showQuestion(s, m);
      case 'sonuc':
        _onResult(m);
      case 'oyunBitti':
        app.toResults(m);
      case 'ayarlar':
        syncSliders(root);
    }
  }

  void _answer(_Side s, int k) {
    if (s.locked || _finished || !_alive || s.pending != null) return;
    G.fromTo(s.cards[k - 1], {'y': 7}, {'y': 0, 'duration': 0.2, 'ease': 'power2.out', 'clearProps': 'transform'});
    app.send({'tip': 'cevap', 'secim': k, 'oyuncu': s.id});
    s.pending = Timer(const Duration(milliseconds: 1500), () => s.pending = null);
  }

  // ------------------------------------------------------------------ soru

  Future<void> _preload(String url) async {
    final im = web.HTMLImageElement()..src = url;
    try {
      await im.decode().toDart.timeout(const Duration(seconds: 2));
    } catch (_) {/* resim gecikirse yine de göster */}
  }

  Future<void> _showQuestion(_Side s, Map<String, dynamic> m) async {
    final token = ++s.token;
    s.locked = true;
    s.pending?.cancel();
    s.pending = null;
    for (final c in s.cards) {
      c.classList.remove('is-correct');
      c.classList.remove('is-wrong');
      c.classList.add('is-locked');
    }
    final lockMs = (m['kilitMs'] as num?)?.toInt() ?? state.lockMs;
    final options = [for (final o in m['secenekler'] as List) '$o'];

    await _preload(m['resim'] as String);
    if (!_alive || token != s.token || _finished) return;

    // metinler
    s.img.setAttribute('src', m['resim'] as String);
    s.img.setAttribute('alt', t('picture'));
    for (var i = 0; i < s.cards.length; i++) {
      setWord(q(s.cards[i], '.word'), i < options.length ? options[i] : '');
    }
    fitWords(s.host);
    final c = chip;
    if (c != null) {
      c.textContent = state.topic((m['konu'] as num).toInt())?.name ?? '';
      fitText(root);
    }

    // uçak soldan girer ve resmi getirir
    int arrive;
    G.kill([s.flight, s.plane]);
    if (reducedMotion) {
      G.set(s.flight, {'xPercent': 0, 'opacity': 0});
      G.set(s.plane, {'rotation': 0});
      G.to(s.flight, {'opacity': 1, 'duration': 0.25});
      arrive = 250;
    } else {
      G.set(s.plane, {'rotation': 0});
      G.set(s.flight, {'xPercent': -110, 'opacity': 1});
      G.to(s.flight, {'xPercent': 0, 'duration': 0.8, 'ease': 'back.out(1.1)'});
      G.fromTo(s.cards, {'y': 24}, {'y': 0, 'duration': 0.4, 'ease': 'power3.out', 'stagger': 0.05, 'delay': 0.4, 'clearProps': 'transform'});
      arrive = 800;
    }
    // 750 ms'lik cevap kilidi uçak vardıktan sonra başlar
    _after(arrive + lockMs, () {
      if (token != s.token || _finished) return;
      s.locked = false;
      for (final c in s.cards) {
        c.classList.remove('is-locked');
      }
      _pose(s.lane, 'idle');
    });
  }

  // ------------------------------------------------------------------ sonuç

  void _pose(_Lane l, String mood) => l.pose.setAttribute('href', '#b-$mood');

  void _paintStones(_Side s, bool animateNew) {
    final l = s.lane;
    final done = l.score ~/ 5;
    for (var i = 0; i < l.stones.length; i++) {
      final st = l.stones[i];
      final was = st.classList.contains('done');
      st.classList.toggle('done', i < done);
      if (animateNew && !was && i < done && !reducedMotion) {
        G.fromTo(st, {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(3)'});
      }
    }
    s.score.textContent = '$done';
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

  /// Yanlış cevap: tavşan bir taş geri kayar (geriye doğru küçük bir zıplama).
  void _slideBack(_Lane l, int next) {
    final toX = l.xFor(next);
    if (reducedMotion || next == l.score) {
      G.to(l.bunny, {'--x': toX, 'duration': 0.2, 'ease': 'power2.out'});
      return;
    }
    final k = l.bh / 220;
    G
        .timeline()
        .to(l.bunny, {'--x': toX, 'duration': 0.42, 'ease': 'power1.inOut'}, 0)
        .to(l.bunny, {'--y': l.top - 34 * k, 'duration': 0.21, 'ease': 'power2.out'}, 0)
        .to(l.bunny, {'--y': l.top, 'duration': 0.21, 'ease': 'power2.in'}, 0.21);
  }

  void _flyOut(_Side s) {
    if (reducedMotion) {
      G.to(s.flight, {'opacity': 0, 'duration': 0.15});
    } else {
      // uçak hafifçe yatar, sağa çıkar
      G.to(s.plane, {'rotation': -7, 'duration': 0.2, 'ease': 'power1.out'});
      G.to(s.flight, {'xPercent': 110, 'duration': 0.5, 'ease': 'power2.in'});
    }
  }

  void _onResult(Map<String, dynamic> m) {
    final s = side(m['oyuncu'] as String?);
    if (s == null || _finished) return;
    final k = (m['secim'] as num).toInt();
    final rightK = (m['dogruSecim'] as num).toInt();
    final ok = m['dogru'] == true;
    final scores = (m['puanlar'] as Map?) ?? {};
    final streak = (m['seri'] as num?)?.toInt() ?? 0;
    final finished = m['bitti'] == true;
    s.pending?.cancel();
    s.pending = null;
    s.locked = true; // her cevap o oyuncunun sorusunu bitirir
    final l = s.lane;
    final next = (scores[s.id] as num?)?.toInt() ?? l.score;

    final picked = s.cards[k - 1], right = s.cards[rightK - 1];
    if (ok) {
      picked.classList.add('is-correct');
      if (!reducedMotion) G.fromTo(q(picked, '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
      sound.right();
      _hop(l, next, streak);
      l.score = next;
      _after(reducedMotion ? 300 : 400, () => _paintStones(s, true));
    } else {
      picked.classList.add('is-wrong');
      right.classList.add('is-correct');
      if (!reducedMotion) {
        G.fromTo(q(picked, '.mark-no'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
        G.fromTo(picked, {'x': 0}, {'keyframes': {'x': [0, -10, 10, -6, 6, 0]}, 'duration': 0.35, 'ease': 'none', 'clearProps': 'transform'});
      }
      sound.wrong();
      _pose(l, 'sad');
      _slideBack(l, next);
      l.score = next;
      _paintStones(s, false);
    }

    if (finished) {
      _finished = true;
      for (final o in sides) {
        o.locked = true;
        for (final c in o.cards) {
          c.classList.add('is-locked');
        }
      }
      _after(600, () => _celebrate(s));
      _after(600 + 1600, () => app.send({'tip': 'devam', 'oyuncu': s.id}));
    } else {
      _after(1100, () => _flyOut(s));
      _after(1100 + 520, () => app.send({'tip': 'devam', 'oyuncu': s.id}));
    }
  }

  void _celebrate(_Side s) {
    final l = s.lane;
    _pose(l, 'celebrate');
    l.carrotUse.setAttribute('href', '#carrot-bitten');
    for (final o in sides) {
      _flyOut(o);
      if (o != s) _pose(o.lane, 'sad');
    }
    if (reducedMotion) return;
    // Konfeti havucun olduğu yarıda (yarının koordinatlarıyla) patlar.
    final host = h('<div class="confetti-host" aria-hidden="true"></div>');
    s.host.appendChild(host);
    confettiHost = host;
    final cs = l.carrot.style;
    final cx = (double.tryParse(cs.getPropertyValue('--x')) ?? 0) + (double.tryParse(cs.getPropertyValue('--w')) ?? 0) / 2;
    final cy = (double.tryParse(cs.getPropertyValue('--y')) ?? 0) + (double.tryParse(cs.getPropertyValue('--h')) ?? 0) / 2;
    final pieces = confetti(host, cx, cy - 40, 18, 120);
    burstConfetti(pieces, cx + 50, cy + 40);
    G.to(pieces, {'opacity': 0, 'duration': 0.3, 'delay': 0.75});
    _after(1200, () => host.remove());
  }
}
