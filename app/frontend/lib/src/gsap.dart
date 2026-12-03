/// GSAP 3 bağlantısı (dart:js_interop). gsap.min.js sayfaya <script> ile yüklenir.
library;

import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:web/web.dart' as web;

@JS('gsap')
external _Gsap get _gsap;

extension type _Gsap._(JSObject _) implements JSObject {
  external Tween to(JSAny targets, JSObject vars);
  external Tween set(JSAny targets, JSObject vars);
  external Tween from(JSAny targets, JSObject vars);
  external Tween fromTo(JSAny targets, JSObject from, JSObject to);
  external Timeline timeline([JSObject vars]);
  external void killTweensOf(JSAny targets);
}

extension type Tween._(JSObject _) implements JSObject {
  external void kill();
}

extension type Timeline._(JSObject _) implements JSObject {
  @JS('to')
  external Timeline _to(JSAny targets, JSObject vars);
  @JS('to')
  external Timeline _toAt(JSAny targets, JSObject vars, JSAny position);
  @JS('set')
  external Timeline _set(JSAny targets, JSObject vars);
  @JS('add')
  external Timeline _add(JSFunction fn);
  external void kill();

  Timeline to(JSAny targets, Map<String, Object?> vars, [num? at]) =>
      at == null ? _to(targets, jsVars(vars)) : _toAt(targets, jsVars(vars), at.toJS);
  Timeline set(JSAny targets, Map<String, Object?> vars) => _set(targets, jsVars(vars));
  Timeline run(void Function() fn) => _add(fn.toJS);
}

/// Dart Map → GSAP vars objesi. Fonksiyonlar (onComplete) ve listeler (keyframes) desteklenir.
JSObject jsVars(Map<String, Object?> m) {
  final o = JSObject();
  m.forEach((k, v) => o[k] = _conv(v));
  return o;
}

JSAny? _conv(Object? v) {
  if (v == null) return null;
  if (v is num) return v.toJS;
  if (v is String) return v.toJS;
  if (v is bool) return v.toJS;
  if (v is void Function()) return v.toJS;
  if (v is Map<String, Object?>) return jsVars(v);
  if (v is List) return v.map(_conv).toList().toJS;
  return v as JSAny;
}

/// Hedefler: tek eleman ya da eleman listesi.
JSAny targets(Object t) {
  if (t is List<web.Element>) return t.toJS;
  return t as JSAny;
}

abstract final class G {
  static Tween to(Object t, Map<String, Object?> vars) => _gsap.to(targets(t), jsVars(vars));
  static Tween set(Object t, Map<String, Object?> vars) => _gsap.set(targets(t), jsVars(vars));
  static Tween from(Object t, Map<String, Object?> vars) => _gsap.from(targets(t), jsVars(vars));
  static Tween fromTo(Object t, Map<String, Object?> from, Map<String, Object?> to) =>
      _gsap.fromTo(targets(t), jsVars(from), jsVars(to));
  static Timeline timeline() => _gsap.timeline();
  static void kill(Object t) => _gsap.killTweensOf(targets(t));
}
