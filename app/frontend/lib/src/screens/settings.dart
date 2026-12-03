/// Ayarlar: özel satırlar (hiçbiri yerel seçici değil), 4 düğmeyle gezilir.
library;

import 'dart:async';
import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../app.dart';
import '../dom.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../input.dart';
import '../state.dart';
import 'screen.dart';

const _rowIds = ['dil', 'font', 'ses', 'muzik', 'hareket', 'tam', 'tus', 'cik'];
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

  String _onOff(bool on) => '<span class="val ${on ? 'on' : 'off'}">${esc(on ? t('on') : t('off'))}</span>';

  String _label(String id) => switch (id) {
        'dil' => t('language'),
        'font' => t('font'),
        'ses' => t('effects'),
        'muzik' => t('music'),
        'hareket' => t('motion'),
        'tam' => t('fullscreen'),
        'tus' => t('keys'),
        _ => t('quit'),
      };

  String _value(String id) {
    final s = state.settings;
    switch (id) {
      case 'dil':
        return '<span class="val dark">${esc(t('languageValue'))}</span>';
      case 'font':
        return '<span class="val dark f-${s.font}">${esc(_fontName(s.font))}</span>';
      case 'ses':
        return _onOff(s.ses);
      case 'muzik':
        return _onOff(s.muzik);
      case 'hareket':
        return _onOff(s.hareketAzalt);
      case 'tam':
        return _onOff(s.tamEkran);
      case 'tus':
        final caps = StringBuffer('<span class="caps">');
        for (var i = 0; i < 4; i++) {
          final codes = s.tuslar[i];
          caps.write('<span class="keycap k${i + 1}">${esc(codes.isEmpty ? '?' : keyLabel(codes.first))}</span>');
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
      rows.write('<button class="setrow${id == 'cik' ? ' is-danger' : ''}" data-i="$i"><span class="lbl">${esc(_label(id))}</span>${_value(id)}</button>');
    }
    setHtml(root, '''
<svg class="scene" aria-hidden="true"><use href="#meadow-duo"/></svg>
<button class="round p" data-back style="--x:48;--y:40" aria-label="${esc(t('back'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="title p" style="--x:168;--y:40">${esc(t('settingsTitle'))}</h2>
<div class="rows p" style="--x:112;--y:190;width:calc(var(--u)*1696)">${rows.toString()}</div>
<div class="legend p" style="--x:112;--y:880;width:calc(var(--u)*1696)">
  <button class="answer" data-k="1"><span class="key k1">1</span><span class="label"><b>${esc(t('up'))}</b></span></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><span class="label"><b>${esc(t('down'))}</b></span></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><span class="label"><b>${esc(t('change'))}</b></span></button>
  <button class="answer" data-k="4"><span class="key k4">4</span><span class="label"><b>${esc(t('goBack'))}</b></span></button>
</div>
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
    for (final b in qa(root, '.legend .answer')) {
      final k = int.parse(b.getAttribute('data-k')!);
      onClick(b, () => onButton(k));
    }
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
        s.ses = !s.ses;
      case 'muzik':
        s.muzik = !s.muzik;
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
    }
    await app.settingsChanged();
    render();
  }

  @override
  void onButton(int button) {
    switch (button) {
      case 1:
        _setFocus((_focus - 1 + _rowIds.length) % _rowIds.length);
      case 2:
        _setFocus((_focus + 1) % _rowIds.length);
      case 3:
        _activate(_rowIds[_focus]);
      case 4:
        onBack();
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

/// "Düğmeleri tanıt": her düğme için sıradaki tuşu yakalar. Esc vazgeçer, eski eşleme kalır.
class KeymapOverlay {
  KeymapOverlay(this.app, this.host, {required this.onClose});

  final App app;
  web.HTMLElement host;
  final void Function() onClose;

  late web.HTMLElement el;
  final List<String?> _codes = [null, null, null, null];
  int _step = 0;
  bool _done = false;
  Timer? _timer;

  static const _names = ['b1', 'b2', 'b3', 'b4'];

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
    final n = _step < 4 ? _step + 1 : 4;
    final slots = StringBuffer();
    for (var i = 0; i < 4; i++) {
      final c = _codes[i];
      slots.write('<span class="km-slot${c != null ? ' k${i + 1}' : ''}${i == _step && !_done ? ' is-now' : ''}">${c != null ? esc(keyLabel(c)) : '${i + 1}'}</span>');
    }
    setHtml(el, '''
<svg class="scene" aria-hidden="true"><use href="#meadow"/></svg>
<button class="round p" data-cancel style="--x:48;--y:40" aria-label="${esc(t('cancel'))}"><svg><use href="#i-back"/></svg></button>
<h2 class="km-title">${esc(t('press', {'color': t(_names[n - 1])}))}</h2>
<div class="km-big k$n" aria-hidden="true">$n</div>
<div class="km-row">${slots.toString()}</div>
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
    if (_step >= 4) {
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
