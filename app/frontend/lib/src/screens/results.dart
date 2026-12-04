/// Sonuç ekranı: güneşli sahne, kazanan, istatistik, konfeti.
library;

import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class ResultsScreen extends Screen {
  ResultsScreen(super.app, {required this.mode, required this.message});

  final String mode;
  final Map<String, dynamic> message;
  Timer? _confettiTimer;
  List<web.HTMLElement> _items = [];

  /// 0 = Tekrar oyna, 1 = Ana menü.
  int _focus = 0;

  /// Maçın son cevabıyla basılan düğme hemen "Tekrar oyna"yı tetiklemesin.
  final _shownAt = DateTime.now();
  web.HTMLElement? _host;

  Map<String, dynamic> _stat(String id) => ((message['istatistik'] as Map?)?[id] as Map?)?.cast<String, dynamic>() ?? {};

  @override
  void render() {
    final winner = (message['kazanan'] as String?) ?? 'tek';
    final versus = mode == 'iki';
    final title = !versus ? t('winSolo') : (winner == 'kirmizi' ? t('winRed') : t('winBlue'));
    final hat = winner == 'mavi' ? 'var(--b1)' : winner == 'kirmizi' ? 'var(--b4)' : 'var(--carrot)';
    String b(Object n) => '<b>$n</b>';
    final String stats;
    if (!versus) {
      final s = _stat('tek');
      stats = '<span>${t('correctN', {'n': b(s['dogru'] ?? 0)})}</span><i class="sep"></i>'
          '<span>${t('wrongN', {'n': b(s['yanlis'] ?? 0)})}</span><i class="sep"></i>'
          '<span>${t('bestStreak', {'n': b(s['enUzunSeri'] ?? 0)})}</span>';
    } else {
      stats = '<span>${t('points', {'name': t('blue'), 'n': b(_stat('mavi')['puan'] ?? 0)})}</span><i class="sep"></i>'
          '<span>${t('points', {'name': t('red'), 'n': b(_stat('kirmizi')['puan'] ?? 0)})}</span>';
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow-sun"/></svg>
<h4 class="results-title p" data-fit style="--y:110">${esc(title)}</h4>
<p class="stats p" style="--y:280;margin:0">$stats</p>
<div class="bunny p sz" style="--x:750;--y:447;--w:360;--h:447;color:$hat" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-celebrate"/></svg></div>
<div class="carrot p sz" style="--x:1140;--y:690;--w:136;--h:212" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot-bitten"/></svg></div>
<div class="menu p" style="--x:300;--y:925;width:calc(var(--u)*1000)">
  <button class="answer" data-i="0" style="height:calc(var(--u)*124)"><span class="key ico"><svg aria-hidden="true"><use href="#i-replay"/></svg></span><span class="label"><b>${esc(t('again'))}</b></span></button>
  <button class="answer" data-i="1" style="height:calc(var(--u)*124)"><span class="key ico"><svg aria-hidden="true"><use href="#i-home"/></svg></span><span class="label"><b>${esc(t('menu'))}</b></span></button>
</div>
${navPillHtml(x: 1340, y: 950)}
''');
    _items = qa(root, '.menu .answer');
    for (var i = 0; i < _items.length; i++) {
      onClick(_items[i], () => _activate(i));
      _items[i].addEventListener('mouseenter', ((web.Event _) => _setFocus(i)).toJS);
    }
    _setFocus(_focus);
    fitText(root);
  }

  @override
  void enter() {
    render();
    if (reducedMotion) return;
    // tek seferlik konfeti: kısa bir patlama, sonra kaybolur
    final host = h('<div class="confetti-host" aria-hidden="true"></div>');
    root.appendChild(host);
    _host = host;
    final pieces = confetti(host, 930, 640, 26, 300);
    burstConfetti(pieces, 930, 640, duration: 0.7);
    G.to(pieces, {'opacity': 0, 'duration': 0.3, 'delay': 0.8});
    _confettiTimer = Timer(const Duration(milliseconds: 1300), () => host.remove());
    G.fromTo(q(root, '.bunny'), {'y': 40, 'scale': 0.9}, {'y': 0, 'scale': 1, 'duration': 0.6, 'ease': 'back.out(2)'});
  }

  @override
  void leave() {
    _confettiTimer?.cancel();
    _host?.remove();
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
