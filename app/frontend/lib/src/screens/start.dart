/// Başlangıç menüsü: logo, 3 uzun kart (Tek oyuncu, İki oyuncu, Ayarlar), dil ve ses düğmeleri, çıkış.
/// 3 düğmeyle gezilir: 1 önceki, 2 seç, 3 sonraki. Arkada bahçe ve uzak tepede Hoppel.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';
import 'settings.dart';
import 'topics.dart';

class StartScreen extends Screen {
  StartScreen(super.app);

  List<web.HTMLElement> _items = [];

  /// Ana menüye dönünce son seçilen kart seçili kalır.
  static int _focus = 0;

  static const _icons = ['i-user', 'i-users', 'i-sliders'];

  @override
  bool? get hoppel => true;
  @override
  double? get hoppelX => 1420;

  @override
  void enter() {
    final p = app.previous;
    if (p is! SettingsScreen && p is! TopicsScreen) _focus = 0;
    render();
    if (reducedMotion) return;
    G.fromTo(qa(root, '.logo span'), {'y': -140, 'opacity': 0, 'scale': .6}, {'y': 0, 'opacity': 1, 'scale': 1, 'duration': .6, 'ease': 'back.out(2.2)', 'stagger': .07});
    G.fromTo(q(root, '.tagline'), {'y': 16, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .45, 'ease': 'power3.out', 'delay': .4});
    G.fromTo(_items, {'y': 40, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .45, 'ease': 'power3.out', 'stagger': .07, 'delay': .35, 'clearProps': 'transform,opacity'});
  }

  String _card(int i, String title, String sub) =>
      '<button class="answer" data-i="$i"><span class="key ico"><svg aria-hidden="true"><use href="#${_icons[i]}"/></svg></span>'
      '<span class="label"><b>${esc(title)}</b><i>${esc(sub)}</i></span></button>';

  @override
  void render() {
    setHtml(root, '''
<div class="logo p" style="--x:120;--y:70" role="img" aria-label="Hoppel">
  <span class="t1">H</span><span class="t2">O</span><span class="t3">P</span><span class="t4">P</span><span class="t5">E</span><span class="t6">L</span>
</div>
<p class="tagline p" data-fit style="--x:124;--y:250;max-width:calc(var(--u)*1100)">${esc(t('tagline'))}</p>
<div class="menu p" style="--x:120;--y:330;width:calc(var(--u)*1680)">
  ${_card(0, t('solo'), t('soloSub'))}
  ${_card(1, t('duo'), t('duoSub'))}
  ${_card(2, t('settings'), t('settingsSub'))}
</div>
${legendHtml(prev: t('prev'), ok: t('choose'), next: t('next'), x: 360, y: 800, width: 1200)}
${langHtml(x: 1376, y: 36)}
${volumeHtml(x: 1656, y: 36)}
${roundHtml(x: 1776, y: 36, icon: 'i-exit', label: t('quit'), cls: 'quit')}
''');
    _items = qa(root, '.menu .answer');
    for (var i = 0; i < _items.length; i++) {
      onClick(_items[i], () {
        _setFocus(i);
        _activate(i);
      });
      _items[i].addEventListener('mouseenter', ((web.Event _) => _setFocus(i)).toJS);
    }
    bindLegend(this);
    bindLang(this);
    onClick(q(root, '.quit'), () => app.send({'tip': 'cikis'}));
    bindVolume(this);
    _setFocus(_focus);
    fitText(root);
  }

  void _setFocus(int i) {
    _focus = i;
    for (var j = 0; j < _items.length; j++) {
      _items[j].classList.toggle('is-focus', j == i);
    }
  }

  void _activate(int i) {
    switch (i) {
      case 0:
        app.toTopics('tek');
      case 1:
        app.toTopics('iki');
      case 2:
        app.toSettings();
    }
  }

  @override
  void leave() => G.kill([...qa(root, '.logo span'), ..._items]);

  @override
  void onButton(int button, [int set = 0]) {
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
  void onMessage(Map<String, dynamic> message) {
    if (message['tip'] == 'ayarlar') render();
  }
}
