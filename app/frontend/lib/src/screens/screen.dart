/// Tüm ekranların ortak tabanı. Her ekran kendi `root` (.view) elemanını doldurur.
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

/// Ekranın altındaki 3 kart: her düğmenin o ekrandaki işi. Kartlar fareyle de tıklanır.
String legendHtml({
  required String prev,
  required String ok,
  required String next,
  num x = 112,
  num y = 908,
  num width = 1696,
}) =>
    '''
<div class="legend p" style="--x:$x;--y:$y;width:calc(var(--u)*$width)">
  <button class="answer" data-k="1"><span class="key k1">1</span><span class="label"><b data-fit>${esc(prev)}</b></span></button>
  <button class="answer" data-k="2"><span class="key k2">2</span><span class="label"><b data-fit data-ok>${esc(ok)}</b></span></button>
  <button class="answer" data-k="3"><span class="key k3">3</span><span class="label"><b data-fit>${esc(next)}</b></span></button>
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

/// Küçük gezinme ipucu: [1] ◀  [2] ✓  [3] ▶ (yer dar olan ekranlar için).
String navPillHtml({required num x, required num y}) => '''
<div class="navpill p" style="--x:$x;--y:$y" aria-hidden="true">
  <span><i class="key k1">1</i><svg class="nav-ico"><use href="#i-back"/></svg></span>
  <span><i class="key k2">2</i><svg class="nav-ico"><use href="#i-check"/></svg></span>
  <span><i class="key k3">3</i><svg class="nav-ico flip"><use href="#i-back"/></svg></span>
</div>''';

/// i, n elemanlı bir listede sarmalı indeks.
int wrapIndex(int i, int n) => ((i % n) + n) % n;

/// Kaydırıcı (yerel <input type=range> değil; projede yerel seçiciler kullanılmıyor).
/// [ch]: "muzik" ya da "ses". Değer yüzde 0–100. Fareyle sürüklenir ya da tıklanır;
/// odaktayken ← → 5'er, Home/End 0/100.
String sliderHtml(String ch, int value, {bool muted = false, String label = ''}) =>
    '<span class="slider${muted ? ' muted' : ''}" role="slider" tabindex="0" data-slider="$ch" aria-label="${esc(label)}"'
    ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="$value" aria-valuetext="%$value" style="--v:$value">'
    '<span class="s-track"><span class="s-fill"></span></span><span class="s-thumb"></span></span>';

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
      // iz iki yandan başparmağın yarısı (48 yüksekliğin 20'si) kadar içeride
      final pad = r.height * 20 / 48;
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

/// Kaydırıcıları ve müzik düğmesini ayarlarla eşitler.
void syncSliders(web.Element root) {
  final st = state.settings;
  for (final el in qa(root, '[data-slider]')) {
    final music = el.getAttribute('data-slider') == 'muzik';
    final v = music ? st.muzikSes : st.efektSes;
    el.style.setProperty('--v', '$v');
    el.setAttribute('aria-valuenow', '$v');
    el.setAttribute('aria-valuetext', '%$v');
    el.classList.toggle('muted', music ? !st.muzik : !st.ses);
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
/// Düğmeye tıklamak müziği açar/kapatır; satır adına tıklamak o sesi açar/kapatır.
/// 3 düğmeyle oynayanlar aynı ayarları Ayarlar'dan değiştirir.
String volumeHtml({required num x, required num y}) {
  final st = state.settings;
  String row(String ch, String icon, String name, int v, bool on) =>
      // sadece simge; ad yalnızca ekran okuyucu için (aria-label), görünen yazı yok
      '<div class="volrow"><button class="vname" data-mute="$ch" aria-label="${esc(name)}"><svg><use href="#$icon"/></svg></button>'
      '${sliderHtml(ch, v, muted: !on, label: name)}</div>';
  return '''
<div class="volume p" style="--x:$x;--y:$y" data-volume>
  <button class="round snd" data-snd><svg><use href="#i-music"/></svg></button>
  <div class="volpop" role="group" aria-label="${esc(t('volume'))}">
    ${row('muzik', 'i-music', t('music'), st.muzikSes, st.muzik)}
    ${row('ses', 'i-sound', t('effectsShort'), st.efektSes, st.ses)}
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
