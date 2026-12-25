/* EasyLang (working name: Sahl) — lexer + parser.
   One statement per line. Blocks open with "do" and close with "end".
   Comments start with "--". Keywords work in Arabic or English. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var META = { name: 'Sahl', ext: '.sahl', version: '0.1' };

  var COLORS = {
    red: '#e2504a', blue: '#3b6be2', green: '#2fa84f', gold: '#f2c14e',
    white: '#f2f5fa', black: '#1d2430', gray: '#9aa3ad', grey: '#9aa3ad',
    sky: '#87ceeb', orange: '#f28c28', purple: '#8a4bdb', pink: '#f06ea9',
    brown: '#8b5a2b', teal: '#1f9e8f', lime: '#9ade3b', yellow: '#f5d442',
    navy: '#25304a'
  };

  var PART_TYPES = {
    box: ['box', 'صندوق', 'مكعب'],
    ball: ['ball', 'كرة', 'كورة'],
    coin: ['coin', 'عملة', 'عمله'],
    wall: ['wall', 'حيطة', 'جدار'],
    platform: ['platform', 'منصة', 'بلاطة'],
    tree: ['tree', 'شجرة'],
    person: ['person', 'شخص']
  };

  var KW = {
    world: ['world', 'عالم'],
    sky: ['sky', 'سماء', 'سما'],
    ground: ['ground', 'أرض', 'ارض', 'أرضية'],
    gravity: ['gravity', 'جاذبية', 'جذب'],
    start: ['start', 'بداية', 'ابدأ'],
    goal: ['goal', 'هدف'],
    speed: ['speed', 'سرعة'],
    jump: ['jump', 'قفزة', 'نطة'],
    camera: ['camera', 'كاميرا'],
    part: ['part', 'جزء', 'قطعة'],
    at: ['at', 'عند'],
    size: ['size', 'حجم'],
    color: ['color', 'colour', 'لون'],
    spin: ['spin', 'دوران'],
    bounce: ['bounce', 'نطاط'],
    glow: ['glow', 'لمعة'],
    when: ['when', 'عندما', 'لما'],
    every: ['every', 'كل'],
    seconds: ['seconds', 'second', 'ثانية', 'ثواني'],
    do: ['do', 'اعمل', 'ثم'],
    end: ['end', 'نهاية', 'خلاص', 'انتهى'],
    player: ['player', 'لاعب', 'اللاعب'],
    touches: ['touches', 'touch', 'يلمس', 'لمس'],
    clicks: ['clicks', 'click', 'يدوس', 'ضغط'],
    jumps: ['jumps', 'ينط'],
    falls: ['falls', 'يقع', 'وقع'],
    score: ['score', 'نقاط', 'النقاط'],
    say: ['say', 'قل', 'قول', 'اكتب'],
    remove: ['remove', 'احذف', 'امسح'],
    hide: ['hide', 'اخفي', 'أخفي'],
    show: ['show', 'اظهر', 'أظهر'],
    move: ['move', 'حرك'],
    by: ['by', 'بمقدار'],
    teleport: ['teleport', 'انقل', 'ودي'],
    to: ['to', 'الى', 'إلى'],
    win: ['win', 'فز', 'فوز'],
    lose: ['lose', 'اخسر'],
    restart: ['restart', 'اعد', 'أعد'],
    boost: ['boost', 'عجل'],
    if: ['if', 'لو', 'اذا', 'إذا'],
    then: ['then', 'يبقى', 'اذن', 'إذن'],
    else: ['else', 'والا', 'وإلا'],
    is: ['is', 'يساوي'],
    not: ['not', 'مش'],
    more: ['more', 'اكبر', 'أكبر'],
    less: ['less', 'اصغر', 'أصغر'],
    than: ['than', 'من'],
    tween: ['tween', 'حرّك'],
    in: ['in', 'في'],
    respawn: ['respawn', 'ارجع'],
    kill: ['kill', 'اقتل'],
    health: ['health', 'صحة'],
    damage: ['damage', 'ضرر'],
    spawn: ['spawn', 'ولد'],
    npc: ['npc', 'شخصية'],
    walk: ['walk', 'امشي'],
    hint: ['hint', 'تنبيه'],
    title: ['title', 'عنوان'],
    button: ['button', 'زرار'],
    give: ['give', 'ادي'],
    take: ['take', 'خد'],
    coins: ['coins', 'كوينز'],
    checkpoint: ['checkpoint', 'نقطة'],
    timer: ['timer', 'مؤقت'],
    sound: ['sound', 'صوت'],
    role: ['role', 'دور'],
    round: ['round', 'جولة'],
    knife: ['knife', 'سكينة'],
    gun: ['gun', 'مسدس'],
    hit: ['hit', 'اضرب'],
    team: ['team', 'فريق'],
    rotate: ['rotate', 'لف'],
    roles: ['roles', 'الأدوار'],
    auto: ['auto', 'تلقائي'],
    ends: ['ends', 'خلصت'],
    drags: ['drags', 'drag', 'يفرك', 'افرك'],
    dirt: ['dirt', 'وسخ'],
    clean: ['clean', 'نضيف'],
    spare: ['spare', 'spares', 'سبير', 'قطع_غيار'],
    customers: ['customers', 'عملاء', 'الزباين'],
    done: ['done', 'تم']
  };

  var ALIAS = Object.create(null);
  (function () {
    for (var canon in KW) for (var j = 0; j < KW[canon].length; j++) ALIAS[KW[canon][j]] = canon;
  })();
  var TYPE_ALIAS = Object.create(null);
  (function () {
    for (var canon in PART_TYPES) for (var j = 0; j < PART_TYPES[canon].length; j++) TYPE_ALIAS[PART_TYPES[canon][j]] = canon;
  })();

  function SahlError(msg, line) {
    this.name = 'SahlError';
    this.message = msg;
    this.line = line || 0;
  }
  SahlError.prototype = Object.create(Error.prototype);

  function err(msg, line) { throw new SahlError(msg, line); }

  /* ---------------- lexer ---------------- */

  var ID_START = /[A-Za-z_\u0621-\u064A\u0660-\u0669]/;
  var ID_PART = /[A-Za-z0-9_\u0621-\u064A\u0660-\u0669]/;
  var DIGIT = /[0-9]/;

  function tokenizeLine(line, no) {
    /* a line that starts with # is a comment; colours never start a line, so this is safe */
    var lead = 0;
    while (lead < line.length && (line[lead] === ' ' || line[lead] === '\t')) lead++;
    if (line[lead] === '#') return [];
    var toks = [], i = 0, n = line.length;
    while (i < n) {
      var c = line[i];
      if (c === ' ' || c === '\t') { i++; continue; }
      if (c === '-' && line[i + 1] === '-') break;
      // string
      if (c === '"' || c === '\u201c' || c === '\u201d' || c === '\u2018' || c === '\u2019' || c === "'") {
        var close = (c === '\u201c') ? '\u201d' : (c === '\u2018') ? '\u2019' : c;
        var j = i + 1, s = '';
        while (j < n && line[j] !== close) { s += line[j]; j++; }
        if (j >= n) err('النص مش مقفول: محتاج ' + close + ' في آخر الجملة', no);
        toks.push({ type: 'str', value: s });
        i = j + 1;
        continue;
      }
      // color #rrggbb
      if (c === '#') {
        var h = '', k = i + 1;
        while (k < n && /[0-9a-fA-F]/.test(line[k])) { h += line[k]; k++; }
        if (h.length !== 3 && h.length !== 6 && h.length !== 8) err('اللون لازم يكون زي #ff0000 أو #f00', no);
        toks.push({ type: 'color', value: '#' + h.toLowerCase() });
        i = k;
        continue;
      }
      // number (may be negative right after a keyword or at line start)
      // "-3" (minus glued to a digit) is a negative number; "5 - 3" (space after minus) is subtraction
      if (DIGIT.test(c) || (c === '-' && DIGIT.test(line[i + 1] || ''))) {
        var num = '', m = i;
        if (c === '-') { num = '-'; m++; }
        while (m < n && /[0-9.]/.test(line[m])) { num += line[m]; m++; }
        if (!/^-?\d+(\.\d+)?$/.test(num)) err('رقم غلط: "' + num + '"', no);
        toks.push({ type: 'num', value: parseFloat(num) });
        i = m;
        continue;
      }
      // identifier / keyword
      if (ID_START.test(c)) {
        var id = '', q = i;
        while (q < n && ID_PART.test(line[q])) { id += line[q]; q++; }
        if (ALIAS[id]) toks.push({ type: 'kw', value: ALIAS[id], raw: id });
        else toks.push({ type: 'id', value: id });
        i = q;
        continue;
      }
      if ('+-*/=(),<>'.indexOf(c) >= 0) {
        toks.push({ type: 'op', value: c });
        i++;
        continue;
      }
      err('حرف مش مفهوم: "' + c + '"', no);
    }
    return toks;
  }

  function tokenize(src) {
    var raw = String(src == null ? '' : src).replace(/\r/g, '').split('\n');
    var out = [];
    for (var i = 0; i < raw.length; i++) out.push({ no: i + 1, toks: tokenizeLine(raw[i], i + 1) });
    return out;
  }

  /* ---------------- parser ---------------- */

  function colorOf(tok, no) {
    if (tok.type === 'color') return tok.value;
    if (tok.type === 'id' && COLORS[tok.value.toLowerCase()]) return COLORS[tok.value.toLowerCase()];
    err('لون مش معروف: "' + tok.value + '". الألوان: ' + Object.keys(COLORS).join(', '), no);
  }

  function Cursor(toks, no) {
    this.toks = toks; this.no = no; this.p = 0;
  }
  Cursor.prototype = {
    done: function () { return this.p >= this.toks.length; },
    peek: function () { return this.toks[this.p]; },
    next: function () { return this.toks[this.p++]; },
    isKw: function (name) { var t = this.peek(); return !!(t && t.type === 'kw' && t.value === name); },
    kw: function (name) { if (this.isKw(name)) { this.p++; return true; } return false; },
    needKw: function (name, ar) { if (!this.kw(name)) err(ar || ('محتاج كلمة "' + name + '"'), this.no); },
    str: function () {
      var t = this.peek();
      if (!t || t.type !== 'str') err('محتاج اسم بين علامات تنصيص، زي "الاسم"', this.no);
      this.p++; return t.value;
    },
    num: function () {
      var t = this.peek();
      if (!t || t.type !== 'num') err('محتاج رقم هنا', this.no);
      this.p++; return t.value;
    },
    color: function () {
      var t = this.peek();
      if (!t) err('محتاج لون', this.no);
      this.p++; return colorOf(t, this.no);
    },
    end: function () {
      if (!this.done()) err('فيه كلام زيادة في السطر: "' + this.peek().value + '"', this.no);
    }
  };

  function parseExpr(c) {
    var v = parseTerm(c), t;
    while ((t = c.peek()) && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      c.next(); v = { type: 'bin', op: t.value, left: v, right: parseTerm(c) };
    }
    return v;
  }
  function parseTerm(c) {
    var v = parseFactor(c), t;
    while ((t = c.peek()) && t.type === 'op' && (t.value === '*' || t.value === '/')) {
      c.next(); v = { type: 'bin', op: t.value, left: v, right: parseFactor(c) };
    }
    return v;
  }
  function parseFactor(c) {
    var t = c.peek();
    if (!t) err('ناقص قيمة في الحساب', c.no);
    if (t.type === 'op' && t.value === '(') {
      c.next(); var e = parseExpr(c); var cl = c.next();
      if (!cl || cl.value !== ')') err('ناقص ")"', c.no);
      return e;
    }
    if (t.type === 'num') { c.next(); return { type: 'num', value: t.value }; }
    if (t.type === 'kw' && t.value === 'score') { c.next(); return { type: 'var', name: 'score' }; }
    if (t.type === 'kw' && (t.value === 'coins' || t.value === 'health' || t.value === 'spare')) { c.next(); return { type: 'var', name: t.value === 'spare' ? 'spares' : t.value }; }
    if (t.type === 'id') { c.next(); return { type: 'var', name: t.value }; }
    err('مش فاهم القيمة "' + t.value + '"', c.no);
  }

  function parse(src) {
    var lines = tokenize(src);
    var i = 0, warnings = [];

    function parseBlock(stops) {
      var body = [];
      while (i < lines.length) {
        var L = lines[i];
        if (!L.toks.length) { i++; continue; }
        var t0 = L.toks[0];
        if (t0.type === 'kw' && stops.indexOf(t0.value) >= 0) return { body: body, stop: t0.value, line: L.no };
        body.push(parseStatement());
      }
      return { body: body, stop: null, line: null };
    }

    function parseStatement() {
      var L = lines[i], toks = L.toks, k = toks[0].type === 'kw' ? toks[0].value : null;
      var c = new Cursor(toks, L.no);
      c.next(); // consume the leading keyword
      var st;

      switch (k) {
        case 'world':
          st = { type: 'world', name: c.str(), line: L.no }; break;
        case 'sky':
          st = { type: 'sky', color: c.color(), line: L.no }; break;
        case 'ground':
          st = { type: 'ground', size: c.num(), color: c.color(), line: L.no }; break;
        case 'gravity':
          st = { type: 'gravity', value: c.num(), line: L.no }; break;
        case 'speed':
          st = { type: 'speed', value: c.num(), line: L.no }; break;
        case 'jump':
          st = { type: 'jump', value: c.num(), line: L.no }; break;
        case 'goal':
          st = { type: 'goal', value: c.num(), line: L.no }; break;
        case 'start':
          st = { type: 'start', pos: [c.num(), c.num(), c.num()], line: L.no }; break;
        case 'camera': {
          var t = c.peek();
          if (!t) err('محتاج نوع الكاميرا: follow أو top أو fixed', L.no);
          c.next();
          var mode = String(t.value).toLowerCase();
          if (mode === 'تابع' || mode === 'خلف') mode = 'follow';
          if (mode === 'فوق' || mode === 'علوي') mode = 'top';
          if (['follow', 'top', 'fixed'].indexOf(mode) < 0) err('نوع كاميرا مش معروف: ' + t.value + ' (follow / top / fixed)', L.no);
          var cpos = null, clook = null;
          if (!c.done() && c.peek().type === 'num') {
            cpos = [c.num(), c.num(), c.num()];
            if (!c.done() && c.peek().type === 'num') clook = [c.num(), c.num(), c.num()];
          }
          st = { type: 'camera', mode: mode, pos: cpos, look: clook, line: L.no }; break;
        }
        case 'part': {
          var pt = c.next();
          if (!pt || pt.type !== 'id' || !TYPE_ALIAS[pt.value]) {
            err('نوع الجزء مش معروف: ' + (pt ? pt.value : '') + ' (box, ball, coin, wall, platform, tree)', L.no);
          }
          var name = c.str();
          c.needKw('at', 'محتاج "at" بعد اسم الجزء (يعني فين مكانه)');
          var pos = [c.num(), c.num(), c.num()];
          var part = { type: 'part', partType: TYPE_ALIAS[pt.value], name: name, pos: pos, line: L.no };
          while (!c.done()) {
            if (c.kw('size')) part.size = [c.num(), c.num(), c.num()];
            else if (c.kw('color')) part.color = c.color();
            else if (c.kw('spin')) part.spin = c.done() ? 1 : c.num();
            else if (c.kw('bounce')) part.bounce = true;
            else if (c.kw('glow')) part.glow = true;
            else err('مش فاهم "' + c.peek().value + '" في سطر الجزء (size / color / spin / bounce / glow)', L.no);
          }
          st = part; break;
        }
        case 'when': {
          var ev;
          if (c.kw('start')) ev = { kind: 'start' };
          else if (c.kw('player')) {
            if (c.kw('touches')) ev = { kind: 'touch', name: c.str() };
            else if (c.kw('clicks')) {
              /* clicks alone = anywhere; clicks "name" = that shape only */
              ev = (c.peek() && c.peek().type === 'str') ? { kind: 'clickname', name: c.str() } : { kind: 'click' };
            }
            else if (c.kw('drags')) ev = { kind: 'drag', name: c.str() };
            else if (c.kw('jumps')) ev = { kind: 'jump' };
            else if (c.kw('falls')) ev = { kind: 'fall' };
            else err('بعد "player" محتاج: touches / clicks / drags / jumps / falls', L.no);
          }
          else if (c.kw('clean')) ev = { kind: 'clean', name: c.str() }; else if (c.kw('round')) {
            c.needKw('ends', 'محتاج "ends" بعد round');
            ev = { kind: 'roundend' };
          } else if (c.kw('score')) {
            c.needKw('is', 'محتاج "is" بعد score');
            var op = '==', val;
            if (c.kw('more')) { c.needKw('than'); op = '>='; val = c.num(); }
            else if (c.kw('less')) { c.needKw('than'); op = '<='; val = c.num(); }
            else { val = c.num(); }
            ev = { kind: 'score', op: op, value: val };
          } else err('بعد "when" محتاج start أو player أو score', L.no);

          c.needKw('do', 'محتاج "do" في آخر سطر when');
          c.end();
          i++;
          var blk = parseBlock(['end']);
          if (blk.stop !== 'end') err('نسيت "end" تقفل الـ when', L.no);
          i++;
          return { type: 'on', event: ev, body: blk.body, line: L.no };
        }
        case 'every': {
          var secs = c.num();
          if (c.isKw('seconds')) c.next();
          c.needKw('do', 'محتاج "do" في آخر سطر every');
          c.end();
          i++;
          var b2 = parseBlock(['end']);
          if (b2.stop !== 'end') err('نسيت "end" تقفل الـ every', L.no);
          i++;
          return { type: 'every', seconds: secs, body: b2.body, line: L.no };
        }
        case 'if': {
          var lhs = parseExpr(c), cmp = null, tt;
          tt = c.peek();
          if (tt && tt.type === 'op' && ['>', '<', '=', '>=', '<=', '==', '!='].indexOf(tt.value) >= 0) {
            c.next(); cmp = (tt.value === '=' || tt.value === '==') ? '==' : tt.value;
            /* the lexer gives ">" and "=" as two tokens: put ">=" and "<=" back together */
            var nx = c.peek();
            if (nx && nx.type === 'op' && nx.value === '=' && (cmp === '>' || cmp === '<')) { c.next(); cmp = cmp + '='; }
          } else if (c.kw('is')) {
            if (c.kw('not')) cmp = '!=';
            else if (c.kw('more')) { c.needKw('than'); cmp = '>'; }
            else if (c.kw('less')) { c.needKw('than'); cmp = '<'; }
            else cmp = '==';
          } else err('محتاج مقارنة: is / is not / is more than / is less than', L.no);
          var rhs = parseExpr(c);
          c.needKw('then', 'محتاج "then" بعد الشرط');
          c.end();
          i++;
          var tb = parseBlock(['else', 'end']);
          var elseBody = null;
          if (tb.stop === 'else') { i++; var eb = parseBlock(['end']); if (eb.stop !== 'end') err('نسيت "end" تقفل الـ if', L.no); i++; elseBody = eb.body; }
          else if (tb.stop === 'end') { i++; }
          else err('نسيت "end" تقفل الـ if', L.no);
          return { type: 'if', cond: { op: cmp, left: lhs, right: rhs }, then: tb.body, else: elseBody, line: L.no };
        }
        case 'say':
          st = { type: 'say', text: c.str(), line: L.no }; break;
        case 'hint':
          st = { type: 'hint', text: c.str(), line: L.no }; break;
        case 'title':
          st = { type: 'title', text: c.str(), line: L.no }; break;
        case 'sound':
          st = { type: 'sound', name: c.str(), line: L.no }; break;
        case 'roles': {
          if (c.isKw('auto')) c.next();
          st = { type: 'roles', line: L.no }; break;
        }
        case 'rotate': {
          var rotName = c.str();
          var deg = c.num();
          st = { type: 'rotate', name: rotName, degrees: deg, line: L.no }; break;
        }
        case 'role': {
          var rn = c.str();
          st = { type: 'role', name: rn, line: L.no }; break;
        }
        case 'round': {
          var rs = c.num();
          if (c.isKw('seconds')) c.next();
          st = { type: 'round', seconds: rs, line: L.no }; break;
        }
        case 'knife':
          st = { type: 'weapon', weapon: 'knife', line: L.no }; break;
        case 'gun':
          st = { type: 'weapon', weapon: 'gun', line: L.no }; break;
        case 'hit': {
          var hn = c.str();
          var hd = 1;
          if (c.peek() && c.peek().type === 'num') hd = c.num();
          st = { type: 'hit', name: hn, damage: hd, line: L.no }; break;
        }
        case 'team': {
          var tn = c.str();
          var ts = 0;
          if (c.peek() && c.peek().type === 'num') ts = c.num();
          st = { type: 'team', name: tn, score: ts, line: L.no }; break;
        }
        case 'tween': {
          var twName = c.str();
          c.needKw('to', 'محتاج "to" بعد اسم الجزء');
          var twPos = [c.num(), c.num(), c.num()];
          c.needKw('in', 'محتاج "in" وبعدها عدد الثواني');
          var twSecs = c.num();
          if (c.isKw('seconds')) c.next();
          st = { type: 'tween', name: twName, pos: twPos, seconds: twSecs, line: L.no };
          break;
        }
        case 'spin': {
          var spName = c.str();
          if (c.isKw('speed')) c.next();
          st = { type: 'spin', name: spName, value: c.num(), line: L.no };
          break;
        }
        case 'respawn':
          st = { type: 'respawn', line: L.no }; break;
        case 'checkpoint':
          st = { type: 'checkpoint', line: L.no }; break;
        case 'kill':
          if (c.isKw('player')) c.next();
          st = { type: 'kill', line: L.no }; break;
        case 'health':
          st = { type: 'health', value: c.num(), line: L.no }; break;
        case 'damage':
          st = { type: 'damage', value: c.num(), line: L.no }; break;
        case 'give': {
          if (c.isKw('spare')) { c.next(); st = { type: 'spares', delta: c.num(), line: L.no }; break; }
          if (c.isKw('coins')) c.next();
          st = { type: 'coins', delta: c.num(), line: L.no }; break;
        }
        case 'take': {
          if (c.isKw('spare')) { c.next(); st = { type: 'spares', delta: -c.num(), line: L.no }; break; }
          if (c.isKw('coins')) c.next();
          st = { type: 'coins', delta: -c.num(), line: L.no }; break;
        }
        case 'customers': {
          var cdone = false;
          if (c.kw('done')) cdone = true;
          st = cdone ? { type: 'customersdone', line: L.no } : { type: 'customers', line: L.no };
          break;
        }
        case 'dirt': {
          var dName = c.str();
          st = { type: 'dirt', name: dName, value: c.num(), line: L.no };
          break;
        }
        case 'spawn': {
          var npName = c.str();
          c.needKw('at', 'محتاج "at" وبعدها المكان');
          st = { type: 'spawn', name: npName, pos: [c.num(), c.num(), c.num()], line: L.no };
          break;
        }
        case 'npc': {
          var npcName = c.str();
          c.needKw('walk', 'محتاج "walk" بعد اسم الشخصية');
          c.needKw('to', 'محتاج "to" وبعدها المكان');
          st = { type: 'npcwalk', name: npcName, pos: [c.num(), c.num(), c.num()], line: L.no };
          break;
        }
        case 'timer': {
          var tSecs = c.num();
          if (c.isKw('seconds')) c.next();
          c.needKw('do', 'محتاج "do" في آخر سطر timer');
          c.end();
          i++;
          var tb2 = parseBlock(['end']);
          if (tb2.stop !== 'end') err('نسيت "end" تقفل الـ timer', L.no);
          i++;
          return { type: 'timer', seconds: tSecs, body: tb2.body, line: L.no };
        }
        case 'button': {
          var bLabel = c.str();
          c.needKw('do', 'محتاج "do" في آخر سطر button');
          c.end();
          i++;
          var bb = parseBlock(['end']);
          if (bb.stop !== 'end') err('نسيت "end" تقفل الـ button', L.no);
          i++;
          return { type: 'button', label: bLabel, body: bb.body, line: L.no };
        }
        case 'score': {
          var op2 = c.next();
          if (!op2 || op2.type !== 'op' || ['+', '-', '='].indexOf(op2.value) < 0) {
            err('بعد score محتاج + أو - أو = (مثال: score + 1)', L.no);
          }
          st = { type: 'score', op: op2.value, expr: parseExpr(c), line: L.no };
          break;
        }
        case 'remove':
          st = { type: 'remove', name: c.str(), line: L.no }; break;
        case 'hide':
          if (c.isKw('player')) { c.next(); st = { type: 'playerVis', on: false, line: L.no }; break; }
          st = { type: 'hide', name: c.str(), line: L.no }; break;
        case 'show':
          if (c.isKw('player')) { c.next(); st = { type: 'playerVis', on: true, line: L.no }; break; }
          st = { type: 'show', name: c.str(), line: L.no }; break;
        case 'move':
          var mvName = c.str();
          if (c.isKw('by')) c.next();
          st = { type: 'move', name: mvName, delta: [c.num(), c.num(), c.num()], line: L.no }; break;
        case 'color':
          st = { type: 'setcolor', name: c.str(), color: c.color(), line: L.no }; break;
        case 'teleport':
          if (c.isKw('player')) c.next();
          c.needKw('to', 'محتاج "to" بعد teleport');
          st = { type: 'teleport', pos: [c.num(), c.num(), c.num()], line: L.no }; break;
        case 'win':
          st = { type: 'win', line: L.no }; break;
        case 'lose':
          st = { type: 'lose', line: L.no }; break;
        case 'restart':
          st = { type: 'restart', line: L.no }; break;
        case 'boost':
          st = { type: 'boost', value: c.num(), line: L.no }; break;
        default:
          err('مش فاهم أول كلمة في السطر: "' + toks[0].value + '". شوف صفحة اللغة.', L.no);
      }

      if (st.type !== 'part') c.end();
      i++;
      return st;
    }

    var prog = parseBlock([]);
    var parts = Object.create(null);
    (function walk(list) {
      for (var a = 0; a < list.length; a++) {
        var s = list[a];
        if (s.type === 'part') parts[s.name] = s;
        if (s.type === 'on') walk(s.body);
        if (s.type === 'every') walk(s.body);
        if (s.type === 'if') { walk(s.then); if (s.else) walk(s.else); }
        if ((s.type === 'remove' || s.type === 'move' || s.type === 'hide' || s.type === 'show' || s.type === 'setcolor') && !parts[s.name]) {
          warnings.push('سطر ' + s.line + ': الجزء "' + s.name + '" مش متعرّف في الكود');
        }
        if (s.type === 'on' && s.event.kind === 'touch' && !parts[s.event.name]) {
          warnings.push('سطر ' + s.line + ': بتلمس "' + s.event.name + '" وهو مش موجود');
        }
      }
    })(prog.body);

    return { statements: prog.body, warnings: warnings, meta: META };
  }

  LZ.Lang = {
    META: META, COLORS: COLORS, PART_TYPES: PART_TYPES, KW: KW,
    parse: parse, tokenize: tokenize, SahlError: SahlError, error: err
  };

  /* ---------------- reference (Learn page) ---------------- */
  LZ.Lang.REFERENCE = [
    {
      title: 'إعدادات العالم', rows: [
        ['world "اسم اللعبة"', 'اسم اللعبة'],
        ['sky #87ceeb', 'لون السما'],
        ['ground 40 green', 'الأرض: الحجم واللون'],
        ['gravity 20', 'قوة الجذب (أكبر = تقيل)'],
        ['speed 6', 'سرعة اللاعب'],
        ['jump 9', 'قوة النطة'],
        ['start 0 1 0', 'مكان بداية اللاعب'],
        ['goal 5', 'عدد النقاط اللي تكسب بيها'],
        ['camera follow', 'الكاميرا: follow / top / fixed']
      ]
    },
    {
      title: 'الأجزاء', rows: [
        ['part box "جدار" at 4 2 0 size 1 4 1 color gray', 'مكعب'],
        ['part coin "c1" at 2 1 3', 'عملة تتلمس'],
        ['part ball "b1" at -3 2 0 color gold spin', 'كرة بتلف'],
        ['part platform "p1" at 0 3 -5 size 6 0.5 6', 'منصة تقف عليها'],
        ['part wall "w1" at 0 2 8 size 8 4 1', 'حيطة تسد الطريق'],
        ['part tree "t1" at 6 0 -6', 'شجرة']
      ]
    },
    {
      title: 'الأحداث', rows: [
        ['when start do ... end', 'أول ما اللعبة تبدأ'],
        ['when player touches "c1" do ... end', 'لما اللاعب يلمس جزء'],
        ['when player clicks do ... end', 'لما يدوس بماوس'],
        ['when player jumps do ... end', 'لما ينط'],
        ['when player falls do ... end', 'لما يقع من العالم'],
        ['when score is 5 do ... end', 'لما النقاط توصل رقم'],
        ['every 3 seconds do ... end', 'كل كام ثانية']
      ]
    },
    {
      title: 'الأوامر', rows: [
        ['score + 1', 'زوّد نقطة'],
        ['score = 0', 'صفّر النقاط'],
        ['say "برافو!"', 'رسالة على الشاشة'],
        ['remove "c1"', 'شيل الجزء'],
        ['hide "c1" / show "c1"', 'خبّي / اظهر'],
        ['move "b1" by 0 1 0', 'حرّك الجزء'],
        ['color "b1" red', 'غيّر اللون'],
        ['teleport player to 0 1 0', 'انقل اللاعب'],
        ['boost 1.6', 'سرعة زيادة مؤقتة'],
        ['win / lose / restart', 'كسبت / خسرت / من الأول']
      ]
    },
    {
      title: 'الشروط والحساب', rows: [
        ['if score is 3 then ... end', 'لو الشرط صح'],
        ['if score is more than 2 then ... else ... end', 'لو أكبر من'],
        ['if score is not 0 then ... end', 'لو مش يساوي'],
        ['score + (2 * 3)', 'حساب: + - * / وأقواس']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
