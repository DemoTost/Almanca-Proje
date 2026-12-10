/// Maçtan önce: havuca kaç adım? (5–30). Tek sıra: [Geri] [5] [10] … [30] [Başla].
/// 1 sola, 3 sağa gezer (bir sayıya gelince o sayı seçilir), 2 seçili sayıyla başlatır;
/// "Geri" seçiliyken 2 konulara döner. Seçim hatırlanır (ayarlar.json → "adim"); "Tekrar" aynı sayıyla başlar.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

const _soloX0 = 230, _soloX1 = 1640, _soloY = 925, _goalX = 1720;

class StepsScreen extends Screen {
  StepsScreen(super.app, this.mode);

  @override
  String get mood => 'steps';

  /// "tek" ya da "iki".
  final String mode;

  static const _options = Settings.adimSecenekleri;

  /// 0 = Geri, 1…6 = _options[i - 1], 7 = Başla.
  late int _focus = _options.indexOf(_value) + 1;
  int get _goIndex => _options.length + 1;

  int get _value => state.settings.adim;

  @override
  bool? get hoppel => true;
  @override
  double? get hoppelX => 1760;

  @override
  void render() {
    final pills = StringBuffer('<button class="steps-back" data-f="0"><svg class="nav-ico" aria-hidden="true"><use href="#i-back"/></svg>${esc(t('goBack'))}</button><span class="gap"></span>');
    for (var i = 0; i < _options.length; i++) {
      pills.write('<button data-f="${i + 1}" aria-pressed="false">${_options[i]}</button>');
    }
    pills.write('<span class="gap"></span><button class="go" data-f="$_goIndex">${esc(t('play'))}<svg class="nav-ico" aria-hidden="true"><use href="#i-next"/></svg></button>');
    setHtml(root, '''
<h2 class="title p" data-fit style="--x:240;--y:60;width:calc(var(--u)*1440);text-align:center;white-space:nowrap;overflow:hidden;padding:.08em 0">${esc(t('stepsTitle'))}</h2>
<div class="steps-num" data-num aria-live="polite"></div>
<div class="steps-opts" role="group" aria-label="${esc(t('stepsTitle'))}">$pills</div>
<div class="steps-preview" data-preview aria-hidden="true"></div>
${legendHtml(prev: t('prev'), ok: t('play'), next: t('next'), x: 360, y: 700, width: 1200)}
''');
    for (final b in qa(root, '.steps-opts button')) {
      final f = int.parse(b.getAttribute('data-f')!);
      onClick(b, () {
        _setFocus(f);
        if (f == 0) onBack();
        if (f == _goIndex) _play();
      });
      b.addEventListener('mouseenter', ((web.Event _) {
        if (f == 0 || f == _goIndex) _setFocus(f);
      }).toJS);
    }
    bindLegend(this);
    _update(animate: false);
  }

  /// Sayıyı, seçili hapı, odak halkasını ve taş önizlemesini günceller.
  void _update({required bool animate}) {
    final n = _value;
    final big = q(root, '[data-num]');
    big.textContent = '$n';
    for (final b in qa(root, '.steps-opts button')) {
      final f = int.parse(b.getAttribute('data-f')!);
      final on = f > 0 && f < _goIndex && _options[f - 1] == n;
      if (f > 0 && f < _goIndex) b.classList.toggle('on', on);
      b.classList.toggle('is-focus', f == _focus);
      if (f > 0 && f < _goIndex) b.setAttribute('aria-pressed', '$on');
    }
    setLegendOk(this, _focus == 0 ? t('goBack') : t('play'));
    setHtml(q(root, '[data-preview]'), trackHtml(_soloX0, _soloX1, _soloY, n, 0) + carrotHtml(_goalX, _soloY - 155, 100, 155, cls: 'goal'));
    if (animate && !reducedMotion) {
      G.fromTo(big, {'scale': 0.85}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
      G.fromTo(qa(root, '[data-preview] .pebble'), {'scale': 0}, {'scale': 1, 'duration': 0.25, 'ease': 'back.out(3)', 'stagger': 0.012});
    }
  }

  /// Odak "Geri"ye, bir sayıya ya da "Başla"ya geçer; sayıya geçince o sayı seçilir.
  void _setFocus(int f) {
    if (f < 0 || f > _goIndex) return;
    _focus = f;
    final changed = f > 0 && f < _goIndex && _options[f - 1] != _value;
    if (f > 0 && f < _goIndex) state.settings.adim = _options[f - 1];
    _update(animate: changed);
  }

  void _play() {
    // Seçimi C#'a kaydettir (ayarlar.json), sonra maçı başlat; mesajlar sırayla işlenir.
    app.settingsChanged();
    app.startGame(mode);
  }

  @override
  void onButton(int button, [int set = 0]) {
    switch (button) {
      case navPrev:
        _setFocus(_focus - 1);
      case navOk:
        if (_focus == 0) {
          onBack();
        } else {
          _play();
        }
      case navNext:
        _setFocus(_focus + 1);
    }
  }

  @override
  void onBack() => app.toTopics(mode);

  @override
  void leave() => G.kill(qa(root, '[data-preview] .pebble'));
}
