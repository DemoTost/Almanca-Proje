/// Uygulama durumu: C#'tan gelen konular, ayarlar, ses adresleri ve kurallar.
library;

import 'package:web/web.dart' as web;

import 'i18n.dart';

class TopicInfo {
  TopicInfo(this.id, this.tr, this.en, this.count);
  final int id;
  final String tr;
  final String en;
  final int count;
  String get name => lang == 'en' ? en : tr;
  bool get hasContent => count > 0;

  factory TopicInfo.fromJson(Map<String, dynamic> j) => TopicInfo(
      j['id'] as int, (j['ad'] as Map)['tr'] as String, (j['ad'] as Map)['en'] as String, j['soruSayisi'] as int);
}

class Settings {
  String dil = 'tr';
  bool ses = true;
  bool muzik = true;
  bool hareketAzalt = false;
  bool tamEkran = false;
  String font = 'uygulama';
  /// Havuca kaç adım (doğru cevap). Kazanma puanı = adim × 5.
  int adim = 20;
  static const adimSecenekleri = [5, 10, 15, 20, 25, 30];
  List<List<String>> tuslar = defaultKeys();
  List<int> seciliKonular = [1, 2, 3, 5, 6];

  static List<List<String>> defaultKeys() => [
        ['Digit1', 'Numpad1'],
        ['Digit2', 'Numpad2'],
        ['Digit3', 'Numpad3'],
        ['Digit4', 'Numpad4'],
      ];

  void read(Map<String, dynamic> j) {
    dil = j['dil'] == 'en' ? 'en' : 'tr';
    ses = j['ses'] as bool? ?? true;
    muzik = j['muzik'] as bool? ?? true;
    hareketAzalt = j['hareketAzalt'] as bool? ?? false;
    tamEkran = j['tamEkran'] as bool? ?? false;
    final f = j['font'];
    font = (f == 'opendyslexic' || f == 'sistem') ? f as String : 'uygulama';
    final a = (j['adim'] as num?)?.toInt() ?? 20;
    adim = adimSecenekleri.contains(a) ? a : 20;
    final keys = j['tuslar'];
    if (keys is List && keys.length == 4) {
      tuslar = [for (final k in keys) [for (final c in k as List) c as String]];
    }
    final topics = j['seciliKonular'];
    if (topics is List) seciliKonular = [for (final x in topics) x as int];
  }

  Map<String, Object?> toJson() => {
        'dil': dil,
        'ses': ses,
        'muzik': muzik,
        'hareketAzalt': hareketAzalt,
        'tamEkran': tamEkran,
        'font': font,
        'adim': adim,
        'tuslar': tuslar,
        'seciliKonular': seciliKonular,
      };
}

class AppState {
  List<TopicInfo> topics = [];
  final settings = Settings();
  Map<String, String> sounds = {};
  int lockMs = 750;

  List<TopicInfo> get playable => topics.where((t) => t.hasContent).toList();
  List<int> get chosenPlayable =>
      [for (final t in playable) if (settings.seciliKonular.contains(t.id)) t.id];
  TopicInfo? topic(int id) => topics.where((t) => t.id == id).firstOrNull;
}

final state = AppState();

bool get reducedMotion =>
    state.settings.hareketAzalt || web.window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/// KeyboardEvent.code → ekranda gösterilecek kısa ad ("Digit1" → "1").
String keyLabel(String code) {
  if (code.startsWith('Digit')) return code.substring(5);
  if (code.startsWith('Numpad')) return 'Num ${code.substring(6)}';
  if (code.startsWith('Key')) return code.substring(3);
  if (code.startsWith('Arrow')) return {'Left': '←', 'Right': '→', 'Up': '↑', 'Down': '↓'}[code.substring(5)] ?? code;
  return code;
}
