/// Yaşayan bahçe: her ekranın altındaki tek, panoramik arka plan (style-guide-v2/app.js createGarden'ın Dart portu).
///
/// Bir kez kurulur, ekranlar değişirken sürer. Kamera yavaşça sağa kayar; katmanlar farklı hızlarda sola akar (paralaks).
/// Tepeler periyodik karolardır; ağaçlar, çiçekler, çimen tutamları "halka" öğeleridir: solda çıkınca sağda yeni bir
/// renk/biçimle yeniden doğar. Sadece transform ve opacity canlanır (GSAP + tek ticker geri çağrısı); yapraklar, kıvılcımlar,
/// polen ve arılar küçük havuzlardır. Çiçekler tavşan şeridine HİÇ girmez: yalnızca pistin altındaki ön şeritte
/// (ve girişteki çayır bandında) büyür.
library;

import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

import 'gsap.dart';
import 'hoppel_svg.dart';
import 'state.dart';
import 'util.dart';

// ---------------------------------------------------------------- boyalar (rehberdeki GC ile aynı)

const _skyTop = '#79CFF5', _skyMid = '#BDE9F8', _skyLow = '#FFF0C8';
const _sun = '#FFC93C', _sunLip = '#F5A800', _sunRay = '#FFD763';
const _cream = '#FFF6E0', _butter = '#FFE9A8', _butterLip = '#EBC96B';
const _grass = '#7CCB4E', _grassLip = '#5BA938', _grassDeep = '#4FA83A', _grassDeepLip = '#38852B';
const _hillFar = '#B6E38A', _hillFarHi = '#CBEDA4';
const _ink = '#3A2E4A', _bark = '#B97B3D', _barkLip = '#94592A';
const _canopy = '#5DBB3E', _canopyHi = '#7CCB4E', _canopyLip = '#3F9231';
const _coral = '#FF7164', _orange = '#FF9F1C', _pink = '#FF9FB0';
const _laneFill = '#A9DF7B', _laneHi = '#C8EEA0', _laneLip = '#86C85A', _laneSpeck = '#7FC251';

const _petals = <String, List<String>>{
  'coral': ['#FF7164', '#D9483B'],
  'orange': ['#FF9F1C', '#DD7A00'],
  'sun': ['#FFC93C', '#DB9A00'],
  'sky': ['#7FD3F7', '#4DB4E4'],
  'white': ['#FFFFFF', '#E9D8B0'],
};
final _flowerKinds = _petals.keys.toList();

const _treeSkins = <List<String>>[
  [_canopy, _canopyHi, _canopyLip],
  ['#49B05E', '#76CF7E', '#2F8A45'],
  ['#9BCB3C', '#BEE06A', '#6F9C26'],
  ['#FF9FB0', '#FFC4CF', '#E77C90'],
];
const _treeShapes = <List<List<double>>>[
  [[0, 0, 112], [-92, 36, 78], [92, 40, 80], [-40, -58, 70], [46, -52, 66]],
  [[0, -20, 92], [-60, 40, 70], [62, 44, 72], [0, -96, 64]],
  [[-70, 10, 86], [70, 16, 90], [0, -10, 104], [0, 56, 60]],
];

class _Mood {
  const _Mood(this.bees, this.spark, this.shaft, this.glow, this.sun, this.sx, this.sy, this.pan, this.hoppel);
  final int bees, spark;
  final double shaft, glow, sun, sx, sy, pan;
  final bool hoppel;
}

/// pan = en yakın katmanın px/sn hızı (1920 px genişlikte); arkadakiler kendi oranlarıyla kayar.
const _moods = <String, _Mood>{
  // Güneş (gövde + ışınlar) her ekranda arayüzden en az 24 birim uzak durur: ekran başına yer ve boy.
  'menu': _Mood(4, 9, .85, 1, .4, 1560, 231, 14, true),
  'intro': _Mood(4, 9, .85, 1, .42, 770, 8, 14, true),
  'topics': _Mood(4, 9, .85, 1, .42, 1180, 30, 14, false),
  'steps': _Mood(4, 9, .85, 1, .34, 1800, 50, 14, true),
  'settings': _Mood(4, 9, .85, 1, .34, 1800, 44, 14, false),
  'game': _Mood(3, 6, .6, .9, .42, 770, 8, 10, false),
  'versus': _Mood(2, 5, .5, .9, .42, 770, 8, 10, false),
  'results': _Mood(4, 16, 1, 1.25, .5, 1780, 100, 6, false),
};

const hoppelScale = .3;
const _w = 1920.0, _h = 1080.0;

/// Işık huzmeleri: [düz aşağıya göre açı°, yarı genişlik°, boy, tepe opaklığı].
/// Yelpaze aşağı-sol, düz aşağı ve aşağı-sağa açılır; tümü yumuşak ve soluk kalır.
const _shaftFan = [
  [-36.0, 5.0, 1800.0, .20],
  [-18.0, 4.0, 1700.0, .24],
  [0.0, 5.5, 1900.0, .28],
  [18.0, 4.0, 1700.0, .24],
  [36.0, 6.0, 1800.0, .20],
];

/// Yelpazenin dönüşü (derece): güneşten ekranın yatay ortasına, çimen hizasına (yüksekliğin %80'i)
/// bakan yön, aşağı yarım düzlemde [50°, 130°] aralığına sıkıştırılır; 0 = düz aşağı, + = sola, - = sağa.
double _shaftAim(double sx, double sy) {
  final deg = math.atan2(_h * .8 - sy, _w / 2 - sx) * 180 / math.pi;
  return deg.clamp(50.0, 130.0) - 90;
}

const _maxLanded = 2;

double _mod(double a, double n) => ((a % n) + n) % n;

typedef _Fn = double Function(double);

class _Hill {
  _Hill(this.p, this.f, double base, List<List<double>> amps, this.fill, this.hi) {
    fn = (x) {
      var y = base;
      for (var k = 0; k < amps.length; k++) {
        y += amps[k][0] * math.sin(2 * math.pi * (k + 1) * x / p + amps[k][1]);
      }
      return y;
    };
  }
  final double p, f;
  late final _Fn fn;
  final String fill, hi;
}

final _far = _Hill(2400, .12, 722, [[26, .4], [14, 2.1], [7, 4.0]], _hillFar, _hillFarHi);
final _mid = _Hill(2100, .4, 806, [[22, 1.2], [11, .3], [6, 2.2]], _grass, '#9ADB6C');
final _near = _Hill(2000, .7, 872, [[10, .9], [6, 2.6]], '#64B83E', _grass);
final _lane = _Hill(1920, 1, 905, [[5, .5], [3, 1.9]], _grassDeep, _grassDeep);

String _smoothD(List<List<double>> pts, [String cmd = 'M']) {
  final b = StringBuffer('$cmd ${f1(pts[0][0])} ${f1(pts[0][1])}');
  for (var i = 1; i < pts.length - 1; i++) {
    b.write(' Q ${f1(pts[i][0])} ${f1(pts[i][1])} ${f1((pts[i][0] + pts[i + 1][0]) / 2)} ${f1((pts[i][1] + pts[i + 1][1]) / 2)}');
  }
  final l = pts.last;
  b.write(' L ${f1(l[0])} ${f1(l[1])}');
  return b.toString();
}

List<List<double>> _edge(_Fn fn, double p, double off) => [
      for (var x = 0.0; x <= 2 * p + .01; x += 48) [x, fn(x) + off]
    ];
String _fillD(_Fn fn, double p) => '${_smoothD(_edge(fn, p, 0))} V 1300 H 0 Z';
String _bandD(_Fn fn, double p, double off) => '${_smoothD(_edge(fn, p, 0))} ${_smoothD(_edge(fn, p, off).reversed.toList(), 'L')} Z';

// ---------------------------------------------------------------- öğe sınıfları

class _Layer {
  _Layer(this.g, this.f, this.p);
  final web.Element g;
  final double f, p;
}

/// Halka öğesi: dünya konumu wx; ekranda sx = wx - kamera*f. Soldan çıkınca sağda yeniden doğar.
class _Item {
  _Item(this.g, this.f, this.wx, this.rl, this.m, this.y, {this.onWrap});
  final web.Element g;
  final double f, rl, m;
  double wx, sx = 0, cy = 0, by = 0;
  /// '' her zaman, 'fg' ön şerit çiçekleri, 'meadow' giriş çayırı.
  String grp = '';
  double Function(_Item) y;
  void Function(_Item)? onWrap;
  bool shown = true;
}

class _Tree extends _Item {
  _Tree(super.g, super.f, super.wx, super.rl, super.m, super.y, {super.onWrap});
  web.Element? can;
  double s = 1;
  String pv = '0 0';
}

class _Tuft extends _Item {
  _Tuft(super.g, super.f, super.wx, super.rl, super.m, super.y, this.p, {super.onWrap});
  final web.Element p;
  final k = .6 + rand(0, .8);
}

class _Flower extends _Item {
  _Flower(super.g, super.f, super.wx, super.rl, super.m, super.y, this.sway, this.idle, this.mode, {super.onWrap});
  final web.Element sway, idle;
  final String mode;
  late web.Element head, eyes, smile, grin;
  String kind = 'coral', oHead = '0 0', oGrin = '0 0', oEyes = '0 0';
  double r = 30, lk = .62, h = 60, hx = 0, hy = 0, s = 1, k = 1;
  _Bee? taken;
  bool on = true;
  bool built = false;
}

class _Spark {
  _Spark(this.p, this.s, this.i);
  final web.Element p, s;
  final int i;
}

class _Leaf {
  _Leaf(this.g);
  final web.Element g;
  bool busy = false;
}

class _Bee {
  _Bee(this.g, this.flip, this.tilt, this.wA, this.wB, this.specks);
  final web.Element g, flip, tilt, wA, wB;
  final List<web.Element> specks;
  final o = bag({'bob': 3, 'tilt': 0});
  double x = -300, y = 300, ph = rand(0, 6.28);
  int side = 1, visits = 0;
  String state = 'off';
  bool active = false, loaded = false;
  _Flower? flower, last;
  Tween? call, spark, back;
}

({double x, double y}) _bez(({double x, double y}) p0, ({double x, double y}) p1, ({double x, double y}) p2, ({double x, double y}) p3, double t) {
  final u = 1 - t;
  return (
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
  );
}

// ---------------------------------------------------------------- bahçe

class Garden {
  Garden(this.svg, {int seed = 11}) : _rng = math.Random(seed) {
    _cam = _sr(0, 2400);
    _build();
    setLayers(fg: true, meadow: false);
    _applyHoppel();
    freeze();
    _frozen = false; // hemen durağan bir kare çizildi; start() ondan başlayıp canlandırır
  }

  final web.SVGElement svg;
  final math.Random _rng;
  double _sr(double a, double b) => a + _rng.nextDouble() * (b - a);

  String _mood = 'menu';
  bool _hoppelOpt = false, _hoppelSet = false;
  double? _userPan;
  bool _fgOn = true, _meadowOn = false;
  Ctx? _ctx;
  bool _running = false, _frozen = false;
  Tween? _gustCall;
  double _last = 0, _cam = 0;
  final _wind = bag({'x': 0});
  final _pan = bag({'speed': 0});
  late final JSFunction _tickFn = ((JSAny? a, JSAny? b, JSAny? c, JSAny? d) => _tick()).toJS;

  late web.Element _root, _sunPos, _sunScale, _glow, _rays, _shaftsPos, _shaftsAim, _shaftsG, _hoppelG;
  late web.Element _meadowG, _fgG, _frontG, _hb;
  late web.Element _earL, _earR, _hEyes;
  final _shafts = <web.Element>[];
  final _clouds = <({web.Element g, double v})>[];
  final _cloudX = <double>[];
  final _layers = <_Layer>[];
  final _items = <_Item>[];
  final _trees = <_Tree>[];
  final _tufts = <_Tuft>[];
  final _flowers = <_Flower>[];
  final _pollen = <web.Element>[];
  final _leaves = <_Leaf>[];
  final _swooshes = <web.Element>[];
  final _sparks = <_Spark>[];
  final _bees = <_Bee>[];
  late _Item _hoppelItem;
  int _pollenI = 0;

  _Mood get _m => _moods[_mood]!;
  int get _nBees => _m.bees.clamp(0, _bees.length);
  int get _nSpark => _m.spark;
  bool get _hoppelOn => _hoppelSet ? _hoppelOpt : _m.hoppel;
  double get _panTarget => _userPan ?? _m.pan;

  bool get running => _running;
  bool get frozen => _frozen;
  String get mood => _mood;

  web.Element _g([web.Element? parent, Map<String, Object?> a = const {}]) => svgEl('g', a, parent ?? _root);

  void run(void Function() fn) => _ctx?.run(fn);

  // ---------------------------------------------------------------- kurulum

  void _build() {
    _root = svgEl('g', {'data-garden': ''}, svg);
    final defs = svgEl('defs', {}, _root);
    web.Element grad(String id, String type, Map<String, Object?> a, List<List<Object>> stops) {
      final gr = svgEl(type, {'id': 'gd-$id', ...a}, defs);
      for (final s in stops) {
        svgEl('stop', {'offset': s[0], 'stop-color': s[1], 'stop-opacity': s.length > 2 ? s[2] : 1}, gr);
      }
      return gr;
    }

    grad('sky', 'linearGradient', {'gradientUnits': 'userSpaceOnUse', 'x1': 0, 'y1': 0, 'x2': 0, 'y2': 1080},
        [[0, _skyTop], [.55, _skyMid], [.78, _skyLow], [1, _skyLow]]);
    grad('glow', 'radialGradient', {'cx': .5, 'cy': .5, 'r': .5}, [[0, '#FFE27A', .85], [.5, '#FFE27A', .3], [1, '#FFE27A', 0]]);
    grad('veil', 'radialGradient', {'gradientUnits': 'userSpaceOnUse', 'cx': 0, 'cy': 0, 'r': 1, 'gradientTransform': 'translate(960 900) scale(940 250)'},
        [[0, _grass, .8], [.55, _grass, .5], [1, _grass, 0]]);

    // gökyüzü (geniş pencerede kenarlara taşar) ve alt zemin
    svgEl('rect', {'x': -1000, 'y': -600, 'width': _w + 2000, 'height': _h + 600, 'fill': 'url(#gd-sky)'}, _root);
    svgEl('rect', {'x': -1000, 'y': 1050, 'width': _w + 2000, 'height': 700, 'fill': _grassDeep}, _root);

    // güneş, ışık huzmeleri, bulutlar (gökyüzü kaymaz; bulutlar kendi hızıyla gezer)
    _sunPos = _g();
    _sunScale = _g(_sunPos);
    _glow = svgEl('circle', {'r': 390, 'fill': 'url(#gd-glow)'}, _sunScale);
    _rays = _g(_sunScale);
    for (var i = 0; i < 12; i++) {
      svgEl('path', {'d': 'M -17 -124 L 0 -176 L 17 -124 Z', 'fill': _sunRay, 'stroke': _sunRay, 'stroke-width': 12, 'stroke-linejoin': 'round', 'transform': 'rotate(${i * 30})', 'opacity': .9}, _rays);
    }
    svgEl('circle', {'r': 86, 'cy': 6, 'fill': _sunLip}, _sunScale);
    svgEl('circle', {'r': 86, 'fill': _sun}, _sunScale);
    for (final sx in [-44, 44]) {
      svgEl('ellipse', {'cx': sx, 'cy': 14, 'rx': 12, 'ry': 7.5, 'fill': _coral, 'opacity': .5}, _sunScale);
    }
    for (final sx in [-26, 26]) {
      svgEl('circle', {'cx': sx, 'cy': -6, 'r': 6, 'fill': _ink}, _sunScale);
    }
    svgEl('path', {'d': 'M -13 14 Q 0 30 13 14', 'fill': 'none', 'stroke': _ink, 'stroke-width': 4.6, 'stroke-linecap': 'round'}, _sunScale);

    // Huzmeler düz aşağıya (90°) doğru bir yelpaze olarak çizilir; _shaftsAim bu yelpazeyi
    // güneşin o anki yerinden ekranın ortasına (çimen hizasına) çevirir (bkz. _shaftAim).
    _shaftsPos = _g();
    _shaftsAim = _g(_shaftsPos);
    _shaftsG = _g(_shaftsAim);
    for (var i = 0; i < _shaftFan.length; i++) {
      final s = _shaftFan[i];
      final a = (90 + s[0]) * math.pi / 180, wd = s[1] * math.pi / 180, len = s[2];
      final p1 = [math.cos(a - wd) * len, math.sin(a - wd) * len], p2 = [math.cos(a + wd) * len, math.sin(a + wd) * len];
      final gr = svgEl('linearGradient', {'id': 'gd-sh$i', 'gradientUnits': 'userSpaceOnUse', 'x1': 0, 'y1': 0, 'x2': math.cos(a) * len, 'y2': math.sin(a) * len}, defs);
      svgEl('stop', {'offset': 0, 'stop-color': '#FFF6C2', 'stop-opacity': s[3]}, gr);
      svgEl('stop', {'offset': 1, 'stop-color': '#FFF6C2', 'stop-opacity': 0}, gr);
      _shafts.add(svgEl('path', {'d': 'M 0 0 L ${f1(p1[0])} ${f1(p1[1])} L ${f1(p2[0])} ${f1(p2[1])} Z', 'fill': 'url(#gd-sh$i)'}, _shaftsG));
    }

    final cloudsG = _g();
    for (final c in const [[120.0, 1.15, -80.0], [230.0, .8, 600.0], [70.0, .9, 1150.0], [300.0, .62, 1680.0]]) {
      final g = _g(cloudsG), inner = _g(g), k = c[1];
      inner.innerHTML = ('<g transform="translate(0 ${c[0]}) scale($k)"><g fill="#DDF0FA" transform="translate(0 5)"><circle cx="52" cy="58" r="30"/><circle cx="98" cy="44" r="42"/><circle cx="148" cy="58" r="30"/><rect x="52" y="56" width="96" height="34" rx="12"/></g>'
              '<g fill="#fff"><circle cx="52" cy="58" r="30"/><circle cx="98" cy="44" r="42"/><circle cx="148" cy="58" r="30"/><rect x="52" y="56" width="96" height="30" rx="12"/></g></g>')
          .toJS;
      _clouds.add((g: g, v: rand(5, 8)));
      _cloudX.add(c[2]);
    }

    // uzak tepe ve uzaktaki Hoppel
    _hillLayer(_far);
    _hoppelG = _g();
    final hopRoot = _g(_hoppelG);
    final hopSc = _g(null, {'transform': 'translate(${f1(-100 * hoppelScale)} ${f1(-246 * hoppelScale)}) scale($hoppelScale)'});
    hopRoot.appendChild(hopSc);
    _hb = _g(hopSc);
    _hb.innerHTML = hoppelIdleSvg.toJS;
    _earL = _hb.querySelector('[data-ear="l"]')!;
    _earR = _hb.querySelector('[data-ear="r"]')!;
    _hEyes = _hb.querySelector('[data-eyes]')!;
    _hoppelItem = _ring(_Item(hopRoot, _far.f, _cam * _far.f + 1420, 1900, 140, (it) => _far.fn(it.wx) + 5));

    // orta tepe ve ağaçlar
    _hillLayer(_mid);
    final treesG = _g();
    for (var i = 0; i < 3; i++) {
      final t = _Tree(_g(treesG), _mid.f, _cam * _mid.f + 240 + i * 970 + _sr(-110, 110), 2900, 280, (it) => _mid.fn(it.wx) + 8, onWrap: (it) => _buildTree(it as _Tree));
      _buildTree(t);
      _trees.add(t);
      _ring(t);
    }

    // yakın tepe: çimen tutamları (çiçek yok: burası tavşan şeridi)
    _hillLayer(_near);
    _makeTufts(_g(), 12, _near.f, 2300, (it) => _near.fn(it.wx) + 4, _grassLip, 24, 40);

    _meadowG = _g();
    _fgG = _g();

    // yumuşak yeşil perde: orta ve alt bandı sakin tutar, şerit (temiz çimen) her çiçeğin önünde durur
    svgEl('rect', {'x': 0, 'y': 690, 'width': _w, 'height': 390, 'fill': 'url(#gd-veil)'}, _root);
    final laneG = _g();
    {
      final g = _g(laneG);
      svgEl('path', {'d': _fillD(_lane.fn, _lane.p), 'fill': _grassDeep}, g);
      svgEl('path', {'d': _bandD(_lane.fn, _lane.p, 104), 'fill': _laneLip}, g);
      svgEl('path', {'d': _bandD(_lane.fn, _lane.p, 96), 'fill': _laneFill}, g);
      svgEl('path', {'d': _bandD(_lane.fn, _lane.p, 12), 'fill': _laneHi, 'opacity': .85}, g);
      for (var i = 0; i < 24; i++) {
        final x = _sr(0, 2 * _lane.p);
        svgEl('ellipse', {'cx': f1(x), 'cy': f1(_lane.fn(x) + _sr(34, 84)), 'rx': f1(_sr(8, 15)), 'ry': 3, 'fill': _laneSpeck, 'opacity': .45}, g);
      }
      _layers.add(_Layer(g, _lane.f, _lane.p));
    }
    _root.appendChild(_meadowG);
    _root.appendChild(_fgG);

    // giriş çayırı (yalnızca intro'da görünür): çiçekler, taşlar, mantarlar
    const mead = [790.0, 955.0];
    _spawnFlowers(_meadowG, 7, 'meadow', 1, 2700, -60, 390, mead);
    _makeTufts(_meadowG, 14, 1, 2700, (it) => it.by, _grassLip, 18, 34, band: [mead[0] + 30, mead[1] + 6], grp: 'meadow');
    for (var i = 0; i < 3; i++) {
      final g = _g(_meadowG);
      svgEl('ellipse', {'cx': 0, 'cy': -4, 'rx': 30, 'ry': 19, 'fill': '#B5AD98'}, g);
      svgEl('ellipse', {'cx': 0, 'cy': -10, 'rx': 30, 'ry': 19, 'fill': '#D9D2C0'}, g);
      svgEl('ellipse', {'cx': -9, 'cy': -17, 'rx': 11, 'ry': 5, 'fill': '#F2EEE2', 'opacity': .8}, g);
      final it = _Item(g, 1, _cam + 200 + i * 900 + _sr(-80, 80), 2700, 80, (it) => it.by, onWrap: (it) => it.by = rand(mead[0] + 60, mead[1]));
      it.by = rand(mead[0] + 60, mead[1]);
      it.grp = 'meadow';
      _ring(it);
    }
    for (var i = 0; i < 3; i++) {
      final g = _g(_meadowG), cap = i.isOdd ? _coral : _orange;
      svgEl('rect', {'x': -8, 'y': -28, 'width': 16, 'height': 30, 'rx': 7, 'fill': '#E8D3A0'}, g);
      svgEl('rect', {'x': -8, 'y': -28, 'width': 16, 'height': 30, 'rx': 7, 'fill': _cream, 'transform': 'translate(-1.5 -1)'}, g);
      svgEl('path', {'d': 'M -30 -26 Q 0 -72 30 -26 Q 0 -16 -30 -26 Z', 'fill': i.isOdd ? '#D9483B' : '#DD7A00', 'transform': 'translate(0 4)'}, g);
      svgEl('path', {'d': 'M -30 -26 Q 0 -72 30 -26 Q 0 -16 -30 -26 Z', 'fill': cap}, g);
      for (final q in const [[-11, -42, 4.6], [9, -48, 4.0], [14, -34, 3.2]]) {
        svgEl('circle', {'cx': q[0], 'cy': q[1], 'r': q[2], 'fill': '#fff'}, g);
      }
      final it = _Item(g, 1, _cam + 560 + i * 880 + _sr(-80, 80), 2640, 80, (it) => it.by, onWrap: (it) => it.by = rand(mead[0] + 70, mead[1]));
      it.by = rand(mead[0] + 70, mead[1]);
      it.grp = 'meadow';
      _ring(it);
    }
    _spawnFlowers(_fgG, 6, 'fg', 1.25, 2700, -80, 450, null);
    _makeTufts(_g(), 12, 1.4, 2300, (_) => 1078, _grass, 16, 26);

    // ön havuzlar: yapraklar, polen, arılar, kıvılcımlar, esinti çizgileri
    _frontG = _g();
    final leavesG = _g(_frontG), pollenG = _g(_frontG), beeG = _g(_frontG), sparkG = _g(_frontG), swooshG = _g(_frontG);
    for (var i = 0; i < 16; i++) {
      _pollen.add(svgEl('circle', {'r': 3.6, 'fill': '#FFD54A', 'opacity': 0}, pollenG));
    }
    for (var i = 0; i < 8; i++) {
      final g = svgEl('g', {'opacity': 0}, leavesG);
      final col = [_grass, _canopy, _canopyHi, _orange, _sun][i % 5];
      svgEl('path', {'d': 'M0 0 C 7 -10 22 -10 29 0 C 22 10 7 10 0 0 Z', 'fill': col}, g);
      svgEl('path', {'d': 'M3 0 L 24 0', 'stroke': 'rgb(0 0 0 / .22)', 'stroke-width': 1.6, 'stroke-linecap': 'round'}, g);
      _leaves.add(_Leaf(g));
    }
    for (var i = 0; i < 3; i++) {
      _swooshes.add(svgEl('path', {'d': 'M0 0 C 70 -16 140 16 210 0 S 340 -14 400 0 M 90 24 C 150 12 200 34 260 22', 'fill': 'none', 'stroke': '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', 'opacity': 0}, swooshG));
    }
    for (var i = 0; i < 16; i++) {
      final p = _g(sparkG);
      final s = svgEl('path', {'d': 'M0 -11 Q1.4 -1.4 11 0 Q1.4 1.4 0 11 Q-1.4 1.4 -11 0 Q-1.4 -1.4 0 -11 Z', 'fill': i % 3 == 0 ? '#fff' : _sun, 'opacity': 0}, p);
      _sparks.add(_Spark(p, s, i));
    }
    for (var i = 0; i < 5; i++) {
      _bees.add(_makeBee(beeG));
    }
    layout();
  }

  _Bee _makeBee(web.Element parent) {
    final g = svgEl('g', {'opacity': 1}, parent), flip = _g(g), tilt = _g(flip);
    final wA = _g(tilt), wB = _g(tilt);
    svgEl('ellipse', {'cx': -9, 'cy': -23, 'rx': 7.5, 'ry': 12, 'transform': 'rotate(-22 -9 -23)', 'fill': '#fff', 'fill-opacity': .88, 'stroke': '#CDEBF8', 'stroke-width': 1.5}, wA);
    svgEl('ellipse', {'cx': 3, 'cy': -24, 'rx': 7, 'ry': 11, 'transform': 'rotate(16 3 -24)', 'fill': '#fff', 'fill-opacity': .88, 'stroke': '#CDEBF8', 'stroke-width': 1.5}, wB);
    svgEl('ellipse', {'cx': 0, 'cy': 3, 'rx': 20, 'ry': 16, 'fill': '#DB9A00'}, tilt);
    svgEl('ellipse', {'cx': 0, 'cy': 0, 'rx': 20, 'ry': 16, 'fill': _sun}, tilt);
    svgEl('path', {'d': 'M -10 -14.4 Q -12.5 0 -10 14.4', 'fill': 'none', 'stroke': _ink, 'stroke-width': 5.2}, tilt);
    svgEl('path', {'d': 'M -1 -15.6 Q -3.2 0 -1 15.6', 'fill': 'none', 'stroke': _ink, 'stroke-width': 5.2}, tilt);
    svgEl('path', {'d': 'M -19 -3 L -28 0 L -19 3 Z', 'fill': _ink, 'stroke': _ink, 'stroke-width': 2, 'stroke-linejoin': 'round'}, tilt);
    svgEl('path', {'d': 'M 12 -14 Q 14 -22 21 -24', 'fill': 'none', 'stroke': _ink, 'stroke-width': 2, 'stroke-linecap': 'round'}, tilt);
    svgEl('circle', {'cx': 21.5, 'cy': -24, 'r': 2.4, 'fill': _ink}, tilt);
    svgEl('ellipse', {'cx': 6, 'cy': 5, 'rx': 3.6, 'ry': 2.4, 'fill': _pink, 'opacity': .85}, tilt);
    svgEl('ellipse', {'cx': 18.5, 'cy': 5, 'rx': 3, 'ry': 2.2, 'fill': _pink, 'opacity': .85}, tilt);
    svgEl('circle', {'cx': 8, 'cy': -2.5, 'r': 2.2, 'fill': _ink}, tilt);
    svgEl('circle', {'cx': 16, 'cy': -2.5, 'r': 2.2, 'fill': _ink}, tilt);
    svgEl('path', {'d': 'M 9.6 3 Q 12 6.4 14.4 3', 'fill': 'none', 'stroke': _ink, 'stroke-width': 1.6, 'stroke-linecap': 'round'}, tilt);
    final specks = [for (final q in const [[-8, 18, 3.4], [2, 19, 3.1], [-15, 14, 2.8]]) svgEl('circle', {'cx': q[0], 'cy': q[1], 'r': q[2], 'fill': _orange, 'opacity': 0}, tilt)];
    return _Bee(g, flip, tilt, wA, wB, specks);
  }

  web.Element _hillLayer(_Hill hl) {
    final g = _g(), d = _fillD(hl.fn, hl.p);
    svgEl('path', {'d': d, 'fill': hl.hi, 'transform': 'translate(0 -9)'}, g);
    svgEl('path', {'d': d, 'fill': hl.fill}, g);
    _layers.add(_Layer(g, hl.f, hl.p));
    return g;
  }

  T _ring<T extends _Item>(T it) {
    _items.add(it);
    return it;
  }

  void _buildTree(_Tree t) {
    if (t.can != null) G.kill(t.can!);
    t.g.innerHTML = ''.toJS;
    final sk = rand(0, 1) < .16 ? _treeSkins[3] : _treeSkins[_rng.nextInt(3)];
    final sh = _treeShapes[_rng.nextInt(_treeShapes.length)];
    final s = rand(.7, .96);
    t.s = s;
    t.pv = '0 ${f1(-170 * s)}';
    svgEl('rect', {'x': -15 * s, 'y': -190 * s, 'width': 30 * s, 'height': 200 * s, 'rx': 15 * s, 'fill': _bark}, t.g);
    svgEl('rect', {'x': 2 * s, 'y': -170 * s, 'width': 13 * s, 'height': 180 * s, 'rx': 6.5 * s, 'fill': _barkLip, 'opacity': .7}, t.g);
    final can = _g(t.g), cy = -262 * s;
    for (final b in sh) {
      svgEl('circle', {'cx': b[0] * s, 'cy': cy + b[1] * s + 10, 'r': b[2] * s, 'fill': sk[2]}, can);
    }
    for (final b in sh) {
      svgEl('circle', {'cx': b[0] * s, 'cy': cy + b[1] * s, 'r': b[2] * s, 'fill': sk[0]}, can);
    }
    for (final b in const [[-44, -40, 26], [34, 8, 20], [-70, 40, 16], [60, -44, 14]]) {
      svgEl('circle', {'cx': b[0] * s, 'cy': cy + b[1] * s, 'r': b[2] * s, 'fill': sk[1], 'opacity': .8}, can);
    }
    t.can = can;
  }

  String _tuftPath(double h) =>
      'M -8 0 Q -9 ${-h * .5} -14 ${-h} Q -2 ${-h * .55} 1 0 Z M -5 0 Q -3 ${-h * .7} 0 ${-h * 1.28} Q 3 ${-h * .7} 6 0 Z M -1 0 Q 2 ${-h * .55} 15 ${-h * .95} Q 9 ${-h * .4} 9 0 Z';

  void _makeTufts(web.Element parent, int n, double f, double rl, double Function(_Item) yFn, String fill, double h0, double h1, {List<double>? band, String grp = ''}) {
    for (var i = 0; i < n; i++) {
      final g = _g(parent), p = svgEl('path', {'d': _tuftPath(rand(h0, h1)), 'fill': fill}, g);
      final tf = _Tuft(g, f, _cam * f + i * rl / n + _sr(-30, 30) - 40, rl, 70, yFn, p, onWrap: (it) {
        (it as _Tuft).p.setAttribute('d', _tuftPath(rand(h0, h1)));
        if (band != null) it.by = rand(band[0], band[1]);
      });
      if (band != null) tf.by = _sr(band[0], band[1]);
      tf.grp = grp;
      _tufts.add(tf);
      _ring(tf);
    }
  }

  void _spawnFlowers(web.Element parent, int n, String mode, double f, double rl, double x0, double step, List<double>? band) {
    for (var i = 0; i < n; i++) {
      final rt = _g(parent), g = _g(rt), idle = _g(g);
      final fl = _Flower(rt, f, _cam * f + x0 + i * step + _sr(-60, 60), rl, 160, (it) => it.by, g, idle, mode, onWrap: (it) => _buildFlower(it as _Flower, band));
      fl.by = 900;
      fl.grp = mode;
      _buildFlower(fl, band);
      _flowers.add(fl);
      _ring(fl);
    }
  }

  /// Çiçekler: yüzlü, göz kırpar, arı gelince gülümser. Şeride girmez (bkz. dosya başı).
  void _buildFlower(_Flower f, List<double>? mead) {
    if (f.built) G.kill([f.head, f.grin, f.smile, f.eyes]);
    f.idle.innerHTML = ''.toJS;
    f.kind = _flowerKinds[_rng.nextInt(_flowerKinds.length)];
    final pc = _petals[f.kind]![0], pl = _petals[f.kind]![1];
    if (f.mode == 'fg') {
      f.r = rand(28, 40);
      f.lk = .62;
      final ch = math.max(rand(1022, 1062), 1000 + .62 * f.r);
      f.by = ch + rand(47, 60);
      f.h = f.by - ch;
    } else {
      f.lk = .98;
      f.r = rand(24, 32);
      f.h = rand(70, 112);
      var lo = mead![0] + f.h + 1.06 * f.r;
      if (lo > mead[1] - 4) {
        f.h = math.max(40, mead[1] - 4 - mead[0] - 1.06 * f.r);
        lo = mead[0] + f.h + 1.06 * f.r;
      }
      f.by = rand(lo, mead[1]);
    }
    final r = f.r, s = r * .55 / 27, lean = rand(-16, 16), hx = rand(-5, 5), hy = -f.h;
    f.s = s;
    f.hx = hx;
    f.hy = hy;
    svgEl('path', {'d': 'M 0 6 Q ${f1(lean)} ${f1(-f.h * .5)} ${f1(hx)} ${f1(hy + r * .4)}', 'fill': 'none', 'stroke': _grassDeepLip, 'stroke-width': 8, 'stroke-linecap': 'round'}, f.idle);
    double qx(double t) => 2 * (1 - t) * t * lean + t * t * hx;
    double qy(double t) => (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * (-f.h * .5) + t * t * (hy + r * .4);
    void lf(double t, int side) => svgEl('path', {
          'd': 'M ${f1(qx(t))} ${f1(qy(t))} q ${side * 30} -22 ${side * 46} -5 q ${-side * 16} 19 ${-side * 46} 5 Z',
          'fill': _grass,
          'stroke': _grassDeepLip,
          'stroke-width': 2.4,
          'stroke-linejoin': 'round'
        }, f.idle);
    if (f.mode == 'fg') {
      lf(.78, 1);
      lf(.6, -1);
    } else {
      lf(.3, 1);
      lf(.52, -1);
    }
    final head = _g(f.idle);
    final np = r >= 29 ? 7 : 6, orb = r * .6, pr = r * .46;
    final pet = [
      for (var i = 0; i < np; i++) [hx + math.cos((i / np) * math.pi * 2 - math.pi / 2) * orb, hy + math.sin((i / np) * math.pi * 2 - math.pi / 2) * orb]
    ];
    for (final p in pet) {
      svgEl('circle', {'cx': f1(p[0]), 'cy': f1(p[1] + r * .09), 'r': f1(pr), 'fill': pl}, head);
    }
    for (final p in pet) {
      svgEl('circle', {'cx': f1(p[0]), 'cy': f1(p[1]), 'r': f1(pr), 'fill': pc}, head);
    }
    final dc = f.kind == 'sun' ? _orange : _butter, dl = f.kind == 'sun' ? '#DD7A00' : _butterLip;
    svgEl('circle', {'cx': hx, 'cy': hy + r * .05, 'r': r * .55, 'fill': dl}, head);
    svgEl('circle', {'cx': hx, 'cy': hy, 'r': r * .55, 'fill': dc}, head);
    for (final sd in [-1, 1]) {
      svgEl('ellipse', {'cx': f1(hx + sd * 17 * s), 'cy': f1(hy + 6.5 * s), 'rx': f1(5.6 * s), 'ry': f1(3.4 * s), 'fill': _pink, 'opacity': .8}, head);
    }
    final eyes = _g(head);
    for (final sd in [-1, 1]) {
      svgEl('ellipse', {'cx': f1(hx + sd * 9.5 * s), 'cy': f1(hy - 2 * s), 'rx': f1(3.4 * s), 'ry': f1(3.9 * s), 'fill': _ink}, eyes);
    }
    final smile = svgEl('path', {
      'd': 'M ${f1(hx - 5.5 * s)} ${f1(hy + 5 * s)} Q ${f1(hx)} ${f1(hy + 11 * s)} ${f1(hx + 5.5 * s)} ${f1(hy + 5 * s)}',
      'fill': 'none',
      'stroke': _ink,
      'stroke-width': f1(2.4 * s + .6),
      'stroke-linecap': 'round'
    }, head);
    final grin = svgEl('g', {'opacity': 0}, head);
    svgEl('path', {
      'd': 'M ${f1(hx - 7 * s)} ${f1(hy + 4 * s)} Q ${f1(hx)} ${f1(hy + 17 * s)} ${f1(hx + 7 * s)} ${f1(hy + 4 * s)} Z',
      'fill': '#C9455F',
      'stroke': _ink,
      'stroke-width': f1(1.8 * s + .4),
      'stroke-linejoin': 'round'
    }, grin);
    svgEl('ellipse', {'cx': f1(hx), 'cy': f1(hy + 11 * s), 'rx': f1(3.4 * s), 'ry': f1(2 * s), 'fill': '#FF8FA6'}, grin);
    f.head = head;
    f.eyes = eyes;
    f.smile = smile;
    f.grin = grin;
    f.oHead = '${f1(hx)} ${f1(hy)}';
    f.oGrin = '${f1(hx)} ${f1(hy + 8 * s)}';
    f.oEyes = '${f1(hx)} ${f1(hy - 2 * s)}';
    f.taken = null;
    f.k = .5 + f.h / 150;
    f.built = true;
  }

  // ---------------------------------------------------------------- kamera

  void layout() {
    for (final l in _layers) {
      l.g.setAttribute('transform', 'translate(${f1(-_mod(_cam * l.f, l.p))} 0)');
    }
    for (final it in _items) {
      var sx = it.wx - _cam * it.f;
      var n = 0;
      while (sx < -it.m && n++ < 8) {
        it.wx += it.rl + rand(-30, 30);
        it.onWrap?.call(it);
        sx = it.wx - _cam * it.f;
      }
      it.sx = sx;
      it.cy = it.y(it);
      if (it.shown) it.g.setAttribute('transform', 'translate(${f1(sx)} ${f1(it.cy)})');
    }
    for (var i = 0; i < _clouds.length; i++) {
      _clouds[i].g.setAttribute('transform', 'translate(${f1(_cloudX[i])} 0)');
    }
  }

  ({double x, double y}) _landing(_Flower f, int side) => (x: f.sx + f.hx + side * f.r * .5, y: f.by + f.hy - f.r * f.lk);

  void _tick() {
    final t = G.ticker.time, dt = clampd(t - _last, 0, .1);
    _last = t;
    final speed = _pan.num_('speed');
    _cam += speed * dt;
    for (var i = 0; i < _clouds.length; i++) {
      _cloudX[i] += (_clouds[i].v - speed * .1) * dt;
      if (_cloudX[i] > _w + 40) _cloudX[i] = -440;
    }
    layout();
    final wind = _wind.num_('x');
    for (final b in _bees) {
      if (!b.active) continue;
      final fl = b.flower;
      if (fl != null) {
        if (fl.sx < 110) {
          run(() => _leaveFlower(b));
        } else {
          final p = _landing(fl, b.side);
          b.x = p.x + math.sin(t * 9 + b.ph) * 1.6;
          b.y = p.y;
        }
      }
      final wx = wind * (b.flower != null ? .12 : 1);
      b.g.setAttribute('transform', 'translate(${f1(b.x + wx)} ${f1(b.y + math.sin(t * 2.6 + b.ph) * b.o.num_('bob'))}) scale(1.3)');
      b.tilt.setAttribute('transform', 'rotate(${f1(b.o.num_('tilt'))})');
    }
  }

  // ---------------------------------------------------------------- Hoppel (uzak tepede)

  void _applyHoppel() => _hoppelG.setAttribute('display', _hoppelOn ? 'inline' : 'none');

  void _nibble() => run(() {
        G.timeline({'onComplete': () => G.delayed(rand(1.4, 2.8), () => run(_nibble))})
            .to(_hb, {'scaleY': .95, 'scaleX': 1.025, 'duration': .09, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': 7, 'svgOrigin': '100 246'});
      });

  void _twitch() => run(() {
        final left = rand(0, 1) < .5, ear = left ? _earL : _earR;
        G.timeline({'onComplete': () => G.delayed(rand(1.2, 3.5), () => run(_twitch))})
            .to(ear, {'rotation': left ? -10 : 10, 'duration': .07, 'yoyo': true, 'repeat': 3, 'ease': 'sine.inOut', 'svgOrigin': ear.getAttribute('data-pv')});
      });

  void _hoppelBlink() => run(() {
        G.timeline({'onComplete': () => G.delayed(rand(2.5, 5.5), () => run(_hoppelBlink))})
          ..to(_hEyes, {'scaleY': .1, 'duration': .07, 'ease': 'power1.in', 'svgOrigin': '100 119'})
          ..to(_hEyes, {'scaleY': 1, 'duration': .1, 'ease': 'power1.out'});
      });

  // ---------------------------------------------------------------- çiçekler

  void _blink(_Flower f) => G.timeline()
    ..to(f.eyes, {'scaleY': .1, 'duration': .07, 'ease': 'power1.in', 'svgOrigin': f.oEyes})
    ..to(f.eyes, {'scaleY': 1, 'duration': .1, 'ease': 'power1.out'});

  void _schedBlink(_Flower f) => G.delayed(rand(2, 6), () => run(() {
        _blink(f);
        _schedBlink(f);
      }));

  void _react(_Flower f, bool on, int side, [bool instant = false]) {
    Tween t(Object target, Map<String, Object?> v) => instant ? G.set(target, v) : G.to(target, v);
    t(f.head, {'rotation': on ? side * 9 : 0, 'duration': on ? .5 : .6, 'ease': on ? 'back.out(2.2)' : 'sine.inOut', 'svgOrigin': f.oHead});
    t(f.grin, {'opacity': on ? 1 : 0, 'scale': on ? 1 : .6, 'duration': .25, 'ease': 'back.out(2)', 'svgOrigin': f.oGrin});
    t(f.smile, {'opacity': on ? 0 : 1, 'duration': .2});
  }

  // ---------------------------------------------------------------- arılar

  void _pollenBurst(double x, double y, int n) {
    for (var i = 0; i < n; i++) {
      final d = _pollen[_pollenI++ % _pollen.length];
      G.kill(d);
      G.set(d, {'x': x, 'y': y, 'opacity': 1, 'scale': 1});
      G.to(d, {'x': x + rand(-34, 34), 'y': y + rand(-44, -8), 'opacity': 0, 'scale': .35, 'duration': rand(.7, 1.1), 'ease': 'power2.out'});
    }
  }

  static const _hiveX = -280.0;
  int get _takenCount => _flowers.where((f) => f.taken != null).length;
  int get _present => _bees.where((b) => b.state != 'off').length;
  bool _enabled(_Bee b) => _bees.indexOf(b) < _nBees;

  _Flower? _freeFlower(_Bee b) {
    if (_takenCount >= _maxLanded) return null;
    final free = _flowers.where((f) => f.on && f.taken == null && f != b.last && f.sx > 200 && f.sx < _w - 200).toList();
    return free.isEmpty ? null : free[_rng.nextInt(free.length)];
  }

  /// Bir arı üç durumdan birindedir: uçuyor, çiçekte, ekran dışında (kovanda). Uçuş tek, yumuşak bir kübik eğridir
  /// (sine.inOut): kalkış ve konuş yumuşak, köşe ya da hız sıçraması yok. En fazla 2 arı kondurur; bir çiçeğe iki arı konmaz.
  void _flyPath(_Bee b, ({double x, double y}) Function() tf, void Function() done, {bool land = false, double? speed}) {
    final s0 = (x: b.x, y: b.y), t0 = tf();
    final dx = t0.x - s0.x, dist = math.sqrt(dx * dx + (t0.y - s0.y) * (t0.y - s0.y));
    final amp = clampd(dist * .2, 36, 120) * rand(.7, 1.05), up = rand(0, 1) < .75 ? -1 : 1;
    final a1 = land ? up * amp * .8 : up * amp, a2 = land ? -amp * .7 : (rand(0, 1) < .4 ? -up * amp * .75 : up * amp * .6);
    final k1 = rand(.28, .38), k2 = rand(.62, .72);
    final dur = clampd(dist / (speed ?? rand(110, 170)), 1.8, 10), dir = dx >= 0 ? 1 : -1;
    G.to(b.flip, {'scaleX': dir, 'duration': .4, 'ease': 'sine.inOut'});
    final oo = bag({'t': 0});
    G.to(oo, {
      't': 1,
      'duration': dur,
      'ease': 'sine.inOut',
      'onUpdate': () {
        final p3 = tf(), ddx = p3.x - s0.x, ddy = p3.y - s0.y;
        final p1 = (x: s0.x + ddx * k1, y: s0.y + ddy * k1 + a1), p2 = (x: s0.x + ddx * k2, y: s0.y + ddy * k2 + a2);
        final t = oo.num_('t');
        final a = _bez(s0, p1, p2, p3, t), q = _bez(s0, p1, p2, p3, math.min(1, t + .02));
        b.x = a.x;
        b.y = a.y;
        final want = clampd(math.atan2(q.y - a.y, (q.x - a.x).abs() + .001) * 57.3 * .4, -16, 16);
        b.o.setNum('tilt', b.o.num_('tilt') + (want - b.o.num_('tilt')) * .1);
      },
      'onComplete': () => run(done),
    });
  }

  void _hide(_Bee b) {
    b.state = 'off';
    b.active = false;
    b.flower = null;
    b.g.setAttribute('display', 'none');
  }

  void _toHive(_Bee b) {
    for (final sp in b.specks) {
      G.to(sp, {'opacity': 1, 'duration': .3});
    }
    final y = rand(60, 280);
    _flyPath(b, () => (x: _hiveX, y: y), () {
      _hide(b);
      for (final sp in b.specks) {
        G.set(sp, {'opacity': 0});
      }
      b.loaded = false;
      b.visits = 0;
      b.back = G.delayed(rand(5, 14), () => run(() => _comeBack(b)));
    }, speed: rand(150, 210));
  }

  void _comeBack(_Bee b) {
    if (!_enabled(b) && _present >= 1) {
      b.back = G.delayed(3, () => run(() => _comeBack(b)));
      return;
    }
    b.state = 'fly';
    b.active = true;
    b.g.setAttribute('display', 'inline');
    b.x = _hiveX;
    b.y = rand(60, 280);
    b.o.setNum('tilt', 0);
    b.o.setNum('bob', 3);
    b.flower = null;
    b.last = null;
    G.set(b.flip, {'scaleX': 1, 'svgOrigin': '0 0'});
    _decide(b, true);
  }

  void _leaveFlower(_Bee b) {
    final f = b.flower;
    if (f == null) return;
    b.call?.kill();
    b.call = null;
    b.spark?.kill();
    b.spark = null;
    G.kill(b.o);
    _react(f, false, b.side);
    f.taken = null;
    b.flower = null;
    b.last = f;
    b.state = 'fly';
    b.o.setNum('bob', 3);
    _decide(b);
  }

  void _decide(_Bee b, [bool fresh = false]) {
    if (!b.active || b.state == 'off') return;
    if (!_enabled(b) && _present > 1) return _toHive(b);
    final r = rand(0, 1);
    if (!fresh && b.loaded && b.visits > 0 && _present > 1 && r < .3) return _toHive(b);
    final f = r < .8 ? _freeFlower(b) : null;
    if (f != null) return _toFlower(b, f);
    _wander(b);
  }

  void _toFlower(_Bee b, _Flower f) {
    f.taken = b;
    final side = rand(0, 1) < .5 ? -1 : 1;
    b.side = side;
    _flyPath(b, () => _landing(f, side), () {
      b.flower = f;
      b.state = 'landed';
      b.visits++;
      b.loaded = true;
      G.kill(b.o);
      G.set(b.o, {'bob': 1.4});
      G.fromTo(b.o, {'tilt': -3.5}, {'tilt': 3.5, 'duration': rand(.3, .45), 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
      _react(f, true, side);
      final p = _landing(f, side);
      _pollenBurst(p.x, p.y + 6, 3);
      for (var i = 0; i < b.specks.length; i++) {
        G.to(b.specks[i], {'opacity': 1, 'duration': .25, 'delay': .2 + i * .2});
      }
      void puff() {
        b.spark = G.delayed(rand(1, 2), () => run(() {
              final fl = b.flower;
              if (fl != null) {
                final q = _landing(fl, b.side);
                _pollenBurst(q.x, q.y + 6, 1 + _rng.nextInt(2));
                puff();
              }
            }));
      }

      puff();
      b.call = G.delayed(rand(4, 9), () => run(() => _leaveFlower(b)));
    }, land: true, speed: rand(120, 180));
  }

  void _wander(_Bee b) {
    final dir = b.x > _w * .6 ? -1 : (b.x < _w * .4 ? 1 : (rand(0, 1) < .5 ? -1 : 1));
    final x = clampd(b.x + dir * rand(450, 1000), 140, _w - 140), y = rand(120, 560);
    _flyPath(b, () => (x: x, y: y), () => _decide(b));
  }

  void _startBee(_Bee b, double delay) {
    b.state = 'fly';
    b.active = true;
    b.g.setAttribute('display', 'inline');
    b.flower = null;
    b.o.setNum('bob', 3);
    b.o.setNum('tilt', 0);
    b.last = null;
    b.loaded = false;
    b.visits = 0;
    b.x = rand(150, _w - 150);
    b.y = rand(130, 520);
    for (final sp in b.specks) {
      G.set(sp, {'opacity': 0});
    }
    G.set(b.flip, {'scaleX': rand(0, 1) < .5 ? 1 : -1, 'svgOrigin': '0 0'});
    G.delayed(delay, () => run(() => _decide(b, true)));
  }

  void _syncBees(bool initial) {
    final n = _nBees;
    if (initial) {
      final start = math.min(n, 2 + _rng.nextInt(2));
      for (var i = 0; i < _bees.length; i++) {
        final b = _bees[i];
        G.kill([b.wA, b.wB]);
        G.to(b.wA, {'scaleY': .3, 'duration': .05, 'ease': 'none', 'yoyo': true, 'repeat': -1, 'svgOrigin': '-4 -13'});
        G.to(b.wB, {'scaleY': .3, 'duration': .06, 'ease': 'none', 'yoyo': true, 'repeat': -1, 'svgOrigin': '1 -13', 'delay': .02});
        _hide(b);
        if (i < start) {
          _startBee(b, rand(0, .3));
        } else if (i < n) {
          b.back = G.delayed(rand(3, 11), () => run(() => _comeBack(b)));
        }
      }
    } else if (_present == 0 && n > 0) {
      _comeBack(_bees[0]);
    }
  }

  // ---------------------------------------------------------------- kıvılcım, esinti

  ({double x, double y}) _sparkSpot() {
    for (var k = 0; k < 12; k++) {
      final x = rand(40, _w - 40), y = rand(40, 640);
      if (x > 380 && x < 1540 && y > 380) continue;
      return (x: x, y: y);
    }
    return (x: 120, y: 200);
  }

  void _twinkle(_Spark sp) => run(() {
        if (sp.i >= _nSpark) {
          G.delayed(2, () => _twinkle(sp));
          return;
        }
        final z = _sparkSpot();
        sp.p.setAttribute('transform', 'translate(${f1(z.x)} ${f1(z.y)})');
        G.timeline({'delay': rand(0, 2.5), 'onComplete': () => _twinkle(sp)})
          ..fromTo(sp.s, {'scale': 0, 'opacity': 0, 'rotation': -25},
              {'scale': rand(.7, 1.5), 'opacity': 1, 'rotation': 0, 'duration': .45, 'ease': 'back.out(2.4)', 'svgOrigin': '0 0'})
          ..to(sp.s, {'scale': 0, 'opacity': 0, 'rotation': 25, 'duration': .55, 'ease': 'power2.in', 'svgOrigin': '0 0'}, '+=${rand(.3, 1.2)}');
      });

  /// Esinti: çimenler, çiçekler ve ağaç tepeleri dalgalanır, arılar sürüklenir, 3-6 yaprak uçar, soluk bir çizgi geçer.
  void gust() {
    if (_ctx == null) return;
    run(() {
      final dir = rand(0, 1) < .8 ? 1 : -1;
      final a = rand(6, 11) * dir;
      final tp = _tufts.where((t) => t.shown).toList()..sort((x, y) => dir > 0 ? x.sx.compareTo(y.sx) : y.sx.compareTo(x.sx));
      for (var i = 0; i < tp.length; i++) {
        final d = tp.length > 1 ? 1.1 * i / (tp.length - 1) : 0.0;
        G.to(tp[i].p, {'rotation': a * tp[i].k, 'duration': .75, 'ease': 'sine.out', 'delay': d, 'svgOrigin': '0 0'});
        G.to(tp[i].p, {'rotation': 0, 'duration': 1.6, 'ease': 'elastic.out(1,0.3)', 'delay': .8 + d, 'svgOrigin': '0 0'});
      }
      final fl = _flowers.where((f) => f.on).toList()..sort((x, y) => dir > 0 ? x.sx.compareTo(y.sx) : y.sx.compareTo(x.sx));
      for (var i = 0; i < fl.length; i++) {
        final d = fl.length > 1 ? .9 * i / (fl.length - 1) : 0.0;
        G.to(fl[i].sway, {'rotation': a * .55 * fl[i].k, 'duration': .8, 'ease': 'sine.out', 'delay': d, 'svgOrigin': '0 0'});
        G.to(fl[i].sway, {'rotation': 0, 'duration': 1.7, 'ease': 'elastic.out(1,0.3)', 'delay': .85 + d, 'svgOrigin': '0 0'});
      }
      for (final t in _trees) {
        final d = (dir > 0 ? clampd(t.sx, 0, _w) / _w : 1 - clampd(t.sx, 0, _w) / _w) * 1.1;
        G.to(t.can!, {'rotation': a * .4, 'duration': .6, 'ease': 'sine.out', 'delay': d, 'svgOrigin': t.pv});
        G.to(t.can!, {'rotation': 0, 'duration': 1.8, 'ease': 'elastic.out(1,0.25)', 'delay': d + .65, 'svgOrigin': t.pv});
      }
      G.to(_wind, {'x': dir * 40, 'duration': .7, 'ease': 'sine.out'});
      G.to(_wind, {'x': 0, 'duration': 1.5, 'ease': 'sine.inOut', 'delay': .7});
      // yapraklar ekrandaki bir ağaçtan
      final n = 3 + _rng.nextInt(4);
      final vis = _trees.where((t) => t.sx > 80 && t.sx < _w - 80).toList();
      final tr = vis.isEmpty ? null : vis[_rng.nextInt(vis.length)];
      for (var i = 0; i < n; i++) {
        final lf = _leaves.where((l) => !l.busy).firstOrNull;
        if (lf == null) break;
        lf.busy = true;
        final p0 = tr != null ? (x: tr.sx + rand(-80, 80), y: tr.cy + tr.s * -262 + rand(-40, 60)) : (x: rand(200, 1700), y: rand(200, 420));
        final p3 = (x: p0.x + dir * rand(800, 1500), y: p0.y + rand(80, 430));
        final p1 = (x: p0.x + dir * rand(100, 400), y: p0.y - rand(60, 220)), p2 = (x: p3.x - dir * rand(120, 400), y: p3.y - rand(80, 220));
        final spin = rand(300, 800) * dir, r0 = rand(0, 180), amp = rand(8, 18), o = bag({'t': 0});
        G.to(o, {
          't': 1,
          'duration': rand(3, 5),
          'delay': rand(.05, 1.3),
          'ease': 'power1.inOut',
          'onUpdate': () {
            final t = o.num_('t');
            final b = _bez(p0, p1, p2, p3, t);
            final fl2 = math.sin(t * 15) * amp;
            lf.g.setAttribute('transform', 'translate(${f1(b.x)} ${f1(b.y + fl2)}) rotate(${f1(r0 + t * spin + math.sin(t * 12) * 24)})');
            lf.g.setAttribute('opacity', f1(math.min(1, t * 9) * math.min(1, (1 - t) * 6)));
          },
          'onComplete': () {
            lf.g.setAttribute('opacity', '0');
            lf.busy = false;
          },
        });
      }
      final sw = _swooshes[_rng.nextInt(_swooshes.length)], d = rand(1.5, 2.1);
      G.kill(sw);
      G.set(sw, {'x': dir > 0 ? -460 : _w + 460, 'y': rand(240, 760), 'scaleX': dir, 'opacity': 0, 'svgOrigin': '0 0'});
      G.to(sw, {'x': dir > 0 ? _w + 460 : -460, 'duration': d, 'ease': 'power1.inOut'});
      G.to(sw, {'opacity': .6, 'duration': d * .3});
      G.to(sw, {'opacity': 0, 'duration': d * .4, 'delay': d * .6});
    });
  }

  void _schedGust(double first) {
    _gustCall = G.delayed(first, () => run(() {
          gust();
          _schedGust(rand(6, 10));
        }));
  }

  // ---------------------------------------------------------------- durum

  void _applyMoodStatic() {
    final m = _m;
    G.set(_sunScale, {'scale': m.sun, 'svgOrigin': '0 0'});
    G.set([_sunPos, _shaftsPos], {'x': m.sx, 'y': m.sy, 'svgOrigin': '0 0'});
    G.set(_shaftsAim, {'rotation': _shaftAim(m.sx, m.sy), 'svgOrigin': '0 0'});
    G.set(_shaftsG, {'opacity': m.shaft});
    _applyHoppel();
  }

  void _killAll() {
    _ctx?.kill();
    _ctx = null;
    _gustCall?.kill();
    _gustCall = null;
    G.ticker.remove(_tickFn);
    for (final b in _bees) {
      b.call = b.spark = b.back = null;
      b.flower = null;
      b.state = 'off';
    }
    G.kill([
      for (final b in _bees) ...[b.o, b.flip, b.wA, b.wB, ...b.specks],
      ..._pollen,
      ..._leaves.map((l) => l.g),
      ..._swooshes,
      _wind,
      _pan,
      _sunScale,
      _sunPos,
      _shaftsPos,
      _shaftsAim,
      _shaftsG,
      _glow,
      _rays,
      ..._shafts,
      ..._sparks.map((s) => s.s),
      for (final f in _flowers) ...[f.head, f.grin, f.smile, f.eyes, f.sway, f.idle],
      ..._tufts.map((t) => t.p),
      ..._trees.map((t) => t.can).whereType<web.Element>(),
      _hb,
      _earL,
      _earR,
      _hEyes,
    ]);
  }

  void _resetPose() {
    for (final t in _tufts) {
      G.set(t.p, {'rotation': 0, 'svgOrigin': '0 0'});
    }
    for (final f in _flowers) {
      G.set(f.sway, {'rotation': 0, 'svgOrigin': '0 0'});
      G.set(f.idle, {'rotation': 0, 'svgOrigin': '0 0'});
      G.set(f.head, {'rotation': 0, 'svgOrigin': f.oHead});
      G.set(f.grin, {'opacity': 0, 'scale': 1, 'svgOrigin': f.oGrin});
      G.set(f.smile, {'opacity': 1});
      G.set(f.eyes, {'scaleY': 1, 'svgOrigin': f.oEyes});
      f.taken = null;
    }
    for (final t in _trees) {
      G.set(t.can!, {'rotation': 0, 'svgOrigin': t.pv});
    }
    G.set(_hb, {'scaleX': 1, 'scaleY': 1, 'svgOrigin': '100 246'});
    for (final e in [_earL, _earR]) {
      G.set(e, {'rotation': 0, 'svgOrigin': e.getAttribute('data-pv')});
    }
    G.set(_hEyes, {'scaleY': 1, 'svgOrigin': '100 119'});
    for (final l in _leaves) {
      l.busy = false;
      l.g.setAttribute('opacity', '0');
    }
    for (final p in _pollen) {
      G.set(p, {'opacity': 0});
    }
    for (final s in _swooshes) {
      G.set(s, {'opacity': 0, 'svgOrigin': '0 0'});
    }
    _wind.setNum('x', 0);
  }

  /// Hareketi başlatır (hareket azaltma açıksa durağan kareyle kalır).
  void start() {
    if (reducedMotion) return freeze();
    if (_running) return;
    _killAll();
    _resetPose();
    _running = true;
    _frozen = false;
    _last = G.ticker.time;
    _ctx = G.context();
    run(() {
      final m = _m;
      _applyMoodStatic();
      _pan.setNum('speed', 0);
      G.to(_pan, {'speed': _panTarget, 'duration': 1.6, 'ease': 'sine.inOut'});
      G.to(_rays, {'rotation': 360, 'duration': 60, 'ease': 'none', 'repeat': -1, 'svgOrigin': '0 0'});
      G.fromTo(_glow, {'scale': 1, 'opacity': .78 * math.min(1, m.glow)},
          {'scale': 1.09, 'opacity': math.min(1, m.glow), 'duration': 4, 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1, 'svgOrigin': '0 0'});
      for (var i = 0; i < _shafts.length; i++) {
        final s = _shafts[i];
        G.set(s, {'opacity': 1});
        G.to(s, {'rotation': (i.isOdd ? -1 : 1) * rand(4, 7), 'duration': rand(12, 20), 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1, 'svgOrigin': '0 0', 'delay': -rand(0, 8)});
        G.to(s, {'opacity': .45, 'duration': rand(7, 12), 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1});
      }
      for (final f in _flowers) {
        G.to(f.idle, {'rotation': (rand(0, 1) < .5 ? -1 : 1) * rand(1, 1.6), 'duration': rand(3, 5), 'ease': 'sine.inOut', 'yoyo': true, 'repeat': -1, 'delay': -rand(0, 4), 'svgOrigin': '0 0'});
        G.delayed(rand(.5, 4), () => run(() {
              _blink(f);
              _schedBlink(f);
            }));
      }
      _syncBees(true);
      for (final sp in _sparks) {
        G.set(sp.s, {'scale': 0, 'opacity': 0, 'svgOrigin': '0 0'});
        _twinkle(sp);
      }
      G.delayed(rand(.4, 1.2), _nibble);
      G.delayed(rand(.8, 2), _twitch);
      G.delayed(rand(1.5, 3), _hoppelBlink);
      _schedGust(rand(2.5, 4));
      G.ticker.add(_tickFn);
    });
  }

  void stop() {
    _running = false;
    _killAll();
  }

  /// Durağan kare: hareket yok, kamera durur; arılar çiçeklere konmuş ya da havada asılı.
  void freeze() {
    _killAll();
    _resetPose();
    _running = false;
    _frozen = true;
    final m = _m;
    _applyMoodStatic();
    _pan.setNum('speed', 0);
    G.set(_rays, {'rotation': 0, 'svgOrigin': '0 0'});
    G.set(_glow, {'scale': 1.03, 'opacity': .92 * math.min(1, m.glow), 'svgOrigin': '0 0'});
    for (var i = 0; i < _shafts.length; i++) {
      G.set(_shafts[i], {'rotation': (i - (_shafts.length - 1) / 2) * 2.5, 'opacity': .75, 'svgOrigin': '0 0'});
    }
    layout();
    final nb = _nBees;
    final onScreen = _flowers.where((f) => f.on && f.sx > 200 && f.sx < _w - 200).toList()..sort((a, c) => a.sx.compareTo(c.sx));
    for (var i = 0; i < _bees.length; i++) {
      final b = _bees[i];
      b.call = b.spark = b.back = null;
      b.flower = null;
      b.loaded = false;
      b.active = i < math.min(nb, 3);
      b.state = b.active ? 'fly' : 'off';
      b.g.setAttribute('display', b.active ? 'inline' : 'none');
      if (!b.active) continue;
      G.set(b.flip, {'scaleX': i.isOdd ? -1 : 1, 'svgOrigin': '0 0'});
      G.set([b.wA, b.wB], {'scaleY': .55});
      G.set(b.wA, {'svgOrigin': '-4 -13'});
      G.set(b.wB, {'svgOrigin': '1 -13'});
      b.o.setNum('bob', 0);
      b.o.setNum('tilt', 0);
      final f = i < _maxLanded && onScreen.isNotEmpty ? onScreen[((i + .5) * onScreen.length / math.min(_maxLanded, nb)).floor().clamp(0, onScreen.length - 1).toInt()] : null;
      if (f != null && f.taken == null) {
        final side = i.isOdd ? 1 : -1, t = _landing(f, side);
        b.side = side;
        b.x = t.x;
        b.y = t.y;
        b.flower = f;
        f.taken = b;
        b.state = 'landed';
        for (final sp in b.specks) {
          G.set(sp, {'opacity': 1});
        }
        _react(f, true, side, true);
      } else {
        b.x = 330 + i * 370 + (i % 2) * 60;
        b.y = 150 + ((i * 131) % 330);
        for (final sp in b.specks) {
          G.set(sp, {'opacity': 0});
        }
      }
    }
    G.ticker.remove(_tickFn);
    _tick();
    for (final sp in _sparks) {
      if (sp.i < _nSpark) {
        final z = _sparkSpot();
        sp.p.setAttribute('transform', 'translate(${f1(z.x)} ${f1(z.y)})');
        G.set(sp.s, {'scale': .55 + (sp.i % 3) * .25, 'opacity': .55 + (sp.i % 2) * .3, 'rotation': 0, 'svgOrigin': '0 0'});
      } else {
        G.set(sp.s, {'opacity': 0});
      }
    }
  }

  /// Ekran değişince ruh hali: güneşin yeri/boyu, kayma hızı, arı sayısı.
  void setMood(String m, [double? dur]) {
    if (!_moods.containsKey(m) || m == _mood) return;
    _mood = m;
    final mm = _m;
    if (_running) {
      run(() {
        final d = dur ?? .8;
        G.to(_sunScale, {'scale': mm.sun, 'duration': d, 'ease': 'sine.inOut', 'svgOrigin': '0 0'});
        G.to([_sunPos, _shaftsPos], {'x': mm.sx, 'y': mm.sy, 'duration': d, 'ease': 'sine.inOut', 'svgOrigin': '0 0'});
        G.to(_shaftsAim, {'rotation': _shaftAim(mm.sx, mm.sy), 'duration': d, 'ease': 'sine.inOut', 'svgOrigin': '0 0'});
        G.to(_shaftsG, {'opacity': mm.shaft, 'duration': 1.2});
        G.to(_pan, {'speed': _panTarget, 'duration': 1.6, 'ease': 'sine.inOut', 'overwrite': true});
        _applyHoppel();
        _syncBees(false);
      });
    } else if (_frozen) {
      freeze();
    } else {
      _applyMoodStatic();
    }
  }

  void setPan(double? v, [double? dur]) {
    _userPan = v;
    if (_running) run(() => G.to(_pan, {'speed': _panTarget, 'duration': dur ?? 1.2, 'ease': 'sine.inOut', 'overwrite': true}));
  }

  /// Ekrana özel katmanlar: [fg] ön şerit çiçekleri, [meadow] giriş çayırı (taşlar, mantarlar, çiçekler).
  void setLayers({required bool fg, required bool meadow}) {
    _fgOn = fg;
    _meadowOn = meadow;
    _fade(_fgG, fg);
    _fade(_meadowG, meadow);
    for (final it in _items) {
      if (it.grp == 'fg') it.shown = fg;
      if (it.grp == 'meadow') it.shown = meadow;
    }
    for (final f in _flowers) {
      f.on = f.grp == 'fg' ? fg : meadow;
    }
    if (_frozen) {
      freeze();
    } else if (_running) {
      for (final b in _bees) {
        final fl = b.flower;
        if (fl != null && !fl.on) run(() => _leaveFlower(b));
      }
    }
    layout();
  }

  void _fade(web.Element g, bool on) {
    G.kill(g);
    if (!_running) {
      G.set(g, {'opacity': on ? 1 : 0});
      g.setAttribute('display', on ? 'inline' : 'none');
    } else if (on) {
      g.setAttribute('display', 'inline');
      G.to(g, {'opacity': 1, 'duration': .5});
    } else {
      G.to(g, {'opacity': 0, 'duration': .4, 'onComplete': () => g.setAttribute('display', 'none')});
    }
  }

  bool get fgOn => _fgOn;
  bool get meadowOn => _meadowOn;

  /// Uzak tepedeki Hoppel: [on] null ise ruh halinin varsayılanı.
  void setHoppel(bool? on) {
    _hoppelSet = on != null;
    _hoppelOpt = on ?? false;
    _applyHoppel();
  }

  /// Hoppel'i ekranda [screenX] civarına, ağaçlardan uzak bir yere koyar.
  void placeHoppel(double screenX, {bool clear = true}) {
    layout();
    var best = screenX, bd = -1.0;
    if (clear) {
      search:
      for (var off = 0.0; off <= 900; off += 20) {
        for (final x in [screenX + off, screenX - off]) {
          if (x < 200 || x > 1760) continue;
          final d = _trees.map((t) => (t.sx - x).abs()).reduce(math.min);
          if (d >= 190) {
            best = x;
            break search;
          }
          if (d > bd) {
            bd = d;
            best = x;
          }
        }
      }
    }
    _hoppelItem.wx += best - _hoppelItem.sx;
    layout();
  }

  /// Hoppel'in ekrandaki ayak noktası, ölçeği ve boyu (sahne birimi).
  ({double x, double y, double s, double h}) hoppelPos() {
    layout();
    return (x: _hoppelItem.sx, y: _hoppelItem.cy, s: hoppelScale, h: 252 * hoppelScale);
  }

  void setReduced(bool on) {
    if (on) {
      if (!_frozen) freeze();
    } else if (_frozen) {
      _frozen = false;
      start();
    }
  }
}
