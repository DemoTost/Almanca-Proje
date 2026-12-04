/// Başlangıç ekranı: logo, 2×2 menü (3 düğmeyle gezilir), dil ve ses düğmeleri, havucu çeken uçak.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class StartScreen extends Screen {
  StartScreen(super.app);

  web.HTMLElement? _bob;
  List<web.HTMLElement> _items = [];

  /// Ana menüye dönünce son seçilen kart seçili kalır.
  static int _focus = 0;

  static const _icons = ['i-user', 'i-users', 'i-grid', 'i-sliders'];

  @override
  void enter() {
    render();
    if (!reducedMotion) {
      // uçak soldan girer, resimlerin oyunda geldiği gibi
      G.fromTo(q(root, '[data-flight]'), {'xPercent': -110}, {'xPercent': 0, 'duration': 0.8, 'ease': 'back.out(1.1)'});
    }
  }

  /// Açılış logosu yerine oturdu: kendi logosunu göster.
  void showLogo() => q(root, '.logo').style.visibility = '';

  String _card(int i, String title, String sub) =>
      '<button class="answer" data-i="$i"><span class="key ico"><svg aria-hidden="true"><use href="#${_icons[i]}"/></svg></span>'
      '<span class="label"><b>${esc(title)}</b><i>${esc(sub)}</i></span></button>';

  @override
  void render() {
    if (_bob != null) G.kill(_bob!);
    final s = state.settings;
    final n = state.chosenPlayable.length;
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<div class="logo p" style="--x:120;--y:140${app.introRunning ? ';visibility:hidden' : ''}" role="img" aria-label="Hoppel">
  <span class="t1">H</span><span class="t2">O</span><span class="t3">P</span><span class="t4">P</span><span class="t1">E</span><span class="t2">L</span>
</div>
<p class="tagline p" data-fit style="--x:124;--y:330">${esc(t('tagline'))}</p>
<div class="menu p" style="--x:120;--y:430;width:calc(var(--u)*968)">
  ${_card(0, t('solo'), t('soloSub'))}
  ${_card(1, t('duo'), t('duoSub'))}
  ${_card(2, t('topics'), n == 1 ? t('topicsSub1') : t('topicsSub', {'n': n}))}
  ${_card(3, t('settings'), t('settingsSub'))}
</div>
${legendHtml(prev: t('prev'), ok: t('choose'), next: t('next'), x: 120, y: 858, width: 968)}
<div class="lang p" style="--x:1380;--y:44" role="group" aria-label="Dil / Language">
  <button class="${s.dil == 'tr' ? 'on' : ''}" data-lang="tr" aria-pressed="${s.dil == 'tr'}">${esc(t('langTr'))}</button>
  <button class="${s.dil == 'en' ? 'on' : ''}" data-lang="en" aria-pressed="${s.dil == 'en'}">${esc(t('langEn'))}</button>
</div>
${volumeHtml(x: 1656, y: 44)}
<button class="round p quit" style="--x:1776;--y:44" aria-label="${esc(t('quit'))}" title="${esc(t('quit'))}"><svg><use href="#i-exit"/></svg></button>
<div class="flight" data-flight><div class="bob">
  <svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M1434 228 L1522 275 L1434 342"/></svg>
  <div class="sign p sz" style="--x:1210;--y:180;--w:230;--h:210;--iw:120;--ih:165"><svg viewBox="0 0 90 140" role="img" aria-label="Havuç"><use href="#carrot"/></svg></div>
  <div class="plane p sz" style="--x:1500;--y:214;--w:240;--h:120" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>
</div></div>
<div class="bunny p sz" style="--x:1169;--y:587;--w:323;--h:400" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-happy"/></svg></div>
<div class="carrot p sz" style="--x:1640;--y:740;--w:170;--h:265" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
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
    for (final b in qa(root, '.lang button')) {
      final code = b.getAttribute('data-lang')!;
      onClick(b, () {
        if (state.settings.dil == code) return;
        state.settings.dil = code;
        app.settingsChanged(relayout: true);
      });
    }
    onClick(q(root, '.quit'), () => app.send({'tip': 'cikis'}));
    bindVolume(this);
    _bob = q(root, '.bob');
    if (!reducedMotion) {
      G.to(_bob!, {'yPercent': -0.9, 'duration': 1.3, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
    }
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
        app.chooseSteps('tek');
      case 1:
        app.chooseSteps('iki');
      case 2:
        app.toTopics();
      case 3:
        app.toSettings();
    }
  }

  @override
  void leave() {
    if (_bob != null) G.kill(_bob!);
  }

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
