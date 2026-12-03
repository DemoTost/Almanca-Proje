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
    _music = make(urls['muzik'])
      ..loop = true
      ..volume = 0.3;
    apply();
  }

  /// Ayar değişince müziği başlat/durdur.
  void apply() {
    final m = _music;
    if (m == null) return;
    if (state.settings.muzik) {
      if (m.paused) _play(m);
    } else {
      m.pause();
    }
  }

  bool get musicPlaying => !(_music?.paused ?? true);

  void right() => _effect(_right);
  void wrong() => _effect(_wrong);

  void _effect(web.HTMLAudioElement? a) {
    if (a == null || !state.settings.ses) return;
    a.currentTime = 0;
    _play(a);
  }

  void _play(web.HTMLAudioElement a) {
    // Tarayıcı izin vermezse (önizleme) sessizce geç; ilk tuşta yeniden denenir.
    a.play().toDart.catchError((Object _) => null);
  }
}

final sound = Sound();
