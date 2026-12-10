/// Açılış (sadece uygulama ilk açılınca): bahçenin ortasında logo karoları tek tek düşer, alt yazı gelir,
/// uzak tepede minik Hoppel havucunu kemirir. Bir düğmeye ya da tıklamaya basınca ana menüye geçilir.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../input.dart';
import '../state.dart';
import 'screen.dart';

class IntroScreen extends Screen {
  IntroScreen(super.app);

  @override
  String get mood => 'intro';

  @override
  bool? get hoppel => true;
  @override
  double? get hoppelX => 1180;
  @override
  bool get foreground => false;
  @override
  bool get meadow => true;

  JSFunction? _pointer;
  bool _gone = false;
  final _born = DateTime.now();

  @override
  void render() {
    setHtml(root, '''
<div class="logo p" style="--x:470;--y:210" role="img" aria-label="Hoppel">
  <span class="t1">H</span><span class="t2">O</span><span class="t3">P</span><span class="t4">P</span><span class="t5">E</span><span class="t6">L</span>
</div>
<p class="tagline p" style="--x:0;--y:420;width:calc(var(--u)*1920);text-align:center">${esc(t('tagline'))}</p>
<div class="p" data-hint style="--x:0;--y:970;width:calc(var(--u)*1920);display:flex;justify-content:center">
  <span class="hint"><span class="key k1">1</span><span class="key k2">2</span><span class="key k3">3</span>${esc(t('introHint'))}</span>
</div>''');
  }

  @override
  void enter() {
    render();
    if (reducedMotion) {
      G.set(q(root, '[data-hint]'), {'opacity': 1});
    } else {
      G.fromTo(qa(root, '.logo span'), {'y': -140, 'opacity': 0, 'scale': .6}, {'y': 0, 'opacity': 1, 'scale': 1, 'duration': .6, 'ease': 'back.out(2.2)', 'stagger': .09});
      G.fromTo(q(root, '.tagline'), {'y': 20, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .5, 'ease': 'power3.out', 'delay': .6});
      final hint = q(root, '[data-hint]');
      G.fromTo(hint, {'opacity': 0}, {'opacity': 1, 'duration': .5, 'delay': 1.4});
      G.to(q(hint, '.hint'), {'y': -6, 'duration': .9, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1, 'delay': 2});
    }
    input.capture = (e) {
      if (e.code == 'F11') return false;
      _go();
      return true;
    };
    _pointer = ((web.Event _) => _go()).toJS;
    web.window.addEventListener('pointerdown', _pointer);
  }

  void _go() {
    if (_gone || DateTime.now().difference(_born).inMilliseconds < 350) return;
    _gone = true;
    _release();
    app.toStart();
  }

  void _release() {
    input.capture = null;
    if (_pointer != null) web.window.removeEventListener('pointerdown', _pointer);
    _pointer = null;
  }

  @override
  void leave() {
    _release();
    G.kill([...qa(root, '.logo span'), ...qa(root, '[data-hint], .hint, .tagline')]);
  }

  @override
  void onBack() => _go();
}
