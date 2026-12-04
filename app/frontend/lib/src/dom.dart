/// Küçük DOM yardımcıları. Ekranlar 1920×1080 birimle çizilir (--u), bkz. styles.css.
library;

import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

import 'gsap.dart';

/// Elemanın içeriğini HTML metniyle değiştirir.
void setHtml(web.Element el, String html) {
  el.innerHTML = html.toJS;
}

/// HTML metninden tek bir eleman üretir.
web.HTMLElement h(String html) {
  final t = web.document.createElement('template') as web.HTMLTemplateElement;
  t.innerHTML = html.trim().toJS;
  return t.content.firstElementChild as web.HTMLElement;
}

web.HTMLElement q(web.Element root, String selector) {
  final e = root.querySelector(selector);
  if (e == null) throw StateError('Eleman yok: $selector');
  return e as web.HTMLElement;
}

List<web.HTMLElement> qa(web.Element root, String selector) {
  final list = root.querySelectorAll(selector);
  return [for (var i = 0; i < list.length; i++) list.item(i) as web.HTMLElement];
}

void onClick(web.Element el, void Function() fn) {
  el.addEventListener('click', ((web.Event _) => fn()).toJS);
}

/// HTML'e güvenle metin koymak için.
String esc(String s) => s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/// "die Kartoffel" → artikel üstte, isim altta: her kart aynı şekli alır.
void setWord(web.HTMLElement w, String text) {
  final m = RegExp(r'^(der|die|das)\s+(.+)$').firstMatch(text.trim());
  w.innerHTML = (m != null
          ? '<span class="art">${esc(m.group(1)!)}</span><span class="noun">${softHyphens(m.group(2)!)}</span>'
          : '<span class="noun">${softHyphens(text.trim())}</span>')
      .toJS;
  w.lang = 'de';
}

/// Uzun kelimelere görünmez bölme noktaları (&shy;) koyar. Almanca hece kuralı:
/// ünsüz grubunun son ünsüzü yeni heceye geçer ("Feuer-wehr-mann", "Was-ser-me-lo-ne");
/// "sch", "ch", "ck", "ph", "th", "qu" tek ses sayılır ve bölünmez. Her iki yanda en az 3 harf kalır.
/// Tire sadece satır gerçekten sığmazsa görünür.
String softHyphens(String word) {
  if (word.length < 8) return esc(word);
  final units = <String>[];
  for (var i = 0; i < word.length;) {
    final rest = word.substring(i).toLowerCase();
    final n = rest.startsWith('sch')
        ? 3
        : (const ['ch', 'ck', 'ph', 'th', 'qu'].any(rest.startsWith) ? 2 : 1);
    units.add(word.substring(i, i + n));
    i += n;
  }
  bool isVowel(String u) => u.length == 1 && 'aeiouyäöüAEIOUYÄÖÜ'.contains(u);
  bool isLetter(String u) => RegExp(r'^[A-Za-zÄÖÜäöüß]+$').hasMatch(u);
  final breakBefore = <int>{};
  var k = 0;
  while (k < units.length) {
    if (!isVowel(units[k])) {
      final start = k;
      while (k < units.length && !isVowel(units[k]) && isLetter(units[k])) {
        k++;
      }
      final clusterLen = k - start;
      final betweenVowels = start > 0 && isVowel(units[start - 1]) && k < units.length && isVowel(units[k]);
      if (betweenVowels && clusterLen >= 2) breakBefore.add(k - 1);
      if (k == start) k++;
    } else {
      k++;
    }
  }
  final out = StringBuffer();
  var pos = 0;
  for (var u = 0; u < units.length; u++) {
    if (breakBefore.contains(u) && pos >= 3 && word.length - pos >= 3) out.write('&shy;');
    out.write(esc(units[u]));
    pos += units[u].length;
  }
  return out.toString();
}

/// Uzun Almanca kelimeleri kartına sığana kadar küçültür.
void fitWords(web.Element root) {
  for (final w in qa(root, '.answer .word')) {
    w.style.fontSize = '';
    w.classList.remove('is-long');
    final noun = w.querySelector('.noun') as web.HTMLElement?;
    if (noun == null) continue;
    var size = double.tryParse(web.window.getComputedStyle(w).fontSize.replaceAll('px', '')) ?? 0;
    // Sınıfın arkasından okunabilsin diye önce en fazla %85'e kadar küçült;
    // hâlâ sığmıyorsa (OpenDyslexic + "Feuerwehrmann") kelime tireyle iki satıra bölünür,
    // o da yetmezse en fazla %60'a kadar küçülür.
    final base = size;
    while (noun.scrollWidth > w.clientWidth + 1 && size > base * 0.85) {
      size -= 1;
      w.style.fontSize = '${size}px';
    }
    if (noun.scrollWidth > w.clientWidth + 1) {
      w.classList.add('is-long');
      while (noun.scrollWidth > w.clientWidth + 1 && size > base * 0.6) {
        size -= 1;
        w.style.fontSize = '${size}px';
      }
    }
  }
}

/// [data-fit] işaretli tek satırlık metinleri (max-width içinde, nowrap) sığana kadar küçültür.
void fitText(web.Element root) {
  for (final el in qa(root, '[data-fit]')) {
    el.style.fontSize = '';
    var size = double.tryParse(web.window.getComputedStyle(el).fontSize.replaceAll('px', '')) ?? 0;
    final min = size * 0.55;
    while (el.scrollWidth > el.clientWidth + 1 && size > min) {
      size -= 1;
      el.style.fontSize = '${size}px';
    }
  }
}

/// Yazı tipi, dil ya da pencere boyutu değişince çalışır.
void fitAll(web.Element root) {
  fitWords(root);
  fitText(root);
}

const confettiColors = ['#1A9BF0', '#34BE62', '#FF5A4E', '#FF8A1F', '#FFFFFF'];

/// Konfeti parçalarını (cx, cy) noktasından kendi yerlerine fırlatır. Bitiş konumları açıkça
/// verilir (CSS'ten okunmaz), böylece eleman henüz ölçülmemiş olsa da doğru yere gider.
void burstConfetti(List<web.HTMLElement> pieces, num cx, num cy, {num duration = 0.6}) {
  for (var i = 0; i < pieces.length; i++) {
    final p = pieces[i];
    final x = num.tryParse(p.style.getPropertyValue('--x')) ?? cx;
    final y = num.tryParse(p.style.getPropertyValue('--y')) ?? cy;
    G.fromTo(p, {'--x': cx, '--y': cy, 'scale': 0},
        {'--x': x, '--y': y, 'scale': 1, 'duration': duration, 'ease': 'power3.out', 'delay': i * 0.01});
  }
}

/// Sabit (rastgele olmayan) konfeti parçaları; konumları --x/--y.
List<web.HTMLElement> confetti(web.Element host, num cx, num cy, int n, num spread) {
  final pieces = <web.HTMLElement>[];
  for (var i = 0; i < n; i++) {
    final a = (i / n) * 6.283185 + (i % 3) * 0.4;
    final r = spread * (0.55 + ((i * 37) % 45) / 100);
    final round = i % 3 == 0;
    final p = h('<i class="p sz confetti-piece"></i>');
    p.style.cssText = '--x:${(cx + math.cos(a) * r * 1.35).round()};--y:${(cy + math.sin(a) * r * 0.75).round()};'
        '--w:${round ? 22 : 30};--h:${round ? 22 : 16};background:${confettiColors[i % confettiColors.length]};'
        'border-radius:${round ? '50%' : 'calc(var(--u)*4)'};rotate:${(i * 47) % 180}deg';
    host.appendChild(p);
    pieces.add(p);
  }
  return pieces;
}
