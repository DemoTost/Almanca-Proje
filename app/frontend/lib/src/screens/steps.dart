/// Maçtan önce: havuca kaç adım? (5–30). Tek sıra: [Geri] [5] [10] … [30].
/// 1 azaltır (sola), 3 artırır (sağa), 2 seçili sayıyla başlatır; "Geri" seçiliyken 2 geri döner.
/// Seçim hatırlanır (ayarlar.json → "adim"); "Tekrar oyna" aynı sayıyla başlar.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class StepsScreen extends Screen {
  StepsScreen(super.app, this.mode);

  /// "tek" ya da "iki".
  final String mode;

  static const _options = Settings.adimSecenekleri;

  /// 0 = Geri, 1… = _options[i - 1].
  late int _focus = _options.indexOf(_value) + 1;

  int get _value => state.settings.adim;

  @override
  void render() {
    final pills = StringBuffer('<button class="steps-back" data-f="0"><svg class="nav-ico" aria-hidden="true"><use href="#i-back"/></svg>${esc(t('goBack'))}</button>');
    for (var i = 0; i < _options.length; i++) {
      pills.write('<button data-f="${i + 1}" aria-pressed="false">${_options[i]}</button>');
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="title p" data-fit style="--x:168;--y:40;max-width:calc(var(--u)*1500)">${esc(t('stepsTitle'))}</h2>
<p class="lead p" style="--x:172;--y:146">${esc(mode == 'iki' ? t('duo') : t('solo'))}</p>
<div class="steps-num" data-num aria-live="polite"></div>
<div class="steps-opts" role="group" aria-label="${esc(t('stepsTitle'))}">$pills</div>
<div class="steps-preview" data-preview aria-hidden="true"></div>
${legendHtml(prev: t('fewer'), ok: t('play'), next: t('more'))}
''');
    for (final b in qa(root, '.steps-opts button')) {
      final f = int.parse(b.getAttribute('data-f')!);
      onClick(b, () {
        _setFocus(f);
        if (f == 0) onBack();
      });
      b.addEventListener('mouseenter', ((web.Event _) {
        if (f == 0) _setFocus(0);
      }).toJS);
    }
    onClick(q(root, '[data-back]'), onBack);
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
      final on = f > 0 && _options[f - 1] == n;
      b.classList.toggle('on', on);
      b.classList.toggle('is-focus', f == _focus);
      if (f > 0) b.setAttribute('aria-pressed', '$on');
    }
    setLegendOk(this, _focus == 0 ? t('goBack') : t('play'));
    // Oyundaki şeridin küçük hali: tavşan → n taş → havuç
    const x0 = 420.0, x1 = 1530.0, ground = 790.0;
    final track = StringBuffer();
    for (var i = 0; i < n; i++) {
      final x = x0 + (x1 - x0) * (i + 1) / n;
      track.write('<i class="pebble p" style="--x:${x.toStringAsFixed(1)};--y:$ground"></i>');
    }
    setHtml(q(root, '[data-preview]'), '''
$track
<div class="bunny p sz" style="--x:270;--y:${ground - 160 * 0.988};--w:129;--h:160"><svg viewBox="0 0 200 248"><use href="#b-happy"/></svg></div>
<div class="carrot p sz" style="--x:1600;--y:${ground - 125};--w:88;--h:137"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>''');
    if (animate && !reducedMotion) {
      G.fromTo(big, {'scale': 0.85}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
      G.fromTo(qa(root, '[data-preview] .pebble'), {'scale': 0}, {'scale': 1, 'duration': 0.25, 'ease': 'back.out(3)', 'stagger': 0.012});
    }
  }

  /// Odak "Geri"ye ya da bir sayıya geçer; sayıya geçince o sayı seçilir.
  void _setFocus(int f) {
    if (f < 0 || f > _options.length) return;
    _focus = f;
    final changed = f > 0 && _options[f - 1] != _value;
    if (f > 0) state.settings.adim = _options[f - 1];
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
  void onBack() => app.toStart();
}
