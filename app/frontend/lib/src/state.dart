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
  /// Müzik sesi, yüzde 0–100.
  int muzikSes = 60;
  /// Doğru/yanlış efekt sesi, yüzde 0–100.
  int efektSes = 70;
  bool hareketAzalt = false;
  bool tamEkran = false;
  String font = 'uygulama';
  /// Havuca kaç adım (doğru cevap). Kazanma puanı = adim × 5.
  int adim = 20;
  static const adimSecenekleri = [5, 10, 15, 20, 25, 30];
  /// İki takım × 3 düğme = 6 giriş: [mavi 1, mavi 2, mavi 3, kırmızı 1, kırmızı 2, kırmızı 3].
  /// Her giriş o düğmenin gönderdiği KeyboardEvent.code değerleri.
  List<List<String>> tuslar = defaultKeys();
  /// Host'un "baslangic" JSON'undaki seciliKonular; gelmezse (null) AppState.selectAllIfEmpty
  /// host'un gönderdiği konulardan içeriği olanların hepsini seçer.
  List<int> seciliKonular = [];

  static List<List<String>> defaultKeys() => [
        ['Digit1', 'Numpad1'],
        ['Digit2', 'Numpad2'],
        ['Digit3', 'Numpad3'],
        ['Digit4', 'Numpad4'],
        ['Digit5', 'Numpad5'],
        ['Digit6', 'Numpad6'],
      ];

  void read(Map<String, dynamic> j) {
    dil = j['dil'] == 'en' ? 'en' : 'tr';
    ses = j['ses'] as bool? ?? true;
    muzik = j['muzik'] as bool? ?? true;
    muzikSes = ((j['muzikSes'] as num?)?.toInt() ?? 60).clamp(0, 100);
    efektSes = ((j['efektSes'] as num?)?.toInt() ?? 70).clamp(0, 100);
    hareketAzalt = j['hareketAzalt'] as bool? ?? false;
    tamEkran = j['tamEkran'] as bool? ?? false;
    final f = j['font'];
    font = (f == 'opendyslexic' || f == 'sistem') ? f as String : 'uygulama';
    final a = (j['adim'] as num?)?.toInt() ?? 20;
    adim = adimSecenekleri.contains(a) ? a : 20;
    final keys = j['tuslar'];
    // Eski (4 düğmeli) kayıtlar yok sayılır: varsayılan 1-2-3 / 4-5-6 kullanılır.
    if (keys is List && keys.length == keySlots) {
      tuslar = [for (final k in keys) [for (final c in k as List) c as String]];
    }
    final topics = j['seciliKonular'];
    if (topics is List) seciliKonular = [for (final x in topics) x as int];
  }

  Map<String, Object?> toJson() => {
        'dil': dil,
        'ses': ses,
        'muzik': muzik,
        'muzikSes': muzikSes,
        'efektSes': efektSes,
        'hareketAzalt': hareketAzalt,
        'tamEkran': tamEkran,
        'font': font,
        'adim': adim,
        'tuslar': tuslar,
        'seciliKonular': seciliKonular,
      };
}

/// Takım başına fiziksel düğme sayısı ve takım sayısı.
const buttonsPerSet = 3;
const buttonSets = 2;
const keySlots = buttonsPerSet * buttonSets;

class AppState {
  List<TopicInfo> topics = [];
  final settings = Settings();
  Map<String, String> sounds = {};
  int lockMs = 750;

  List<TopicInfo> get playable => topics.where((t) => t.hasContent).toList();
  List<int> get chosenPlayable =>
      [for (final t in playable) if (settings.seciliKonular.contains(t.id)) t.id];
  TopicInfo? topic(int id) => topics.where((t) => t.id == id).firstOrNull;

  /// Seçili konu yoksa host'tan gelen konulardan oynanabilir olanların hepsini seç.
  void selectAllIfEmpty() {
    if (chosenPlayable.isEmpty) settings.seciliKonular = [for (final t in playable) t.id];
  }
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
