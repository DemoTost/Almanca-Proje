/// Açılış logosu (sadece uygulama ilk açılınca). Önce tavşan: boşlukta bir delik açılır,
/// tavşan önce kulaklarını sonra kafasını çıkarır. Sonra turuncu "O" karosu arkasında büyür,
/// diğer harfler yuvarlanarak gelir, alt yazının harfleri zıplar. Sonra tavşan deliğe saklanır, delik "O" harfine döner
/// ve logo ana menüdeki yerine uçar. Herhangi bir düğme ya da tıklama animasyonu hızlandırır.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../app.dart';
import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../input.dart';

class Intro {
  Intro(this.app, {required this.onDone});

  final App app;

  /// Logo ana menüdeki yerine oturduğunda.
  final void Function() onDone;

  late final web.HTMLElement el;
  late final Timeline _tl;
  JSFunction? _pointer;
  bool _fast = false;

  // Ana menüdeki logo: --x:120, --y:140, ölçek 1. Açılışta ortada ve 1.3 kat büyük.
  static const _scale = 1.3;
  static const _logoW = 980; // 6 × 150 + 5 × 16
  static const _cx = (1920 - _logoW * _scale) / 2;
  static const _cy = 400;

  void play() {
    final tag = StringBuffer();
    for (final ch in t('tagline').split('')) {
      tag.write('<span>${ch == ' ' ? '&nbsp;' : esc(ch)}</span>');
    }
    el = h('''
<div class="intro" aria-hidden="true">
  <svg class="scene"><use href="#meadow"/></svg>
  <div class="logo p intro-logo">
    <span class="t1">H</span><span class="t2 o-tile"><i class="o-bg"></i><b class="o-letter">O</b><i class="hole"></i><div class="peek"><div class="peek-bunny"><svg viewBox="0 -12 200 240"><use href="#b-happy"/></svg></div></div></span><span class="t3">P</span><span class="t4">P</span><span class="t1">E</span><span class="t2">L</span>
  </div>
  <p class="intro-tag">$tag</p>
</div>''');
    app.stage.appendChild(el);

    final logo = q(el, '.intro-logo');
    final tiles = qa(logo, ':scope > span');
    final hole = q(el, '.hole');
    final oBg = q(el, '.o-bg');
    final letter = q(el, '.o-letter');
    final bunny = q(el, '.peek-bunny');
    final chars = qa(el, '.intro-tag span');

    G.set(logo, {'--x': _cx, '--y': _cy, 'scale': _scale, 'transformOrigin': '0 0'});
    G.set(letter, {'scale': 0});
    G.set(hole, {'scale': 0});
    G.set(oBg, {'scale': 0, 'transformOrigin': '50% 56%'});
    G.set(bunny, {'yPercent': 100, 'transformOrigin': '50% 100%'});
    G.set(chars, {'opacity': 0});

    _tl = G.timeline({'onComplete': _finish});

    // 1) Önce tavşan: boşlukta bir delik açılır, kulaklar görünür, tavşan fırlar.
    _tl.to(hole, {'scale': 1, 'duration': 0.35, 'ease': 'back.out(2.5)'}, 0.2);
    _tl.to(bunny, {'yPercent': 45, 'duration': 0.3, 'ease': 'power2.out'}, 0.5);
    _tl.to(bunny, {'keyframes': {'rotation': [0, -7, 7, -4, 0]}, 'duration': 0.5, 'ease': 'none'}, 0.82);
    _tl.to(bunny, {'yPercent': 0, 'duration': 0.45, 'ease': 'back.out(2.4)'}, 1.35);
    _tl.to(bunny, {'keyframes': {'rotation': [0, 6, -6, 0]}, 'duration': 0.45, 'ease': 'sine.inOut'}, 1.7);

    // 2) Sonra kare: turuncu "O" karosu tavşanın arkasında büyür.
    _tl.to(oBg, {'scale': 1, 'duration': 0.5, 'ease': 'back.out(2)'}, 2.15);

    // 3) Diğer harfler farklı yönlerden dönerek gelir (referanstaki gibi).
    const from = <int, Map<String, Object>>{
      0: {'yPercent': -420, 'xPercent': -60, 'rotation': -35},
      2: {'yPercent': 320, 'rotation': 24},
      3: {'yPercent': -380, 'rotation': -18},
      4: {'yPercent': 340, 'rotation': 30},
      5: {'xPercent': 260, 'yPercent': -120, 'rotation': 48},
    };
    var at = 2.4;
    for (final e in from.entries) {
      _tl.fromTo(
        tiles[e.key],
        {...e.value, 'opacity': 0, 'scale': 0.7},
        {'xPercent': 0, 'yPercent': 0, 'rotation': 0, 'scale': 1, 'opacity': 1, 'duration': 0.55, 'ease': 'back.out(1.8)'},
        at,
      );
      at += 0.09;
    }

    // 4) Alt yazı harf harf zıplar, tavşan sevinir.
    _tl.fromTo(chars, {'y': 26, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': 0.32, 'ease': 'back.out(4)', 'stagger': 0.018}, 2.95);
    _tl.to(bunny, {'keyframes': {'rotation': [0, 7, -4, 0]}, 'duration': 0.6, 'ease': 'sine.inOut'}, 3.3);

    // çıkış: tavşan saklanır, delik "O" olur, logo yerine uçar
    const exit = 4.15;
    _tl.to(bunny, {'yPercent': 100, 'rotation': 0, 'duration': 0.22, 'ease': 'power2.in'}, exit);
    _tl.to(hole, {'scale': 0, 'duration': 0.2, 'ease': 'power2.in'}, exit + 0.14);
    _tl.to(letter, {'scale': 1, 'duration': 0.4, 'ease': 'back.out(3)'}, exit + 0.26);
    _tl.run(app.toStart, exit + 0.3);
    _tl.to(chars, {'opacity': 0, 'y': -12, 'duration': 0.25, 'stagger': 0.004, 'ease': 'power1.in'}, exit + 0.3);
    _tl.to(q(el, '.scene'), {'opacity': 0, 'duration': 0.5, 'ease': 'power1.inOut'}, exit + 0.45);
    _tl.to(logo, {'--x': 120, '--y': 140, 'scale': 1, 'duration': 0.75, 'ease': 'power3.inOut'}, exit + 0.36);

    // Atlamak: herhangi bir tuş/düğme ya da tıklama hızlandırır (callback'ler yine sırayla çalışır).
    input.capture = (e) {
      if (e.code == 'F11') return false;
      skip();
      return true;
    };
    _pointer = ((web.Event _) => skip()).toJS;
    web.window.addEventListener('pointerdown', _pointer);
  }

  void skip() {
    if (_fast) return;
    _fast = true;
    _tl.speed(5);
  }

  void _finish() {
    _release();
    el.remove();
    onDone();
  }

  void _release() {
    input.capture = null;
    if (_pointer != null) web.window.removeEventListener('pointerdown', _pointer);
    _pointer = null;
  }
}
