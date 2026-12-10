/// Sonuç ekranı: dönen güneş ışınları, büyük kazanan başlığı, konfeti ve kıvılcımlar, ön planda havucunu kemiren tavşan,
/// istatistik hapları (doğru, yanlış, adım) ve Tekrar / Menü düğmeleri.
library;

import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../fx.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import '../util.dart';
import 'screen.dart';

class ResultsScreen extends Screen {
  ResultsScreen(super.app, {required this.mode, required this.message});

  final String mode;
  final Map<String, dynamic> message;

  @override
  String get mood => 'results';

  List<web.HTMLElement> _items = [];

  /// 0 = Tekrar, 1 = Menü.
  int _focus = 0;

  /// Maçın son cevabıyla basılan düğme hemen "Tekrar"ı tetiklemesin.
  final _shownAt = DateTime.now();

  Dust? _dust;
  Timeline? _tl;
  final _loops = <void Function()>[];
  Tween? _confCall;
  late web.HTMLElement _bun, _title;
  late web.Element _bsv;
  bool _alive = true;

  static const _confettiSpecs = 46;
  final _conf = <({double x, double y, double w, double h})>[];

  String get _winner => (message['kazanan'] as String?) ?? 'tek';
  bool get _versus => mode == 'iki';

  Map<String, dynamic> _stat(String id) => ((message['istatistik'] as Map?)?[id] as Map?)?.cast<String, dynamic>() ?? {};

  String _titleHtml(String text) =>
      [for (final c in text.split('')) c == ' ' ? '<span class="ch sp"> </span>' : '<span class="ch">${esc(c)}</span>'].join();

  String _confettiHtml() {
    const cols = ['var(--b1)', 'var(--b2)', 'var(--coral)', 'var(--orange)', 'var(--white)', 'var(--sun)'];
    _conf.clear();
    final b = StringBuffer('<div class="confetti" data-confetti aria-hidden="true">');
    for (var i = 0; i < _confettiSpecs; i++) {
      final a = i / _confettiSpecs * math.pi * 2 + (i % 3) * .35, k = .55 + ((i * 37) % 45) / 100, round = i % 3 == 0;
      final x = 960 + math.cos(a) * 780 * k, y = 500 + math.sin(a) * 330 * k, w = round ? 26.0 : 36.0, hh = round ? 26.0 : 18.0;
      _conf.add((x: x, y: y, w: w, h: hh));
      b.write('<i style="--x:${f1(x)};--y:${f1(y)};--w:$w;--h:$hh;background:${cols[i % cols.length]};border-radius:${round ? '50%' : 'calc(var(--u)*5)'}"></i>');
    }
    b.write('</div>');
    return b.toString();
  }

  @override
  void render() {
    final winner = _winner;
    final title = !_versus ? t('winSolo') : (winner == 'kirmizi' ? t('winRed') : t('winBlue'));
    final color = winner == 'mavi' ? 'var(--b1)' : winner == 'kirmizi' ? 'var(--b4)' : 'var(--orange)';
    final lip = winner == 'mavi' ? 'var(--b1-lip)' : winner == 'kirmizi' ? 'var(--b4-lip)' : 'var(--orange-lip)';
    final s = _stat(winner);
    final steps = ((s['puan'] as num?)?.toInt() ?? state.settings.adim * 5) ~/ 5;
    String sp(num x, num y, num sz, String c) =>
        '<svg class="twinkle p sz" style="--x:$x;--y:$y;--w:$sz;--h:$sz;color:$c" aria-hidden="true"><use href="#sparkle"/></svg>';
    setHtml(root, '''
<div class="rays" aria-hidden="true"></div>
${_confettiHtml()}
<h2 class="results-title big p" style="--x:0;--y:40;--tc:$color;--tl:$lip" data-title>${_titleHtml(title)}</h2>
${bunnyHtml('nib0', 790, 228, 340, cls: 'win-bunny', color: _versus ? color : null, marker: _versus)}
${sp(560, 330, 96, 'var(--sun)')}${sp(1262, 306, 84, 'var(--white)')}${sp(506, 520, 70, 'var(--white)')}${sp(1340, 520, 100, 'var(--sun)')}${sp(1180, 640, 64, 'var(--sun)')}${sp(690, 640, 60, 'var(--white)')}
<div class="statrow p" style="--x:0;--y:678;width:calc(var(--u)*1920)">
  <div class="stat"><svg class="badge" aria-hidden="true"><use href="#i-ok"/></svg><b>${s['dogru'] ?? 0}</b><span>${esc(t('statCorrect'))}</span></div>
  <div class="stat"><svg class="badge" aria-hidden="true"><use href="#i-no"/></svg><b>${s['yanlis'] ?? 0}</b><span>${esc(t('statWrong'))}</span></div>
  <div class="stat"><svg class="badge" aria-hidden="true"><use href="#i-steps"/></svg><b>$steps</b><span>${esc(t('statSteps'))}</span></div>
</div>
<div class="ctas p" style="--x:0;--y:806;width:calc(var(--u)*1920)">
  <button class="cta" data-i="0"><svg aria-hidden="true"><use href="#i-replay"/></svg>${esc(t('again'))}</button>
  <button class="cta ghost" data-i="1"><svg aria-hidden="true"><use href="#i-home"/></svg>${esc(t('menu'))}</button>
</div>''');
    _bun = q(root, '.win-bunny');
    _bsv = q(_bun, 'svg');
    _title = q(root, '[data-title]');
    _items = qa(root, '.cta');
    for (var i = 0; i < _items.length; i++) {
      onClick(_items[i], () => _activate(i));
      _items[i].addEventListener('mouseenter', ((web.Event _) => _setFocus(i)).toJS);
    }
    _setFocus(_focus);
    fitText(root);
  }

  void _pose(String p) => poseOf(_bun, p);

  /// Ağız yeri: ısırıkta kırıntılar buradan fırlar.
  void _crumbs() {
    final r = sceneRect(_bun);
    _dust?.at(r.x + r.w * .5, r.y + r.h * .53 + r.w * .06, 5, math.max(8, r.w * .04), crumbColors, math.max(24, r.w * .12));
  }

  void _burst(double ox, double oy) {
    final ps = qa(root, '.confetti i');
    if (ps.isEmpty || reducedMotion) return;
    G.kill(ps);
    final u = unit();
    final tl = G.timeline();
    for (var i = 0; i < ps.length; i++) {
      final c = _conf[i];
      tl
        ..fromTo(ps[i], {'x': (ox - (c.x + c.w / 2)) * u, 'y': (oy - (c.y + c.h / 2)) * u, 'scale': 0, 'opacity': 1, 'rotation': 0},
            {'x': 0, 'y': 0, 'scale': 1, 'rotation': (i.isOdd ? 1 : -1) * (160 + (i * 29) % 200), 'duration': .85, 'ease': 'power3.out'}, i * .008)
        ..to(ps[i], {'y': 90 * u, 'rotation': '+=120', 'duration': 2.6, 'ease': 'sine.inOut'}, 1.3 + i * .006)
        ..to(ps[i], {'opacity': 0, 'duration': .7, 'ease': 'power1.in'}, 3.2 + i * .01);
    }
    _loops.add(() => tl.kill());
  }

  void _burstLoop() {
    if (!_alive) return;
    _burst(960, 560);
    _confCall = G.delayed(7, _burstLoop);
  }

  Timeline _nibbleLoop() {
    final tl = G.timeline({'repeat': -1});
    tl.run(() => _pose('nib0'), 0);
    for (var i = 0; i < 3; i++) {
      final k = i + 1, a = 1.2 + i * .95;
      tl
        ..to(_bsv, {'scaleY': .93, 'scaleX': 1.05, 'transformOrigin': '50% 100%', 'duration': .1, 'ease': 'power1.out'}, a - .1)
        ..run(() {
          _pose('nib$k');
          _crumbs();
        }, a)
        ..to(_bsv, {'scaleY': 1, 'scaleX': 1, 'duration': .32, 'ease': 'back.out(3)'}, a);
    }
    tl
      ..to(_bsv, {'scaleY': .9, 'scaleX': 1.08, 'duration': .14, 'ease': 'power2.out'}, 4.5)
      ..run(() => _pose('nib0'), 4.64)
      ..to(_bsv, {'scaleY': 1, 'scaleX': 1, 'duration': .5, 'ease': 'elastic.out(1,.4)'}, 4.64)
      ..set(JSObject(), {}, 5.4);
    return tl;
  }

  @override
  void enter() {
    render();
    _dust = Dust(root, 8);
    if (reducedMotion) {
      _pose('nib1');
      return;
    }
    final u = unit();
    final rays = q(root, '.rays');
    final letters = qa(_title, '.ch:not(.sp)');
    final sparks = qa(root, '.twinkle');
    final stats = qa(root, '.stat');
    final ctas = q(root, '.ctas');
    final tl = G.timeline();
    _tl = tl;
    tl
      ..fromTo(rays, {'opacity': 0, 'scale': .6}, {'opacity': 1, 'scale': 1, 'duration': 1.1, 'ease': 'power2.out'}, 0)
      ..fromTo(letters, {'y': -90 * u, 'scale': .3, 'opacity': 0}, {'y': 0, 'scale': 1, 'opacity': 1, 'duration': .6, 'ease': 'back.out(2.2)', 'stagger': .05}, .1)
      ..fromTo(_bsv, {'scale': .5, 'opacity': 0, 'transformOrigin': '50% 100%'}, {'scale': 1, 'opacity': 1, 'duration': .6, 'ease': 'back.out(2)'}, .3)
      ..fromTo(sparks, {'scale': 0, 'opacity': 0}, {'scale': 1, 'opacity': 1, 'duration': .4, 'ease': 'back.out(3)', 'stagger': .07}, .7)
      ..fromTo(stats, {'y': 50 * u, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .45, 'ease': 'back.out(1.7)', 'stagger': .1}, .9)
      ..fromTo(ctas, {'y': 40 * u, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .4, 'ease': 'power3.out'}, 1.25)
      ..run(() => _confCall = G.delayed(0, _burstLoop), .55)
      ..run(() {
        if (!_alive) return;
        final r = G.to(rays, {'rotation': 360, 'duration': 90, 'ease': 'none', 'repeat': -1});
        _loops.add(() => r.kill());
        for (var i = 0; i < sparks.length; i++) {
          final s = G.fromTo(sparks[i], {'scale': .55, 'rotation': -10},
              {'scale': 1.1, 'rotation': 14, 'duration': .9 + (i % 3) * .25, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1, 'delay': i * .13});
          _loops.add(() => s.kill());
        }
        final nib = _nibbleLoop();
        _loops.add(() => nib.kill());
      }, 1.3);
  }

  @override
  void leave() {
    _alive = false;
    _tl?.kill();
    for (final k in _loops) {
      k();
    }
    _loops.clear();
    _confCall?.kill();
    G.kill([_bsv, ...qa(root, '.confetti i, .twinkle, .stat, .ctas, .rays, .ch')]);
    _dust?.kill();
  }

  void _setFocus(int i) {
    _focus = i;
    for (var j = 0; j < _items.length; j++) {
      _items[j].classList.toggle('is-focus', j == i);
    }
  }

  void _activate(int i) {
    if (i == 0) {
      app.startGame(mode);
    } else {
      app.toStart();
    }
  }

  @override
  void onButton(int button, [int set = 0]) {
    if (DateTime.now().difference(_shownAt).inMilliseconds < 900) return;
    switch (button) {
      case navPrev:
        _setFocus(wrapIndex(_focus - 1, _items.length));
      case navOk:
        _activate(_focus);
      case navNext:
        _setFocus(wrapIndex(_focus + 1, _items.length));
    }
  }

  @override
  void onBack() => app.toStart();
}
