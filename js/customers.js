/* Customers: the shop queue. One module, one entry point (LZ.Customers.start),
   so a game only says "customers" and the shop comes alive.

   Each customer has a look, a device, a complaint in Arabic, a fee and a tip for a
   clean job. The module walks them in, puts the device on the bench, waits for the
   game to call jobDone(), pays, and walks them out before the next one arrives. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  /* ---------- the pool: built from combinations, not written by hand ----------
     180 people out of name parts x looks x devices, so the queue rarely repeats
     and the whole thing costs a few kilobytes. */

  var MALE = ['ياسين', 'كريم', 'عمر', 'زياد', 'آدم', 'حسن', 'أمير', 'سيف', 'طارق', 'باسل',
              'أيمن', 'محمود', 'خالد', 'أنس', 'وليد'];
  var FEMALE = ['مريم', 'هدى', 'سلمى', 'نور', 'ملك', 'جنى', 'فاطمة', 'ريم', 'لينا', 'مروة',
                'شهد', 'دينا', 'سارة', 'هالة', 'ياسمين'];
  var MALE_TITLE = ['', 'عم ', 'أستاذ ', 'مهندس ', 'حاج ', 'كابتن '];
  var FEMALE_TITLE = ['', 'مدام ', 'أستاذة ', 'مهندسة ', 'حاجة ', 'كابتن '];
  var SHIRT = ['#3b6be2', '#e2504a', '#2fa84f', '#f28c28', '#8a4bdb', '#f06ea9', '#1f9e8f',
               '#f5d442', '#e8e2d4', '#25304a', '#8b5a2b', '#87ceeb'];
  var TROUSER = ['#2b3242', '#4a4f5a', '#25304a', '#6b5a48', '#1d2430', '#3a3f45', '#1f9e8f'];
  var SKIN = ['#e8c39e', '#d9a97c', '#c98b62', '#b97a4e', '#8d5a3b'];
  var HAIR = ['#1d2430', '#2a2118', '#4a2c17', '#9aa3ad', '#f2c14e', '#25304a'];
  var HAT = ['hair', 'cap', 'none'];
  var ACC = ['none', 'bag', 'backpack', 'headphones'];
  var ACCCOL = ['#6b4b2a', '#e2504a', '#f2c14e', '#3a3f45', '#1d2430'];

  /* one complaint per device, written the way a customer would say it */
  var DEVICES = [
    { device: 'جهاز العاب صغير', complaint: 'جهازي الصغير شاشته اتكسرت وأنا بلعب، عايزها تتغير', fee: 20 },
    { device: 'موبايل شاشته مكسورة', complaint: 'الموبايل وقع من إيدي والشاشة اتشرخت', fee: 25 },
    { device: 'موبايل بيطفي', complaint: 'الموبايل بيطفي لوحده من غير سبب', fee: 25 },
    { device: 'بطارية موبايل', complaint: 'البطارية بتخلص في نص ساعة، غيّرها لي', fee: 20 },
    { device: 'لابتوب مليان رمل', complaint: 'اللابتوب فيه رمل من البحر ومش راضي يشتغل', fee: 35 },
    { device: 'لابتوب بيسخن', complaint: 'اللابتوب بيسخن جامد والمروحة صوتها عالي', fee: 30 },
    { device: 'تابلت شحنه بطيء', complaint: 'التابلت بياخد اليوم كله عشان يشحن', fee: 25 },
    { device: 'قارئ كتب', complaint: 'الشاشة فيها خط أسود في النص ومضايقني', fee: 25 },
    { device: 'راديو قديم', complaint: 'الراديو بقاله سنين مش راضي يطلع صوت', fee: 30 },
    { device: 'مثقاب وقف', complaint: 'المثقاب وقف فجأة في نص الشغل', fee: 30 },
    { device: 'كابل شحن مش ثابت', complaint: 'الكابل مش ثابت، كل شوية الجهاز يفصل', fee: 15 },
    { device: 'سماعة يمين بايظة', complaint: 'السماعة اليمين مش بتشتغل خالص', fee: 20 },
    { device: 'جهاز تحكم أزراره بايظة', complaint: 'أزرار الجهاز مش بتستجيب وأنا بخسر كل مرة', fee: 20 },
    { device: 'ساعة ذكية', complaint: 'الساعة بتفصل عن الموبايل كل شوية', fee: 25 },
    { device: 'كاميرا مش بتفتح', complaint: 'الكاميرا مش بتفتح ومحتاجها للشغل', fee: 30 },
    { device: 'طابعة ورقها بيلف', complaint: 'الطابعة بتاكل الورق ومش بتطبع', fee: 35 },
    { device: 'مروحة جهاز', complaint: 'المروحة بتبقى ساكتة خالص والجهاز بيسخن', fee: 20 },
    { device: 'شاشة تلفزيون', complaint: 'الشاشة فيها نقطة سودة بتكبر لوحدها', fee: 40 }
  ];

  function buildPool(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      /* 2 genders x 15 names x 6 titles = 180 different people */
      var isFemale = (i % 2) === 1;
      var k = Math.floor(i / 2);
      var first = (isFemale ? FEMALE : MALE)[k % 15];
      var title = (isFemale ? FEMALE_TITLE : MALE_TITLE)[Math.floor(k / 15) % 6];
      var dev = DEVICES[(i * 5) % DEVICES.length];
      var tip = 8 + ((i * 7) % 12);                    /* 8..19 */
      var look = {
        shirt: SHIRT[(i * 7) % SHIRT.length],
        trousers: TROUSER[(i * 3) % TROUSER.length],
        skin: SKIN[(i * 2) % SKIN.length],
        hair: HAIR[(i * 5) % HAIR.length],
        hat: HAT[(i * 2) % HAT.length],
        height: 1.12 + ((i * 3) % 5) * 0.07,           /* 1.12 .. 1.40 */
        accessory: ACC[(i * 5) % ACC.length],
        accessoryColor: ACCCOL[(i * 3) % ACCCOL.length]
      };
      out.push({
        name: title + first,
        device: dev.device,
        complaint: dev.complaint,
        fee: dev.fee,
        tip: tip,
        walk: 2.0 + ((i * 3) % 5) * 0.3,               /* 2.0 .. 3.2 */
        look: look
      });
    }
    return out;
  }

  var LIST = buildPool(180);

  var DEFAULTS = {
    door: [-6.4, 0, 12.4],
    counter: [-3.6, 0, 11.2],
    bench: [3.4, 1.16, 11.6],
    deviceSize: [0.9, 0.16, 1.6],
    deviceColor: '#25304a',
    walkSeconds: 2,
    pauseAfterArrive: 0.8,
    pauseBeforeNext: 2.5
  };

  function Customers(engine, opts) {
    this.engine = engine;
    this.opts = {};
    for (var k in DEFAULTS) this.opts[k] = DEFAULTS[k];
    for (var k2 in (opts || {})) this.opts[k2] = opts[k2];
    this.list = (opts && opts.list) || LIST;
    this.index = -1;
    this.lastIndex = -1;
    this.phase = 'idle';       /* idle | walking-in | waiting | paid | walking-out */
    this.timer = 0;
    this.current = null;
    this.paid = 0;
    this.served = 0;
  }

  Customers.prototype = {
    /* the one entry point a game calls */
    start: function () {
      this.next();
      return this;
    },

    next: function () {
      this.index += 1;
      /* step through the pool by a coprime stride so it feels mixed,
         and never hand out the same person twice in a row */
      var n = this.list.length;
      var at = (this.index * 37) % n;
      if (at === this.lastIndex) at = (at + 1) % n;
      this.lastIndex = at;
      var c = this.list[at];
      this.current = c;
      this.phase = 'walking-in';
      this.timer = 0;
      var e = this.engine, o = this.opts;
      var name = 'زائر' + (this.index + 1);
      this.personName = name;
      e.addPart({ partType: 'person', name: name, pos: o.door.slice(),
                  color: (c.look && c.look.shirt) || '#3b6be2', look: c.look || {} });
      e.say(c.name + ' داخل المحل');
      this.walkSeconds = c.walk || o.walkSeconds;
      e.tweenPart(name, o.counter, this.walkSeconds);
      return this;
    },

    /* the game calls this when the device is fixed: clean = full tip */
    jobDone: function (clean) {
      if (this.phase !== 'waiting') return false;
      var c = this.current, e = this.engine;
      var pay = c.fee + (clean === false ? 0 : c.tip);
      this.paid += pay;
      this.served += 1;
      this.phase = 'paid';
      this.timer = 0;
      if (e.coins) e.coins(pay);
      if (e.sound) e.sound('coin');
      e.say(c.name + ' دفع ' + pay + ' لان' + (clean === false ? ' (من غير بقشيش)' : ' وشكرك على الشغل النضيف'));
      this._removeDevice();
      return true;
    },

    /* the device the customer put down, so the game can point at it */
    deviceName: 'جهاز_العميل',

    _putDeviceDown: function () {
      var o = this.opts, e = this.engine, c = this.current;
      if (e.parts[this.deviceName]) return;
      e.addPart({ partType: 'box', name: this.deviceName, pos: o.bench.slice(),
                  size: o.deviceSize.slice(), color: o.deviceColor });
      e.say(c.name + ' حط ' + c.device + ' على الطاولة');
    },

    _removeDevice: function () {
      if (this.engine.parts[this.deviceName]) this.engine.removePart(this.deviceName);
    },

    _walkOut: function () {
      var e = this.engine, o = this.opts;
      this.phase = 'walking-out';
      this.timer = 0;
      e.tweenPart(this.personName, o.door, this.walkSeconds || o.walkSeconds);
    },

    /* driven by the engine clock: app calls this once per frame */
    tick: function (dt) {
      var e = this.engine, o = this.opts;
      this.timer += dt;
      if (this.phase === 'walking-in' && this.timer >= (this.walkSeconds || o.walkSeconds) + o.pauseAfterArrive) {
        this.phase = 'waiting';
        this.timer = 0;
        this._putDeviceDown();
        e.say(this.current.complaint);
      } else if (this.phase === 'paid' && this.timer >= 0.6) {
        this._walkOut();
      } else if (this.phase === 'walking-out' && this.timer >= (this.walkSeconds || o.walkSeconds) + o.pauseBeforeNext) {
        if (e.parts[this.personName]) e.removePart(this.personName);
        this.phase = 'idle';
        this.next();
      }
    }
  };

  LZ.Customers = {
    LIST: LIST,
    create: function (engine, opts) { return new Customers(engine, opts); },
    /* the single entry point: returns the running shop */
    start: function (engine, opts) { return new Customers(engine, opts).start(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
