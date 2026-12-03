/// Konu seçimi: 11 karo, 4 düğmeyle gezilir; resmi olmayan konular "Yakında".
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class TopicsScreen extends Screen {
  TopicsScreen(super.app);

  int _focus = 0;
  List<web.HTMLElement> _tiles = [];

  @override
  void render() {
    final topics = state.topics;
    final chosen = state.settings.seciliKonular;
    final tiles = StringBuffer();
    for (var i = 0; i < topics.length; i++) {
      final tp = topics[i];
      final on = tp.hasContent && chosen.contains(tp.id);
      tiles.write('<button class="tile${on ? ' is-on' : ''}${tp.hasContent ? '' : ' is-off'}" data-i="$i"'
          '${tp.hasContent ? '' : ' aria-disabled="true"'} aria-pressed="$on">'
          '<b>${esc(tp.name)}</b><i>${esc(tp.hasContent ? t('pictures', {'n': tp.count}) : t('soon'))}</i>'
          '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg></button>');
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow-duo"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="title p" style="--x:168;--y:40">${esc(t('topicsTitle'))}</h2>
<p class="lead p" style="--x:172;--y:146">${esc(t('topicsLead'))}</p>
<div class="tiles p" style="--x:112;--y:224;width:calc(var(--u)*1696)">${tiles.toString()}</div>
<div class="legend p" style="--x:112;--y:880;width:calc(var(--u)*1696)">
  <button class="answer" data-k="1"><span class="key k1">1</span><span class="label"><b>${esc(t('prev'))}</b></span></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><span class="label"><b>${esc(t('next'))}</b></span></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><span class="label"><b>${esc(t('toggle'))}</b></span></button>
  <button class="answer" data-k="4"><span class="key k4">4</span><span class="label"><b>${esc(t('goBack'))}</b></span></button>
</div>
''');
    _tiles = qa(root, '.tile');
    if (_focus >= topics.length || !topics[_focus].hasContent) {
      final first = topics.indexWhere((x) => x.hasContent);
      _focus = first < 0 ? 0 : first;
    }
    for (var i = 0; i < _tiles.length; i++) {
      final tile = _tiles[i];
      onClick(tile, () {
        if (!state.topics[i].hasContent) return;
        _setFocus(i);
        _toggle(i);
      });
      tile.addEventListener('mouseenter', ((web.Event _) {
        if (state.topics[i].hasContent) _setFocus(i);
      }).toJS);
    }
    onClick(q(root, '[data-back]'), onBack);
    for (final b in qa(root, '.legend .answer')) {
      final k = int.parse(b.getAttribute('data-k')!);
      onClick(b, () => onButton(k));
    }
    _setFocus(_focus);
  }

  void _setFocus(int i) {
    _focus = i;
    for (var j = 0; j < _tiles.length; j++) {
      _tiles[j].classList.toggle('is-focus', j == i);
    }
  }

  void _move(int dir) {
    final n = state.topics.length;
    for (var step = 1; step <= n; step++) {
      final j = (_focus + dir * step) % n;
      if (state.topics[j].hasContent) {
        _setFocus(j);
        return;
      }
    }
  }

  void _toggle(int i) {
    final tp = state.topics[i];
    if (!tp.hasContent) return;
    final sel = state.settings.seciliKonular;
    final on = sel.contains(tp.id);
    if (on && state.chosenPlayable.length <= 1) {
      app.toast(t('needOne'));
      if (!reducedMotion) {
        G.fromTo(_tiles[i], {'x': 0}, {'keyframes': {'x': [0, -10, 10, -6, 6, 0]}, 'duration': 0.35, 'ease': 'none', 'clearProps': 'transform'});
      }
      return;
    }
    if (on) {
      sel.remove(tp.id);
    } else {
      sel.add(tp.id);
    }
    _tiles[i].classList.toggle('is-on', !on);
    _tiles[i].setAttribute('aria-pressed', '${!on}');
    if (!on && !reducedMotion) {
      G.fromTo(q(_tiles[i], '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
    }
    app.settingsChanged();
  }

  @override
  void onButton(int button) {
    switch (button) {
      case 1:
        _move(-1);
      case 2:
        _move(1);
      case 3:
        _toggle(_focus);
      case 4:
        onBack();
    }
  }

  @override
  void onBack() => app.toStart();
}
