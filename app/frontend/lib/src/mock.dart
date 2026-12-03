/// SADECE tarayıcı önizlemesi (?mock) için sahte C#. Kurallar HoppelHost/GameEngine.cs ile aynıdır.
/// Gerçek uygulamada bu dosya hiç kullanılmaz.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:web/web.dart' as web;

import 'bridge.dart';
import 'mock_content.dart';

class MockBridge extends Bridge {
  static const _base = '/game/';
  static const _storeKey = 'hoppel-mock-ayarlar';

  final _rng = Random();
  final _deck = <(int, String)>[];
  List<(int, String)> _pool = [];
  final _players = <String, Map<String, int>>{};
  List<String> _order = [];
  (int, String)? _last;
  (int, String)? _current;
  List<String> _options = [];
  int _correct = 0, _turn = 0, _number = 0, _winScore = 100;
  bool _running = false, _awaiting = false;
  String? _winner;
  DateTime _shownAt = DateTime.now();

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
      'dil': 'tr', 'ses': true, 'muzik': true, 'hareketAzalt': false, 'tamEkran': false, 'font': 'uygulama', 'adim': 20,
      'tuslar': [['Digit1', 'Numpad1'], ['Digit2', 'Numpad2'], ['Digit3', 'Numpad3'], ['Digit4', 'Numpad4']],
      'seciliKonular': [1, 2, 3, 5, 6],
    };
  }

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
          'kurallar': {'dogruPuan': 5, 'yanlisPuan': 2, 'kazanmaPuani': 100, 'kilitMs': 750},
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
        _order = m['mod'] == 'iki' ? ['mavi', 'kirmizi'] : ['tek'];
        _players
          ..clear()
          ..addEntries(_order.map((p) => MapEntry(p, {'puan': 0, 'dogru': 0, 'yanlis': 0, 'seri': 0, 'enUzunSeri': 0})));
        _deck.clear();
        _turn = 0;
        _number = 0;
        _current = null;
        _winner = null;
        _running = true;
        _nextQuestion();
      case 'cevap':
        _answer(m['secim'] as int);
      case 'devam':
        if (!_awaiting) return;
        if (_winner != null) {
          _reply({'tip': 'oyunBitti', 'kazanan': _winner, 'istatistik': {
            for (final e in _players.entries)
              e.key: {'puan': e.value['puan'], 'dogru': e.value['dogru'], 'yanlis': e.value['yanlis'], 'enUzunSeri': e.value['enUzunSeri']}
          }});
          _running = false;
        } else {
          _nextQuestion();
        }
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

  void _nextQuestion() {
    if (_current != null) _turn = (_turn + 1) % _order.length;
    if (_deck.isEmpty) {
      _deck.addAll(_pool.toList()..shuffle(_rng));
      if (_deck.length > 1 && _deck.last == _last) {
        final first = _deck.first;
        _deck[0] = _deck.last;
        _deck[_deck.length - 1] = first;
      }
    }
    final item = _deck.removeLast();
    _last = item;
    _current = item;
    final answer = _answerOf(item.$2);
    final same = mockTopics.firstWhere((t) => t.$1 == item.$1).$4.map(_answerOf).where((a) => a != answer).toList()
      ..shuffle(_rng);
    _options = same.take(3).toList();
    _correct = _rng.nextInt(4);
    _options.insert(_correct, answer);
    _number++;
    _awaiting = false;
    _shownAt = DateTime.now();
    _reply({
      'tip': 'soru',
      'no': _number,
      'konu': item.$1,
      'resim': '${_base}sorular/de/${item.$1}/${Uri.encodeComponent(item.$2)}',
      'secenekler': _options,
      'sira': _order[_turn],
      'hedefPuan': _winScore,
      'kilitMs': 750,
    });
  }

  void _answer(int choice) {
    if (!_running || _current == null || _awaiting || choice < 1 || choice > 4) return;
    if (DateTime.now().difference(_shownAt).inMilliseconds < 750) return;
    final id = _order[_turn];
    final p = _players[id]!;
    final ok = choice - 1 == _correct;
    if (ok) {
      p['puan'] = min(_winScore, p['puan']! + 5);
      p['dogru'] = p['dogru']! + 1;
      p['seri'] = p['seri']! + 1;
      p['enUzunSeri'] = max(p['enUzunSeri']!, p['seri']!);
    } else {
      p['puan'] = max(0, p['puan']! - 2);
      p['yanlis'] = p['yanlis']! + 1;
      p['seri'] = 0;
    }
    _awaiting = true;
    if (p['puan']! >= _winScore) _winner = id;
    _reply({
      'tip': 'sonuc',
      'secim': choice,
      'dogruSecim': _correct + 1,
      'dogru': ok,
      'oyuncu': id,
      'puanlar': {for (final e in _players.entries) e.key: e.value['puan']},
      'seri': p['seri'],
      'bitti': _winner != null,
    });
  }

  static String _answerOf(String file) => file.replaceFirst(RegExp(r'\.[^.]+$'), '');
}
