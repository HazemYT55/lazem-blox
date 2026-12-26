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
    ramp: ['ramp', 'wedge', 'منحدر', 'زحلوقة'],
    cylinder: ['cylinder', 'اسطوانة', 'برميل'],
    ball: ['ball', 'كرة', 'كورة'],
    coin: ['coin', 'عملة', 'عمله'],
    wall: ['wall', 'حيطة', 'جدار'],
    platform: ['platform', 'منصة', 'بلاطة'],
    tree: ['tree', 'شجرة'],
    cone: ['cone', 'مخروط', 'برج'],
    stairs: ['stairs', 'سلم', 'درج'],
    pillar: ['pillar', 'عمود'],
    ring: ['ring', 'حلقة', 'دائرة'],
    person: ['person', 'شخص']
  };

  var SKIES = {
    day: '#87ceeb', نهار: '#87ceeb',
    sunset: '#ff9e6b', غروب: '#ff9e6b',
    night: '#101a34', ليل: '#101a34',
    space: '#05060f', فضاء: '#05060f',
    desert: '#e8c88a', صحرا: '#e8c88a'
  };

  var KW = {
    world: ['world', 'عالم'],
    sky: ['sky', 'سماء', 'سما'],
    ground: ['ground', 'أرض', 'ارض', 'أرضية'],
    gravity: ['gravity', 'جاذبية', 'جذب'],
    start: ['start', 'بداية', 'ابدأ'],
    setspawn: ['setspawn', 'نقطة_الرجوع'],
    look: ['look', 'شكل'],
    shirt: ['shirt', 'قميص'],
    pants: ['pants', 'بنطلون'],
    skin: ['skin', 'بشرة'],
    hair: ['hair', 'شعر'],
    hat: ['hat', 'قبعة'],
    goal: ['goal', 'هدف'],
    alarm: ['alarm', 'إنذار'],
    full: ['full', 'كامل'],
    speed: ['speed', 'سرعة'],
    jump: ['jump', 'قفزة', 'نطة'],
    camera: ['camera', 'كاميرا'],
    part: ['part', 'جزء', 'قطعة'],
    gui: ['gui', 'واجهة'],
    items: ['items', 'عناصر'],
    tapkw: ['tap', 'لمسة'],
    auto: ['auto', 'تلقائي', 'لوحده'],
    spawner: ['spawner', 'مولّد', 'نزّل_كل'],
    follow: ['follow', 'يتبع', 'ورايا'],
    weld: ['weld', 'مربوط', 'مع_اللاعب'],
    checkpoint: ['checkpoint', 'تشيك_بوينت', 'علامة_حفظ'],
    hold: ['hold', 'امسك'],
    lift: ['lift', 'مصعد', 'يرفع'],
    liftspeed: ['liftspeed', 'سرعة_المصعد'],
    shield: ['shield', 'درع', 'حماية'],
    stopat: ['stopat', 'يقف_عند', 'مسافة'],
    shoot: ['shoot', 'نار', 'يقذف'],
    shootspeed: ['shootspeed', 'سرعة_القذيفة'],
    holds: ['holds', 'يمسك'],
    releases: ['releases', 'يسيب', 'يسيبه'],
    path: ['path', 'مسار', 'درب'],
    pace: ['pace', 'بسرعة'],
    knock: ['knock', 'ترمي', 'بعّد'],
    number: ['number', 'رقم', 'أرقام'],
    group: ['group', 'مجموعة', 'جروب'],
    talk: ['talk', 'كلام', 'يقول'],
    seat: ['seat', 'كرسي', 'قعدة'],
    button: ['button', 'زرار'],
    flash: ['flash', 'وميض'],
    portal: ['portal', 'بورتال', 'انتقال'],
    yes: ['yes', 'أيوه', 'نعم'],
    no: ['no', 'لأ'],
    icon: ['icon', 'ايقونة', 'أيقونة'],
    row: ['row', 'صف'],
    font: ['font', 'خط'],
    max: ['max', 'أقصى'],
    textcolor: ['textcolor', 'لون_الخط'],
    taps: ['taps', 'يضغط'],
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
    revive: ['revive', 'احيا', 'يرجّع'],
    armor: ['armor', 'درع_البوس', 'دروع'],
    broken: ['broken', 'اتكسر', 'مكسور'],
    countkw: ['count', 'عدّ', 'عد'],
    varkw: ['var', 'متغير'],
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
    shoots: ['shoots', 'يضرب', 'يطلق'],
    regen: ['regen', 'يتشفي', 'يشفي_نفسه'],
    ammo: ['ammo', 'رصاص', 'طلقات'],
    key: ['key', 'مفتاح'],
    locked: ['locked', 'مقفول'],
    unlocks: ['unlocks', 'اتفتح'],
    dodge: ['dodge', 'يتفادى', 'يتهرب'],
    dodges: ['dodges', 'اتفادى', 'اتهرب'],
    wave: ['wave', 'waves', 'موجة'],
    starts: ['starts', 'تبدأ'],
    summon: ['summon', 'استدعي'],
    attack: ['attack', 'يهاجم', 'عض'],
    bites: ['bites', 'بيعض'],
    weather: ['weather', 'طقس', 'جو'],
    buy: ['buy', 'اشتري'],
    cost: ['cost', 'تكلفة'],
    lap: ['lap', 'لفة'],
    laps: ['laps', 'لفات'],
    types: ['types', 'يكتب'],
    unlockkw: ['unlock', 'افتح_بالمفتاح'],
    owned: ['owned', 'شاريها', 'ملكي'],
    healed: ['healed', 'اتشفي', 'اتعالج'],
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
    done: ['done', 'تم'],
    /* ---- v15: parts with their own properties and behaviours ---- */
    opacity: ['opacity', 'شفافية', 'شفاف'],
    nocollide: ['nocollide', 'noclip', 'بلا_تصادم'],
    zone: ['zone', 'منطقة'],
    enters: ['enters', 'يدخل'],
    leaves: ['leaves', 'يخرج'],
    light: ['light', 'ضوء'],
    label: ['label', 'تسمية'],
    pad: ['pad', 'منطاط'],
    belt: ['belt', 'سير', 'conveyor'],
    hp: ['hitpoints', 'hp', 'حياة'],
    heal: ['heal', 'علاج'],
    metal: ['metal', 'معدن'],
    neon: ['neon', 'نيون'],
    pattern: ['pattern', 'نقشة'],
    value: ['value', 'قيمة'],
    patrol: ['patrol', 'دورية'],
    chase: ['chase', 'طارد'],
    orbit: ['orbit', 'يدور'],
    bob: ['bob', 'طوف'],
    hud: ['hud', 'شاشة'],
    countdown: ['countdown', 'عداد'],
    setkw: ['set', 'خلي'],
    letkw: ['let', 'متغير'],
    freeze: ['freeze', 'جمد'],
    unfreeze: ['unfreeze', 'فك'],
    shake: ['shake', 'هز'],
    spark: ['spark', 'شرر'],
    near: ['near', 'قريب'],
    within: ['within', 'مسافة'],
    dies: ['dies', 'مات'],
    joins: ['joins', 'انضم'],
    radius: ['radius', 'نصف_قطر'],
    amount: ['amount', 'مقدار'],
    clear: ['clear', 'فضي'],
    time: ['time', 'وقت'],
    fade: ['fade', 'خفف'],
    open: ['open', 'افتح'],
    random: ['random', 'عشوائي'],
    andkw: ['and', 'و'],
    orkw: ['or', 'أو'],
    close: ['close', 'اقفل'],
    change: ['change', 'غير', 'بدل'],
    blast: ['blast', 'انفجار'],
    sight: ['sight', 'نظر'],
    hide: ['hide', 'اختباء'],
    beam: ['beam', 'كشاف'],
    carry: ['carry', 'حط', 'هات'],
    drop: ['drop', 'شيل'],
    has: ['has', 'معايا'],
    usekw: ['use', 'استخدم'],
    uses: ['uses', 'يستخدم'],
    onpart: ['on', 'على'],
    keepkw: ['keep', 'خلي', 'خلّي', 'احفظ'],
    levelkw: ['level', 'مرحلة'],
    nextkw: ['next', 'بعدين'],
    withkw: ['with', 'بـ'],
    anypart: ['any', 'أي'],
    itemcount: ['amount', 'كام', 'كمية'],
    allof: ['all', 'الكل'],
    gets: ['gets', 'خد'],
    throwstone: ['throw', 'ارمي', 'ارم'],
    hears: ['hears', 'سمع'],
    hides: ['hides', 'استخبى'],
    unhides: ['unhides', 'بان'],
    spots: ['spots', 'شافك'],
    explode: ['explode', 'فجر'],
    combo: ['combo', 'كومبو'],
    save: ['save', 'احفظ'],
    badges: ['badges', 'شارات'],
    saved: ['saved', 'محفوظ'],
    badge: ['badge', 'شارة'],
    teleportpart: ['teleportpart', 'انقل_الجزء']
  };

  var ALIAS = Object.create(null);
  (function () {
    for (var canon in KW) for (var j = 0; j < KW[canon].length; j++) ALIAS[KW[canon][j]] = canon;
  })();
  /* set "بوس" speed 10 — the properties a game can change while it runs */
  var PROPS = {
    speed: ['speed', 'سرعة', 'حركة'],
    pace: ['pace', 'خطوة'],
    follow: ['follow', 'مسافة'],
    damage: ['damage', 'ضرر'],
    knock: ['knock', 'دفع'],
    dodge: ['dodge', 'تفادي'],
    shoot: ['shoot', 'نار', 'اطلاق'],
    shootspeed: ['shootspeed', 'سرعة_الرصاص'],
    attack: ['attack', 'هجوم'],
    regen: ['regen', 'شفاء'],
    armor: ['armor', 'درع'],
    hp: ['hp', 'دم', 'صحة'],
    color: ['color', 'لون']
  };
  var PROP_ALIAS = Object.create(null);
  (function () {
    for (var pk in PROPS) for (var pj = 0; pj < PROPS[pk].length; pj++) PROP_ALIAS[PROPS[pk][pj]] = pk;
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
      if ('+-*/=(),<>%'.indexOf(c) >= 0) {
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
    while ((t = c.peek()) && t.type === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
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
    if (t.type === 'str') { c.next(); return { type: 'str', value: String(t.value) }; }
    if (t.type === 'kw' && t.value === 'score') { c.next(); return { type: 'var', name: 'score' }; }
    if (t.type === 'kw' && t.value === 'combo') { c.next(); return { type: 'var', name: 'combo' }; }
    if (t.type === 'kw' && t.value === 'badges') { c.next(); return { type: 'var', name: 'badges' }; }
    if (t.type === 'kw' && (t.value === 'alarm' || t.value === 'hidden')) { c.next(); return { type: 'var', name: t.value }; }
    if (t.type === 'kw' && t.value === 'saved') {
      /* saved "فلوس" — a number this game kept from the last time it was played */
      c.next();
      return { type: 'saved', key: c.str() };
    }
    if (t.type === 'kw' && (t.value === 'coins' || t.value === 'health' || t.value === 'spare')) { c.next(); return { type: 'var', name: t.value === 'spare' ? 'spares' : t.value }; }
    if (t.type === 'kw' && t.value === 'time') { c.next(); return { type: 'var', name: 'time' }; }
    if (t.type === 'kw' && t.value === 'laps') {
      /* `laps` reads the lap counter the lap markers fill */
      c.next();
      return { type: 'var', name: 'لفات' };
    }
    if (t.type === 'kw' && t.value === 'has') {
      /* has "سيف" reads as 1 while the player carries it;
         has "ذهب" 3 reads as 1 only when he carries at least three */
      c.next();
      var hasName = c.str(), hasN = 1;
      if (c.peek() && c.peek().type === 'num') hasN = Math.max(1, Math.floor(c.num()));
      return { type: 'has', name: hasName, count: hasN };
    }
    if (t.type === 'kw' && t.value === 'itemcount') {
      /* amount "ذهب" reads how many of it the bag holds */
      c.next();
      return { type: 'amount', name: c.str() };
    }
    if (t.type === 'kw' && t.value === 'owned') {
      /* owned "سيف" reads as 1 after the player bought it, 0 before */
      c.next();
      return { type: 'owned', name: c.str() };
    }
    if (t.type === 'kw' && t.value === 'random') {
      c.next();
      var rMin = c.num(), rMax = c.num();
      return { type: 'rand', min: rMin, max: rMax };
    }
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
        case 'unlockkw': {
          st = { type: 'unlock', name: c.str(), line: L.no }; break;
        }
        case 'carry': {
          /* carry "ذهب" 3 — the number is how many go in the bag (default 1) */
          var carName = c.str(), carN = 1, carKeep = false;
          if (c.peek() && c.peek().type === 'num') carN = Math.max(1, Math.floor(c.num()));
          if (c.kw('keepkw')) carKeep = true;
          st = { type: 'give', name: carName, count: carN, keep: carKeep, line: L.no }; break;
        }
        case 'levelkw': {
          /* level 2 do ... end — another stage of the same game */
          var lvN = Math.max(2, Math.floor(c.num()));
          c.needKw('do', 'محتاج "do" بعد رقم المرحلة: level 2 do');
          c.end();
          i++;
          var lvBody = parseBlock(['end']);
          if (lvBody.stop !== 'end') err('نسيت "end" تقفل المرحلة', L.no);
          i++;
          return { type: 'level', n: lvN, body: lvBody.body, line: L.no };
        }
        case 'nextkw': {
          /* next level — go to the next stage */
          c.needKw('levelkw', 'محتاج كلمة level بعد next: next level');
          st = { type: 'nextlevel', line: L.no }; break;
        }
        case 'usekw': {
          /* use "سيف"  /  use "مفتاح" on "باب" — run what the game does with that item */
          var useCmdName = c.str(), useCmdOn = null;
          if (c.kw('onpart')) useCmdOn = c.str();
          st = { type: 'useitem', name: useCmdName, target: useCmdOn, line: L.no }; break;
        }
        case 'drop': {
          /* drop "ذهب" 2 takes two out; drop "ذهب" all empties that stack */
          var drName = c.str(), drN = 1;
          if (c.peek() && c.peek().type === 'kw' && c.peek().value === 'allof') { c.next(); drN = 'all'; }
          else if (c.peek() && c.peek().type === 'num') drN = Math.max(1, Math.floor(c.num()));
          st = { type: 'drop', name: drName, count: drN, line: L.no }; break;
        }
        case 'buy': {
          /* buy "سيف" cost 10  /  buy "سيف" with "ذهب" 3 — coins, or gold from the bag */
          var buyName = c.str();
          var buyCost = 0, buyWith = null, buyCount = 1;
          if (c.kw('withkw')) {
            buyWith = c.str();
            if (c.peek() && c.peek().type === 'num') buyCount = Math.max(1, Math.floor(c.num()));
          }
          else if (c.kw('cost')) buyCost = c.num();
          else if (c.peek() && c.peek().type === 'num') buyCost = c.num();
          st = { type: 'buy', name: buyName, cost: buyCost, pay: buyWith, count: buyCount, line: L.no }; break;
        }
        case 'weather': {
          var wTok = c.next();
          var wKind = wTok ? String(wTok.value).toLowerCase() : 'clear';
          var wMap = { rain: 'rain', 'مطر': 'rain', snow: 'snow', 'تلج': 'snow', 'ثلج': 'snow',
                       clear: 'clear', 'صافي': 'clear', none: 'clear' };
          st = { type: 'weather', kind: wMap[wKind] || 'clear', line: L.no }; break;
        }
        case 'sky': {
          var skyTok = c.peek();
          if (skyTok && skyTok.type === 'id' && SKIES[skyTok.value.toLowerCase()]) {
            c.next();
            st = { type: 'sky', color: SKIES[skyTok.value.toLowerCase()], preset: skyTok.value, line: L.no };
          } else {
            st = { type: 'sky', color: c.color(), line: L.no };
          }
          break;
        }
        case 'ground':
          st = { type: 'ground', size: c.num(), color: c.color(), line: L.no }; break;
        case 'gravity':
          st = { type: 'gravity', expr: parseExpr(c), line: L.no }; break;
        case 'speed':
          st = { type: 'speed', expr: parseExpr(c), line: L.no }; break;
        case 'jump':
          st = { type: 'jump', expr: parseExpr(c), line: L.no }; break;
        case 'goal':
          st = { type: 'goal', value: c.num(), line: L.no }; break;
        case 'alarm':
          st = { type: 'alarm', value: c.num(), line: L.no }; break;
        case 'start':
          st = { type: 'start', pos: [c.num(), c.num(), c.num()], line: L.no }; break;
        case 'setspawn': {
          /* setspawn 0 1 0   or   setspawn "علم" - the second one follows the part, even a moving one */
          var spTok = c.peek();
          if (spTok && spTok.type === 'str') st = { type: 'setspawn', part: c.str(), line: L.no };
          else st = { type: 'setspawn', pos: [c.num(), c.num(), c.num()], line: L.no };
          break;
        }
        case 'look': {
          var lw = c.next();
          var what = lw ? lw.value : '';
          if (what === 'shirt' || what === 'pants' || what === 'skin') {
            st = { type: 'look', what: what, color: c.color(), line: L.no }; break;
          }
          if (what === 'hair' || what === 'hat') {
            var lv = c.next();
            st = { type: 'look', what: what, value: lv ? String(lv.value).toLowerCase() : 'none', line: L.no }; break;
          }
          err('بعد look محتاج: shirt / pants / skin / hair / hat', L.no);
        }
        case 'camera': {
          var t = c.peek();
          if (!t) err('محتاج نوع الكاميرا: follow أو top أو fixed', L.no);
          c.next();
          var mode = String(t.value).toLowerCase();
          if (mode === 'تابع' || mode === 'خلف') mode = 'follow';
          if (mode === 'فوق' || mode === 'علوي') mode = 'top';
          if (mode === 'قريب') mode = 'close';
          if (mode === 'بعيد') mode = 'far';
          if (mode === 'اول' || mode === 'أول') mode = 'first';
          if (['follow', 'top', 'fixed', 'close', 'far', 'first'].indexOf(mode) < 0) err('نوع كاميرا مش معروف: ' + t.value + ' (follow / close / far / first / top / fixed)', L.no);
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
            err('نوع الجزء مش معروف: ' + (pt ? pt.value : '') + ' (box, ball, coin, wall, platform, tree, cone, stairs, pillar, ring)', L.no);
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
            else if (c.kw('metal')) part.metal = true;
            else if (c.kw('neon')) part.neon = true;
            else if (c.kw('speed')) part.speed = c.num();
            else if (c.kw('gravity')) part.gravity = c.num();
            else if (c.kw('kill')) part.kill = true;
            else if (c.kw('pattern')) {
              var pTok = c.next();
              var pKind = pTok ? String(pTok.value).toLowerCase() : 'stripes';
              if (pKind === 'خطوط') pKind = 'stripes';
              if (pKind === 'مربعات') pKind = 'checker';
              if (pKind === 'نقط') pKind = 'dots';
              if (pKind === 'طوب') pKind = 'bricks';
              if (pKind === 'خشب') pKind = 'wood';
              if (pKind === 'نجيلة' || pKind === 'عشب') pKind = 'grass';
              if (pKind === 'بلاط') pKind = 'tiles';
              if (['stripes', 'checker', 'dots', 'bricks', 'wood', 'grass', 'tiles'].indexOf(pKind) < 0) err('النقشة تكون: stripes / checker / dots / bricks / wood / grass / tiles', L.no);
              part.pattern = pKind;
              if (c.peek() && (c.peek().type === 'color' || (c.peek().type === 'id' && COLORS[c.peek().value.toLowerCase()]))) part.patternColor = c.color();
            }
            else if (c.kw('opacity')) part.opacity = c.num();
            else if (c.kw('nocollide')) part.nocollide = true;
            else if (c.kw('beam')) { part.beam = true; }
            else if (c.kw('hide')) { part.hide = true; part.zone = true; part.nocollide = true; if (part.opacity === undefined) part.opacity = 0.55; }
            else if (c.kw('zone')) { part.zone = true; part.nocollide = true; if (part.opacity === undefined) part.opacity = 0.25; }
            else if (c.kw('sound')) part.sound = c.str();
            else if (c.kw('talk')) part.talk = c.str();
            else if (c.kw('seat')) { part.seat = true; part.nocollide = true; }
            else if (c.kw('button')) part.button = true;
            else if (c.kw('portal')) { part.portal = c.str(); part.nocollide = true; }
            else if (c.kw('light')) part.light = true;
            else if (c.kw('label')) part.label = c.str();
            else if (c.kw('damage')) part.damage = c.num();
            else if (c.kw('heal')) part.heal = c.num();
            else if (c.kw('value')) part.value = c.num();
            else if (c.kw('pad')) part.pad = (c.peek() && c.peek().type === 'num') ? c.num() : 14;
            else if (c.kw('belt')) part.belt = c.num();
            else if (c.kw('hp')) part.hp = c.num();
            else if (c.kw('spawner')) part.spawner = c.num();
            else if (c.kw('follow')) part.follow = (c.peek() && c.peek().type === 'num') ? c.num() : 3;
            else if (c.kw('weld')) part.weld = true;
            else if (c.kw('stopat')) part.stopAt = c.num();
            else if (c.kw('shield')) part.shield = (c.peek() && c.peek().type === 'num') ? c.num() : 8;
            else if (c.kw('shoot')) part.shoot = (c.peek() && c.peek().type === 'num') ? c.num() : 2;
            else if (c.kw('shootspeed')) part.shootSpeed = c.num();
            else if (c.kw('lift')) {
              part.lift = c.str();
              if (part.liftSpeed === undefined) part.liftSpeed = 4;
            }
            else if (c.kw('liftspeed')) part.liftSpeed = c.num();
            else if (c.kw('armor')) part.armor = c.num();
            else if (c.kw('regen')) part.regen = c.num();
            else if (c.kw('key')) part.keyFor = c.str();
            else if (c.kw('locked')) part.locked = true;
            else if (c.kw('lap')) part.lap = true;
            else if (c.kw('dodge')) part.dodge = (c.peek() && c.peek().type === 'num') ? c.num() : 2;
            else if (c.kw('wave')) part.waves = c.num();
            else if (c.kw('ammo')) part.ammoGive = c.num();
            else if (c.kw('attack')) part.attack = (c.peek() && c.peek().type === 'num') ? c.num() : 1;
            else if (c.kw('summon')) {
              /* summon "مساعد" every 4 — the boss calls helpers */
              part.summonName = c.str();
              if (c.kw('every')) part.summonEvery = c.num();
              else part.summonEvery = 4;
            }
            else if (c.kw('countkw')) part.countName = c.str();
            else if (c.kw('checkpoint')) { part.checkpoint = true; part.nocollide = true; if (part.opacity === undefined) part.opacity = 0.6; }
            else if (c.kw('path')) {
              /* a part that glides between waypoints, like a Roblox moving platform */
              var wpts = [];
              while (c.peek() && c.peek().type === 'str') wpts.push(c.str());
              if (wpts.length < 2) err('بعد path محتاج نقطتين على الأقل، وكل نقطة 3 أرقام: path "0 5 0" "20 5 0"', L.no);
              part.path = wpts.map(function (ws) {
                var bits = String(ws).trim().split(/\s+/);
                if (bits.length < 3) err('كل نقطة في path تكون 3 أرقام (س ص ع) زي "0 5 0"', L.no);
                var v = [Number(bits[0]), Number(bits[1]), Number(bits[2])];
                if (isNaN(v[0]) || isNaN(v[1]) || isNaN(v[2])) err('النقطة في path فيها رقم مش صح: "' + ws + '"', L.no);
                return v;
              });
            }
            else if (c.kw('pace')) part.pace = c.num();
            else if (c.kw('knock')) part.knock = c.num();
            else if (c.kw('blast')) part.blast = c.num();
            else if (c.kw('sight')) part.sight = c.num();
            else if (c.kw('group')) part.group = c.str();
            else if (c.kw('max')) part.spawnMax = c.num();
            else if (c.kw('respawn')) part.respawn = c.num();
            else if (c.kw('rotate')) part.rotate = c.num();
            else if (part.pattern && !part.patternColor && c.peek() && (c.peek().type === 'color' || (c.peek().type === 'id' && COLORS[String(c.peek().value).toLowerCase()]))) part.patternColor = c.color();
            else err('مش فاهم "' + c.peek().value + '" في سطر الجزء. الزيادات: size / color / pattern / spin / bounce / glow / metal / neon / opacity / nocollide / zone / seat / button / portal / sound / talk / light / label / damage / heal / value / pad / belt / hp / spawner / max / follow / weld / checkpoint / lift / liftspeed / shield / shoot / shootspeed / stopat / count / armor / regen / key / locked / lap / dodge / wave / ammo / summon / attack / path / pace / knock / blast / sight / hide / beam / group / speed / gravity / kill / respawn / rotate', L.no);
          }
          st = part; break;
        }
        case 'when': {
          var ev;
          if (c.kw('start')) ev = { kind: 'start' };
          else if (c.kw('player')) {
            if (c.kw('touches')) {
              var touchTok = c.peek();
              if (touchTok && touchTok.type === 'str') ev = { kind: 'touch', name: c.str() };
              else if (touchTok && touchTok.type === 'id' && TYPE_ALIAS[touchTok.value]) {
                /* `when player touches coin do` - every coin, without repeating the block */
                c.next();
                ev = { kind: 'touchtype', partType: TYPE_ALIAS[touchTok.value] };
              } else if (touchTok && touchTok.type === 'id') {
                /* a part name without quotes still works: `when player touches وحش do` */
                c.next();
                ev = { kind: 'touch', name: String(touchTok.value) };
              } else err('بعد touches محتاج اسم الجزء بين علامات تنصيص، أو نوعه: box / coin / ball / ramp ...', L.no);
            }
            else if (c.kw('clicks')) {
              /* clicks alone = anywhere; clicks "name" = that shape only */
              ev = (c.peek() && c.peek().type === 'str') ? { kind: 'clickname', name: c.str() } : { kind: 'click' };
            }
            else if (c.kw('drags')) ev = { kind: 'drag', name: c.str() };
            else if (c.kw('taps')) ev = { kind: 'tap', name: c.str() };
            else if (c.kw('holds')) ev = { kind: 'hold', name: c.str() };
            else if (c.kw('releases')) ev = { kind: 'release', name: c.str() };
            else if (c.kw('enters')) ev = { kind: 'enter', name: c.str() };
            else if (c.kw('leaves')) ev = { kind: 'leave', name: c.str() };
            else if (c.kw('jumps')) ev = { kind: 'jump' };
            else if (c.kw('falls')) ev = { kind: 'fall' };
            else if (c.kw('shoots')) {
              /* when player shoots do   /   when player shoots "وحش" do */
              ev = (c.peek() && c.peek().type === 'str') ? { kind: 'shoot', name: c.str() } : { kind: 'shootany' };
            }
            else if (c.kw('laps')) ev = { kind: 'lap' };
            else if (c.kw('gets')) ev = { kind: 'gets', name: c.str() };
            else if (c.kw('uses')) {
              /* when player uses "مفتاح" do ...  /  ... on "باب" do ... */
              var useEvName = c.str(), useEvOn = null;
              if (c.kw('onpart')) useEvOn = c.str();
              ev = { kind: 'uses', name: useEvName, on: useEvOn };
            }
            else if (c.kw('hides')) ev = { kind: 'hides' };
            else if (c.kw('unhides')) ev = { kind: 'unhides' };
            else if (c.kw('types')) ev = { kind: 'typed', code: c.str() };
            else if (c.kw('dies')) ev = { kind: 'dies' };
            else if (c.kw('joins')) ev = { kind: 'join' };
            else if (c.kw('near')) {
              var nName = c.str();
              var nRad = 4;
              if (c.kw('within')) nRad = c.num();
              ev = { kind: 'near', name: nName, radius: nRad };
            }
            else err('بعد "player" محتاج: touches / enters / leaves / taps / holds / releases / clicks / drags / jumps / falls / dies / joins / near / shoots / laps / types / hides / unhides', L.no);
          }
          else if (c.peek() && c.peek().type === 'str') {
            /* when "وحش" dies do   /   when "وحش" hp is less than 6 do */
            var pdName = c.str();
            if (c.isKw('armor')) {
              c.next();
              c.needKw('is', 'محتاج "is" بعد armor');
              c.needKw('broken', 'محتاج "broken": when "بوس" armor is broken do');
              ev = { kind: 'armorbreak', name: pdName };
            } else if (c.isKw('hp')) {
              c.next();
              c.needKw('is', 'محتاج "is" بعد hp');
              var hpOp = '<';
              if (c.kw('less')) { c.needKw('than'); hpOp = '<'; }
              else if (c.kw('more')) { c.needKw('than'); hpOp = '>'; }
              else if (c.kw('not')) { c.next(); hpOp = '<'; }
              var hpVal = c.num();
              ev = { kind: 'parthp', name: pdName, op: hpOp, value: hpVal };
            } else if (c.kw('bites')) {
              /* when "كلب" bites do — a pet hit an enemy */
              ev = { kind: 'petbite', name: pdName };
            } else if (c.kw('hears')) {
              /* when "حارس" hears "حجر" do — a thrown noise pulled this guard away */
              var stn = c.str();
              ev = { kind: 'hears', name: pdName, stone: stn };
            } else if (c.kw('spots')) {
              /* when "حارس" spots you do — a guard saw the player */
              c.next();
              if (c.isKw('you')) c.next();
              ev = { kind: 'spotted', name: pdName };
            } else if (c.kw('dodges')) {
              /* when "وحش" dodges do — it hopped out of the way of a shot */
              ev = { kind: 'dodge', name: pdName };
            } else if (c.kw('unlocks')) {
              /* when "باب" unlocks do — the key was picked up and this door opened */
              ev = { kind: 'unlock', name: pdName };
            } else if (c.kw('healed')) {
              /* when "وحش" healed do — the part is back to full health */
              ev = { kind: 'healed', name: pdName };
            } else {
              c.needKw('dies', 'محتاج "dies" بعد اسم الجزء: when "وحش" dies do');
              ev = { kind: 'partdies', name: pdName };
            }
          }
          else if (c.kw('levelkw')) {
            /* when level starts do ... end */
            c.needKw('starts', 'محتاج "starts": when level starts do');
            ev = { kind: 'levelstart' };
          }
          else if (c.kw('anypart')) {
            /* when any part dies do ... end — loot for every enemy, without naming each one */
            c.needKw('part', 'محتاج كلمة part بعد any: when any part dies do');
            c.needKw('dies', 'محتاج "dies": when any part dies do');
            ev = { kind: 'partdiesany' };
          }
          else if (c.kw('wave')) {
            /* when wave starts do ... end   /   when wave ends do ... end */
            if (c.kw('starts')) ev = { kind: 'wavestart' };
            else if (c.kw('ends')) ev = { kind: 'waveend' };
            else err('بعد wave محتاج starts أو ends: when wave starts do', L.no);
          }
          else if (c.kw('timer')) {
            c.needKw('ends', 'محتاج "ends" بعد timer');
            ev = { kind: 'timerend' };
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
          } else if (c.kw('alarm')) {
            c.needKw('is', 'محتاج "is" بعد alarm');
            if (c.kw('full')) ev = { kind: 'alarmfull' };
            else ev = { kind: 'alarmnum', value: c.num() };
          } else err('بعد "when" محتاج start أو player أو score أو alarm أو "اسم جزء" dies', L.no);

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
          /* `if near "c1" within 3 then` — a distance check without an event */
          if (c.kw('near')) {
            var ifName = c.str();
            var ifRad = 4;
            if (c.kw('within')) ifRad = c.num();
            c.needKw('then', 'محتاج "then" بعد الشرط');
            c.end();
            i++;
            var nb = parseBlock(['else', 'end']);
            var nElse = null;
            if (nb.stop === 'else') { i++; var neb = parseBlock(['end']); if (neb.stop !== 'end') err('نسيت "end" تقفل الـ if', L.no); i++; nElse = neb.body; }
            else if (nb.stop === 'end') { i++; }
            else err('نسيت "end" تقفل الـ if', L.no);
            return { type: 'ifnear', name: ifName, radius: ifRad, then: nb.body, else: nElse, line: L.no };
          }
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
          } else if (c.isKw('then')) {
            /* a bare value works as a true/false check: if owned "سيف" then */
            cmp = '!=';
          } else err('محتاج مقارنة: is / is not / is more than / is less than', L.no);
          var rhs = (cmp === '!=' && c.isKw('then')) ? { type: 'num', value: 0 } : parseExpr(c);
          var cond = { op: cmp, left: lhs, right: rhs };
          /* and / or chain: `if score is more than 2 and score is less than 5 then` */
          while (c.isKw('andkw') || c.isKw('orkw')) {
            var joinOp = c.isKw('andkw') ? 'and' : 'or';
            c.next();
            var l2 = parseExpr(c), c2 = null;
            var t2 = c.peek();
            if (t2 && t2.type === 'op' && ['>', '<', '=', '>=', '<=', '==', '!='].indexOf(t2.value) >= 0) {
              c.next(); c2 = (t2.value === '=' || t2.value === '==') ? '==' : t2.value;
              var nx2 = c.peek();
              if (nx2 && nx2.type === 'op' && nx2.value === '=' && (c2 === '>' || c2 === '<')) { c.next(); c2 = c2 + '='; }
            } else if (c.kw('is')) {
              if (c.kw('not')) c2 = '!=';
              else if (c.kw('more')) { c.needKw('than'); c2 = '>'; }
              else if (c.kw('less')) { c.needKw('than'); c2 = '<'; }
              else c2 = '==';
            } else c2 = '==';
            var r2 = parseExpr(c);
            cond = { op: joinOp, left: cond, right: { op: c2, left: l2, right: r2 } };
          }
          c.needKw('then', 'محتاج "then" بعد الشرط');
          c.end();
          i++;
          var tb = parseBlock(['else', 'end']);
          var elseBody = null;
          if (tb.stop === 'else') { i++; var eb = parseBlock(['end']); if (eb.stop !== 'end') err('نسيت "end" تقفل الـ if', L.no); i++; elseBody = eb.body; }
          else if (tb.stop === 'end') { i++; }
          else err('نسيت "end" تقفل الـ if', L.no);
          return { type: 'if', cond: cond, then: tb.body, else: elseBody, line: L.no };
        }
        case 'flash':
          st = { type: 'flash', name: c.str(), line: L.no }; break;
        case 'say':
          if (c.peek() && c.peek().type === 'str') st = { type: 'say', text: c.str(), line: L.no };
          else st = { type: 'say', expr: parseExpr(c), line: L.no };
          break;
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
        case 'knife': {
          var kd = 2;
          if (c.peek() && c.peek().type === 'num') kd = c.num();
          var ka = 0;
          if (c.kw('ammo')) ka = c.num();
          st = { type: 'weapon', weapon: 'knife', damage: kd, ammo: ka, line: L.no }; break;
        }
        case 'gun': {
          var gd = 1;
          if (c.peek() && c.peek().type === 'num') gd = c.num();
          var ga = 0;
          if (c.kw('ammo')) ga = c.num();
          st = { type: 'weapon', weapon: 'gun', damage: gd, ammo: ga, line: L.no }; break;
        }
        case 'hit': {
          var hn = c.str();
          var hd = 1;
          if (c.peek() && c.peek().type === 'num') hd = c.num();
          st = { type: 'hit', name: hn, damage: hd, line: L.no }; break;
        }
        case 'team': {
          var tn = c.str();
          var ts = 0, top = '=';
          if (c.peek() && (c.peek().value === '+' || c.peek().value === '-')) {
            top = String(c.next().value);
            ts = (c.peek() && c.peek().type === 'num') ? c.num() : 1;
          } else if (c.peek() && c.peek().type === 'num') ts = c.num();
          st = { type: 'team', name: tn, score: ts, op: top, line: L.no }; break;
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
          st = { type: 'coins', delta: parseExpr(c), line: L.no }; break;
        }
        case 'take': {
          if (c.isKw('spare')) { c.next(); st = { type: 'spares', delta: -c.num(), line: L.no }; break; }
          if (c.isKw('coins')) c.next();
          st = { type: 'coins', delta: parseExpr(c), negate: true, line: L.no }; break;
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
        case 'gui': {
          var GA = { text: 'text', 'نص': 'text', panel: 'panel', 'لوحة': 'panel', bar: 'bar', 'شريط': 'bar',
                     button: 'button', 'زر': 'button', show: 'show', 'اظهر': 'show', 'أظهر': 'show',
                     open: 'show', 'افتح': 'show', hide: 'hide', 'اخفي': 'hide', 'أخفي': 'hide',
                     close: 'hide', 'اقفل': 'hide', 'أقفل': 'hide',
                     menu: 'menu', 'قائمة': 'menu', dialog: 'dialog', 'حوار': 'dialog', 'رسالة_منبثقة': 'dialog',
                     image: 'image', 'صورة': 'image', icon: 'image', board: 'board', 'متصدرين': 'board', 'لوحة_المتصدرين': 'board',
                     counter: 'counter', 'عداد': 'counter', timer: 'timer', 'مؤقت': 'timer',
                     bag: 'bag', 'شنطة': 'bag', 'حقيبة': 'bag', 'حقيبه': 'bag', 'backpack': 'bag',
                     pad: 'pad', 'دبّاد': 'pad', 'اسهم': 'pad', jumpbtn: 'jump', jump: 'jump', 'نطة': 'jump',
                     list: 'list', 'قايمة': 'list', 'متجر': 'list', input: 'input', 'كتابة': 'input',
                     best: 'best', 'أفضل': 'best', 'افضل': 'best',
                     team: 'team', 'فريق': 'team',
                     slider: 'slider', 'سلايدر': 'slider', 'شريط_سحب': 'slider', 'مسطرة': 'slider',
                     pop: 'pop', 'نبض': 'pop', shake: 'shake', 'هز': 'shake', slide: 'slide', 'زحلق': 'slide',
                     set: 'set', setkw: 'set', change: 'set', 'غير': 'set', 'بدل': 'set' };
          var gAct = c.next();
          var gKind = gAct ? (GA[String(gAct.value).toLowerCase()] || GA[gAct.value] || null) : null;
          if (!gKind) err('بعد gui محتاج: text / panel / bar / button / counter / timer / best / team / pad / jump / list / bag / input / slider / menu / dialog / image / board / show / hide / set', L.no);
          if (gKind === 'show' || gKind === 'hide') {
            st = { type: 'gui', action: gKind, name: c.str(), line: L.no }; break;
          }
          if (gKind === 'pop' || gKind === 'shake' || gKind === 'slide') {
            st = { type: 'gui', action: 'anim', name: c.str(), prop: gKind, line: L.no }; break;
          }
          if (gKind === 'set') {
            var sName = c.str();
            var sProp = c.next();
            var sVal;
            if (sProp && String(sProp.value).toLowerCase() === 'icon') {
              var iconVal = (c.peek() && c.peek().type === 'str') ? c.str() : String((c.next() || {}).value || '');
              st = { type: 'gui', action: 'set', name: sName, prop: 'icon', value: iconVal, line: L.no };
              break;
            }
            if (sProp && String(sProp.value).toLowerCase() === 'row') {
              var rowName = c.str();
              var rowScore;
              var rowIsExpr = !(c.peek() && c.peek().type === 'num');
              if (rowIsExpr) rowScore = parseExpr(c); else rowScore = c.num();
              st = { type: 'gui', action: 'set', name: sName, prop: 'row', value: [rowName, rowScore], rowExpr: rowIsExpr, line: L.no };
              break;
            }
            var propName = sProp ? String(sProp.value).toLowerCase() : '';
            if (propName === 'value' || propName === 'health' || propName === 'score') {
              /* a bar can follow a variable: gui set "صحة" value score */
              st = { type: 'gui', action: 'set', name: sName, prop: propName, value: parseExpr(c), expr: true, line: L.no };
              break;
            }
            if (String(sProp && sProp.value || '').toLowerCase() === 'text' || c.isKw('text')) {
              if (c.isKw('text')) c.next();
              if (c.peek() && c.peek().type === 'str') { sVal = c.str(); }
              else { st = { type: 'gui', action: 'set', name: sName, prop: 'text', value: parseExpr(c), expr: true, line: L.no }; break; }
            }
            else if (c.peek() && c.peek().type === 'str') sVal = c.str();
            else if (c.peek() && c.peek().type === 'num') sVal = c.num();
            else sVal = c.color();
            st = { type: 'gui', action: 'set', name: sName, prop: sProp ? String(sProp.value).toLowerCase() : '', value: sVal, line: L.no };
            break;
          }
          var gName = c.str();
          var gText = (c.peek() && c.peek().type === 'str') ? c.str() : null;
          var gSpec = { kind: gKind, name: gName, text: gText };
          if (gKind === 'image' && c.peek() && c.peek().type === 'id' && !c.isKw(c.peek().value)) {
            gSpec.icon = String(c.next().value);
          }
          var gBody = null;
          while (!c.done()) {
            if (c.kw('at')) { gSpec.x = c.num(); gSpec.y = c.num(); }
            else if (c.kw('size')) { gSpec.w = c.num(); gSpec.h = c.num(); }
            else if (c.kw('color')) gSpec.color = c.color();
            else if (c.kw('textcolor')) gSpec.textColor = c.color();
            else if (c.kw('font')) gSpec.font = c.num();
            else if (c.kw('round')) gSpec.round = c.num();
            else if (c.kw('value')) gSpec.value = c.num();
            else if (c.kw('max')) gSpec.max = c.num();
            else if (c.kw('min')) gSpec.min = c.num();
            else if (c.kw('auto')) {
              var aTok = c.peek();
              var aVal = 'health';
              if (aTok && aTok.type === 'str') {
                /* auto "part name" -> the bar follows that part's health */
                gSpec.auto = 'part';
                gSpec.autoPart = c.str();
                if (c.kw('max')) gSpec.max = c.num();
              } else if (aTok && aTok.type !== 'str') {
                var aRaw = String(aTok.value).toLowerCase();
                var aMap = { health: 'health', 'صحة': 'health', score: 'score', 'نقاط': 'score', 'نتيجة': 'score',
                             combo: 'combo', 'كومبو': 'combo', coins: 'coins', 'كوينز': 'coins',
                             badges: 'badges', 'شارات': 'badges',
                             timer: 'timer', 'وقت': 'timer', time: 'timer',
                             shield: 'shield', 'درع': 'shield', 'حماية': 'shield',
                             alarm: 'alarm', 'إنذار': 'alarm',
                             level: 'level', levelkw: 'level', 'مرحلة': 'level' };
                if (aMap[aRaw]) { c.next(); aVal = aMap[aRaw]; }
                else if (aTok.type === 'id') {
                  /* a bare part name also works: gui bar "البوس" ... auto boss */
                  c.next();
                  gSpec.auto = 'part';
                  gSpec.autoPart = String(aTok.value);
                }
              }
              if (!gSpec.auto) gSpec.auto = aVal;
            }
            else if (c.kw('varkw')) gSpec.varName = c.str();
            else if (c.kw('sound')) gSpec.sound = c.str();
            else if (c.kw('hold')) gSpec.hold = true;
            else if (c.kw('tapkw')) gSpec.tap = true;
            else if (c.kw('number')) gSpec.number = true;
            else if (c.kw('team')) gSpec.team = c.str();
            else if (c.kw('items')) {
              gSpec.items = [];
              while (c.peek() && c.peek().type === 'str') gSpec.items.push(c.str());
            }
            else if (c.kw('yes')) gSpec.yes = c.str();
            else if (c.kw('no')) gSpec.no = c.str();
            else if (c.kw('icon')) gSpec.icon = (c.peek() && c.peek().type === 'str') ? c.str() : String(c.next().value);
            else if (c.kw('do')) {
              c.end(); i++;
              var gb = parseBlock(['end']);
              if (gb.stop !== 'end') err('نسيت "end" تقفل الـ gui button', L.no);
              i++; gBody = gb.body; break;
            }
            else err('مش فاهم "' + c.peek().value + '" في سطر gui. الزيادات: at / size / color / textcolor / font / round / value / min / max / auto / number / team / items / icon / yes / no / sound / hold / var / tap', L.no);
          }
          if (!gBody) i++;
          return { type: 'guiblock', spec: gSpec, body: gBody, line: L.no };
        }
        case 'countkw': {
          var ctName = c.str();
          var ctOp = '=', ctVal = 1;
          if (c.peek() && c.peek().type === 'op' && ['+', '-', '='].indexOf(c.peek().value) >= 0) {
            ctOp = String(c.next().value);
            if (c.peek() && c.peek().type === 'num') ctVal = c.num();
          }
          st = { type: 'count', name: ctName, op: ctOp, value: ctVal, line: L.no };
          break;
        }
        case 'score': {
          /* `score 0` sets the score, same as `score = 0` */
          if (c.peek() && c.peek().type === 'num') {
            var sn = c.num();
            st = { type: 'score', op: '=', expr: { type: 'num', value: sn }, line: L.no };
            break;
          }
          var op2 = c.next();
          if (!op2 || op2.type !== 'op' || ['+', '-', '='].indexOf(op2.value) < 0) {
            err('بعد score محتاج + أو - أو = (مثال: score + 1)', L.no);
          }
          st = { type: 'score', op: op2.value, expr: parseExpr(c), line: L.no };
          break;
        }
        case 'remove':
          if (c.peek() && c.peek().type === 'id' && c.peek().value === 'touched') {
            c.next(); st = { type: 'remove', nameVar: 'touched', line: L.no }; break;
          }
          st = { type: 'remove', name: c.str(), line: L.no }; break;
        case 'hide':
          if (c.isKw('player')) { c.next(); st = { type: 'playerVis', on: false, line: L.no }; break; }
          if (c.isKw('group')) { c.next(); st = { type: 'visgroup', group: c.str(), on: false, line: L.no }; break; }
          st = { type: 'hide', name: c.str(), line: L.no }; break;
        case 'show':
          if (c.isKw('player')) { c.next(); st = { type: 'playerVis', on: true, line: L.no }; break; }
          if (c.isKw('group')) { c.next(); st = { type: 'visgroup', group: c.str(), on: true, line: L.no }; break; }
          st = { type: 'show', name: c.str(), line: L.no }; break;
        case 'move':
          var mvName = c.str();
          if (c.isKw('by')) c.next();
          st = { type: 'move', name: mvName, delta: [c.num(), c.num(), c.num()], line: L.no }; break;
        case 'color':
          st = { type: 'setcolor', name: c.str(), color: c.color(), line: L.no }; break;
        case 'badge': {
          /* badge "أول كوين" — a one-time award the game keeps on the device */
          st = { type: 'badge', name: c.str(), line: L.no };
          break;
        }
        case 'save': {
          /* save "فلوس" coins — keep a number on the device for the next visit */
          var svKey = c.str();
          st = { type: 'save', key: svKey, expr: parseExpr(c), line: L.no };
          break;
        }
        case 'combo': {
          /* combo 2.5 — how long a streak survives between two hits */
          st = { type: 'combo', seconds: c.num(), line: L.no };
          break;
        }
        case 'explode': {
          st = { type: 'explode', name: c.str(), line: L.no };
          break;
        }
        case 'change': {
          /* change "بوس" speed 10 — like changing part.Speed in Roblox, while the game runs */
          var spName = c.str();
          var spTok = c.peek();
          if (!spTok || (spTok.type !== 'id' && spTok.type !== 'kw')) err('بعد change محتاج اسم الخاصية: change "بوس" speed 10', L.no);
          var spCanon = PROP_ALIAS[String(spTok.value).toLowerCase()];
          if (!spCanon) err('خاصية مش معروفة: "' + spTok.value + '". المتاح: speed / pace / follow / damage / knock / dodge / shoot / shootspeed / attack / regen / armor / hp / color', L.no);
          c.next();
          var spVal = (spCanon === 'color') ? c.color() : c.num();
          st = { type: 'setprop', name: spName, prop: spCanon, value: spVal, line: L.no };
          break;
        }
        case 'teleport': {
          if (c.isKw('player')) c.next();
          c.needKw('to', 'محتاج "to" بعد teleport');
          var tpTok = c.peek();
          if (tpTok && tpTok.type === 'str') { st = { type: 'teleportTo', name: c.str(), line: L.no }; break; }
          st = { type: 'teleport', pos: [c.num(), c.num(), c.num()], line: L.no }; break;
        }
        case 'win':
          st = { type: 'win', line: L.no }; break;
        case 'lose':
          st = { type: 'lose', line: L.no }; break;
        case 'restart':
          st = { type: 'restart', line: L.no }; break;
        case 'boost':
          st = { type: 'boost', value: c.num(), line: L.no }; break;
        /* ---- v15 ---- */
        case 'patrol': {
          var paName = c.str();
          c.needKw('to', 'محتاج "to" وبعدها المكان اللي بيروحه');
          var paPos = [c.num(), c.num(), c.num()];
          var paSecs = 2;
          if (c.kw('in')) { paSecs = c.num(); if (c.isKw('seconds')) c.next(); }
          st = { type: 'patrol', name: paName, pos: paPos, seconds: paSecs, line: L.no }; break;
        }
        case 'chase': {
          var chName = c.str();
          if (c.isKw('speed')) c.next();
          var chSpeed = 3;
          if (c.peek() && c.peek().type === 'num') chSpeed = c.num();
          st = { type: 'chase', name: chName, speed: chSpeed, line: L.no }; break;
        }
        case 'orbit': {
          var orName = c.str();
          var orRad = 3, orSpeed = 1;
          if (c.isKw('radius')) { c.next(); orRad = c.num(); }
          if (c.isKw('speed')) { c.next(); orSpeed = c.num(); }
          st = { type: 'orbit', name: orName, radius: orRad, speed: orSpeed, line: L.no }; break;
        }
        case 'bob': {
          var boName = c.str();
          var boAmount = 0.5;
          if (c.isKw('amount')) { c.next(); boAmount = c.num(); }
          else if (c.peek() && c.peek().type === 'num') boAmount = c.num();
          st = { type: 'bob', name: boName, amount: boAmount, line: L.no }; break;
        }
        case 'hud': {
          if (c.isKw('clear')) { c.next(); st = { type: 'hud', text: '', line: L.no }; break; }
          if (c.peek() && c.peek().type === 'str') st = { type: 'hud', text: c.str(), line: L.no };
          else st = { type: 'hud', expr: parseExpr(c), line: L.no };
          break;
        }
        case 'countdown': {
          var cdSecs = c.num();
          if (c.isKw('seconds')) c.next();
          st = { type: 'countdown', seconds: cdSecs, line: L.no }; break;
        }
        case 'setkw': {
          if (c.isKw('speed')) { c.next(); st = { type: 'setworld', what: 'speed', value: c.num(), line: L.no }; break; }
          if (c.isKw('jump')) { c.next(); st = { type: 'setworld', what: 'jump', value: c.num(), line: L.no }; break; }
          if (c.isKw('gravity')) { c.next(); st = { type: 'setworld', what: 'gravity', value: c.num(), line: L.no }; break; }
          if (c.isKw('jumps')) { c.next(); st = { type: 'setworld', what: 'jumps', value: c.num(), line: L.no }; break; }
          var svName = c.next();
          if (!svName || svName.type !== 'id') err('بعد set محتاج اسم متغير أو speed / jump / gravity', L.no);
          var svEq = c.next();
          if (!svEq || svEq.value !== '=') err('محتاج "=" بعد اسم المتغير (مثال: set x = 5)', L.no);
          st = { type: 'assign', name: svName.value, expr: parseExpr(c), line: L.no }; break;
        }
        case 'letkw': {
          var ltName = c.next();
          if (!ltName || ltName.type !== 'id') err('بعد let محتاج اسم متغير (مثال: let x = 5)', L.no);
          var ltEq = c.next();
          if (!ltEq || ltEq.value !== '=') err('محتاج "=" بعد اسم المتغير (مثال: let x = 5)', L.no);
          st = { type: 'let', name: ltName.value, expr: parseExpr(c), line: L.no }; break;
        }
        case 'freeze':
          st = { type: 'freeze', on: true, line: L.no }; break;
        case 'unfreeze':
          st = { type: 'freeze', on: false, line: L.no }; break;
        case 'shake':
          st = { type: 'shake', value: (c.peek() && c.peek().type === 'num') ? c.num() : 1, line: L.no }; break;
        case 'throwstone': {
          /* throw "حجر" at 4 1 -10 — a noise that pulls a guard off its route */
          var thName = c.str();
          var thPos = null;
          if (c.kw('at')) { var thX = c.num(), thY = c.num(), thZ = c.num(); thPos = [thX, thY, thZ]; }
          st = { type: 'throwstone', name: thName, pos: thPos, line: L.no }; break;
        }
        case 'spark':
          st = { type: 'spark', name: c.str(), line: L.no }; break;
        case 'revive':
          st = { type: 'revive', name: c.str(), line: L.no }; break;
        case 'open':
        case 'close': {
          var drName = c.str();
          var drSecs = 0.6;
          if (c.kw('in')) { drSecs = c.num(); if (c.isKw('seconds')) c.next(); }
          st = { type: 'door', name: drName, open: (k === 'open'), seconds: drSecs, line: L.no };
          break;
        }
        case 'fade': {
          var fdName = c.str();
          c.needKw('to', 'محتاج "to" وبعدها الشفافية (0 = مش باين، 1 = كامل)');
          var fdTo = c.num();
          var fdSecs = 0.5;
          if (c.kw('in')) { fdSecs = c.num(); if (c.isKw('seconds')) c.next(); }
          st = { type: 'fade', name: fdName, to: fdTo, seconds: fdSecs, line: L.no }; break;
        }
        case 'label': {
          var lbName = c.str();
          var lbText = c.str();
          st = { type: 'setlabel', name: lbName, text: lbText, line: L.no }; break;
        }
        case 'teleportpart': {
          var tpName = c.str();
          c.needKw('to', 'محتاج "to" وبعدها المكان');
          st = { type: 'teleportpart', name: tpName, pos: [c.num(), c.num(), c.num()], line: L.no }; break;
        }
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
        ['sky #87ceeb', 'لون السما (أو: day / sunset / night / space / desert)'],
        ['ground 40 green', 'الأرض: الحجم واللون'],
        ['gravity 20', 'قوة الجذب (أكبر = تقيل)'],
        ['speed 6', 'سرعة اللاعب'],
        ['jump 9', 'قوة النطة'],
        ['start 0 1 0', 'مكان بداية اللاعب'],
        ['setspawn 0 1 0', 'مكان الرجوع بعد الموت'],
        ['look shirt #e2504a', 'لون قميص اللاعب'],
        ['look pants #24304a', 'لون البنطلون'],
        ['look skin #e8c39e', 'لون بشرة اللاعب'],
        ['look hair short', 'شعر: short / spiky / long / none'],
        ['look hat crown', 'قبعة: cap / beanie / crown / none'],
        ['goal 5', 'عدد النقاط اللي تكسب بيها'],
        ['camera follow', 'الكاميرا: follow / close / far / first / top / fixed'],
        ['camera first', 'كاميرا أول شخص (تشوف بعين اللاعب)']
      ]
    },
    {
      title: 'الأجزاء', rows: [
        ['part box "جدار" at 4 2 0 size 1 4 1 color gray', 'مكعب'],
        ['part coin "c1" at 2 1 3', 'عملة تتلمس'],
        ['part ball "b1" at -3 2 0 color gold spin', 'كرة بتلف'],
        ['part platform "p1" at 0 3 -5 size 6 0.5 6', 'منصة تقف عليها'],
        ['part wall "w1" at 0 2 8 size 8 4 1', 'حيطة تسد الطريق'],
        ['part tree "t1" at 6 0 -6', 'شجرة'],
        ['part ramp "طلع" at 0 0 -4 size 6 3 4', 'منحدر تمشي عليه'],
        ['part cylinder "برميل" at 3 1 0 size 1.4 2 1.4', 'اسطوانة'],
        ['part box "b1" at 0 1 0 opacity 0.4', 'شفاف (تقدر تشوف من وراه)'],
        ['part ball "b2" at 0 1 0 metal', 'معدن لامع'],
        ['part box "b3" at 0 1 0 neon', 'نيون بينوّر بلونه'],
        ['part box "زون" at 0 1 -6 size 6 3 6 zone', 'منطقة تشوف اللاعب بيدخلها ويطلع منها'],
        ['part coin "c2" at 2 1 3 sound "coin"', 'صوت بيتشغّل لما تلمسه'],
        ['gui button "زر" "دوس" at 20 70 size 40 9 sound "pop"', 'زرار بصوت لما تدوس عليه (أي عنصر واجهة يقدر يبقى ليه صوت)'],
        ['gui button "زر" "امسك" at 30 70 size 40 9 hold', 'زرار بتفضل ماسكه (hold): بينفع لمصعد أو باب'],
        ['part platform "مصعد" at 0 1 -6 size 4 0.6 4 lift "زر" liftspeed 5', 'مصعد بيطلع وانت ماسك الزرار وينزل لما تسيبه'],
        ['part ball "قذيفة" at 0 3 -12 size 1 1 1 color #e2504a damage 10 shoot 1.5 shootspeed 12', 'بضرب قذيفة ناحية اللاعب كل 1.5 ثانية (shoot = كل كام ثانية)'],
        ['when "وحش" dies do', 'لما جزء يخلص دمه (boss)'],
        ['when any part dies do ... end', 'لما أي جزء يخلص دمه — للوت لكل الأعداء'],
        ['when "وحش" hp is less than 6 do', 'لما صحة البوس تنزل تحت 6 (المرحلة التانية)'],
        ['part box "بوس" at 0 1.5 -14 size 3 3 3 color #4f46e5 armor 5 hp 8', 'درع للبوس: أول 5 ضربات بتكسر الدرع وبعدها الصحة'],
        ['when "بوس" armor is broken do', 'لما درع البوس يتكسر (مرة واحدة)'],
        ['gun 1', 'يدّي اللاعب مسدس: بيضرب أبعد حاجة ليها صحة قدامه، والرقم = الضرر'],
        ['gun 1 ammo 4', 'مسدس فيه 4 رصاصات: لما يخلص الزرار يقول «اعمّر»'],
        ['part ball "رصاص" at 0 1 -6 size 1 1 1 color #f2c14e ammo 6', 'علبة رصاص: بتملّي المخزن لما تلمسها'],
        ['part box "بوس" at 0 1.5 -14 size 3 3 3 color #e2504a hp 14 summon "مساعد" every 5', 'بوس بيستدعي مساعدين كل 5 ثواني'],
        ['part box "كلب" at 0 1 -3 size 1 1 1 color #8b5a2b follow 3 attack 1', 'حيوان بيتبعك ويهاجم الأعداء اللي حواليه'],
        ['when "كلب" bites do', 'لما الكلب يعض عدو'],
        ['knife 2', 'يدّي اللاعب سكينة: ضرر أعلى بس لازم تبقى قريب'],
        ['when player shoots do', 'كل ما اللاعب يضرب بالسلاح'],
        ['when player shoots "وحش" do', 'لما اللاعب يضرب الجزء ده بالسلاح'],
        ['part box "بوس" at 0 1.5 -14 size 3 3 3 color #e2504a hp 10 regen 2', 'regen: البوس بيرجّع 2 صحة كل ثانية لو بطّلت تضربه'],
        ['when "بوس" healed do', 'لما صحة الجزء ترجع كاملة تاني'],
        ['change "بوس" speed 12', 'غيّر خاصية جزء وانت بتلعب: سرعة المشي'],
        ['change "بوس" color #e2504a', 'غيّر لون الجزء في نص اللعبة (مرحلة تانية)'],
        ['change "بوس" shoot 1', 'خلّي البوس يرمي أسرع (كل كام ثانية)'],
        ['part ball "برميل" at 0 1 -10 size 1.4 1.4 1.4 color #f2c14e hp 1 blast 7 damage 4', 'برميل بينفجر لما يتضرب: بيأذي كل اللي حواليه في 7 متر'],
        ['part box "حارس" at 0 1 -12 size 1.4 2 1.4 color #e2504a sight 8 damage 12', 'حارس بيشوفك في 8 متر وبيجري وراك، ولو بعدت بيرجع مكانه'],
        ['when "حارس" spots you do', 'لما الحارس يشوفك'],
        ['part box "شجرة" at 3 1 -4 size 2.5 2.5 2.5 color #2f7d43 zone hide', 'مكان تختبي فيه: الحارس مش بيشوفك وانت جواه'],
        ['when player hides do', 'لما تدخل مكان الاختباء'],
        ['when player unhides do', 'لما تطلع من مكان الاختباء'],
        ['throw "حجر" at 4 1 -10', 'ارمي حجر في المكان ده: الحارس بيروح يشوف الصوت'],
        ['carry "سيف"', 'حطّ سيف في حقيبة اللاعب (بيبان في شريط تحت)'],
        ['carry "ذهب" 3', 'حطّ 3 قطع ذهب — الشريط بيكتب «ذهب (3)»'],
        ['carry "سيف" keep', 'حطّها وتفضل معاه حتى بعد ما يقفل اللعبة'],
        ['buy "سيف" with "ذهب" 3', 'يشتري بالسعر ده من الحقيبة بدل الكوينز'],
        ['drop "سيف"', 'شيل السيف من الحقيبة'],
        ['drop "ذهب" all', 'فضّي رصة الذهب كلها'],
        ['use "سيف"', 'استخدم حاجة معاك (بتشتغل بس لو هي في الحقيبة)'],
        ['use "مفتاح" on "باب"', 'استخدم المفتاح على باب معيّن'],
        ['if has "سيف" then', 'لو اللاعب معاه السيف'],
        ['if has "ذهب" 3 then', 'لو معاه 3 قطع ذهب على الأقل'],
        ['if amount "ذهب" is 3 then', 'لو عدد اللي معاه بالظبط 3'],
        ['when player uses "سيف" do ... end', 'لما اللاعب يستخدم السيف'],
        ['when player uses "مفتاح" on "باب" do ... end', 'لما يستخدم المفتاح على الباب ده'],
        ['when player gets "سيف" do', 'لما اللاعب ياخد السيف'],
        ['part box "حارس" at 0 1 -12 size 1.6 2.2 1.6 sight 8 beam', 'حارس بكشاف: بيشوف قدامه بس في المخروط اللي باين'],
        ['when "حارس" hears "حجر" do', 'لما الحارس يسمع الحجر ويروح يشوف'],
        ['alarm 3', 'الإنذار: 3 مرات يشوفك فيهم الحارس وتخسر'],
        ['gui bar "إنذار" at 8 78 size 62 4 color #e2504a auto alarm number', 'شريط بيوريك الإنذار'],
        ['when alarm is full do', 'لما الإنذار يكمل'],
        ['explode "برميل"', 'فجّر البرميل من الكود (زرار أو مؤقت)'],
        ['combo 2.5', 'يفتح عدّاد الكومبو: كل ضربة في أقل من 2.5 ثانية تزوّد الكومبو'],
        ['save "فلوس" coins', 'يحفظ رقم على الجهاز — بيفضل موجود لما ترجع تاني'],
        ['badge "أول كوين"', 'شارة بتتاخد مرة واحدة وبتفضل محفوظة'],
        ['gui text "شارات" "0" at 7 70 font 14 color #ffd166 auto badges', 'يعرض عدد الشارات اللي اللاعب خدها'],
        ['give coins saved "فلوس"', 'يقرا الرقم المحفوظ ويزوّده على الكوينز'],
        ['score + combo', 'زوّد النقاط بقيمة الكومبو الحالي'],
        ['when "بوس" hp is less than 12 do', 'أول ما دم البوس ينزل تحت 12 — بداية المرحلة التانية'],
        ['part wall "باب" at 0 1.5 -12 size 4 3 0.4 color #4f46e5 locked', 'باب مقفول: مش هتعدّي منه غير لما تلاقي المفتاح'],
        ['part box "مفتاح" at -6 1 -6 size 0.8 0.8 0.8 color #f2c14e key "باب"', 'مفتاح بيفتح الباب اللي اسمه ده'],
        ['when "باب" unlocks do', 'لما الباب يتفتح بالمفتاح'],
        ['part box "وحش" at 0 1.5 -14 size 3 3 3 color #e2504a hp 8 dodge 3', 'عدو بيتفادى الرصاص: بينط على جنب لما تضربه'],
        ['when "وحش" dodges do', 'لما العدو يتفادى ضربة'],
        ['part box "مولد" at 0 1 -18 size 1 1 1 color #4f46e5 waves 3', 'مولد موجات: 3 موجات، كل موجة تنزل لما اللي قبلها يخلص'],
        ['when wave starts do', 'لما موجة جديدة تبدأ'],
        ['when wave ends do', 'لما آخر موجة تخلص'],
        ['sky night', 'جوه حدث: السما بتتغيّر وانت بتلعب (ليل / نهار / sunset)'],
        ['weather rain', 'مطر (أو snow تلج، أو clear يوقّفه)'],
        ['buy "سيف" cost 5', 'يشتري حاجة بالكوينز مرة واحدة بس — والشرا بيفضل محفوظ على الجهاز'],
        ['if owned "سيف" then', 'لو اللاعب شاري الحاجة دي'],
        ['part ring "علامة" at 0 1 -10 size 3 3 3 lap', 'علامة لفة: كل مرة تعدي منها بتتحسب لفة'],
        ['when player laps do', 'لما اللاعب يعدّي علامة لفة'],
        ['when player types "1234" do', 'لما اللاعب يكتب الكود ده في خانة الكتابة'],
        ['unlock "باب"', 'يفتح باب مقفول من الكود (زي ما المفتاح بيعمل)'],
        ['part ball "درع" at 0 1 -6 size 1.4 1.4 1.4 color #4f46e5 glow shield 8', 'درع 8 ثواني: مفيش ضرر يوصلك'],
        ['part box "عدو" at 0 1 -12 size 1.6 2 1.6 color #e2504a hp 3 stopat 7 shoot 2 damage 10', 'عدو بيقف على بعد 7 ويرمي عليك (مع chase تحت)'],
        ['chase "عدو" speed 4', 'خلي العدو يجري وراك، وهو واقف على بعد stopat'],
        ['part coin "تفاحة" at 0 1 -6 count "تفاح"', 'كل ما تتلمس، العدّاد اللي اسمها ده بيزيد'],
        ['gui counter "تفاح" at 8 17 size 40 5 var "تفاح"', 'عداد بيوري قيمة العدّاد'],
        ['count "تفاح" + 1', 'تزوّد العدّاد بكودك (أو - أو =)'],
        ['gui bar "الدرع" at 8 78 size 62 4 color #4f46e5 auto shield', 'شريط بيعرض وقت الدرع الباقي'],
        ['part box "b4" at 0 1 0 color #3b6be2 pattern stripes', 'نقشة: stripes / checker / dots'],
        ['part box "b5" at 0 1 0 color #2fa84f pattern checker white', 'نقشة بلون تاني (اللون التاني بعد pattern)'],
        ['part box "b2" at 0 1 0 light', 'جزء بينوّر حواليه'],
        ['part platform "p1" at 0 1 0 label "البداية"', 'اسم بيتكتب فوق الجزء'],
        ['part box "خطر" at 4 1 0 damage 25', 'بياخد من صحتك لما تلمسه'],
        ['part box "موت" at 4 1 0 kill', 'يموتك على طول (killbrick)'],
        ['part platform "سرعه" at 0 0 0 speed 14', 'يغيّر سرعة اللاعب لما يلمسه'],
        ['part box "قمر" at 0 0 0 gravity 6', 'يغيّر الجذب (قمر)'],
        ['part ball "شفا" at -4 1 0 heal 20', 'بيرجّع صحتك'],
        ['part platform "نطة" at 0 0 6 pad 18', 'منطاط يطيّرك لفوق'],
        ['part platform "سير" at 0 0 -6 belt 6', 'سير بيزقّك'],
        ['part coin "c9" at 2 1 2 value 5 respawn 4', 'عملة بتتحسب لوحدها وبترجع بعد 4 ثواني'],
        ['part wall "حيطة" at 0 1 -8 size 6 3 0.5 pattern bricks', 'نقشة: stripes / checker / dots / bricks / wood / grass / tiles'],
        ['sound "coin"', 'صوت: coin / win / lose / jump / hit / bounce / splash / whoosh / alarm / pop / boom / power / sparkle / levelup'],
        ['part ball "نيازك" at 0 12 0 size 1.6 1.6 1.6 color #e2504a damage 15 spawner 1.5 max 6', 'نيازك بتنزل من السما كل 1.5 ثانية (أقصى 6)'],
        ['part box "كلب" at 2 0.5 2 size 1 1 1 color #8b5a2b follow 3', 'حيوان بيتبعك فين ما تروح (على بعد 3)'],
        ['part box "قبعة" at 0 2 0 size 1 0.4 1 color #4f46e5 weld', 'حاجة مربوطة بيك (قبعة/سيف) بتمشي معاك'],
        ['part box "وحش" at 0 1 -8 size 2 2 2 damage 20 knock 14', 'الضربة بترميك لورا (knock = قوة الرمي)'],
        ['part platform "منصة" at -8 1 0 size 5 0.6 5 path "-8 1 0" "8 1 0" pace 5', 'منصة بتلف بين نقط (path) وبتمشي بيك وانت واقف عليها (pace = سرعتها)'],
        ['part box "علامة" at 0 1 -8 size 3 2 1 color #4f46e5 checkpoint', 'علامة حفظ: لما تلمسها الموت بيرجّعك عندها'],
        ['setspawn "علامة"', 'نقطة الرجوع تبقى عند الجزء ده (وتمشي معاه لو بيتحرك)'],
        ['part coin "c1" at 2 1 2 value 1 group "كنوز"', 'أجزاء في مجموعة واحدة (زي موديل في روبلوكس)'],
        ['hide group "كنوز"', 'تخفي المجموعة كلها مرة واحدة'],
        ['show group "كنوز"', 'ترجّعها كلها مرة واحدة'],
        ['part box "عدو" at 8 1 0 hp 3 damage 10', 'ليه نقاط حياة (hit) وشريط حياة فوقه'],
        ['part box "رجل" at 4 1 -6 size 1 2 1 talk "أهلاً بيك! خد العملات"', 'شخصية بتتكلم لما تقرب منها'],
        ['part box "كرسي" at 0 0.5 -4 size 2 1 2 color #8b5a2b seat', 'كرسي تقعد عليه، ودوس نط تقوم'],
        ['part box "زرار" at 4 0.5 0 size 2 1 2 color #e2504a button', 'زرار بينزل لتحت لما تدوس عليه'],
        ['flash "عدو"', 'وميض سريع على جزء (لما يتضرب مثلاً)'],
        ['part box "بورتال" at 0 1 -6 size 3 3 0.5 neon color #4f46e5 portal "مكان2"', 'بورتال ينقلك لمكان جزء تاني']
      ]
    },
    {
      title: 'حركات الأجزاء (زي روبلوكس)',
      rows: [
        ['patrol "p1" to 6 1 0 in 2 seconds', 'الجزء يمشي للمكان ده ويرجع (دورية)'],
        ['chase "enemy" speed 4', 'الجزء يجري ورا اللاعب'],
        ['orbit "b1" radius 4 speed 2', 'الجزء يلف في دايرة حوالين مكانه'],
        ['bob "c1" amount 0.6', 'الجزء يطفو فوق وتحت'],
        ['spin "c1" speed 3', 'لفة مستمرة بسرعة'],
        ['tween "p1" to 0 6 0 in 1 seconds', 'حركة سريعة لمكان وبس'],
        ['rotate "p1" 45', 'لفّ الجزء لزاوية ثابتة'],
        ['revive "c1"', 'يرجّع جزء اتشال']
      ]
    },
    {
      title: 'الواجهة (GUI)', rows: [
        ['gui panel "لوحة" at 4 4 size 92 14 color #0b1220 round 14', 'لوحة بخلفية وزوايا مدورة'],
        ['gui text "عنوان" "مرحبا" at 8 6 font 18 color #ffffff', 'نص على الشاشة'],
        ['gui bar "صحة" at 8 14 size 60 4 color #2fa84f value 100 max 100', 'شريط بيمتلي وينقص'],
        ['gui button "زر" "ابدأ" at 8 76 size 40 9 color #4f46e5', 'زرار اللاعب يضغطه'],
        ['gui show "لوحة"', 'تظهر عنصر'],
        ['gui hide "لوحة"', 'تخفي عنصر'],
        ['gui set "صحة" value 40', 'تغيّر قيمة الشريط'],
        ['gui set "عنوان" text "كلام جديد"', 'تغيّر النص'],
        ['gui set "رقم" text score', 'النص يبقى قيمة متغير (نقاط/وقت/اسم)'],
        ['gui set "أيقونة" icon star', 'تغيّر الأيقونة'],
        ['gui set "لوحة" color #e2504a', 'تغيّر اللون'],
        ['gui set "عنوان" font 22', 'تغيّر حجم الخط'],
        ['gui set "زر" x 20 / y 60 / w 40 / h 10', 'تحرّك العنصر أو تغيّر حجمه'],
        ['gui pop "زر"', 'العنصر ينبض بسرعة'],
        ['gui shake "زر"', 'العنصر يتهز (زي ما تاخد ضرر)'],
        ['gui slide "قائمة"', 'العنصر يدخل بحركة'],
        ['gui panel "لوحة" at 10 20 size 60 30 tap', 'أي عنصر يبقى بيتلمس (tap)'],
        ['when player taps "زر" do ... end', 'لما اللاعب يضغط الزرار'],
        ['gui menu "قائمة" "اختار" at 10 30 size 46 40 items "ابدأ" "مساعدة" "خروج"', 'قائمة بأزرار (مقفولة في الأول)'],
        ['gui open "قائمة"', 'تفتح القائمة'],
        ['gui close "قائمة"', 'تقفل القائمة'],
        ['gui dialog "تأكيد" "متأكد؟" yes "أيوه" no "لأ" at 8 40 size 84 26', 'نافذة سؤال باختيارين'],
        ['gui image "عملة" coin at 84 4 size 10 8', 'أيقونة جاهزة: coin / heart / star / key / sword / clock / trophy / skull / bolt / flag'],
        ['gui board "مت" at 60 20 size 34 30', 'لوحة المتصدرين'],
        ['gui counter "نقاط" at 62 4 size 34 6', 'عداد نقاط بيتحدّث لوحده'],
        ['gui timer "وقت" at 8 14 size 24 6', 'عداد وقت بينزل لوحده (مع countdown)'],
        ['gui best "أفضل" at 8 14 size 34 6', 'أفضل نتيجة محفوظة للعبة دي'],
        ['gui team "فريقي" at 8 20 size 40 6', 'اسم الفريق ونقاطه على الشاشة'],
        ['gui team "الحمر" at 8 20 size 40 6 team "الأحمر"', 'شريط لفريق معيّن بالاسم'],
        ['team "الأحمر" + 1', 'تزوّد نقطة لفريق'],
        ['gui list "متجر" "اختار حاجة" at 8 20 size 50 40 items "سيف 10" "درع 20"', 'قايمة/متجر، كل سطر بيتلمس'],
        ['gui bag "شنطة" at 6 44 size 40 24', 'شنطة بتوري اللي معاك، واللمس بيستخدمه'],
        ['level 2 do ... end', 'مرحلة تانية في نفس اللعبة'],
        ['when level starts do ... end', 'لما مرحلة تبدأ — عشان تظبط الخبر أو النقاط'],
        ['next level', 'روح للمرحلة اللي بعدها'],
        ['if tapped is "سيف 10" then ... end', 'تقارن اللي اتلمس في القايمة بكلام'],
        ['say tapped / hud score', 'say و hud بيقبلوا متغير كمان'],
        ['gui input "اسمك" "اكتب اسمك" at 10 70 size 60 8', 'خانة كتابة، اللي بيتكتب فيها في متغير typed'],
        ['gui slider "السرعة" at 10 60 size 60 6 max 30 value 14', 'شريط سحب، قيمته في متغير slider'],
        ['gui bar "صحة" at 8 84 size 62 4 color #e2504a auto health number', 'شريط بيتحرك لوحده ومكتوب عليه الرقم'],
        ['gui bar "وقت" at 8 88 size 62 4 color #4f46e5 auto timer', 'شريط بينقص لوحده مع الوقت'],
        ['gui text "عدّاد" "0" at 62 5 font 18 color #ffd166 auto score', 'نص بيعرض النقاط لوحده'],
        ['gui text "مرحلة" "1" at 60 5 font 14 color #ffd166 auto level', 'نص بيعرض «2 / 3» لوحده في الألعاب اللي فيها مراحل'],
        ['gui bar "البوس" at 20 6 size 60 4 color #e2504a auto "وحش"', 'شريط صحة البوس بيتبع الجزء اللي اسمه وحش'],
        ['speed slider', 'السرعة بقت من شريط السحب'],
        ['gui pad "اسهم" at 6 70 size 30 22', 'أسهم تحرّك اللاعب بصباعك'],
        ['gui jump "نطة" "نط" at 74 74 size 22 16', 'زرار نطة على الشاشة'],
        ['gui set "مت" row "علي" 10', 'تحط نتيجة في المتصدرين (بتترتب لوحدها)'],
        ['gui set "مت" row "أنت" score', 'نتيجتك من النقاط على طول'],
        ['when player taps "مساعدة" do ... end', 'لما يضغط عنصر في القائمة']
      ]
    },
    {
      title: 'الأحداث', rows: [
        ['when start do ... end', 'أول ما اللعبة تبدأ'],
        ['when player touches "c1" do ... end', 'لما اللاعب يلمس جزء'],
        ['when player enters "زون" do ... end', 'لما اللاعب يدخل المنطقة'],
        ['when player leaves "زون" do ... end', 'لما اللاعب يطلع من المنطقة'],
        ['when player touches coin do ... end', 'لما يلمس أي عملة (أي نوع جزء)'],
        ['remove touched', 'شيل الجزء اللي اتلمس (جوه when touches)'],
        ['when player clicks do ... end', 'لما يدوس بماوس'],
        ['when player jumps do ... end', 'لما ينط'],
        ['when player falls do ... end', 'لما يقع من العالم'],
        ['when score is 5 do ... end', 'لما النقاط توصل رقم'],
        ['when player near "c1" within 4 do ... end', 'لما اللاعب يقرّب من الجزء'],
        ['when player dies do ... end', 'لما صحتك تخلص'],
        ['when player joins do ... end', 'لما حد يدخل اللعبة (أونلاين)'],
        ['when timer ends do ... end', 'لما العدّاد يخلص'],
        ['every 3 seconds do ... end', 'كل كام ثانية'],
        ['timer 10 do ... end', 'بعد 10 ثواني مرة واحدة'],
        ['button "ابدأ" do ... end', 'زرار في اللعبة']
      ]
    },
    {
      title: 'الشاشة والصحة',
      rows: [
        ['hud "اجمع 10"', 'سطر ثابت فوق الشاشة'],
        ['hud clear', 'يمسح السطر'],
        ['countdown 30', 'عدّاد تنازلي على الشاشة'],
        ['health 100', 'صحة اللاعب'],
        ['damage 20', 'ينقص الصحة'],
        ['spark "c1"', 'شرر/بريق حوالين الجزء'],
        ['shake 1', 'رجّة في الكاميرا'],
        ['freeze / unfreeze', 'تجميد اللاعب وفكّه']
      ]
    },
    {
      title: 'إعدادات بتتغيّر في اللعب',
      rows: [
        ['set speed 12', 'تغيير سرعة اللاعب'],
        ['set jump 14', 'تغيير قوة النطة'],
        ['set gravity 10', 'تغيير الجذب (قمر = 5)'],
        ['let x = 0', 'متغير جديد'],
        ['set x = x + 1', 'تغيير المتغير'],
        ['if x is 3 then ... end', 'تقدر تستخدم المتغير في الشروط'],
        ['if near "c1" within 3 then ... end', 'لو اللاعب قريب من الجزء'],
        ['if score is more than 2 and score is less than 5 then ... end', 'شرطين مع بعض (and / or)'],
        ['score + random 1 5', 'رقم عشوائي'],
        ['score + (7 % 3)', 'باقي القسمة'],
        ['set jumps 2', 'نطّتين في الهوا (دبل جamp)'],
        ['fade "c1" to 0.2 in 1 seconds', 'خلي الجزء شفاف بالتدريج'],
        ['label "c1" "نص جديد"', 'غيّر الاسم اللي فوق الجزء'],
        ['teleportpart "c1" to 0 5 0', 'انقل الجزء لمكان'],
        ['open "باب" in 1 seconds', 'افتح الباب (بيرتفع)'],
        ['close "باب" in 1 seconds', 'اقفل الباب']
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
        ['teleport player to "c1"', 'انقل اللاعب لمكان جزء'],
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
