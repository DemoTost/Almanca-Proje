/// Tüm ekranların ortak tabanı. Her ekran kendi `root` (.view) elemanını doldurur; arkada tek yaşayan bahçe durur.
library;

import 'dart:js_interop';

import 'package:web/web.dart' as web;

import '../app.dart';
import '../dom.dart';
import '../i18n.dart';
import '../sound.dart';
import '../state.dart';

abstract class Screen {
  Screen(this.app);

  final App app;

  /// Sahnedeki (stage) tam ekran katman.
  final web.HTMLElement root = h('<div class="view"></div>');

  /// Bahçenin bu ekrandaki hali: "menu", "game", "versus" ya da "results".
  String get mood => 'menu';

  /// Uzak tepedeki küçük Hoppel görünsün mü? null: ruh halinin varsayılanı.
  bool? get hoppel => null;

  /// Hoppel'in ekrandaki yeri (ağaçsız bir yere oturtulur).
  double? get hoppelX => null;

  /// Ön şeritteki çiçekler ve giriş çayırı.
  bool get foreground => true;
  bool get meadow => false;

  /// `root` içeriğini (yeniden) çizer.
  void render();

  /// Ekran gösterilince. Varsayılan: çiz.
  void enter() => render();

  /// Ekran kapanınca: zamanlayıcıları ve GSAP animasyonlarını temizle.
  void leave() {}

  /// Fiziksel düğme 1–3 (ya da fare ile eşdeğeri).
  /// [set]: 1 = mavi takımın düğmeleri, 2 = kırmızı takımın, 0 = fare/dokunma.
  void onButton(int button, [int set = 0]) {}

  /// Esc ya da geri düğmesi.
  void onBack() {}

  /// C#'tan gelen mesaj (baslangic ve ayarlar hariç; onları App işler).
  void onMessage(Map<String, dynamic> message) {}

  /// Dil ya da yazı tipi değişti.
  void refresh() => render();
}

/// Menülerde 3 düğmenin işi her ekranda aynıdır: 1 önceki, 2 seç, 3 sonraki.
/// (Maçta ise 1–3 doğrudan cevaplardır.)
const navPrev = 1, navOk = 2, navNext = 3;

// ---------------------------------------------------------------- ortak parçalar

String roundHtml({required num x, required num y, required String icon, required String label, String cls = '', String attrs = ''}) =>
    '<div class="p" style="--x:$x;--y:$y"><button class="round $cls" $attrs aria-label="${esc(label)}" title="${esc(label)}"><svg aria-hidden="true"><use href="#$icon"/></svg></button></div>';

/// Pist taşları: [done] tanesi turuncu (ya da takım renginde) dolu.
String trackHtml(num x0, num x1, num y, int steps, int done, {String cls = ''}) {
  final b = StringBuffer('<div class="track $cls" data-track>');
  for (var i = 0; i < steps; i++) {
    final x = x0 + (x1 - x0) * (i + 1) / steps;
    b.write('<i class="pebble${i < done ? ' done' : ''}" style="--x:${x.toStringAsFixed(1)};--y:$y"></i>');
  }
  b.write('</div>');
  return b.toString();
}

/// Tavşan: [pose] idle|happy|play|hop|sad|win|nib0..nib3. [marker] varsa çiçek işareti [color] renginde.
String bunnyHtml(String pose, num x, num y, num w, {String cls = '', String? color, bool marker = false}) {
  final hgt = (w * 252 / 200);
  final useId = '#b-$pose${marker && pose != 'idle' && pose != 'happy' ? '-m' : ''}';
  return '<div class="bunny $cls" ${marker ? 'data-mk' : ''} style="--x:$x;--y:$y;--w:$w;--h:${hgt.toStringAsFixed(1)}${color != null ? ';color:$color' : ''}" aria-hidden="true">'
      '<svg viewBox="0 0 200 252"><use href="$useId" width="200" height="252"/></svg></div>';
}

String carrotHtml(num x, num y, num w, num hgt, {String cls = ''}) =>
    '<div class="carrot $cls" style="--x:$x;--y:$y;--w:$w;--h:$hgt" aria-hidden="true"><svg viewBox="0 0 90 140"><use href="#carrot"/></svg></div>';

/// Ekranın altındaki 3 kart: her düğmenin o ekrandaki işi. Kartlar fareyle de tıklanır.
String legendHtml({
  required String prev,
  required String ok,
  required String next,
  num x = 360,
  num y = 836,
  num width = 1200,
}) =>
    '''
<div class="legend p" style="--x:$x;--y:$y;width:calc(var(--u)*$width)" role="group">
  <button class="answer" data-k="1"><span class="key k1">1</span><svg aria-hidden="true"><use href="#i-prev"/></svg><b data-fit>${esc(prev)}</b></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><svg aria-hidden="true"><use href="#i-check"/></svg><b data-fit data-ok>${esc(ok)}</b></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><svg aria-hidden="true"><use href="#i-next"/></svg><b data-fit>${esc(next)}</b></button>
</div>''';

/// Alt açıklama kartlarını fareye bağlar.
void bindLegend(Screen s) {
  for (final b in qa(s.root, '.legend .answer')) {
    final k = int.parse(b.getAttribute('data-k')!);
    onClick(b, () => s.onButton(k));
  }
  fitText(s.root); // ekran zaten sahnedeyse (yeniden çizim) etiketleri sığdır
}

/// Ortadaki (2) kartın yazısını değiştirir (ör. "Seç" → "Geri").
void setLegendOk(Screen s, String text) {
  final el = s.root.querySelector('.legend [data-ok]');
  if (el == null || el.textContent == text) return;
  el.textContent = text;
  fitText(s.root);
}

/// Ekran üstündeki dil düğmeleri (TR / EN).
String langHtml({required num x, required num y}) {
  final s = state.settings;
  return '''
<div class="lang p" style="--x:$x;--y:$y" role="group" aria-label="Dil / Language">
  <button class="${s.dil == 'tr' ? 'on' : ''}" data-lang="tr" aria-pressed="${s.dil == 'tr'}">${esc(t('langTr'))}</button>
  <button class="${s.dil == 'en' ? 'on' : ''}" data-lang="en" aria-pressed="${s.dil == 'en'}">${esc(t('langEn'))}</button>
</div>''';
}

/// i, n elemanlı bir listede sarmalı indeks.
int wrapIndex(int i, int n) => ((i % n) + n) % n;

/// Kaydırıcı (yerel <input type=range> değil; projede yerel seçiciler kullanılmıyor).
/// [ch]: "muzik" ya da "ses". Değer yüzde 0–100. Fareyle sürüklenir ya da tıklanır;
/// odaktayken ← → 5'er, Home/End 0/100.
String sliderHtml(String ch, int value, {bool muted = false, String label = ''}) =>
    '<span class="slider${muted ? ' muted' : ''}" role="slider" tabindex="0" data-slider="$ch" aria-label="${esc(label)}"'
    ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="$value" aria-valuetext="%$value" style="--v:$value">'
    '<span class="rail"><span class="fillr"></span></span><span class="thumb"></span></span>';

/// Kaydırıcıları bağlar. Sürüklerken ses anında değişir; bırakınca ayar kaydedilir.
void bindSliders(Screen s, {void Function()? onCommit}) {
  for (final el in qa(s.root, '[data-slider]')) {
    final ch = el.getAttribute('data-slider')!;
    var dragging = false;

    void set(int v, {required bool commit}) {
      v = v.clamp(0, 100);
      final st = state.settings;
      if (ch == 'muzik') {
        st.muzikSes = v;
        st.muzik = v > 0;
      } else {
        st.efektSes = v;
        st.ses = v > 0;
      }
      syncSliders(s.root);
      if (commit) {
        s.app.settingsChanged(); // C#'a kaydettir
        if (ch == 'ses' && v > 0) sound.preview(); // yeni düzeyi duysun
        onCommit?.call();
      } else {
        sound.apply(); // müzik sesi sürüklerken değişsin
      }
    }

    int fromX(num clientX) {
      final r = el.getBoundingClientRect();
      // iz iki yandan başparmağın yarısı (56 yüksekliğin 24'ü) kadar içeride
      final pad = r.height * 24 / 56;
      return ((clientX - r.left - pad) / (r.width - 2 * pad) * 100).round();
    }

    el.addEventListener('pointerdown', ((web.PointerEvent e) {
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      el.setPointerCapture(e.pointerId); // fare kaydırıcıdan çıksa da sürükleme sürsün
      set(fromX(e.clientX), commit: false);
    }).toJS);
    el.addEventListener('pointermove', ((web.PointerEvent e) {
      if (dragging) set(fromX(e.clientX), commit: false);
    }).toJS);
    void end(web.PointerEvent e) {
      if (!dragging) return;
      dragging = false;
      set(fromX(e.clientX), commit: true);
    }

    el.addEventListener('pointerup', end.toJS);
    el.addEventListener('pointercancel', end.toJS);
    // kaydırıcı bir satır düğmesinin içindeyse satırın tıklaması çalışmasın
    el.addEventListener('click', ((web.Event e) => e.stopPropagation()).toJS);
    el.addEventListener('keydown', ((web.KeyboardEvent e) {
      final cur = ch == 'muzik' ? state.settings.muzikSes : state.settings.efektSes;
      final next = switch (e.key) {
        'ArrowLeft' || 'ArrowDown' => cur - 5,
        'ArrowRight' || 'ArrowUp' => cur + 5,
        'Home' => 0,
        'End' => 100,
        _ => null,
      };
      if (next == null) return;
      e.preventDefault();
      e.stopPropagation();
      set(next, commit: true);
    }).toJS);
  }
  syncSliders(s.root);
}

/// Kaydırıcıları, yüzde yazılarını ve müzik düğmesini ayarlarla eşitler.
void syncSliders(web.Element root) {
  final st = state.settings;
  for (final el in qa(root, '[data-slider]')) {
    final music = el.getAttribute('data-slider') == 'muzik';
    final v = music ? st.muzikSes : st.efektSes;
    final on = music ? st.muzik : st.ses;
    el.style.setProperty('--v', '$v');
    el.setAttribute('aria-valuenow', '$v');
    el.setAttribute('aria-valuetext', '%$v');
    el.classList.toggle('muted', !on);
    final out = el.parentElement?.querySelector('output');
    if (out != null) out.textContent = on ? '$v%' : t('off');
  }
  for (final b in qa(root, '[data-mute]')) {
    final on = b.getAttribute('data-mute') == 'muzik' ? st.muzik : st.ses;
    b.classList.toggle('is-off', !on);
    b.setAttribute('aria-pressed', '$on');
  }
  final snd = root.querySelector('[data-snd]');
  if (snd != null) {
    snd.classList.toggle('is-off', !st.muzik);
    snd.setAttribute('aria-label', st.muzik ? t('musicOn') : t('musicOff'));
  }
}

/// Müzik düğmesi + üzerine gelince açılan ses paneli (müzik ve efekt kaydırıcısı).
/// Düğmeye tıklamak müziği açar/kapatır; satır simgesine tıklamak o sesi açar/kapatır.
/// 3 düğmeyle oynayanlar aynı ayarları Ayarlar'dan değiştirir.
String volumeHtml({required num x, required num y}) {
  final st = state.settings;
  String row(String ch, String icon, String name, int v, bool on) =>
      // sadece simge; ad yalnızca ekran okuyucu için (aria-label), görünen yazı yok
      '<div class="volrow"><button class="vname" data-mute="$ch" aria-label="${esc(name)}"><svg aria-hidden="true"><use href="#$icon"/></svg></button>'
      '${sliderHtml(ch, v, muted: !on, label: name)}</div>';
  return '''
<div class="volume p" style="--x:$x;--y:$y" data-volume>
  <button class="round sun snd" data-snd><svg aria-hidden="true"><use href="#i-music"/></svg></button>
  <div class="volpop" role="group" aria-label="${esc(t('volume'))}">
    ${row('muzik', 'i-music', t('music'), st.muzikSes, st.muzik)}
    ${row('ses', 'i-speaker', t('effectsShort'), st.efektSes, st.ses)}
  </div>
</div>''';
}

/// Ses panelini bağlar.
void bindVolume(Screen s) {
  final host = s.root.querySelector('[data-volume]');
  if (host == null) return;
  final app = s.app;
  onClick(q(host, '[data-snd]'), () {
    app.toggleMusic();
    syncSliders(s.root);
  });
  for (final b in qa(host, '[data-mute]')) {
    onClick(b, () {
      final st = state.settings;
      final music = b.getAttribute('data-mute') == 'muzik';
      if (music) {
        st.muzik = !st.muzik;
        if (st.muzik && st.muzikSes == 0) st.muzikSes = 60;
      } else {
        st.ses = !st.ses;
        if (st.ses && st.efektSes == 0) st.efektSes = 70;
      }
      app.settingsChanged();
      syncSliders(s.root);
      if (!music && st.ses) sound.preview();
    });
  }
  bindSliders(s);
}

/// Dil düğmelerini bağlar.
void bindLang(Screen s) {
  for (final b in qa(s.root, '.lang button')) {
    final code = b.getAttribute('data-lang')!;
    onClick(b, () {
      if (state.settings.dil == code) return;
      state.settings.dil = code;
      s.app.settingsChanged(relayout: true);
    });
  }
}
