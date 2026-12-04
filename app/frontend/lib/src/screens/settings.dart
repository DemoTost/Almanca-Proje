/// Ayarlar: özel satırlar (hiçbiri yerel seçici değil), 3 düğmeyle gezilir: 1 önceki, 2 değiştir, 3 sonraki.
library;

import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../app.dart';
import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../input.dart';
import '../sound.dart';
import '../state.dart';
import 'screen.dart';

const _rowIds = ['dil', 'font', 'ses', 'muzik', 'hareket', 'tam', 'tus', 'cik', 'geri'];
/// Bu satırlarda orta düğme "Değiştir", diğerlerinde "Seç".
const _toggleRows = {'dil', 'font', 'ses', 'muzik', 'hareket', 'tam'};
const _fonts = ['uygulama', 'opendyslexic', 'sistem'];

class SettingsScreen extends Screen {
  SettingsScreen(super.app);

  int _focus = 0;
  List<web.HTMLElement> _rows = [];
  KeymapOverlay? _overlay;

  String _fontName(String f) => switch (f) {
        'opendyslexic' => t('fontDyslexic'),
        'sistem' => t('fontSystem'),
        _ => t('fontApp'),
      };

  /// Ses satırı: kaydırıcı (kapalıysa gri). Fareyle sürüklenir; 2. düğme 20'şer artırır
  /// (Kapalı → %20 → … → %100 → Kapalı).
  String _volume(String ch, bool on, int v, String label) =>
      '<span class="setvol">${sliderHtml(ch, v, muted: !on, label: label)}</span>';

  (bool, int) _nextVolume(bool on, int v) => !on || v == 0 ? (true, 20) : v >= 100 ? (false, v) : (true, ((v ~/ 20) + 1) * 20);

  String _onOff(bool on) => '<span class="val ${on ? 'on' : 'off'}">${esc(on ? t('on') : t('off'))}</span>';

  String _label(String id) => switch (id) {
        'dil' => t('language'),
        'font' => t('font'),
        'ses' => t('effects'),
        'muzik' => t('music'),
        'hareket' => t('motion'),
        'tam' => t('fullscreen'),
        'tus' => t('keys'),
        'cik' => t('quit'),
        _ => t('goBack'),
      };

  String _value(String id) {
    final s = state.settings;
    switch (id) {
      case 'dil':
        return '<span class="val dark">${esc(t('languageValue'))}</span>';
      case 'font':
        return '<span class="val dark f-${s.font}">${esc(_fontName(s.font))}</span>';
      case 'ses':
        return _volume('ses', s.ses, s.efektSes, t('effects'));
      case 'muzik':
        return _volume('muzik', s.muzik, s.muzikSes, t('music'));
      case 'hareket':
        return _onOff(s.hareketAzalt);
      case 'tam':
        return _onOff(s.tamEkran);
      case 'tus':
        // iki takım: mavi 1-2-3, kırmızı 1-2-3
        final caps = StringBuffer('<span class="caps">');
        for (var set = 0; set < buttonSets; set++) {
          caps.write('<span class="capset ${set == 0 ? 'blue' : 'red'}">');
          for (var b = 0; b < buttonsPerSet; b++) {
            final codes = s.tuslar[set * buttonsPerSet + b];
            caps.write('<span class="keycap k${b + 1}">${esc(codes.isEmpty ? '?' : keyLabel(codes.first))}</span>');
          }
          caps.write('</span>');
        }
        caps.write('</span>');
        return caps.toString();
      default:
        return '';
    }
  }

  @override
  void render() {
    final rows = StringBuffer();
    for (var i = 0; i < _rowIds.length; i++) {
      final id = _rowIds[i];
      final back = id == 'geri' ? '<svg class="nav-ico" aria-hidden="true"><use href="#i-back"/></svg>' : '';
      rows.write('<button class="setrow${id == 'cik' ? ' is-danger' : ''}${id == 'geri' ? ' is-back' : ''}" data-i="$i"><span class="lbl">$back${esc(_label(id))}</span>${_value(id)}</button>');
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow-duo"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="title p" style="--x:168;--y:40">${esc(t('settingsTitle'))}</h2>
<div class="rows p" style="--x:112;--y:172;width:calc(var(--u)*1696)">${rows.toString()}</div>
${legendHtml(prev: t('prev'), ok: t('change'), next: t('next'))}
''');
    _rows = qa(root, '.setrow');
    for (var i = 0; i < _rows.length; i++) {
      onClick(_rows[i], () {
        _setFocus(i);
        _activate(_rowIds[i]);
      });
      _rows[i].addEventListener('mouseenter', ((web.Event _) => _setFocus(i)).toJS);
    }
    onClick(q(root, '[data-back]'), onBack);
    bindLegend(this);
    bindSliders(this);
    _setFocus(_focus);
    // Düğme tanıtma açıkken dil/yazı tipi değişirse yeniden çizmek katmanı da yok eder; yeniden kur.
    if (_overlay != null) {
      final o = _overlay!;
      o.rehost(root);
    }
  }

  void _setFocus(int i) {
    _focus = i;
    for (var j = 0; j < _rows.length; j++) {
      _rows[j].classList.toggle('is-focus', j == i);
    }
    final id = _rowIds[i];
    setLegendOk(this, _toggleRows.contains(id) ? t('change') : id == 'geri' ? t('goBack') : t('choose'));
  }

  Future<void> _activate(String id) async {
    final s = state.settings;
    switch (id) {
      case 'dil':
        s.dil = s.dil == 'tr' ? 'en' : 'tr';
        await app.settingsChanged(relayout: true);
        return;
      case 'font':
        s.font = _fonts[(_fonts.indexOf(s.font) + 1) % _fonts.length];
        await app.settingsChanged(relayout: true);
        return;
      case 'ses':
        final (on, v) = _nextVolume(s.ses, s.efektSes);
        s
          ..ses = on
          ..efektSes = v;
        await app.settingsChanged();
        if (s.ses) sound.preview(); // yeni düzeyi duysun
        render();
        return;
      case 'muzik':
        final (on, v) = _nextVolume(s.muzik, s.muzikSes);
        s
          ..muzik = on
          ..muzikSes = v;
      case 'hareket':
        s.hareketAzalt = !s.hareketAzalt;
      case 'tam':
        s.tamEkran = !s.tamEkran;
        await app.settingsChanged(fullscreen: true);
        render();
        return;
      case 'tus':
        _overlay = KeymapOverlay(app, root, onClose: () {
          _overlay = null;
          render();
        })..open();
        return;
      case 'cik':
        app.send({'tip': 'cikis'});
        return;
      case 'geri':
        onBack();
        return;
    }
    await app.settingsChanged();
    render();
  }

  @override
  void onButton(int button, [int set = 0]) {
    switch (button) {
      case navPrev:
        _setFocus(wrapIndex(_focus - 1, _rowIds.length));
      case navOk:
        _activate(_rowIds[_focus]);
      case navNext:
        _setFocus(wrapIndex(_focus + 1, _rowIds.length));
    }
  }

  @override
  void onBack() => app.toStart();

  @override
  void leave() {
    _overlay?.dispose();
    _overlay = null;
  }

  @override
  void onMessage(Map<String, dynamic> message) {
    // C# tam ekranı değiştirdi (F11): satırı güncelle.
    if (message['tip'] == 'ayarlar' && _overlay == null) render();
  }
}

/// "Düğmeleri tanıt": 6 düğmenin (mavi takım 1-2-3, sonra kırmızı takım 1-2-3) her biri için
/// sıradaki tuşu yakalar. Esc vazgeçer, eski eşleme kalır. Düğmeler önce Windows'ta eşlenmiş olmalı.
class KeymapOverlay {
  KeymapOverlay(this.app, this.host, {required this.onClose});

  final App app;
  web.HTMLElement host;
  final void Function() onClose;

  late web.HTMLElement el;
  final List<String?> _codes = List.filled(keySlots, null);
  int _step = 0;
  bool _done = false;
  Timer? _timer;

  void open() {
    el = h('<div class="overlay" role="dialog" aria-modal="true"></div>');
    _build();
    host.appendChild(el);
    input.capture = _capture;
    if (!reducedMotion) G.fromTo(el, {'opacity': 0}, {'opacity': 1, 'duration': 0.2, 'clearProps': 'opacity'});
  }

  /// Ayarlar ekranı yeniden çizildi (dil değişti): katmanı yeni köke taşı ve metinleri güncelle.
  void rehost(web.HTMLElement newHost) {
    host = newHost;
    host.appendChild(el);
    _build();
  }

  void _build() {
    final cur = _step < keySlots ? _step : keySlots - 1;
    final set = cur ~/ buttonsPerSet; // 0 mavi, 1 kırmızı
    final n = cur % buttonsPerSet + 1;
    final groups = StringBuffer();
    for (var g = 0; g < buttonSets; g++) {
      groups.write('<div class="km-group ${g == 0 ? 'blue' : 'red'}"><span class="km-team">${esc(g == 0 ? t('blue') : t('red'))}</span>');
      for (var b = 0; b < buttonsPerSet; b++) {
        final i = g * buttonsPerSet + b;
        final c = _codes[i];
        groups.write('<span class="km-slot${c != null ? ' k${b + 1}' : ''}${i == _step && !_done ? ' is-now' : ''}">${c != null ? esc(keyLabel(c)) : '${b + 1}'}</span>');
      }
      groups.write('</div>');
    }
    setHtml(el, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<button class="round p" data-cancel style="--x:48;--y:40" aria-label="${esc(t('cancel'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="km-title">${esc(t('pressKey', {'team': set == 0 ? t('blue') : t('red'), 'n': n}))}</h2>
<div class="km-big k$n ${set == 0 ? 'blue' : 'red'}" aria-hidden="true">$n</div>
<div class="km-row">${groups.toString()}</div>
<p class="km-help"><span class="km-warn" data-warn></span>${esc(t('keysHelp'))}</p>
''');
    onClick(q(el, '[data-cancel]'), cancel);
  }

  bool _capture(web.KeyboardEvent e) {
    if (_done) return true;
    if (e.repeat) return true;
    final code = e.code;
    if (code == 'Escape') {
      cancel();
      return true;
    }
    const ignored = {
      'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
      'MetaLeft', 'MetaRight', 'ContextMenu', 'F11', '', 'Unidentified',
    };
    if (ignored.contains(code)) return true;
    if (_codes.contains(code)) {
      q(el, '[data-warn]').textContent = t('keyUsed');
      return true;
    }
    _codes[_step] = code;
    _step++;
    if (_step >= keySlots) {
      _done = true;
      _build();
      _timer = Timer(const Duration(milliseconds: 700), _finish);
    } else {
      _build();
      if (!reducedMotion) G.fromTo(q(el, '.km-big'), {'scale': 0.85}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(2.5)'});
    }
    return true;
  }

  void _finish() {
    state.settings.tuslar = [for (final c in _codes) [c!]];
    app.settingsChanged();
    dispose();
    onClose();
    app.toast(t('keysDone'));
  }

  void cancel() {
    dispose();
    onClose();
  }

  void dispose() {
    _timer?.cancel();
    input.capture = null;
    el.remove();
  }
}
