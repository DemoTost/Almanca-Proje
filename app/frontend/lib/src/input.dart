/// İki takım fiziksel Bluetooth düğmesi var, her takımda 3 düğme (mavi oyuncu ve kırmızı oyuncu).
/// Düğmeler Windows'ta klavye olarak eşlenir ve basılınca bir tuş gönderir. Hangi tuşun hangi
/// düğme olduğu ayarlarda saklanır (varsayılan: mavi 1-2-3, kırmızı 4-5-6) ve
/// Ayarlar > Düğmeleri tanıt ile değişir.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import 'state.dart';

/// Bir düğmeye basıldı: hangi düğme (1–3) ve hangi takım (1 = mavi, 2 = kırmızı).
/// Fare/dokunma ile gelen basışlarda takım 0'dır (herkes adına).
typedef ButtonHandler = void Function(int button, int set);

class Input {
  ButtonHandler? onButton;

  /// Esc: geri.
  void Function()? onBack;

  /// F11: tam ekran.
  void Function()? onFullscreen;

  /// Herhangi bir tuş (ses izni için).
  void Function()? onAnyKey;

  /// Düğme tanıtma ya da açılış sırasında tuşları bu yakalar; true dönerse olay tüketilir.
  bool Function(web.KeyboardEvent e)? capture;

  void attach() {
    web.window.addEventListener('keydown', ((web.KeyboardEvent e) => _onKey(e)).toJS);
  }

  void _onKey(web.KeyboardEvent e) {
    onAnyKey?.call();
    // capture true dönerse olay tüketilir; false dönerse normal işlenir (ör. açılışta F11).
    if (capture != null && capture!(e)) {
      e.preventDefault();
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
    final hit = buttonFor(e.code);
    if (hit != null) {
      e.preventDefault();
      onButton?.call(hit.$1, hit.$2);
    }
  }

  /// Tuş kodu → (düğme 1–3, takım 1–2). Tanınmayan tuş: null.
  static (int, int)? buttonFor(String code) {
    final keys = state.settings.tuslar;
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].contains(code)) return (i % buttonsPerSet + 1, i ~/ buttonsPerSet + 1);
    }
    return null;
  }
}

final input = Input();
