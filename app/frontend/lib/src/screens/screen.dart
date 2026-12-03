/// Tüm ekranların ortak tabanı. Her ekran kendi `root` (.view) elemanını doldurur.
library;

import 'package:web/web.dart' as web;

import '../app.dart';
import '../dom.dart';

abstract class Screen {
  Screen(this.app);

  final App app;

  /// Sahnedeki (stage) tam ekran katman.
  final web.HTMLElement root = h('<div class="view"></div>');

  /// `root` içeriğini (yeniden) çizer.
  void render();

  /// Ekran gösterilince. Varsayılan: çiz.
  void enter() => render();

  /// Ekran kapanınca: zamanlayıcıları ve GSAP animasyonlarını temizle.
  void leave() {}

  /// Fiziksel düğme 1–4 (ya da fare ile eşdeğeri).
  void onButton(int button) {}

  /// Esc ya da geri düğmesi.
  void onBack() {}

  /// C#'tan gelen mesaj (baslangic ve ayarlar hariç; onları App işler).
  void onMessage(Map<String, dynamic> message) {}

  /// Dil ya da yazı tipi değişti.
  void refresh() => render();
}
