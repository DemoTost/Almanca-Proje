/// Uygulama kabuğu: köprü, ekran değiştirme, yaşayan bahçe, ayarlar, bildirim, tam ekran.
library;

import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'bridge.dart';
import 'dom.dart';
import 'garden.dart';
import 'gsap.dart';
import 'i18n.dart';
import 'input.dart';
import 'screens/game.dart';
import 'screens/intro.dart';
import 'screens/results.dart';
import 'screens/screen.dart';
import 'screens/settings.dart';
import 'screens/start.dart';
import 'screens/steps.dart';
import 'screens/topics.dart';
import 'sound.dart';
import 'state.dart';

class App {
  late final web.HTMLElement stage;

  /// Her ekranın altındaki tek yaşayan bahçe. Bir kez kurulur.
  late final Garden garden;
  Bridge? bridge;
  Screen? current;

  /// Bir önceki ekran (geçişlerin nereden geldiğini bilmek için).
  Screen? previous;

  /// "Tekrar oyna" için son oyun kipi: "tek" ya da "iki".
  String lastMode = 'tek';

  bool _started = false;
  bool _introShown = false;
  Timer? _toastTimer, _resizeTimer;
  web.HTMLElement? _toast;

  // ---------------------------------------------------------------- açılış

  void start() {
    stage = web.document.getElementById('stage') as web.HTMLElement;
    garden = Garden(web.document.getElementById('garden') as web.SVGElement);
    garden.start();
    final mock = web.window.location.search.contains('mock');
    final b = Bridge.connect(mock: mock);
    if (b == null) {
      stage.appendChild(h('<div class="nobridge">${esc(t('noBridge'))}</div>'));
      return;
    }
    bridge = b;
    b.onMessage = _onMessage;
    web.window.addEventListener('resize', ((web.Event _) {
      _resizeTimer?.cancel();
      _resizeTimer = Timer(const Duration(milliseconds: 80), () => fitAll(stage));
    }).toJS);
    web.window.addEventListener('pointerdown', ((web.Event _) => _tryAudio()).toJS);
    web.window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', ((web.Event _) => syncMotion()).toJS);
    send({'tip': 'hazir'});
  }

  void send(Map<String, Object?> message) => bridge?.send(message);

  void _onMessage(Map<String, dynamic> m) {
    switch (m['tip']) {
      case 'baslangic':
        _init(m);
      case 'ayarlar':
        state.settings.read(m['ayarlar'] as Map<String, dynamic>);
        lang = state.settings.dil;
        _applyFontClass();
        sound.apply();
        syncMotion();
        current?.onMessage(m);
      case 'hata':
        toast(t('noTopic'));
        if (current is GameScreen) toStart();
      default:
        current?.onMessage(m);
    }
  }

  Future<void> _init(Map<String, dynamic> m) async {
    state.topics = [
      for (final j in m['konular'] as List) TopicInfo.fromJson(j as Map<String, dynamic>),
    ];
    state.settings.read(m['ayarlar'] as Map<String, dynamic>);
    state.selectAllIfEmpty();
    state.sounds = {for (final e in (m['sesler'] as Map).entries) e.key as String: e.value as String};
    state.lockMs = ((m['kurallar'] as Map)['kilitMs'] as num?)?.toInt() ?? 750;
    lang = state.settings.dil;
    _applyFontClass();
    sound.init(state.sounds);
    syncMotion();
    if (!_started) {
      _started = true;
      input
        ..onButton = ((b, set) => current?.onButton(b, set))
        ..onBack = (() => current?.onBack())
        ..onFullscreen = fullscreenToggle
        ..onAnyKey = _tryAudio
        ..attach();
    }
    await _preloadFonts();
    if (!_introShown && !reducedMotion) {
      _introShown = true;
      show(IntroScreen(this));
    } else {
      _introShown = true;
      toStart();
    }
    // Yazı tipleri sonradan yüklenirse ölçüler değişir.
    unawaited(web.document.fonts.ready.toDart.then((_) => fitAll(stage)).catchError((Object _) {}));
  }

  void _tryAudio() {
    if (!sound.musicPlaying) sound.apply();
  }

  /// Hareketi azalt (ayar ya da işletim sistemi) değişti: bahçe durağan kareye geçer ya da yeniden canlanır.
  void syncMotion() => garden.setReduced(reducedMotion);

  // ---------------------------------------------------------------- yazı tipi

  void _applyFontClass() {
    final root = web.document.documentElement!;
    root.className = 'font-${state.settings.font}';
    root.setAttribute('lang', lang);
  }

  Future<void> _preloadFonts() async {
    final fs = web.document.fonts;
    Future<void> ld(String font, [String text = 'Aa']) =>
        fs.load(font, text).toDart.then((_) {}).catchError((Object _) {});
    try {
      await Future.wait([
        ld('700 40px Fredoka', 'Hoppel'),
        ld('600 40px Fredoka', 'ğışçİÖÜ'),
        ld('700 40px Fredoka', 'ğışçİÖÜ'),
        ld('500 40px Lexend', 'äöüß'),
        ld('600 40px Lexend', 'äöüß'),
        ld('600 40px Lexend', 'ğışçİ'),
        ld('400 40px OpenDyslexic'),
        ld('700 40px OpenDyslexic'),
      ]).timeout(const Duration(seconds: 2));
    } catch (_) {/* yavaş ya da yok: yedek yazı tipiyle devam */}
  }

  // ---------------------------------------------------------------- ayarlar

  /// Ayarlar değişti: C#'a kaydettir, sesi uygula. Dil/yazı tipi değiştiyse görünen ekranı yeniden çiz.
  Future<void> settingsChanged({bool relayout = false, bool fullscreen = false}) async {
    send({'tip': 'ayarlar', 'ayarlar': state.settings.toJson()});
    sound.apply();
    syncMotion();
    if (fullscreen && (bridge?.isMock ?? false)) _mockFullscreen(state.settings.tamEkran);
    if (relayout) {
      lang = state.settings.dil;
      _applyFontClass();
      await _preloadFonts();
      current?.refresh();
      fitAll(stage);
    }
  }

  /// Ana menüdeki ve oyundaki yuvarlak düğme: sadece müziği açar/kapatır
  /// (Ayarlar'daki "Müzik" ile aynı ayar; ses efektleri Ayarlar'dan).
  void toggleMusic() {
    state.settings.muzik = !state.settings.muzik;
    settingsChanged();
  }

  bool get musicOff => !state.settings.muzik;

  // ---------------------------------------------------------------- tam ekran

  void fullscreenToggle() {
    if (bridge?.isMock ?? false) {
      state.settings.tamEkran = !state.settings.tamEkran;
      _mockFullscreen(state.settings.tamEkran);
      send({'tip': 'ayarlar', 'ayarlar': state.settings.toJson()});
      current?.onMessage({'tip': 'ayarlar'});
    } else {
      send({'tip': 'tamEkran'});
    }
  }

  void _mockFullscreen(bool on) {
    try {
      if (on) {
        web.document.documentElement!.requestFullscreen().toDart.catchError((Object _) => null);
      } else if (web.document.fullscreenElement != null) {
        web.document.exitFullscreen().toDart.catchError((Object _) => null);
      }
    } catch (_) {}
  }

  // ---------------------------------------------------------------- ekranlar

  double? _hoppelAt;

  void show(Screen next) {
    final old = current;
    old?.leave();
    previous = old;
    current = next;
    // Bahçe: ruh hali, ön şerit/çayır, uzak tepedeki Hoppel
    garden.setMood(next.mood);
    garden.setLayers(fg: next.foreground, meadow: next.meadow);
    garden.setHoppel(next.hoppel);
    final hx = next.hoppelX;
    if (hx != null && hx != _hoppelAt) garden.placeHoppel(hx);
    _hoppelAt = hx;
    // Önce sahneye ekle, sonra çiz: enter() içindeki animasyonlar elemanın ölçülerini okur;
    // sayfaya eklenmemiş elemanda bunlar boş gelir.
    stage.appendChild(next.root);
    next.enter();
    fitAll(next.root); // ölçüm için eleman sayfada olmalı
    if (old != null) {
      final oldRoot = old.root;
      oldRoot.style.pointerEvents = 'none';
      if (reducedMotion) {
        oldRoot.remove();
      } else {
        G.to(oldRoot, {'opacity': 0, 'duration': 0.2, 'ease': 'power1.in'});
        Timer(const Duration(milliseconds: 280), () => oldRoot.remove());
        G.fromTo(next.root, {'opacity': 0}, {'opacity': 1, 'duration': 0.25, 'ease': 'power1.out', 'clearProps': 'opacity'});
      }
    }
  }

  void toStart() => show(StartScreen(this));
  void toSettings() => show(SettingsScreen(this));

  /// Mod seçildi: önce hangi konuların soruluşacağı seçilir.
  void toTopics(String mode) => show(TopicsScreen(this, mode));

  /// Konulardan sonra: havuca kaç adım? Seçili konularda resim yoksa bildirim gösterir.
  void chooseSteps(String mode) {
    if (state.chosenPlayable.isEmpty) {
      toast(t('noTopic'));
      return;
    }
    show(StepsScreen(this, mode));
  }

  /// Oyunu başlatır. Seçili konularda resim yoksa bildirim gösterir.
  void startGame(String mode) {
    final ids = state.chosenPlayable;
    if (ids.isEmpty) {
      toast(t('noTopic'));
      return;
    }
    lastMode = mode;
    show(GameScreen(this, mode));
    send({'tip': 'oyunuBaslat', 'mod': mode, 'konular': ids});
  }

  void toResults(Map<String, dynamic> m) => show(ResultsScreen(this, mode: lastMode, message: m));

  /// Oyundan ana menüye.
  void leaveGame() {
    send({'tip': 'anaMenu'});
    toStart();
  }

  // ---------------------------------------------------------------- bildirim

  void toast(String text) {
    _toastTimer?.cancel();
    _toast?.remove();
    final el = h('<div class="toast" role="status"></div>');
    el.textContent = text;
    stage.appendChild(el);
    _toast = el;
    if (reducedMotion) {
      G.set(el, {'opacity': 1});
    } else {
      G.fromTo(el, {'y': -30, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': 0.3, 'ease': 'back.out(2)'});
    }
    _toastTimer = Timer(const Duration(milliseconds: 2600), () {
      if (reducedMotion) {
        el.remove();
      } else {
        G.to(el, {'opacity': 0, 'y': -20, 'duration': 0.25});
        Timer(const Duration(milliseconds: 300), () => el.remove());
      }
    });
  }
}
