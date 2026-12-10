/// Ortak hareketler (style-guide-v2/app.js ile aynı): zıplama yayı, toz, kart pop'u, uçak + halatlar.
library;

import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

import 'dom.dart';
import 'gsap.dart';
import 'state.dart';
import 'util.dart';

const dustColors = ['var(--dust)', 'var(--dust-lip)'];
const dirtColors = ['var(--dirt)', 'var(--dirt-lip)'];
const crumbColors = ['var(--crumb)', 'var(--crumb-lip)'];

/// Toz, kırıntı ve duman topları: sahneye (1920 birim) bir kez eklenir, her çağrıda yeniden kullanılır.
class Dust {
  Dust(web.Element host, [int count = 12]) {
    for (var i = 0; i < count; i++) {
      final d = h('<i class="fx dust"></i>');
      host.appendChild(d);
      _pool.add(d);
    }
  }

  final _pool = <web.HTMLElement>[];
  var _n = 0;

  /// (x, y) sahne koordinatında [cnt] parça fırlatır. [w] parça genişliği, [lift] yukarı uçuş.
  void at(num x, num y, int cnt, num w, List<String> col, [num lift = 50]) {
    if (reducedMotion || _pool.isEmpty) return;
    final u = unit();
    for (var i = 0; i < cnt; i++) {
      final d = _pool[_n++ % _pool.length];
      G.kill(d);
      d.style.setProperty('--x', f1(x + rand(-14, 14) * w / 30));
      d.style.setProperty('--y', f1(y));
      d.style.setProperty('--w', f1(w * rand(.7, 1.2)));
      d.style.setProperty('--c', col[0]);
      d.style.setProperty('--cl', col[1]);
      final dir = i.isOdd ? 1 : -1;
      G.fromTo(d, {'x': 0, 'y': 0, 'scale': .4, 'opacity': .95},
          {'x': dir * rand(26, 70) * u * (w / 30), 'y': -rand(10, lift) * u, 'scale': 1.3, 'duration': .55, 'ease': 'power2.out'});
      G.to(d, {'opacity': 0, 'duration': .35, 'delay': .25, 'ease': 'power1.in'});
    }
  }

  void kill() => G.kill(_pool);
  void remove() {
    kill();
    for (final d in _pool) {
      d.remove();
    }
  }
}

/// Tavşanın pozunu değiştirir: [pose] idle|happy|play|hop|sad|win|nib0..nib3.
/// Oyuncu işaretli (çiçekli) tavşanlar `-m` simgesini kullanır.
void poseOf(web.Element bunny, String pose) {
  final use = bunny.querySelector('use');
  if (use == null) return;
  final mk = bunny.hasAttribute('data-mk');
  final markable = pose != 'idle' && pose != 'happy';
  use.setAttribute('href', '#b-$pose${mk && markable ? '-m' : ''}');
}

/// Cevap kartının tek geri bildirimi: 1.1'e pop, sonra 1'e otur. Basma ya da sallanma yok.
void popCard(web.Element el) {
  if (reducedMotion) return;
  G.kill(el);
  G.set(el, {'clearProps': 'transform'});
  G.timeline({'onComplete': () => G.set(el, {'clearProps': 'transform'})})
    ..to(el, {'scale': 1.1, 'duration': .12, 'ease': 'power2.out'})
    ..to(el, {'scale': 1, 'duration': .28, 'ease': 'back.out(3)'});
}

/// Gerçek bir zıplama yayı: çömelme, yukarı (x doğrusal, y power2.out), aşağı (power2.in), iniş ezilmesi.
/// [move] x/y hareketini zaman çizelgesine ekler. Dönen değer: dizinin süresi.
double hopSeq(Timeline tl, num at, {
  required web.Element sv,
  required num height,
  required num dur,
  required void Function(String) pose,
  required void Function(Timeline tl, double at, double dur) move,
  void Function()? land,
}) {
  const a = .09;
  final d = dur.toDouble(), up = d / 2, t0 = at.toDouble();
  tl
    ..to(sv, {'scaleY': .85, 'scaleX': 1.1, 'transformOrigin': '50% 100%', 'duration': a, 'ease': 'power1.out'}, t0)
    ..run(() => pose('hop'), t0 + a)
    ..to(sv, {'scaleY': 1.12, 'scaleX': .92, 'duration': up * .7, 'ease': 'power1.out'}, t0 + a)
    ..to(sv, {'y': -height, 'duration': up, 'ease': 'power2.out'}, t0 + a)
    ..to(sv, {'scaleY': 1, 'scaleX': 1, 'duration': up * .5, 'ease': 'sine.inOut'}, t0 + a + up * .7)
    ..to(sv, {'y': 0, 'duration': up, 'ease': 'power2.in'}, t0 + a + up);
  move(tl, t0 + a, d);
  final l = t0 + a + d;
  tl
    ..run(() {
      pose('play');
      land?.call();
    }, l)
    ..to(sv, {'scaleY': .86, 'scaleX': 1.1, 'duration': .07, 'ease': 'power1.out'}, l)
    ..to(sv, {'scaleY': 1, 'scaleX': 1, 'duration': .3, 'ease': 'back.out(3)'}, l + .07);
  return l + .37 - t0;
}

typedef Spot = ({double x, double y, double s});

/// Başlangıç geçişi C: uzak tepedeki Hoppel kameraya doğru 4 zıplamada büyüyerek pisti başına iner.
/// [bun] pistteki yerinde duran tavşan elemanı (CSS --x/--y), [end] ayaklarının bittiği nokta.
Timeline hopIn({
  required web.Element bun,
  required Spot from,
  required ({double x, double y}) end,
  required double u,
  required void Function(String) pose,
  required Dust dust,
}) {
  final sv = bun.querySelector('svg')!;
  const n = 4;
  const durs = [.3, .32, .34, .38];
  Spot p(int i) {
    final e = math.pow(i / n, 1.25).toDouble();
    return (x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e, s: math.pow(from.s, 1 - i / n).toDouble());
  }

  Spot off(Spot q) => (x: (q.x - end.x) * u, y: (q.y - end.y) * u, s: q.s);
  final tl = G.timeline();
  final a0 = off(p(0));
  tl
    ..set(bun, {'opacity': 1, 'x': a0.x, 'y': a0.y, 'scale': a0.s}, 0)
    ..set(sv, {'scaleX': 1, 'scaleY': 1, 'y': 0, 'transformOrigin': '50% 100%'}, 0);
  var at = .05;
  for (var i = 0; i < n; i++) {
    final b = off(p(i + 1)), pe = p(i + 1);
    at += hopSeq(tl, at,
            sv: sv,
            height: 62 * b.s * u,
            dur: durs[i],
            pose: pose,
            move: (t, tt, d) => t.to(bun, {'x': b.x, 'y': b.y, 'scale': b.s, 'duration': d, 'ease': 'none'}, tt),
            land: () => dust.at(pe.x, pe.y, 3, 30 * pe.s + 8, dustColors, 40)) +
        .08;
  }
  return tl;
}

/// Kazanma zıplaması: [hopIn]'in tersi. Havuçtan uzak tepeye, her zıplamada küçülerek, inerken havuç yiyerek.
/// [setNib] ısırık pozu k'yı gösterir, [crumbs] kırıntı fırlatır.
Timeline hopOut({
  required web.Element bun,
  required Spot from,
  required ({double x, double y}) cur,
  required double u,
  required void Function(int) setNib,
  required void Function() crumbs,
  required Dust dust,
}) {
  final sv = bun.querySelector('svg')!;
  const n = 4;
  const durs = [.38, .34, .32, .3];
  Spot p(int i) {
    final e = math.pow(i / n, 1.25).toDouble();
    return (x: from.x + (cur.x - from.x) * e, y: from.y + (cur.y - from.y) * e, s: math.pow(from.s, 1 - i / n).toDouble());
  }

  Spot off(Spot q) => (x: (q.x - cur.x) * u, y: (q.y - cur.y) * u, s: q.s);
  final tl = G.timeline();
  tl.set(sv, {'scaleX': 1, 'scaleY': 1, 'y': 0, 'transformOrigin': '50% 100%'}, 0);
  var at = .05;
  var k = 0;
  for (var j = 0; j < n; j++) {
    final i = n - 1 - j, b = off(p(i)), pe = p(i), sm = (p(i).s + p(i + 1).s) / 2;
    at += hopSeq(tl, at,
            sv: sv,
            height: 62 * sm * u,
            dur: durs[j],
            pose: (_) => setNib(k),
            move: (t, tt, d) => t.to(bun, {'x': b.x, 'y': b.y, 'scale': b.s, 'duration': d, 'ease': 'none'}, tt),
            land: () {
              k = math.min(3, k + 1);
              setNib(k);
              crumbs();
              dust.at(pe.x, pe.y, 3, 30 * pe.s + 8, dustColors, 40);
            }) +
        .1;
  }
  return tl;
}

// ---------------------------------------------------------------- uçak + halatlar

class FlightGeo {
  const FlightGeo({required this.sx, required this.sy, required this.sw, required this.sh, required this.iw, required this.ih,
      required this.px, required this.py, required this.pw, required this.ph});

  /// Resim kartı (sign), resmin sığacağı kutu, uçak (hepsi 1920×1080 sahne birimi).
  final num sx, sy, sw, sh, iw, ih, px, py, pw, ph;
}

/// Tek oyunculu ekran ve iki oyunculu yarı için uçak + resim kartı.
String flightHtml(FlightGeo g) => '''
<div class="flight" data-flight><div class="bob">
  <svg class="rope" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true"><path d=""/><path d=""/></svg>
  <div class="sign p sz" style="--x:${g.sx};--y:${g.sy};--w:${g.sw};--h:${g.sh};--iw:${g.iw};--ih:${g.ih}"><img data-img alt=""><i class="eye" style="top:22%"></i><i class="eye" style="top:78%"></i></div>
  <div class="plane p sz" style="--x:${g.px};--y:${g.py};--w:${g.pw};--h:${g.ph}" aria-hidden="true"><svg viewBox="0 0 270 130"><use href="#plane"/></svg><i class="hook"></i></div>
</div></div>''';

final _flights = <Flight>[];
JSFunction? _ropeTick;

void _drawRopes() {
  final out = <(web.Element, String)>[];
  for (final f in _flights) {
    if (!f.root.isConnected || f.hidden) continue;
    final sr = f.rope.getBoundingClientRect();
    if (sr.width == 0) continue;
    final kx = 1920 / sr.width, ky = 1080 / sr.height;
    final hk = f.hook.getBoundingClientRect();
    final hx = (hk.left - sr.left) * kx, hy = (hk.top - sr.top) * ky;
    for (var i = 0; i < f.eyes.length; i++) {
      final b = f.eyes[i].getBoundingClientRect();
      out.add((f.paths[i], f._ropePath(i, hx, hy, (b.left - sr.left) * kx, (b.top - sr.top) * ky)));
    }
  }
  for (final (p, d) in out) {
    p.setAttribute('d', d);
  }
}

/// Uçak + resim kartı + iki halat. Halatların iki ucu (kanca ve kartın iki halkası) her karede
/// dönüşmüş gerçek konumlarından okunur; fren, sallanma ve sallanan kartta bile bağlı kalır.
class Flight {
  Flight(this.host, this.geo) {
    root = q(host, '[data-flight]');
    bob = q(root, '.bob');
    rope = q(root, 'svg.rope');
    sign = q(root, '.sign');
    plane = q(root, '.plane');
    hook = q(root, '.hook');
    img = q(root, '[data-img]') as web.HTMLImageElement;
    eyes = qa(root, '.eye');
    paths = qa(rope, 'path').cast<web.Element>().toList();
    final hx = geo.px + geo.pw * .0444, hy = geo.py + geo.ph * .523;
    nom = [for (final pct in [.22, .78]) math.sqrt(math.pow(geo.sx + geo.sw - hx, 2) + math.pow(geo.sy + geo.sh * pct - hy, 2))];
    for (var i = 0; i < 6; i++) {
      final p = h('<i class="fx puff${i.isOdd ? '' : ' alt'}"></i>');
      p.style.cssText = '--x:${f1(geo.px + geo.pw * .05)};--y:${f1(geo.py + geo.ph * (.5 + (i % 3) * .08))};--w:${const [30, 38, 26, 34, 24, 32][i]}';
      root.appendChild(p);
      puffs.add(p);
    }
    _flights.add(this);
    _ropeTick ??= ((JSAny? a, JSAny? b, JSAny? c, JSAny? d) => _drawRopes()).toJS;
    if (_flights.length == 1) G.ticker.add(_ropeTick!);
  }

  final web.Element host;
  final FlightGeo geo;
  late final web.HTMLElement root, bob, sign, plane, hook;
  late final web.Element rope;
  late final web.HTMLImageElement img;
  late final List<web.HTMLElement> eyes;
  late final List<web.Element> paths;
  late final List<double> nom;
  final puffs = <web.HTMLElement>[];
  Timeline? _tl;

  /// Soru dışında uçak yokken (ör. oyun bitişi) halat çizimi durur.
  bool hidden = false;

  String _ropePath(int i, double hx, double hy, double ax, double ay) {
    final len = math.sqrt((hx - ax) * (hx - ax) + (hy - ay) * (hy - ay));
    final sag = len * .06 + math.max(0, nom[i] - len) * .55 + 3;
    return 'M${f1(ax)} ${f1(ay)} Q${f1((ax + hx) / 2)} ${f1((ay + hy) / 2 + math.max(sag, 1.5))} ${f1(hx)} ${f1(hy)}';
  }

  void bobLoop() {
    G.kill(bob);
    if (reducedMotion) {
      G.set(bob, {'yPercent': 0});
    } else {
      G.to(bob, {'yPercent': -.9, 'duration': 1.3, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
    }
  }

  void park() {
    killTweens();
    G.set(root, {'xPercent': -110, 'opacity': 1});
    G.set(plane, {'rotation': 0});
    G.set(sign, {'x': 0, 'rotation': 0});
  }

  void killTweens() {
    _tl?.kill();
    _tl = null;
    G.kill([root, plane, sign, ...puffs]);
  }

  /// Acil fren: burun ~10° aşağı, ~-5° geri, sönümlü sallanma; kart sallanır; birkaç gri-beyaz duman.
  void _brake(Timeline tl, double at) {
    final u = unit();
    tl
      ..to(plane, {'rotation': 10, 'transformOrigin': '46% 52%', 'duration': .3, 'ease': 'power2.out'}, at)
      ..to(plane, {'rotation': -5, 'duration': .2, 'ease': 'power2.inOut'}, at + .3)
      ..to(plane, {'rotation': 2.4, 'duration': .18, 'ease': 'sine.inOut'}, at + .5)
      ..to(plane, {'rotation': -1, 'duration': .16, 'ease': 'sine.inOut'}, at + .68)
      ..to(plane, {'rotation': 0, 'duration': .16, 'ease': 'sine.out'}, at + .84)
      ..to(sign, {'x': 26 * u, 'rotation': -4, 'transformOrigin': '100% 30%', 'duration': .26, 'ease': 'power2.out'}, at + .08)
      ..to(sign, {'x': -10 * u, 'rotation': 2.2, 'duration': .3, 'ease': 'sine.inOut'}, at + .34)
      ..to(sign, {'x': 4 * u, 'rotation': -.8, 'duration': .26, 'ease': 'sine.inOut'}, at + .64)
      ..to(sign, {'x': 0, 'rotation': 0, 'duration': .3, 'ease': 'sine.out'}, at + .9);
    for (var i = 0; i < puffs.length; i++) {
      final p = puffs[i];
      final t0 = at + .04 + i * .045;
      tl
        ..fromTo(p, {'x': 0, 'y': 0, 'scale': .35},
            {'x': -(34 + i * 16) * u, 'y': ((i.isOdd ? -1 : 1) * (6 + i * 7) - 14) * u, 'scale': 1.25 + (i % 3) * .2, 'duration': .75, 'ease': 'power2.out', 'immediateRender': false}, t0)
        ..fromTo(p, {'opacity': .9}, {'opacity': 0, 'duration': .7, 'ease': 'power2.in', 'immediateRender': false}, t0);
    }
  }

  /// Uçak soldan gelir, frene basar. Plan: 0.85 sn'de durur, fren ~1 sn sürer.
  Timeline arrive() {
    killTweens();
    hidden = false;
    final tl = G.timeline();
    _tl = tl;
    tl
      ..set(root, {'xPercent': -110, 'opacity': 1})
      ..set(plane, {'rotation': 0});
    if (reducedMotion) {
      tl
        ..set(root, {'xPercent': 0, 'opacity': 0})
        ..to(root, {'opacity': 1, 'duration': .25});
    } else {
      tl.to(root, {'xPercent': 0, 'duration': .85, 'ease': 'power3.out'});
      _brake(tl, .5);
    }
    return tl;
  }

  /// Uçak hafifçe yatıp sağa çıkar.
  Timeline leave() {
    killTweens();
    final tl = G.timeline();
    _tl = tl;
    if (reducedMotion) {
      tl.to(root, {'opacity': 0, 'duration': .15});
    } else {
      tl
        ..to(plane, {'rotation': -7, 'duration': .2, 'ease': 'power1.out'}, 0)
        ..to(root, {'xPercent': 110, 'duration': .5, 'ease': 'power2.in'}, 0);
    }
    return tl;
  }

  void dispose() {
    killTweens();
    G.kill(bob);
    _flights.remove(this);
    if (_flights.isEmpty && _ropeTick != null) G.ticker.remove(_ropeTick!);
  }
}
