/// Başlangıç ekranı: logo, 2×2 menü, dil ve ses düğmeleri, havucu çeken uçak.
library;

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../state.dart';
import 'screen.dart';

class StartScreen extends Screen {
  StartScreen(super.app);

  web.HTMLElement? _bob;

  @override
  void enter() {
    render();
    if (!reducedMotion) {
      // uçak soldan girer, resimlerin oyunda geldiği gibi
      G.fromTo(q(root, '[data-flight]'), {'xPercent': -110}, {'xPercent': 0, 'duration': 0.8, 'ease': 'back.out(1.1)'});
    }
  }

  @override
  void render() {
    if (_bob != null) G.kill(_bob!);
    final s = state.settings;
    final n = state.chosenPlayable.length;
    final off = app.musicOff;
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<div class="logo p" style="--x:120;--y:140" role="img" aria-label="Hoppel">
  <span class="t1">H</span><span class="t2">O</span><span class="t3">P</span><span class="t4">P</span><span class="t1">E</span><span class="t2">L</span>
</div>
<p class="tagline p" data-fit style="--x:124;--y:330">${esc(t('tagline'))}</p>
<div class="menu p" style="--x:120;--y:430;width:calc(var(--u)*968)">
  <button class="answer" data-k="1"><span class="key k1">1</span><span class="label"><b>${esc(t('solo'))}</b><i>${esc(t('soloSub'))}</i></span></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><span class="label"><b>${esc(t('duo'))}</b><i>${esc(t('duoSub'))}</i></span></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><span class="label"><b>${esc(t('topics'))}</b><i>${esc(n == 1 ? t('topicsSub1') : t('topicsSub', {'n': n}))}</i></span></button>
  <button class="answer" data-k="4"><span class="key k4">4</span><span class="label"><b>${esc(t('settings'))}</b><i>${esc(t('settingsSub'))}</i></span></button>
</div>
<div class="hint p" data-fit style="--x:120;--y:830"><span>${esc(t('hint'))}</span> <span class="dots"><i style="background:var(--b1)"></i><i style="background:var(--b2)"></i><i style="background:var(--b3)"></i><i style="background:var(--b4)"></i></span></div>
<div class="lang p" style="--x:1380;--y:44" role="group" aria-label="Dil / Language">
  <button class="${s.dil == 'tr' ? 'on' : ''}" data-lang="tr" aria-pressed="${s.dil == 'tr'}">${esc(t('langTr'))}</button>
  <button class="${s.dil == 'en' ? 'on' : ''}" data-lang="en" aria-pressed="${s.dil == 'en'}">${esc(t('langEn'))}</button>
</div>
<button class="round p snd${off ? ' is-off' : ''}" style="--x:1656;--y:44" aria-label="${esc(off ? t('musicOff') : t('musicOn'))}" title="${esc(off ? t('musicOff') : t('musicOn'))}"><svg><use href="#i-music"/></svg></button>
<button class="round p quit" style="--x:1776;--y:44" aria-label="${esc(t('quit'))}" title="${esc(t('quit'))}"><svg><use href="#i-exit"/></svg></button>
<div class="flight" data-flight><div class="bob">
  <svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d="M1434 228 L1522 275 L1434 342"/></svg>
  <div class="sign p sz" style="--x:1210;--y:180;--w:230;--h:210;--iw:120;--ih:165"><svg viewBox="0 0 90 140" role="img" aria-label="Havuç"><use href="#carrot"/></svg></div>
  <div class="plane p sz" style="--x:1500;--y:214;--w:240;--h:120" aria-hidden="true"><svg viewBox="0 0 260 130"><use href="#plane"/></svg></div>
</div></div>
<div class="bunny p sz" style="--x:1169;--y:587;--w:323;--h:400" aria-hidden="true"><svg viewBox="0 0 200 248"><use href="#b-happy"/></svg></div>
<div class="carrot p sz" style="--x:1640;--y:740;--w:170;--h:265" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>
''');
    for (final b in qa(root, '.menu .answer')) {
      final k = int.parse(b.getAttribute('data-k')!);
      onClick(b, () => onButton(k));
    }
    for (final b in qa(root, '.lang button')) {
      final code = b.getAttribute('data-lang')!;
      onClick(b, () {
        if (state.settings.dil == code) return;
        state.settings.dil = code;
        app.settingsChanged(relayout: true);
      });
    }
    onClick(q(root, '.quit'), () => app.send({'tip': 'cikis'}));
    onClick(q(root, '.snd'), () {
      app.toggleMusic();
      render();
    });
    _bob = q(root, '.bob');
    if (!reducedMotion) {
      G.to(_bob!, {'yPercent': -0.9, 'duration': 1.3, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
    }
    fitText(root);
  }

  @override
  void leave() {
    if (_bob != null) G.kill(_bob!);
  }

  @override
  void onButton(int button) {
    switch (button) {
      case 1:
        app.chooseSteps('tek');
      case 2:
        app.chooseSteps('iki');
      case 3:
        app.toTopics();
      case 4:
        app.toSettings();
    }
  }

  @override
  void onMessage(Map<String, dynamic> message) {
    if (message['tip'] == 'ayarlar') render();
  }
}
