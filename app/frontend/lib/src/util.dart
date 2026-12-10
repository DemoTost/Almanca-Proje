/// Küçük ortak yardımcılar: rastgele sayı, sınırlama, SVG elemanı üretme, ekran birimi.
library;

import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

final _rng = math.Random();

/// [a, b) aralığında rastgele sayı.
double rand(num a, num b) => a + _rng.nextDouble() * (b - a);

double clampd(num v, num lo, num hi) => v < lo ? lo.toDouble() : (v > hi ? hi.toDouble() : v.toDouble());

/// Bir ondalık basamağa yuvarlanmış metin (SVG öznitelikleri için).
String f1(num v) {
  final r = (v * 10).round() / 10;
  return r == r.roundToDouble() ? r.toInt().toString() : r.toString();
}

const svgNs = 'http://www.w3.org/2000/svg';

web.SVGElement svgEl(String tag, [Map<String, Object?> attrs = const {}, web.Element? parent]) {
  final e = web.document.createElementNS(svgNs, tag) as web.SVGElement;
  attrs.forEach((k, v) {
    if (v != null) e.setAttribute(k, '$v');
  });
  parent?.appendChild(e);
  return e;
}

/// Sahnenin (stage) bir birimi: ekran genişliği / 1920, piksel olarak.
double unit() {
  final s = web.document.getElementById('stage');
  return s == null ? 1 : s.getBoundingClientRect().width / 1920;
}

/// Sahne koordinatlarında (1920 birim) bir elemanın merkezi ve genişliği.
({double x, double y, double w, double h}) sceneRect(web.Element el) {
  final stage = web.document.getElementById('stage')!;
  final sr = stage.getBoundingClientRect();
  final r = el.getBoundingClientRect();
  final u = sr.width / 1920;
  return (x: (r.left - sr.left) / u, y: (r.top - sr.top) / u, w: r.width / u, h: r.height / u);
}

void setAttr(web.Element e, String k, Object v) => e.setAttribute(k, '$v');

JSFunction js0(void Function() fn) => fn.toJS;
