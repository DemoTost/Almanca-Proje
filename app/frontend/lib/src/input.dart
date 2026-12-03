/// 4 fiziksel Bluetooth düğmesi klavye tuşu gönderir. Hangi tuşun hangi düğme olduğu
/// ayarlarda saklanır (varsayılan 1-2-3-4) ve Ayarlar > Düğmeleri tanıt ile değişir.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'state.dart';

class Input {
  /// Düğme 1–4 basıldı.
  void Function(int button)? onButton;

  /// Esc: geri.
  void Function()? onBack;

  /// F11: tam ekran.
  void Function()? onFullscreen;

  /// Herhangi bir tuş (ses izni için).
  void Function()? onAnyKey;

  /// Düğme tanıtma sırasında tüm tuşları bu yakalar; true dönerse olay tüketilir.
  bool Function(web.KeyboardEvent e)? capture;

  void attach() {
    web.window.addEventListener('keydown', ((web.KeyboardEvent e) => _onKey(e)).toJS);
  }

  void _onKey(web.KeyboardEvent e) {
    onAnyKey?.call();
    if (capture != null) {
      if (capture!(e)) e.preventDefault();
      return;
    }
    if (e.code == 'F11') {
      e.preventDefault();
      onFullscreen?.call();
      return;
    }
    if (e.code == 'Escape') {
      e.preventDefault();
      onBack?.call();
      return;
    }
    if (e.repeat) return;
    final b = buttonFor(e.code);
    if (b != null) {
      e.preventDefault();
      onButton?.call(b);
    }
  }

  static int? buttonFor(String code) {
    final keys = state.settings.tuslar;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].contains(code)) return i + 1;
    }
    return null;
  }
}

final input = Input();
