/// Konu seçimi (mod seçiminden sonra): konu karoları, "Geri" (ana menü) ve yeşil "Devam" (adım sayısına) karoları.
/// 3 düğmeyle gezilir; resmi olmayan konular "Yakında" ve seçilemez. En az bir oynanabilir konu seçili olmalı.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../fx.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class TopicsScreen extends Screen {
  TopicsScreen(super.app, this.mode);

  @override
  String get mood => 'topics';

  /// "tek" ya da "iki": konulardan sonra adım sayısı ekranına taşınır.
  final String mode;

  int _focus = 0;
  List<web.HTMLElement> _tiles = [];

  int get _n => state.topics.length;
  int get _backIndex => _n;
  int get _goIndex => _n + 1;
  bool _selectable(int i) => i >= _backIndex || state.topics[i].hasContent;

  @override
  bool? get hoppel => false;

  /// Geri ve Devam karoları iki sütun kaplar (son satır tek karo kalmasın diye); satır sayısı çok olursa karolar küçülür.
  bool get _wide => (_n + 2) % 4 != 0;
  int get _rows {
    var row = 0, col = 0;
    for (var i = 0; i < _n + 2; i++) {
      final span = _wide && i >= _n ? 2 : 1;
      if (col + span > 4) {
        row++;
        col = 0;
      }
      col += span;
    }
    return row + (col > 0 ? 1 : 0);
  }

  String get _chipText {
    final n = state.chosenPlayable.length;
    return n == 1 ? t('topicsSub1') : t('topicsSub', {'n': n});
  }

  @override
  void render() {
    final topics = state.topics;
    final chosen = state.settings.seciliKonular;
    final tiles = StringBuffer();
    for (var i = 0; i < topics.length; i++) {
      final tp = topics[i];
      final on = tp.hasContent && chosen.contains(tp.id);
      tiles.write('<button class="tile${on ? ' is-on' : ''}${tp.hasContent ? '' : ' is-off'}" data-i="$i"'
          '${tp.hasContent ? '' : ' aria-disabled="true" tabindex="-1"'} aria-pressed="$on">'
          '<b data-fit>${esc(tp.name)}</b><i>${esc(tp.hasContent ? t('pictures', {'n': tp.count}) : t('soon'))}</i>'
          '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg></button>');
    }
    tiles.write('<button class="tile is-back" data-i="$_backIndex"><b><svg class="nav-ico" aria-hidden="true"><use href="#i-back"/></svg>${esc(t('goBack'))}</b><i>${esc(t('backSub'))}</i></button>');
    tiles.write('<button class="tile is-go" data-i="$_goIndex"><b>${esc(t('continue'))}<svg class="nav-ico" aria-hidden="true"><use href="#i-next"/></svg></b><i>${esc(t('continueSub'))}</i></button>');
    final dense = _rows >= 4;
    setHtml(root, '''
<h2 class="title p" style="--x:120;--y:56">${esc(t('topicsTitle'))}</h2>
<p class="leadtxt p" style="--x:124;--y:164">${esc(t('topicsLead'))}</p>
<div class="p r" style="--r:120;--y:74"><span class="chip-top" data-chip>${esc(_chipText)}</span></div>
<div class="tiles p${_wide ? ' wide' : ''}${dense ? ' dense' : ''}" style="--x:120;--y:${dense ? 238 : 250};width:calc(var(--u)*1680)">${tiles.toString()}</div>
${legendHtml(prev: t('prev'), ok: t('toggle'), next: t('next'), x: 360, y: dense ? 862 : 836, width: 1200)}
''');
    _tiles = qa(root, '.tile');
    if (_focus > _goIndex || !_selectable(_focus)) {
      final first = topics.indexWhere((x) => x.hasContent);
      _focus = first < 0 ? _backIndex : first;
    }
    for (var i = 0; i < _tiles.length; i++) {
      final tile = _tiles[i];
      onClick(tile, () {
        if (!_selectable(i)) return;
        _setFocus(i);
        _activate();
      });
      tile.addEventListener('mouseenter', ((web.Event _) {
        if (_selectable(i)) _setFocus(i);
      }).toJS);
    }
    bindLegend(this);
    _setFocus(_focus);
    fitText(root);
  }

  String _okLabel(int i) => i == _backIndex ? t('goBack') : (i == _goIndex ? t('continue') : t('toggle'));

  void _setFocus(int i) {
    _focus = i;
    for (var j = 0; j < _tiles.length; j++) {
      _tiles[j].classList.toggle('is-focus', j == i);
    }
    setLegendOk(this, _okLabel(i));
  }

  /// Bir sonraki seçilebilir karoya geçer (sarmalı; "Yakında" karoları atlanır).
  void _move(int dir) {
    final n = _tiles.length;
    for (var step = 1; step <= n; step++) {
      final j = wrapIndex(_focus + dir * step, n);
      if (_selectable(j)) {
        _setFocus(j);
        return;
      }
    }
  }

  void _activate() {
    if (_focus == _backIndex) {
      onBack();
    } else if (_focus == _goIndex) {
      if (state.chosenPlayable.isEmpty) {
        app.toast(t('needOne'));
        popCard(_tiles[_goIndex]);
      } else {
        app.chooseSteps(mode);
      }
    } else {
      _toggle(_focus);
    }
  }

  void _toggle(int i) {
    final tp = state.topics[i];
    if (!tp.hasContent) return;
    final sel = state.settings.seciliKonular;
    final on = sel.contains(tp.id);
    if (on && state.chosenPlayable.length <= 1) {
      app.toast(t('needOne'));
      popCard(_tiles[i]);
      return;
    }
    if (on) {
      sel.remove(tp.id);
    } else {
      sel.add(tp.id);
    }
    _tiles[i].classList.toggle('is-on', !on);
    _tiles[i].setAttribute('aria-pressed', '${!on}');
    q(root, '[data-chip]').textContent = _chipText;
    if (!reducedMotion) {
      popCard(_tiles[i]);
      if (!on) G.fromTo(q(_tiles[i], '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
    }
    app.settingsChanged();
  }

  @override
  void onButton(int button, [int set = 0]) {
    switch (button) {
      case navPrev:
        _move(-1);
      case navOk:
        _activate();
      case navNext:
        _move(1);
    }
  }

  @override
  void onBack() => app.toStart();

  @override
  void leave() => G.kill(_tiles);
}
