/// SADECE tarayıcı önizlemesi (?mock) için sahte C#. Kurallar HoppelHost/oyun.h ile aynıdır.
/// Gerçek uygulamada bu dosya hiç kullanılmaz.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:web/web.dart' as web;

import 'bridge.dart';
import 'mock_content.dart';

/// Bir oyuncunun kendi soru akışı (yarışta iki oyuncunun soruları birbirinden bağımsız).
class _P {
  int puan = 0, dogru = 0, yanlis = 0, seri = 0, enUzunSeri = 0, number = 0, correct = 0;
  final deck = <(int, String)>[];
  (int, String)? last, current;
  bool awaiting = false;
  DateTime shownAt = DateTime.now();
}

class MockBridge extends Bridge {
  static const _base = '/game/';
  static const _storeKey = 'hoppel-mock-ayarlar';

  final _rng = Random();
  List<(int, String)> _pool = [];
  final _players = <String, _P>{};
  int _winScore = 100;
  bool _running = false, _overSent = false;
  String? _winner;

  @override
  bool get isMock => true;

  @override
  void send(Map<String, Object?> m) {
    // C# gibi: cevabı bir sonraki olay döngüsünde gönder.
    Timer.run(() => _handle(m));
  }

  void _reply(Map<String, Object?> m) => onMessage?.call(jsonDecode(jsonEncode(m)) as Map<String, dynamic>);

  Map<String, Object?> _settings() {
    final saved = web.window.localStorage.getItem(_storeKey);
    if (saved != null) return jsonDecode(saved) as Map<String, Object?>;
    return {
      'dil': 'tr', 'ses': true, 'muzik': true, 'muzikSes': 60, 'efektSes': 70, 'hareketAzalt': false, 'tamEkran': false,
      'font': 'uygulama', 'adim': 20,
      'tuslar': [
        ['Digit1', 'Numpad1'], ['Digit2', 'Numpad2'], ['Digit3', 'Numpad3'],
        ['Digit4', 'Numpad4'], ['Digit5', 'Numpad5'], ['Digit6', 'Numpad6'],
      ],
      // Seçim gönderilmez: arayüz "baslangic"taki konulardan içeriği olanların hepsini seçer.
      'seciliKonular': null,
    };
  }

  _P? _find(String? id) => _players.length > 1 ? _players[id] : _players.values.firstOrNull;

  void _handle(Map<String, Object?> m) {
    switch (m['tip']) {
      case 'hazir':
        _reply({
          'tip': 'baslangic',
          'konular': [
            for (final (id, tr, en, files) in mockTopics)
              {'id': id, 'ad': {'tr': tr, 'en': en}, 'soruSayisi': files.length}
          ],
          'ayarlar': _settings(),
          'sesler': {
            'dogru': '${_base}sesler/correct.wav',
            'yanlis': '${_base}sesler/wrong.wav',
            'muzik': '${_base}sesler/background.wav',
          },
          'kurallar': {'dogruPuan': 5, 'yanlisPuan': 5, 'kazanmaPuani': 100, 'kilitMs': 750},
        });
      case 'oyunuBaslat':
        final ids = (m['konular'] as List).cast<int>();
        _pool = [
          for (final (id, _, _, files) in mockTopics)
            if (ids.contains(id)) for (final f in files) (id, f)
        ];
        if (_pool.isEmpty) {
          _reply({'tip': 'hata', 'kod': 'konuYok'});
          return;
        }
        _winScore = ((_settings()['adim'] as num?)?.toInt() ?? 20) * 5;
        _players
          ..clear()
          ..addEntries((m['mod'] == 'iki' ? ['mavi', 'kirmizi'] : ['tek']).map((id) => MapEntry(id, _P())));
        _winner = null;
        _running = true;
        _overSent = false;
        for (final id in _players.keys) {
          _nextQuestion(id);
        }
      case 'cevap':
        _answer(m['secim'] as int, m['oyuncu'] as String?);
      case 'devam':
        if (_winner != null) {
          if (_overSent) return;
          _overSent = true;
          _reply({'tip': 'oyunBitti', 'kazanan': _winner, 'istatistik': {
            for (final e in _players.entries)
              e.key: {'puan': e.value.puan, 'dogru': e.value.dogru, 'yanlis': e.value.yanlis, 'enUzunSeri': e.value.enUzunSeri}
          }});
          _running = false;
          return;
        }
        final p = _find(m['oyuncu'] as String?);
        if (_running && p != null && p.awaiting) _nextQuestion(_players.entries.firstWhere((e) => e.value == p).key);
      case 'ayarlar':
        web.window.localStorage.setItem(_storeKey, jsonEncode(m['ayarlar']));
      case 'anaMenu':
        _running = false;
      case 'tamEkran':
        final s = _settings();
        s['tamEkran'] = !(s['tamEkran'] as bool? ?? false);
        web.window.localStorage.setItem(_storeKey, jsonEncode(s));
        _reply({'tip': 'ayarlar', 'ayarlar': s});
    }
  }

  void _nextQuestion(String id) {
    final p = _players[id]!;
    if (p.deck.isEmpty) {
      p.deck.addAll(_pool.toList()..shuffle(_rng));
      if (p.deck.length > 1 && p.deck.last == p.last) {
        final first = p.deck.first;
        p.deck[0] = p.deck.last;
        p.deck[p.deck.length - 1] = first;
      }
    }
    final item = p.deck.removeLast();
    p.last = item;
    p.current = item;
    final answer = _answerOf(item.$2);
    final same = mockTopics.firstWhere((t) => t.$1 == item.$1).$4.map(_answerOf).where((a) => a != answer).toList()
      ..shuffle(_rng);
    // 3 düğme: 1 doğru + 2 yanlış seçenek
    final options = same.take(2).toList();
    p.correct = _rng.nextInt(3);
    options.insert(p.correct, answer);
    p.number++;
    p.awaiting = false;
    p.shownAt = DateTime.now();
    _reply({
      'tip': 'soru',
      'no': p.number,
      'konu': item.$1,
      'resim': '${_base}sorular/de/${item.$1}/${Uri.encodeComponent(item.$2)}',
      'secenekler': options,
      'oyuncu': id,
      'hedefPuan': _winScore,
      'kilitMs': 750,
    });
  }

  void _answer(int choice, String? player) {
    if (!_running || choice < 1 || choice > 3) return;
    final p = _find(player);
    if (p == null || p.current == null || p.awaiting) return;
    if (DateTime.now().difference(p.shownAt).inMilliseconds < 750) return;
    final id = _players.entries.firstWhere((e) => e.value == p).key;
    final ok = choice - 1 == p.correct;
    if (ok) {
      p.puan = min(_winScore, p.puan + 5);
      p.dogru++;
      p.seri++;
      p.enUzunSeri = max(p.enUzunSeri, p.seri);
    } else {
      p.puan = max(0, p.puan - 5); // yanlış: bir taş geri
      p.yanlis++;
      p.seri = 0;
    }
    p.awaiting = true;
    if (p.puan >= _winScore) {
      _winner = id;
      _running = false;
    }
    _reply({
      'tip': 'sonuc',
      'secim': choice,
      'dogruSecim': p.correct + 1,
      'dogru': ok,
      'oyuncu': id,
      'puanlar': {for (final e in _players.entries) e.key: e.value.puan},
      'seri': p.seri,
      'bitti': _winner != null,
    });
  }

  static String _answerOf(String file) => file.replaceFirst(RegExp(r'\.[^.]+$'), '');
}
