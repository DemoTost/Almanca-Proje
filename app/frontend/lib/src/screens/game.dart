/// Oyun ekranı (tek ve iki oyuncu). Hareketler style-guide-v2/app.js ile aynıdır:
/// Hoppel uzak tepeden pist başına zıplar, uçak resmi iki halatla çeker ve frene basar,
/// tavşan taşlardan havuca gerçek bir yayla zıplar, kazanınca havucu alıp tepeye geri zıplar.
///
/// İki oyunculu yarışta ekran ikiye bölünür: solda mavi, sağda kırmızı oyuncu. Her yarının
/// kendi uçağı, resmi, 3 cevabı ve taş yolu vardır; sorular birbirinden bağımsızdır.
/// Havuca ilk ulaşan kazanır.
library;

import 'dart:async';
import 'dart:js_interop';
import 'dart:math' as math;

import 'package:web/web.dart' as web;

import '../dom.dart';
import '../fx.dart';
import '../gsap.dart';
import '../i18n.dart';
import '../sound.dart';
import '../state.dart';
import '../util.dart';
import 'screen.dart';
import 'steps.dart';

/// Pist zemininin y'si (tavşanın ayak hizası) ve solo tavşan ölçüleri.
const _gy = 925.0;

/// Bir oyuncunun şeridi: taşlar, tavşan, havuç.
class _Lane {
  _Lane(this.id,
      {required this.ox,
      required this.steps,
      required this.x0,
      required this.x1,
      required this.bw,
      required this.bh,
      required this.goalX,
      required this.goalW,
      required this.goalH,
      required this.sm});

  final String id;

  /// Yarının sol kenarı (solo: 0, mavi: 0, kırmızı: 960).
  final double ox;

  /// Havuca kadar taş sayısı (ayarlardan). Her taş 5 puan.
  final int steps;
  final double x0, x1, bw, bh, goalX, goalW, goalH;
  final bool sm;

  /// Doldurulmuş taş sayısı.
  int done = 0;

  late web.HTMLElement bun, goal;
  late web.Element sv, goalSv;
  late List<web.HTMLElement> pebbles;

  double xFor(int d) => x0 + (x1 - x0) * d / steps - bw / 2;
  double get top => _gy - bh;
  double get hopHeight => sm ? 58 : 70;
  double get dustW => sm ? 26 : 30;
}

/// Bir oyuncunun ekran parçası: kendi sorusu, uçağı, cevapları ve şeridi.
class _Side {
  _Side(this.lane);

  final _Lane lane;
  String get id => lane.id;

  late web.HTMLElement host, answers, qpill, scoreEl;
  late Flight flight;
  late List<web.HTMLElement> cards;

  /// Cevap alınmıyor (uçak geliyor, kilit süresi ya da cevap verildi).
  bool locked = true;
  bool asked = false;
  int token = 0;

  /// C#'tan sonucu beklenen cevap. C# yok sayarsa (kilit) 1.5 sn sonra yeniden denenebilir.
  Timer? pending;
}

class GameScreen extends Screen {
  GameScreen(super.app, this.mode);

  final String mode;
  bool get versus => mode == 'iki';

  @override
  String get mood => versus ? 'versus' : 'game';

  /// Uzak tepedeki Hoppel başlangıç geçişinin kaynağı: ekran açılırken görünür kalsın, enter() gizler.
  @override
  bool? get hoppel => true;

  late List<_Side> sides;
  web.HTMLElement? chip;
  Dust? _dust;
  Timeline? _intro, _winTl;

  bool _alive = true;
  bool _ready = false;
  bool _finished = false;
  bool _feedbackDone = false;
  bool _winning = false;
  bool _paused = false;
  String? _winnerId;
  Map<String, dynamic>? _gameOver;
  final _queued = <String, Map<String, dynamic>>{};
  final _timers = <Timer>[];
  final _deferred = <void Function()>[];

  // duraklatma paneli
  web.HTMLElement? _pausePanel;
  List<web.HTMLElement> _pauseBtns = [];
  int _pauseFocus = 0;

  void _after(int ms, void Function() fn) {
    _timers.add(Timer(Duration(milliseconds: ms), () {
      if (!_alive) return;
      if (_paused) {
        _deferred.add(fn);
      } else {
        fn();
      }
    }));
  }

  _Side? side(String? id) => versus ? sides.where((s) => s.id == id).firstOrNull : sides.first;

  // ------------------------------------------------------------------ çizim

  String _at(num x, num y, String html, [String style = '']) => '<div class="p" style="--x:$x;--y:$y;$style">$html</div>';

  String _cardsHtml() {
    final b = StringBuffer();
    for (var i = 1; i <= buttonsPerSet; i++) {
      b.write('<button class="answer is-locked" data-k="$i"><span class="key k$i">$i</span><span class="word"></span>'
          '<svg class="mark mark-ok" aria-hidden="true"><use href="#i-ok"/></svg><svg class="mark mark-no" aria-hidden="true"><use href="#i-no"/></svg></button>');
    }
    return b.toString();
  }

  String _qpillHtml(num x, num y, num w, {bool sm = false}) => _at(x, y,
      '<div class="qpill${sm ? ' sm' : ''}"><span class="spk" aria-hidden="true"><svg><use href="#i-speaker"/></svg></span>${esc(t('ask'))}</div>',
      'width:calc(var(--u)*$w);display:flex;justify-content:center');

  String _soloSide(_Lane l) => '''
<div class="side" data-side="${l.id}">
  ${flightHtml(const FlightGeo(sx: 650, sy: 130, sw: 600, sh: 270, iw: 560, ih: 230, px: 1350, py: 179, pw: 340, ph: 164))}
  ${_qpillHtml(650, 444, 600)}
  <div class="answers p" style="--x:112;--y:585;width:calc(var(--u)*1696)">${_cardsHtml()}</div>
  ${trackHtml(l.x0, l.x1, _gy, l.steps, 0)}
  ${carrotHtml(l.goalX, _gy - l.goalH, l.goalW, l.goalH, cls: 'goal')}
  ${bunnyHtml('idle', l.xFor(0), l.top, l.bw, cls: 'solo-bunny')}
</div>''';

  String _halfSide(_Lane l) {
    final blue = l.id == 'mavi';
    final ox = l.ox;
    return '''
<div class="side" data-side="${l.id}">
  <div class="clip ${blue ? 'l' : 'r'}">${flightHtml(FlightGeo(sx: ox + 110, sy: 178, sw: 400, sh: 262, iw: 360, ih: 222, px: ox + 600, py: 242, pw: 250, ph: 121))}</div>
  ${_qpillHtml(ox + 110, 484, 400, sm: true)}
  <div class="answers sm p" style="--x:${ox + 40};--y:620;width:calc(var(--u)*880)">${_cardsHtml()}</div>
  ${trackHtml(l.x0, l.x1, _gy, l.steps, 0, cls: 'sm ${blue ? 'blue' : 'red'}')}
  ${carrotHtml(l.goalX, _gy - l.goalH, l.goalW, l.goalH, cls: 'goal sm')}
  ${bunnyHtml('idle', l.xFor(0), l.top, l.bw, color: blue ? 'var(--b1)' : 'var(--b4)', marker: true)}
</div>''';
  }

  @override
  void render() {
    final n = state.settings.adim;
    if (versus) {
      final lanes = [
        for (final id in ['mavi', 'kirmizi'])
          _Lane(id, ox: id == 'mavi' ? 0 : 960, steps: n, x0: (id == 'mavi' ? 0 : 960) + 150, x1: (id == 'mavi' ? 0 : 960) + 790, bw: 104, bh: 131,
              goalX: (id == 'mavi' ? 0 : 960) + 838, goalW: 70, goalH: 108, sm: true),
      ];
      sides = [for (final l in lanes) _Side(l)];
      setHtml(root, '''
${roundHtml(x: 48, y: 36, icon: 'i-back', label: t('back'), attrs: 'data-back')}
${_at(170, 36, '<div class="pill blue"><span class="dot"></span>${esc(t('blue'))} <span data-score>0</span></div>')}
${_at(1000, 36, '<div class="pill red"><span class="dot"></span>${esc(t('red'))} <span data-score>0</span></div>')}
${volumeHtml(x: 1776, y: 36)}
<i class="half-split" aria-hidden="true"></i>
${lanes.map(_halfSide).join()}
''');
    } else {
      final l = _Lane('tek', ox: 0, steps: n, x0: 230, x1: 1640, bw: 130, bh: 164, goalX: 1720, goalW: 100, goalH: 155, sm: false);
      sides = [_Side(l)];
      setHtml(root, '''
${roundHtml(x: 48, y: 36, icon: 'i-back', label: t('back'), attrs: 'data-back')}
${roundHtml(x: 168, y: 36, icon: 'i-pause', label: t('pause'), attrs: 'data-pause')}
${_at(316, 44, '<span class="chip-top" data-chip></span>')}
<div class="p r" style="--r:168;--y:34"><div class="pill"><svg class="carrot-mini" viewBox="0 0 90 140" aria-hidden="true"><use href="#carrot"/></svg><span data-score>0</span><small>/ $n</small></div></div>
${volumeHtml(x: 1776, y: 36)}
${_soloSide(l)}
''');
    }
    final scores = qa(root, '[data-score]');
    for (var i = 0; i < sides.length; i++) {
      final s = sides[i], l = s.lane;
      s.host = q(root, '[data-side="${s.id}"]');
      s.answers = q(s.host, '.answers');
      s.qpill = q(s.host, '.qpill').parentElement as web.HTMLElement;
      s.cards = qa(s.host, '.answer');
      s.scoreEl = scores[i];
      l.bun = q(s.host, '.bunny');
      l.sv = q(l.bun, 'svg');
      l.goal = q(s.host, '.carrot');
      l.goalSv = q(l.goal, 'svg');
      l.pebbles = qa(q(s.host, '[data-track]'), '.pebble');
      s.flight = Flight(s.host, _geoOf(l));
      for (var c = 0; c < s.cards.length; c++) {
        final k = c + 1;
        // Fare/dokunma: kartın hangi yarıda olduğu belli, o oyuncu adına cevap verir.
        onClick(s.cards[c], () => _answer(s, k));
      }
    }
    if (!versus) {
      final c = q(root, '[data-chip]');
      chip = c;
      // ilk soru gelene kadar boş oval görünmesin: tek konu seçiliyse adı, değilse "n konu seçili"
      final ids = state.chosenPlayable;
      c.textContent = ids.length == 1 ? (state.topic(ids.first)?.name ?? '') : t('topicsSub', {'n': ids.length});
    }
    onClick(q(root, '[data-back]'), onBack);
    final pause = root.querySelector('[data-pause]');
    if (pause != null) onClick(pause, _pause);
    bindVolume(this);
  }

  FlightGeo _geoOf(_Lane l) => versus
      ? FlightGeo(sx: l.ox + 110, sy: 178, sw: 400, sh: 262, iw: 360, ih: 222, px: l.ox + 600, py: 242, pw: 250, ph: 121)
      : const FlightGeo(sx: 650, sy: 130, sw: 600, sh: 270, iw: 560, ih: 230, px: 1350, py: 179, pw: 340, ph: 164);

  @override
  void enter() {
    render();
    _dust = Dust(root, 10);
    for (final s in sides) {
      s.flight.park();
      s.flight.bobLoop();
    }
    if (reducedMotion) {
      app.garden.setHoppel(false);
      for (final s in sides) {
        poseOf(s.lane.bun, 'play');
      }
      _goReady();
      return;
    }
    if (!(app.previous is StepsScreen)) app.garden.placeHoppel(1500);
    final pos = app.garden.hoppelPos();
    app.garden.setHoppel(false);
    final u = unit();
    final tops = qa(root, ':scope > .p');
    final pebbles = [for (final s in sides) ...s.lane.pebbles];
    final goals = [for (final s in sides) s.lane.goal];
    final qps = [for (final s in sides) s.qpill];
    for (final s in sides) {
      G.set(s.lane.bun, {'opacity': 0});
      G.set(s.answers, {'opacity': 0});
    }
    G.set([...goals, ...qps, ...pebbles], {'opacity': 0});
    final tl = G.timeline();
    _intro = tl;
    for (final s in sides) {
      final l = s.lane;
      tl.addTl(
          hopIn(
              bun: l.bun,
              from: (x: pos.x, y: pos.y, s: pos.h / l.bh),
              end: (x: l.xFor(0) + l.bw / 2, y: _gy),
              u: u,
              pose: (p) => poseOf(l.bun, p),
              dust: _dust!),
          0);
    }
    tl
      ..fromTo(tops, {'y': -40, 'opacity': 0}, {'y': 0, 'opacity': 1, 'duration': .45, 'ease': 'back.out(1.6)', 'stagger': .05}, .8)
      ..fromTo(pebbles, {'scale': 0, 'opacity': 1}, {'scale': 1, 'duration': .3, 'ease': 'back.out(3)', 'stagger': .012}, .9)
      ..fromTo(goals, {'scale': 0, 'opacity': 1, 'transformOrigin': '50% 100%'}, {'scale': 1, 'duration': .4, 'ease': 'back.out(2.5)'}, 1.1)
      ..fromTo(qps, {'scale': .8, 'opacity': 0}, {'scale': 1, 'opacity': 1, 'duration': .4, 'ease': 'back.out(1)'}, 1.4)
      ..run(_goReady, 1.3);
  }

  /// Giriş geçişi bitmeye yakın: bekleyen ilk sorular gösterilir.
  void _goReady() {
    if (!_alive || _ready) return;
    _ready = true;
    for (final s in sides) {
      final m = _queued.remove(s.id);
      if (m != null) _showQuestion(s, m);
    }
  }

  @override
  void refresh() => fitAll(root);

  @override
  void leave() {
    _alive = false;
    for (final t in _timers) {
      t.cancel();
    }
    _intro?.kill();
    _winTl?.kill();
    for (final s in sides) {
      s.pending?.cancel();
      s.flight.dispose();
      final l = s.lane;
      G.kill([s.answers, s.qpill, ...s.cards, l.bun, l.sv, l.goal, l.goalSv, ...l.pebbles]);
    }
    G.kill(qa(root, ':scope > .p'));
    _dust?.remove();
    _pausePanel?.remove();
  }

  // ------------------------------------------------------------------ giriş

  /// Tek oyunculuda iki takımın düğmeleri de çalışır. Yarışta 1. takım (mavi) sol yarıyı,
  /// 2. takım (kırmızı) sağ yarıyı oynar.
  @override
  void onButton(int button, [int set = 0]) {
    if (_paused) {
      _pauseButton(button);
      return;
    }
    if (button < 1 || button > buttonsPerSet) return;
    // yarışta fare/dokunma (set 0) ekrandaki karta tıklanınca gelir; tuşsuz giriş yok
    if (versus && set == 0) return;
    final s = !versus ? sides.first : (set == 2 ? sides[1] : sides[0]);
    _answer(s, button);
  }

  @override
  void onBack() {
    if (_paused) {
      _resume();
    } else {
      app.leaveGame();
    }
  }

  @override
  void onMessage(Map<String, dynamic> m) {
    switch (m['tip']) {
      case 'soru':
        final s = side(m['oyuncu'] as String? ?? 'tek');
        if (s == null) return;
        if (_ready) {
          _showQuestion(s, m);
        } else {
          _queued[s.id] = m;
        }
      case 'sonuc':
        _onResult(m);
      case 'oyunBitti':
        _gameOver = m;
        _maybeWin();
      case 'ayarlar':
        syncSliders(root);
    }
  }

  void _answer(_Side s, int k) {
    if (s.locked || _finished || !_alive || _paused || s.pending != null) return;
    app.send({'tip': 'cevap', 'secim': k, 'oyuncu': s.id});
    s.pending = Timer(const Duration(milliseconds: 1500), () => s.pending = null);
  }

  // ------------------------------------------------------------------ duraklatma (sadece ekranda; C# beklemede kalır)

  void _pause() {
    if (_paused || _finished || !_alive) return;
    _paused = true;
    final el = h('''
<div class="pause-dim" role="dialog" aria-modal="true" aria-label="${esc(t('paused'))}">
  <div class="pause-panel"><h2>${esc(t('paused'))}</h2>
    <div class="pause-opts">
      <button class="cta" data-i="0"><svg aria-hidden="true"><use href="#i-next"/></svg>${esc(t('resume'))}</button>
      <button class="ghost" data-i="1"><svg aria-hidden="true"><use href="#i-home"/></svg>${esc(t('menu'))}</button>
    </div>
  </div>
</div>''');
    root.appendChild(el);
    _pausePanel = el;
    _pauseBtns = qa(el, 'button');
    for (var i = 0; i < _pauseBtns.length; i++) {
      onClick(_pauseBtns[i], () => i == 0 ? _resume() : app.leaveGame());
      _pauseBtns[i].addEventListener('mouseenter', ((web.Event _) => _setPauseFocus(i)).toJS);
    }
    _setPauseFocus(0);
    if (!reducedMotion) {
      G.fromTo(el, {'opacity': 0}, {'opacity': 1, 'duration': .2});
      G.fromTo(q(el, '.pause-panel'), {'scale': .85}, {'scale': 1, 'duration': .35, 'ease': 'back.out(2)'});
    }
  }

  void _setPauseFocus(int i) {
    _pauseFocus = i;
    for (var j = 0; j < _pauseBtns.length; j++) {
      _pauseBtns[j].classList.toggle('is-focus', j == i);
    }
  }

  void _pauseButton(int button) {
    switch (button) {
      case navPrev:
        _setPauseFocus(wrapIndex(_pauseFocus - 1, _pauseBtns.length));
      case navOk:
        _pauseFocus == 0 ? _resume() : app.leaveGame();
      case navNext:
        _setPauseFocus(wrapIndex(_pauseFocus + 1, _pauseBtns.length));
    }
  }

  void _resume() {
    if (!_paused) return;
    _paused = false;
    final el = _pausePanel;
    _pausePanel = null;
    if (el != null) {
      if (reducedMotion) {
        el.remove();
      } else {
        G.to(el, {'opacity': 0, 'duration': .15, 'onComplete': () => el.remove()});
      }
    }
    final todo = [..._deferred];
    _deferred.clear();
    for (final fn in todo) {
      if (_alive) fn();
    }
  }

  // ------------------------------------------------------------------ soru

  Future<void> _preload(String url) async {
    final im = web.HTMLImageElement()..src = url;
    try {
      await im.decode().toDart.timeout(const Duration(seconds: 2));
    } catch (_) {/* resim gecikirse yine de göster */}
  }

  Future<void> _showQuestion(_Side s, Map<String, dynamic> m) async {
    final token = ++s.token;
    s.locked = true;
    s.pending?.cancel();
    s.pending = null;
    for (final c in s.cards) {
      c.classList.remove('is-correct');
      c.classList.remove('is-wrong');
      c.classList.add('is-locked');
    }
    final lockMs = (m['kilitMs'] as num?)?.toInt() ?? state.lockMs;
    final options = [for (final o in m['secenekler'] as List) '$o'];

    await _preload(m['resim'] as String);
    if (!_alive || token != s.token || _finished) return;

    // metinler
    s.flight.img.setAttribute('src', m['resim'] as String);
    s.flight.img.setAttribute('alt', t('picture'));
    for (var i = 0; i < s.cards.length; i++) {
      setWord(q(s.cards[i], '.word'), i < options.length ? options[i] : '');
    }
    fitWords(s.host);
    final c = chip;
    if (c != null) c.textContent = state.topic((m['konu'] as num).toInt())?.name ?? '';

    final first = !s.asked;
    s.asked = true;
    // uçak soldan girer, frene basar ve resmi bırakır
    s.flight.arrive();
    int arrive = 850;
    if (reducedMotion) {
      arrive = 250;
    } else {
      G.fromTo(s.answers, {'opacity': 0}, {'opacity': 1, 'duration': .3, 'delay': first ? .55 : .45, 'clearProps': 'opacity'});
      G.fromTo(s.cards, {'y': first ? 40 : 24}, {'y': 0, 'duration': .45, 'ease': 'power3.out', 'stagger': .06, 'delay': first ? .55 : .45, 'clearProps': 'transform'});
    }
    // cevap kilidi uçak vardıktan sonra başlar
    _after(arrive + lockMs, () {
      if (token != s.token || _finished) return;
      s.locked = false;
      for (final c in s.cards) {
        c.classList.remove('is-locked');
      }
      poseOf(s.lane.bun, 'play');
    });
  }

  // ------------------------------------------------------------------ sonuç

  void _paint(_Side s, bool animateNew) {
    final l = s.lane;
    for (var i = 0; i < l.pebbles.length; i++) {
      final st = l.pebbles[i];
      final was = st.classList.contains('done');
      st.classList.toggle('done', i < l.done);
      if (animateNew && !was && i < l.done && !reducedMotion) {
        G.fromTo(st, {'scale': 0}, {'scale': 1, 'duration': 0.3, 'ease': 'back.out(3)'});
      }
    }
    s.scoreEl.textContent = '${l.done}';
  }

  /// Doğru cevap: çömel, gerçek bir yay çizerek bir taş ileri zıpla, in, toz kalksın.
  void _hop(_Side s, int next) {
    final l = s.lane;
    if (reducedMotion) {
      G.to(l.bun, {'--x': l.xFor(next), 'duration': .3, 'ease': 'power2.out'});
      poseOf(l.bun, 'happy');
      l.done = next;
      _paint(s, false);
      return;
    }
    final u = unit();
    G.kill(l.sv);
    G.set(l.sv, {'y': 0, 'scaleX': 1, 'scaleY': 1, 'transformOrigin': '50% 100%'});
    final tl = G.timeline();
    hopSeq(tl, 0,
        sv: l.sv,
        height: l.hopHeight * u,
        dur: .42,
        pose: (p) => poseOf(l.bun, p),
        move: (t, at, d) => t.to(l.bun, {'--x': l.xFor(next), 'duration': d, 'ease': 'none'}, at),
        land: () {
          _dust?.at(l.xFor(next) + l.bw / 2, _gy, 3, l.dustW, dustColors, 36);
          l.done = next;
          _paint(s, true);
        });
  }

  /// Yanlış cevap: tavşan üzgün pozda kalır ve gerçek bir zıplamayla bir taş geri sıçrar.
  /// Doğru cevaptaki yayın aynısı (çömelme, x doğrusal, y power2.out / power2.in, iniş ezilmesi,
  /// küçük toz) ama daha alçak ve daha kısa. Puan zaten 0 ise yerinde küçük, üzgün bir zıplama.
  /// Tavşan önden çizildiği için aynalanmaz; hep ileri bakar.
  /// Yol `x` (transform) ile alınır, inişte `--x`'e işlenir. Toplam ≈ 0.8 sn: devam'dan önce biter.
  void _hopBack(_Side s, int next) {
    final l = s.lane;
    final from = l.done;
    poseOf(l.bun, 'sad');
    l.done = next;
    _paint(s, false);
    if (reducedMotion) {
      G.kill(l.bun);
      G.set(l.bun, {'--x': l.xFor(next), 'x': 0});
      return;
    }
    final u = unit();
    final dx = (l.xFor(next) - l.xFor(from)) * u;
    final inPlace = dx == 0;
    G.kill([l.bun, l.sv]);
    G.set(l.sv, {'y': 0, 'scaleX': 1, 'scaleY': 1, 'transformOrigin': '50% 100%'});
    G.set(l.bun, {'--x': l.xFor(from), 'x': 0});
    final tl = G.timeline();
    hopSeq(tl, 0,
        sv: l.sv,
        height: l.hopHeight * (inPlace ? .3 : .55) * u,
        dur: inPlace ? .26 : .34,
        pose: (_) => poseOf(l.bun, 'sad'),
        move: (t, at, d) {
          if (!inPlace) t.to(l.bun, {'x': dx, 'duration': d, 'ease': 'none'}, at);
        },
        land: () {
          G.set(l.bun, {'--x': l.xFor(next), 'x': 0});
          _dust?.at(l.xFor(next) + l.bw / 2, _gy, 2, l.dustW * .8, dustColors, 26);
        });
  }

  void _onResult(Map<String, dynamic> m) {
    final s = side(m['oyuncu'] as String?);
    if (s == null || _finished) return;
    final k = (m['secim'] as num).toInt();
    final rightK = (m['dogruSecim'] as num).toInt();
    final ok = m['dogru'] == true;
    final scores = (m['puanlar'] as Map?) ?? {};
    final finished = m['bitti'] == true;
    s.pending?.cancel();
    s.pending = null;
    s.locked = true; // her cevap o oyuncunun sorusunu bitirir
    final l = s.lane;
    final next = ((scores[s.id] as num?)?.toInt() ?? l.done * 5) ~/ 5;

    final picked = s.cards[k - 1], right = s.cards[rightK - 1];
    if (ok) {
      picked.classList.add('is-correct');
      if (!reducedMotion) G.fromTo(q(picked, '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': .3, 'ease': 'back.out(2.5)'});
      popCard(picked);
      sound.right();
      _hop(s, next);
    } else {
      picked.classList.add('is-wrong');
      right.classList.add('is-correct');
      if (!reducedMotion) {
        G.fromTo(q(picked, '.mark-no'), {'scale': 0}, {'scale': 1, 'duration': .3, 'ease': 'back.out(2.5)'});
        G.fromTo(q(right, '.mark-ok'), {'scale': 0}, {'scale': 1, 'duration': .3, 'ease': 'back.out(2.5)', 'delay': .1});
      }
      popCard(picked);
      sound.wrong();
      _hopBack(s, next);
    }

    if (finished) {
      _finished = true;
      _winnerId = s.id;
      for (final o in sides) {
        o.locked = true;
        for (final c in o.cards) {
          c.classList.add('is-locked');
        }
      }
      // son zıplayış bitince devam gönderilir; oyunBitti gelince kazanma hareketi oynar
      _after(1000, () {
        app.send({'tip': 'devam', 'oyuncu': s.id});
        _feedbackDone = true;
        _maybeWin();
      });
    } else {
      _after(1100, () => s.flight.leave());
      _after(1100 + 520, () => app.send({'tip': 'devam', 'oyuncu': s.id}));
    }
  }

  // ------------------------------------------------------------------ kazanma

  void _maybeWin() {
    final m = _gameOver;
    if (m == null || _winning || !_alive) return;
    if (!_finished) {
      _winning = true;
      app.toResults(m);
      return;
    }
    if (!_feedbackDone) return;
    _winning = true;
    _win(m);
  }

  /// Ağız yeri: ısırıkta kırıntılar buradan fırlar.
  void _crumbs(web.Element bun) {
    final r = sceneRect(bun);
    _dust?.at(r.x + r.w * .5, r.y + r.h * .53 + r.w * .06, 5, math.max(8, r.w * .04), crumbColors, math.max(24, r.w * .12));
  }

  /// Son zıplayış havucun yanına iner, havucu alır, ısırır; sonra uzak tepeye küçülerek zıplar. Ardından sonuçlar.
  void _win(Map<String, dynamic> m) {
    final s = side(_winnerId) ?? sides.first;
    final l = s.lane;
    final fadeEls = <web.Element>[for (final o in sides) ...[o.answers, o.qpill, o.flight.root]];
    for (final o in sides) {
      if (o != s) poseOf(o.lane.bun, 'sad');
    }
    if (reducedMotion) {
      poseOf(l.bun, 'nib2');
      G.set(l.goalSv, {'opacity': 0});
      G.to(fadeEls, {'opacity': 0, 'duration': .2});
      _after(1200, () => app.toResults(m));
      return;
    }
    final u = unit();
    app.garden.placeHoppel(760);
    final pos = app.garden.hoppelPos();
    final gx = l.goalX + l.goalW / 2 - l.bw * .6;
    final bx = gx - l.bw / 2;
    G.kill(l.sv);
    G.set(l.sv, {'y': 0, 'scaleX': 1, 'scaleY': 1, 'transformOrigin': '50% 100%'});
    final tl = G.timeline({'onComplete': () => app.toResults(m)});
    _winTl = tl;
    final t = hopSeq(tl, 0,
        sv: l.sv,
        height: 64 * u,
        dur: .45,
        pose: (p) => poseOf(l.bun, p),
        move: (tt, at, d) => tt.to(l.bun, {'--x': bx, 'duration': d, 'ease': 'none'}, at),
        land: () => _dust?.at(gx, _gy, 4, l.dustW, dustColors, 36));
    final fall = l.goalW * .78;
    tl
      ..to(fadeEls, {'opacity': 0, 'duration': .35, 'ease': 'power1.in', 'stagger': .04}, t)
      ..run(() => poseOf(l.bun, 'win'), t)
      ..to(l.goalSv, {'x': -fall * u, 'y': 10 * u, 'scale': .5, 'transformOrigin': '50% 50%', 'duration': .42, 'ease': 'power2.in'}, t + .08)
      ..run(() {
        poseOf(l.bun, 'nib0');
        G.set(l.goalSv, {'opacity': 0});
        for (final o in sides) {
          o.flight.hidden = true;
        }
      }, t + .5)
      ..to(l.sv, {'scaleY': .92, 'scaleX': 1.06, 'duration': .1, 'ease': 'power1.out'}, t + .5)
      ..to(l.sv, {'scaleY': 1, 'scaleX': 1, 'duration': .32, 'ease': 'back.out(3)'}, t + .6)
      ..addTl(
          hopOut(
              bun: l.bun,
              from: (x: pos.x, y: pos.y, s: pos.h / l.bh),
              cur: (x: gx, y: _gy),
              u: u,
              setNib: (n) => poseOf(l.bun, 'nib$n'),
              crumbs: () => _crumbs(l.bun),
              dust: _dust!),
          t + 1.0);
    // en sondaki hareketten sonra kısa bir bekleme
    final pad = bag({'v': 0});
    tl.to(pad, {'v': 1, 'duration': .5}, '>');
  }
}
