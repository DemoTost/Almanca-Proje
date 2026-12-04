/// Orijinal oyunun sesleri (game/sesler). Adresler C#'tan "baslangic" mesajıyla gelir.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'state.dart';

class Sound {
  web.HTMLAudioElement? _right, _wrong, _music;

  void init(Map<String, String> urls) {
    web.HTMLAudioElement make(String? url) => web.HTMLAudioElement()
      ..src = url ?? ''
      ..preload = 'auto';
    _right = make(urls['dogru']);
    _wrong = make(urls['yanlis']);
    _music = make(urls['muzik'])..loop = true;
    apply();
  }

  /// Ayar değişince müziği başlat/durdur.
  void apply() {
    final m = _music;
    if (m == null) return;
    m.volume = musicVolume(state.settings.muzikSes);
    if (state.settings.muzik) {
      if (m.paused) _play(m);
    } else {
      m.pause();
    }
  }

  /// Kaydırıcı yüzdesi → ses düzeyi. Kulak sesi doğrusal duymadığı için karesi alınır
  /// (kaydırıcının ortası gerçekten "yarı ses" gibi gelir). Müzik arka planda kalsın diye
  /// %100 bile 0.3 (eski sabit düzey); efektler en fazla 0.8.
  static double musicVolume(int pct) => 0.3 * _curve(pct);
  static double effectVolume(int pct) => 0.8 * _curve(pct);
  static double _curve(int pct) {
    final x = pct.clamp(0, 100) / 100;
    return x * x;
  }

  /// Efekt seviyesi değişince örnek ses çalar (kullanıcı yeni düzeyi duysun).
  void preview() => _effect(_right);

  bool get musicPlaying => !(_music?.paused ?? true);

  void right() => _effect(_right);
  void wrong() => _effect(_wrong);

  void _effect(web.HTMLAudioElement? a) {
    if (a == null || !state.settings.ses) return;
    a.volume = effectVolume(state.settings.efektSes);
    a.currentTime = 0;
    _play(a);
  }

  void _play(web.HTMLAudioElement a) {
    // Tarayıcı izin vermezse (önizleme) sessizce geç; ilk tuşta yeniden denenir.
    a.play().toDart.catchError((Object _) => null);
  }
}

final sound = Sound();
