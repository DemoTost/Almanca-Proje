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
  @JS('set')
  external Timeline _setAt(JSAny targets, JSObject vars, JSAny position);
  @JS('fromTo')
  external Timeline _fromToAt(JSAny targets, JSObject from, JSObject to, JSAny position);
  @JS('add')
  external Timeline _add(JSFunction fn);
  @JS('add')
  external Timeline _addAt(JSFunction fn, JSAny position);
  @JS('progress')
  external Timeline _progress(JSNumber value);
  @JS('timeScale')
  external Timeline _timeScale(JSNumber value);
  external void kill();

  /// Oynatma hızı (1 = normal).
  void speed(num s) => _timeScale(s.toJS);

  /// [at]: saniye (num) ya da GSAP konum metni ("<", "-=0.2", "+=0.1").
  Timeline to(Object targetsOf, Map<String, Object?> vars, [Object? at]) => at == null
      ? _to(targets(targetsOf), jsVars(vars))
      : _toAt(targets(targetsOf), jsVars(vars), _conv(at)!);
  Timeline fromTo(Object targetsOf, Map<String, Object?> from, Map<String, Object?> to, Object at) =>
      _fromToAt(targets(targetsOf), jsVars(from), jsVars(to), _conv(at)!);
  Timeline set(Object targetsOf, Map<String, Object?> vars, [Object? at]) => at == null
      ? _set(targets(targetsOf), jsVars(vars))
      : _setAt(targets(targetsOf), jsVars(vars), _conv(at)!);
  Timeline run(void Function() fn, [Object? at]) => at == null ? _add(fn.toJS) : _addAt(fn.toJS, _conv(at)!);

  /// Sona (1) ya da başa (0) atlar.
  void jump(num p) => _progress(p.toJS);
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
  static Timeline timeline([Map<String, Object?>? vars]) =>
      vars == null ? _gsap.timeline() : _gsap.timeline(jsVars(vars));
  static void kill(Object t) => _gsap.killTweensOf(targets(t));
}
