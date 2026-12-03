/// Maçtan önce: havuca kaç adım? (5–30). 1 azaltır, 2 artırır, 3 başlatır, 4 geri.
/// Seçim hatırlanır (ayarlar.json → "adim"); "Tekrar oyna" aynı sayıyla başlar.
library;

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

  int get _value => state.settings.adim;

  @override
  void render() {
    final pills = StringBuffer();
    for (final n in _options) {
      pills.write('<button data-n="$n" aria-pressed="false">$n</button>');
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="title p" data-fit style="--x:168;--y:40;max-width:calc(var(--u)*1500)">${esc(t('stepsTitle'))}</h2>
<p class="lead p" style="--x:172;--y:146">${esc(mode == 'iki' ? t('duo') : t('solo'))}</p>
<div class="steps-num" data-num aria-live="polite"></div>
<div class="steps-opts" role="group" aria-label="${esc(t('stepsTitle'))}">$pills</div>
<div class="steps-preview" data-preview aria-hidden="true"></div>
<div class="legend p" style="--x:112;--y:880;width:calc(var(--u)*1696)">
  <button class="answer" data-k="1"><span class="key k1">1</span><span class="label"><b>${esc(t('fewer'))}</b></span></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><span class="label"><b>${esc(t('more'))}</b></span></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><span class="label"><b>${esc(t('play'))}</b></span></button>
  <button class="answer" data-k="4"><span class="key k4">4</span><span class="label"><b>${esc(t('goBack'))}</b></span></button>
</div>
''');
    for (final b in qa(root, '.steps-opts button')) {
      final n = int.parse(b.getAttribute('data-n')!);
      onClick(b, () => _set(n));
    }
    onClick(q(root, '[data-back]'), onBack);
    for (final b in qa(root, '.legend .answer')) {
      final k = int.parse(b.getAttribute('data-k')!);
      onClick(b, () => onButton(k));
    }
    _update(animate: false);
  }

  /// Sayıyı, seçili hapı ve taş önizlemesini günceller.
  void _update({required bool animate}) {
    final n = _value;
    final big = q(root, '[data-num]');
    big.textContent = '$n';
    for (final b in qa(root, '.steps-opts button')) {
      final on = b.getAttribute('data-n') == '$n';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', '$on');
    }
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

  void _set(int n) {
    if (n == _value || !_options.contains(n)) return;
    state.settings.adim = n;
    _update(animate: true);
  }

  void _step(int dir) {
    final i = _options.indexOf(_value) + dir;
    if (i >= 0 && i < _options.length) _set(_options[i]);
  }

  void _play() {
    // Seçimi C#'a kaydettir (ayarlar.json), sonra maçı başlat; mesajlar sırayla işlenir.
    app.settingsChanged();
    app.startGame(mode);
  }

  @override
  void onButton(int button) {
    switch (button) {
      case 1:
        _step(-1);
      case 2:
        _step(1);
      case 3:
        _play();
      case 4:
        onBack();
    }
  }

  @override
  void onBack() => app.toStart();
}
