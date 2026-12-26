/* Lazem-blox — UI glue: discover home, editor, run loop, storage, multiplayer hooks. */
(function () {
  'use strict';
  var LZ = window.LZ;

  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  var els = {
    tabs: $('#tabs'),
    views: $$('.view'),
    code: $('#code'), gutter: $('#gutter'), lineInfo: $('#lineInfo'),
    runBtn: $('#runBtn'), stopBtn: $('#stopBtn'), saveBtn: $('#saveBtn'),
    exportBtn: $('#exportBtn'), importBtn: $('#importBtn'), importFile: $('#importFile'),
    exampleSelect: $('#exampleSelect'),
    gameTitle: $('#gameTitle'),
    stage: $('#stage'), stageEmpty: $('#stageEmpty'),
    hudScore: $('#hudScore'), hudMode: $('#hudMode'),
    toast: $('#toast'), consoleEl: $('#console'),
    featureCard: $('#featureCard'), gameGrid: $('#gameGrid'), myGrid: $('#myGrid'), chips: $('#chips'),
    restartBtn: $('#restartBtn'), fullBtn: $('#fullBtn'),
    netBadge: $('#netBadge'), playerName: $('#playerName'), roomBtn: $('#roomBtn'),
    chatBox: $('#chatBox'), chatLog: $('#chatLog'), chatInput: $('#chatInput'),
    modal: $('#modal'), modalTitle: $('#modalTitle'), modalBody: $('#modalBody'), modalClose: $('#modalClose'),
    refTable: $('#refTable'),
    publishBtn: $('#publishBtn'), undoBtn: $('#undoBtn'), redoBtn: $('#redoBtn'), copyBtn: $('#copyBtn'),
    snipBtn: $('#snipBtn'),
    playBar: $('#playBar'), playTitle: $('#playTitle'), playAuthor: $('#playAuthor'),
    playPlays: $('#playPlays'), playExit: $('#playExit'), playPause: $('#playPause'),
    gameHud: $('#gameHud'), gameCountdown: $('#gameCountdown'),
    communityGrid: $('#communityGrid'), communityNote: $('#communityNote'),
    refreshCommunity: $('#refreshCommunity'), settingsBtn: $('#settingsBtn')
  };

  var engine = null, interp = null, touchPad = null;
  var current = { id: null, title: 'لعبة جديدة', tag: '' };
  var net = LZ.Net.create();
  var netOn = false;
  var lastPush = 0;
  var filterTag = 'الكل';
  var playMode = false;

  var THUMBS = {
    'ex-coins': 'thumbs/coins.png',
    'ex-parkour': 'thumbs/parkour.png',
    'ex-clicker': 'thumbs/clicker.png',
    'ex-maze': 'thumbs/maze.png',
    'ex-blank': 'thumbs/blank.png',
    'ex-course': 'thumbs/parkour.png',
    'ex-guard': 'thumbs/fight.png',
    'ex-door': 'thumbs/maze.png'
  };
  var THUMB_BY_TAG = {
    'جمع': 'thumbs/coins.png', 'باركور': 'thumbs/parkour.png',
    'دوس': 'thumbs/clicker.png', 'متاهة': 'thumbs/maze.png',
    'من الصفر': 'thumbs/blank.png', 'قتال': 'thumbs/fight.png', 'تصليح': 'thumbs/repair.png'
  };
  var PUB_TAGS = ['جمع', 'باركور', 'دوس', 'متاهة', 'قتال', 'تصليح', 'من الصفر'];
  var TAGS = {
    'ex-coins': 'جمع', 'ex-parkour': 'باركور', 'ex-clicker': 'دوس', 'ex-maze': 'متاهة', 'ex-blank': 'من الصفر',
    'ex-course': 'باركور', 'ex-guard': 'قتال', 'ex-door': 'ألغاز'
  };

  /* ---------------- storage ---------------- */

  function loadGames() {
    try { return JSON.parse(localStorage.getItem('lz.games') || '[]'); } catch (e) { return []; }
  }
  function saveGames(list) {
    try { localStorage.setItem('lz.games', JSON.stringify(list)); } catch (e) { log('مش قادر أحفظ في المتصفح', 'err'); }
  }
  function saveCurrent(title) {
    var list = loadGames();
    var id = current.id || ('g' + Date.now());
    var entry = { id: id, title: title || current.title, code: els.code.value, saved: Date.now() };
    var found = false;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { list[i] = entry; found = true; }
    if (!found) list.unshift(entry);
    saveGames(list);
    current.id = id; current.title = entry.title;
    els.gameTitle.textContent = entry.title;
    renderMine();
    log('اتحفظت: ' + entry.title, 'ok');
    toast('اتحفظت');
  }

  /* ---------------- console ---------------- */

  function log(msg, cls) {
    var d = document.createElement('div');
    d.className = 'console-line ' + (cls || 'info');
    d.textContent = msg;
    els.consoleEl.appendChild(d);
    els.consoleEl.scrollTop = els.consoleEl.scrollHeight;
    if (playMode && cls === 'err') toast(msg, 3500);
  }
  function clearLog() { els.consoleEl.innerHTML = ''; }

  function toast(text, ms) {
    els.toast.textContent = text;
    els.toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { els.toast.classList.remove('show'); }, ms || 1900);
  }

  /* ---------------- views ---------------- */

  function show(view) {
    if (playMode && view !== 'create') exitPlayMode(false);
    els.views.forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + view); });
    $$('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === view); });
    if (view === 'create' && engine) setTimeout(function () { engine.resize(); }, 30);
    if (view === 'home') renderHome();
  }

  /* ---------------- editor ---------------- */

  function setCode(code) {
    els.code.value = code;
    updateGutter();
    updateLineInfo();
    pushHistory(code);
  }

  /* ---------------- undo / redo ----------------
     A kid editing on a phone taps the wrong thing constantly, so the editor keeps its own
     history: one entry per pause in typing, plus every programmatic change (example, import). */
  var hist = { stack: [], i: -1, timer: null };

  function pushHistory(text) {
    var v = text == null ? els.code.value : text;
    if (hist.stack[hist.i] === v) return;
    hist.stack = hist.stack.slice(0, hist.i + 1);
    hist.stack.push(v);
    if (hist.stack.length > 120) hist.stack.shift();
    hist.i = hist.stack.length - 1;
    paintUndo();
  }
  function historyLater() {
    if (hist.timer) clearTimeout(hist.timer);
    hist.timer = setTimeout(function () { pushHistory(); }, 500);
  }
  function applyHistory() {
    els.code.value = hist.stack[hist.i];
    updateGutter();
    updateLineInfo();
    paintUndo();
  }
  function undo() {
    pushHistory();                    /* keep the newest typing before stepping back */
    if (hist.i > 0) { hist.i--; applyHistory(); }
  }
  function redo() {
    if (hist.i < hist.stack.length - 1) { hist.i++; applyHistory(); }
  }
  function paintUndo() {
    if (els.undoBtn) els.undoBtn.disabled = hist.i <= 0;
    if (els.redoBtn) els.redoBtn.disabled = hist.i >= hist.stack.length - 1;
  }
  function updateGutter() {
    var n = els.code.value.split('\n').length;
    var out = '';
    for (var i = 1; i <= n; i++) out += i + '\n';
    els.gutter.textContent = out;
    els.gutter.scrollTop = els.code.scrollTop;
  }
  function updateLineInfo() {
    var upto = els.code.value.slice(0, els.code.selectionStart).split('\n').length;
    els.lineInfo.textContent = 'سطر ' + upto;
  }

  els.code.addEventListener('input', function () { updateGutter(); updateLineInfo(); historyLater(); });
  els.code.addEventListener('scroll', function () { els.gutter.scrollTop = els.code.scrollTop; });
  els.code.addEventListener('keyup', updateLineInfo);
  els.code.addEventListener('click', updateLineInfo);
  els.code.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      var s = els.code.selectionStart;
      els.code.value = els.code.value.slice(0, s) + '  ' + els.code.value.slice(els.code.selectionEnd);
      els.code.selectionStart = els.code.selectionEnd = s + 2;
      updateGutter();
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); }
    var mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    }
    if (mod && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); redo(); }
  });
  if (els.snipBtn) els.snipBtn.onclick = openSnippets;
  if (els.undoBtn) els.undoBtn.onclick = undo;
  if (els.redoBtn) els.redoBtn.onclick = redo;

  /* ---------------- engine + run ---------------- */


  /* ---------------- on-screen helpers for the language ---------------- */

  var lzTitleTimer = null;
  /* a short black fade, used when a game moves to its next stage */
  var screenFadeTimer = null;
  function screenFade(ms) {
    var el = document.getElementById('lzFade');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lzFade';
      el.className = 'lz-fade';
      document.body.appendChild(el);
    }
    var total = Math.max(200, Number(ms) || 420);
    el.classList.add('show');
    clearTimeout(screenFadeTimer);
    screenFadeTimer = setTimeout(function () { el.classList.remove('show'); }, Math.max(80, total * 0.45));
  }

  function bigTitle(text) {
    var box = document.getElementById('lzBigTitle');
    if (!box) {
      box = document.createElement('div');
      box.id = 'lzBigTitle';
      box.className = 'lz-bigtitle';
      document.body.appendChild(box);
    }
    box.textContent = String(text || '');
    box.classList.add('show');
    clearTimeout(lzTitleTimer);
    lzTitleTimer = setTimeout(function () { box.classList.remove('show'); }, 2200);
  }

  function addGameButton(label, fn) {
    var box = document.getElementById('lzButtons');
    if (!box) {
      box = document.createElement('div');
      box.id = 'lzButtons';
      box.className = 'lz-buttons';
      document.body.appendChild(box);
    }
    var b = document.createElement('button');
    b.className = 'btn lz-gbtn';
    b.textContent = String(label || 'زرار');
    b.onclick = function () { try { fn(); } catch (e) { log('خطأ في الزرار: ' + e.message, 'err'); } };
    box.appendChild(b);
  }

  function clearGameButtons() {
    var box = document.getElementById('lzButtons');
    if (box) box.innerHTML = '';
    var t = document.getElementById('lzBigTitle');
    if (t) t.classList.remove('show');
  }

  function showHealth(n) {
    /* on the phone the health lives as a chip next to the score, not floating over the header */
    var stage = document.getElementById('hudHealth');
    if (stage) {
      stage.textContent = '❤ ' + n;
      stage.classList.remove('hidden');
      stage.classList.toggle('low', Number(n) <= 25);
    }
    if (stage) return;   /* the chip in the stage head is enough */
    var chip = document.getElementById('lzHealth');
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'lzHealth';
      chip.className = 'lz-health';
      document.body.appendChild(chip);
    }
    chip.textContent = '❤ ' + n;
    chip.classList.add('show');
  }

  /* a short generated tone: no music, no files */
  var lzAudio = null;
  function beep(kind) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!lzAudio) lzAudio = new AC();
      var now = lzAudio.currentTime;
      /* every sound is a short run of notes: [frequency, length, wave] */
      var tones = {
        beep: [[880, 0.12]], coin: [[1180, 0.07], [1560, 0.09]], win: [[660, 0.1], [880, 0.1], [1320, 0.18]],
        lose: [[300, 0.12], [200, 0.22]], jump: [[520, 0.08]], hit: [[180, 0.14]], door: [[340, 0.18]],
        power: [[980, 0.08], [1240, 0.12]], click: [[720, 0.06]], sparkle: [[1420, 0.06], [1760, 0.08]],
        bounce: [[420, 0.06], [640, 0.06]], splash: [[900, 0.05], [500, 0.1]], whoosh: [[1200, 0.05], [700, 0.08]],
        alarm: [[880, 0.09], [660, 0.09], [880, 0.09]], pop: [[1100, 0.05]], boom: [[120, 0.24]],
        levelup: [[660, 0.08], [880, 0.08], [1100, 0.08], [1320, 0.14]],
        shot: [[1500, 0.04], [520, 0.07]]
      };
      var seq = tones[kind] || tones.beep;
      var at = now;
      seq.forEach(function (note) {
        var osc = lzAudio.createOscillator(), g = lzAudio.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(note[0], at);
        g.gain.setValueAtTime(0.12, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + note[1]);
        osc.connect(g); g.connect(lzAudio.destination);
        osc.start(at); osc.stop(at + note[1] + 0.02);
        at += note[1] * 0.85;
      });
    } catch (e) { /* no sound, no problem */ }
  }

  function addCoins(delta) {
    var d = Math.round(Number(delta) || 0);
    if (!d) return;
    var p = LZ.Profile.load();
    p.coins = Math.max(0, (p.coins || 0) + d);
    LZ.Profile.save();
    if (interp) interp.coins = p.coins;
    toast((d > 0 ? '+' : '') + d + ' كوينز', 1600);
  }

  var booting = false, restarting = false;

  /* the little strip that shows what the player is carrying */
  /* gui bag panels: each one redraws whenever the bag changes */
  var bagPanels = [];

  function renderItemStrip(list) {
    var el = document.getElementById('itemStrip');
    if (!el) return;
    var items = (list || []).filter(function (x) { return x; });
    if (!items.length) { el.innerHTML = ''; el.classList.add('hidden'); return; }
    el.innerHTML = '';
    items.forEach(function (it) {
      var name = (typeof it === 'string') ? it : it.name;
      var n = (typeof it === 'string') ? 1 : (Number(it.count) || 1);
      var chip = document.createElement('span');
      chip.className = 'item-chip';
      /* «ذهب (3)» reads right in Arabic; a bare × lands on the wrong side in RTL */
      chip.textContent = n > 1 ? (name + ' (' + n + ')') : name;
      el.appendChild(chip);
    });
    el.classList.remove('hidden');
  }

  function ensureEngine() {
    if (engine) return engine;
    engine = LZ.Engine.create(els.stage);
    engine.onSay = function (t) { toast(t); log('say: ' + t, 'info'); };
    engine.onHint = function (t) { toast(t, 1400); log('hint: ' + t, 'info'); };
    engine.onBadge = function (n) { toast('شارة جديدة: ' + n, 2600); log('badge: ' + n, 'info'); };
    engine.onTitle = function (t) { bigTitle(t); log('title: ' + t, 'info'); };
    engine.onScreenFade = function (ms) { screenFade(ms); };
    engine.onButton = function (label, fn) { addGameButton(label, fn); };
    engine.onSound = function (name) {
      var n = String(name || 'beep');
      beep(n);
      /* a phone should feel the hit, not only hear it */
      try {
        if (navigator.vibrate) {
          if (n === 'hit' || n === 'boom') navigator.vibrate(45);
          else if (n === 'lose') navigator.vibrate([60, 50, 60]);
          else if (n === 'win' || n === 'levelup') navigator.vibrate([30, 40, 30, 40, 60]);
        }
      } catch (e) { /* no vibration, no problem */ }
    };
    engine.onCoins = function (d) { addCoins(d); };
    engine.onItems = function (list) {
      renderItemStrip(list);
      bagPanels = bagPanels.filter(function (p) { return p.el && p.el.parentNode; });
      bagPanels.forEach(function (p) { try { p.draw(list); } catch (e) { /* one bad panel never stops the rest */ } });
    };
    engine.onHealth = function (n) { showHealth(n); if (interp) interp.health = n; };
    /* v15.36: the player really holds a weapon now, so the phone gets a fire button */
    engine.onAmmo = function (a) {
      var btn = document.getElementById('touchFire');
      if (!btn || !a) return;
      var mag = Number(a.mag) || 0;
      if (!mag) { btn.textContent = 'اضرب'; btn.classList.remove('empty'); return; }
      if (a.reloading) { btn.textContent = '...'; btn.classList.add('empty'); return; }
      btn.classList.toggle('empty', Number(a.left) <= 0);
      btn.textContent = Number(a.left) > 0 ? ('اضرب\n' + a.left) : 'اعمّر';
    };
    engine.onWeapon = function (kind) {
      var has = !!kind;
      document.body.classList.toggle('has-weapon', has);
      if (has) toast('معاك ' + (kind === 'knife' ? 'سكينة' : 'مسدس') + ' — دوس «اضرب»', 2000);
    };
    /* v15.15: the on-screen GUI a game builds itself */
    engine.onGui = function (cmd) { LZ.Gui.handle(cmd); };
    /* v15: the two lines a game can put on the screen itself */
    engine.onHud = function (text) {
      if (!els.gameHud) return;
      els.gameHud.textContent = text || '';
      els.gameHud.classList.toggle('hidden', !text);
    };
    engine.onCountdown = function (left) {
      if (!els.gameCountdown) return;
      var n = Math.ceil(left || 0);
      els.gameCountdown.textContent = n > 0 ? ('⏱ ' + n) : '';
      els.gameCountdown.classList.toggle('hidden', n <= 0);
      els.gameCountdown.classList.toggle('low', n > 0 && n <= 5);
    };
    engine.onScore = function (s, g) {
      els.hudScore.textContent = 'النقاط ' + s + ' / ' + (g || '∞');
    };
    engine.onEvent = function (name) {
      if (name === 'win') { toast('كسبت!', 2000); log('كسبت اللعبة', 'ok'); endScreen(true); }
      if (name === 'lose') { toast('خسرت', 2000); log('خسرت', 'err'); endScreen(false); }
      if (name === 'fall') { log('وقعت من العالم — رجعت للنص', 'warn'); }
    };
    engine.onRestart = function () {
      /* restart during the first pass would loop forever: skip it and say why */
      if (booting) { log('تنبيه: restart في أول اللعبة ملوش لازمة', 'warn'); return; }
      if (restarting) return;
      restarting = true;
      /* run it after the current statement/click finishes, so the engine is not rebuilt mid-run */
      setTimeout(function () { restarting = false; run(); }, 0);
    };
    /* who is in this room right now: every client reads the same presence list */
    engine.onRoleList = function (cb) {
      var room = currentRoom || 'lobby';
      if (!(LZ.Store && LZ.Store.db) || !(LZ.Friends && LZ.Friends.auth)) return cb([], null);
      LZ.Store.db(function (err, d) {
        if (err || !d) return cb([], null);
        LZ.Friends.auth(function (e2, uid) {
          if (e2 || !uid) return cb([], null);
          d.collection('rooms').doc(room).collection('players').get().then(function (snap) {
            var ids = [];
            snap.forEach(function (doc) { ids.push(doc.id); });
            if (ids.indexOf(uid) < 0) ids.push(uid);
            cb(ids, uid);
          }).catch(function () { cb([uid], uid); });
        });
      });
    };
    engine.onAuthority = function (isAuth) { if (interp) interp.isAuthority = isAuth; };
    engine.onError = function (e) { log('خطأ وقت التشغيل: ' + e.message, 'err'); };
    engine.onPaused = function (on) {
      if (els.playPause) els.playPause.textContent = on ? '▶ كمّل' : '⏸ وقفة';
    };
    engine.onTick = function (dt) {
      if (engine.__shop) engine.__shop.tick(dt);
      if (netOn && net.transport) {
        var now = performance.now();
        if (now - lastPush > 80) {
          lastPush = now;
          var p = engine.player.pos;
          net.pushState([p.x, p.y, p.z], engine.state.score);
        }
      }
      if (interp) interp.tick(dt || 0.016);
    };
    return engine;
  }

  function run() {
    booting = true;
    try { runNow(); } finally { booting = false; }
  }

  function runNow() {
    ensureEngine();
    if (LZ.Profile && LZ.Profile.applyToEngine) LZ.Profile.applyToEngine();
    clearLog();
    var code = els.code.value;
    var ast;
    try {
      ast = LZ.Lang.parse(code);
    } catch (e) {
      showParseError(e);
      return;
    }
    clearErrorCard();
    var safety = LZ.Safety.checkGame(current.title, code);
    if (!safety.ok) { log('ممنوع: ' + safety.reason, 'err'); return; }

    if (ast.warnings && ast.warnings.length) ast.warnings.forEach(function (w) { log('تنبيه: ' + w, 'warn'); });

    engine.stop();
    engine.clearWorld();
    clearGameButtons();
    interp = LZ.Interp.create(engine);
    interp.coins = LZ.Profile.load().coins || 0;
    interp.health = 100;
    var res = interp.run(ast);
    if (!res.ok) res.errors.forEach(function (e) { log('خطأ: ' + e, 'err'); });

    els.stageEmpty.style.display = 'none';
    log('شغالة: ' + (ast.statements.filter(function (s) { return s.type === 'part'; }).length) + ' جزء، ' +
      (ast.statements.filter(function (s) { return s.type === 'on'; }).length) + ' حدث', 'ok');
  }

  function showParseError(e) {
    var line = e.line || 0;
    log('خطأ في السطر ' + line + ': ' + e.message, 'err');
    toast('خطأ في السطر ' + line, 3000);
    showErrorCard(line, e.message);
    if (line > 0) {
      var lines = els.code.value.split('\n');
      var start = 0;
      for (var i = 0; i < line - 1 && i < lines.length; i++) start += lines[i].length + 1;
      els.code.focus();
      els.code.setSelectionRange(start, start + (lines[line - 1] || '').length);
    }
  }

  /* the error a kid actually sees: on the stage, with a jump-to-line and an AI fix */
  function showErrorCard(line, message) {
    var host = document.querySelector('.canvas-wrap');
    if (!host) return;
    var card = document.getElementById('errCard');
    if (!card) {
      card = document.createElement('div');
      card.id = 'errCard';
      card.className = 'err-card';
      host.appendChild(card);
    }
    card.innerHTML = '';
    var t = document.createElement('b');
    t.textContent = 'خطأ في السطر ' + line;
    var m = document.createElement('span');
    m.textContent = String(message || '');
    var row = document.createElement('div');
    row.className = 'err-row';
    var go = document.createElement('button');
    go.className = 'btn ghost small';
    go.textContent = 'روح للسطر';
    go.onclick = function () { jumpToLine(line); };
    var fix = document.createElement('button');
    fix.className = 'btn primary small';
    fix.textContent = 'صلّحها بـ لازم AI';
    fix.onclick = function () { aiFix(line, message); };
    var close = document.createElement('button');
    close.className = 'btn ghost small';
    close.textContent = '✕';
    close.onclick = function () { card.remove(); };
    row.appendChild(go); row.appendChild(fix); row.appendChild(close);
    card.appendChild(t); card.appendChild(m); card.appendChild(row);
  }

  function clearErrorCard() {
    var card = document.getElementById('errCard');
    if (card) card.remove();
  }

  function jumpToLine(line) {
    var lines = els.code.value.split('\n');
    var start = 0;
    for (var i = 0; i < line - 1 && i < lines.length; i++) start += lines[i].length + 1;
    show('create');
    els.code.focus();
    els.code.setSelectionRange(start, start + (lines[line - 1] || '').length);
    if (els.code.scrollIntoView) els.code.scrollIntoView({ block: 'center' });
  }

  function aiFix(line, message) {
    openAI();
    var promptEl = document.getElementById('aiPrompt');
    if (promptEl) promptEl.value = 'صلّح الكود ده: ' + (message || '') + ' (سطر ' + line + ')';
    var go = document.getElementById('aiGo');
    if (go) setTimeout(function () { go.click(); }, 150);
  }

  function stop() {
    if (engine) engine.stop();
    els.stageEmpty.style.display = '';
    /* the game's own screen text goes away with the game */
    if (els.gameHud) { els.gameHud.textContent = ''; els.gameHud.classList.add('hidden'); }
    if (els.gameCountdown) { els.gameCountdown.textContent = ''; els.gameCountdown.classList.add('hidden'); }
    log('وقفت', 'info');
  }

  /* ---------------- cards ---------------- */

  function metaOf(code) {
    try {
      var ast = LZ.Lang.parse(code);
      var parts = ast.statements.filter(function (s) { return s.type === 'part'; }).length;
      var events = ast.statements.filter(function (s) { return s.type === 'on'; }).length;
      return parts + ' جزء · ' + events + ' حدث';
    } catch (e) { return 'كود فيه خطأ'; }
  }

  function makeCard(o) {
    var d = document.createElement('div');
    d.className = 'card';

    var media = document.createElement('div');
    media.className = 'card-media';
    if (o.thumb) {
      var img = document.createElement('img');
      img.src = o.thumb; img.alt = o.title; img.loading = 'lazy';
      media.appendChild(img);
    } else {
      media.classList.add('no-media');
      media.textContent = '＋';
    }
    var play = document.createElement('button');
    play.className = 'card-play';
    play.textContent = '▶';
    play.title = 'العب';
    play.onclick = o.onPlay;
    media.appendChild(play);
    if (o.tag) {
      var tg = document.createElement('span');
      tg.className = 'card-tag';
      tg.textContent = o.tag;
      media.appendChild(tg);
    }
    d.appendChild(media);

    var body = document.createElement('div');
    body.className = 'card-body';
    var h = document.createElement('h3');
    h.textContent = o.title;
    body.appendChild(h);
    var m = document.createElement('div');
    m.className = 'card-meta';
    m.textContent = o.meta || '';
    body.appendChild(m);

    var row = document.createElement('div');
    row.className = 'card-actions';
    var b1 = document.createElement('button');
    b1.className = 'btn primary small'; b1.textContent = '▶ العب';
    b1.onclick = o.onPlay; row.appendChild(b1);
    if (o.onEdit) {
      var b2 = document.createElement('button');
      b2.className = 'btn ghost small'; b2.textContent = 'تعديل';
      b2.onclick = o.onEdit; row.appendChild(b2);
    }
    if (o.onDelete) {
      var b3 = document.createElement('button');
      b3.className = 'btn ghost small danger'; b3.textContent = 'مسح';
      b3.onclick = o.onDelete; row.appendChild(b3);
    }
    body.appendChild(row);
    d.appendChild(body);
    return d;
  }

  function openExample(ex, autoplay) {
    current = { id: null, title: ex.title, tag: TAGS[ex.id] || '' };
    els.gameTitle.textContent = ex.title;
    setCode(ex.code);
    show('create');
    if (autoplay) run();
  }

  /* playing a built-in game the way a player plays it: full screen, no code in sight */
  function playExample(ex) {
    current = { id: null, title: ex.title, tag: TAGS[ex.id] || '' };
    els.gameTitle.textContent = ex.title;
    setCode(ex.code);
    show('create');
    enterPlayMode({ title: ex.title, author: 'Lazem-blox', plays: null });
    run();
  }

  function renderFeature() {
    var ex = LZ.Examples[0];
    els.featureCard.innerHTML =
      '<div class="feature-media"><img src="' + (THUMBS[ex.id] || '') + '" alt=""></div>' +
      '<div class="feature-body">' +
      '<span class="feature-kicker">اللعبة المقترحة النهاردة</span>' +
      '<h1>' + ex.title + '</h1>' +
      '<p>' + ex.desc + '</p>' +
      '<div class="feature-actions">' +
      '<button class="btn primary" id="featPlay">▶ العب دلوقتي</button>' +
      '<button class="btn ghost" id="featEdit">شوف الكود</button>' +
      '</div></div>';
    $('#featPlay').onclick = function () { openExample(ex, true); };
    $('#featEdit').onclick = function () { openExample(ex, false); };
  }

  function renderChips() {
    var tags = ['الكل'].concat(Object.keys(TAGS).map(function (k) { return TAGS[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    els.chips.innerHTML = '';
    tags.forEach(function (t) {
      var b = document.createElement('button');
      b.className = 'chip' + (t === filterTag ? ' active' : '');
      b.textContent = t;
      b.onclick = function () { filterTag = t; renderChips(); renderGrid(); };
      els.chips.appendChild(b);
    });
  }

  function renderGrid() {
    els.gameGrid.innerHTML = '';
    LZ.Examples.forEach(function (ex) {
      var tag = TAGS[ex.id] || '';
      if (filterTag !== 'الكل' && tag !== filterTag) return;
      els.gameGrid.appendChild(makeCard({
        title: ex.title,
        meta: metaOf(ex.code),
        thumb: THUMBS[ex.id],
        tag: tag,
        onPlay: function () { openExample(ex, true); },
        onEdit: function () { openExample(ex, false); }
      }));
    });
    if (!els.gameGrid.children.length) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = 'مفيش ألعاب في الفئة دي.';
      els.gameGrid.appendChild(e);
    }
  }

  function renderMine() {
    if (LZ.Discover) { LZ.Discover.renderMine(); return; }
    var mine = loadGames();
    els.myGrid.innerHTML = '';
    mine.forEach(function (g) {
      els.myGrid.appendChild(makeCard({
        title: g.title,
        meta: 'آخر حفظ: ' + new Date(g.saved).toLocaleDateString('ar-EG') + ' · ' + metaOf(g.code),
        thumb: null,
        tag: 'لعبتي',
        onPlay: function () { current = { id: g.id, title: g.title }; els.gameTitle.textContent = g.title; setCode(g.code); show('create'); run(); },
        onEdit: function () { current = { id: g.id, title: g.title }; els.gameTitle.textContent = g.title; setCode(g.code); show('create'); },
        onDelete: function () {
          saveGames(loadGames().filter(function (x) { return x.id !== g.id; }));
          renderMine();
        }
      }));
    });
    els.myGrid.appendChild(makeCard({
      title: 'لعبة جديدة',
      meta: 'ابدأ من الصفر',
      thumb: null,
      tag: '',
      onPlay: function () {
        current = { id: null, title: 'لعبة جديدة', tag: '' };
        els.gameTitle.textContent = 'لعبة جديدة';
        setCode(LZ.Examples[4].code);
        show('create');
      }
    }));
  }

  function renderHome() {
    /* the Roblox-style discovery page owns the home when it is loaded */
    if (LZ.Discover) { LZ.Discover.render(); return; }
    renderFeature();
    renderChips();
    renderGrid();
    renderMine();
    renderCommunity();
  }


  /* ---------------- publish + play-only mode ---------------- */

  var coinsAtPlayStart = 0;

  /* the screen shown when the game ends: what happened, what he earned, play again */
  function endScreen(won) {
    var box = document.getElementById('lzEnd');
    if (!box) {
      box = document.createElement('div');
      box.id = 'lzEnd';
      box.className = 'lz-end hidden';
      document.body.appendChild(box);
    }
    var earned = Math.max(0, (LZ.Profile ? LZ.Profile.load().coins : 0) - coinsAtPlayStart);
    box.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'lz-end-card';
    var h = document.createElement('div');
    h.className = 'lz-end-title ' + (won ? 'win' : 'lose');
    h.textContent = won ? 'كسبت!' : 'خسرت';
    card.appendChild(h);
    /* only show a points line when the round actually produced points: a game
       with no score of its own wins without a "0 نقطة" line under it */
    var finalScore = (engine && engine.state && engine.state.score > 0) ? engine.state.score : 0;
    var points = finalScore || earned;
    if (points > 0) {
      var c = document.createElement('div');
      c.className = 'lz-end-coins';
      c.textContent = 'جمعت ' + points + ' نقطة في الجولة دي';
      card.appendChild(c);
    }
    var replay = document.createElement('button');
    replay.className = 'btn';
    replay.textContent = 'العب تاني';
    replay.onclick = function () {
      box.classList.add('hidden');
      if (current && current.published && LZApp.play) LZApp.play(current.published);
      else run();
    };
    card.appendChild(replay);
    var home = document.createElement('button');
    home.className = 'btn ghost';
    home.textContent = 'الرئيسية';
    home.onclick = function () { box.classList.add('hidden'); exitPlayMode(true); };
    card.appendChild(home);
    box.appendChild(card);
    box.classList.remove('hidden');
  }

  function enterPlayMode(meta) {
    coinsAtPlayStart = LZ.Profile ? (LZ.Profile.load().coins || 0) : 0;
    var oldEnd = document.getElementById('lzEnd');
    if (oldEnd) oldEnd.classList.add('hidden');
    playMode = true;
    document.body.classList.add('play-mode');
    els.playBar.classList.remove('hidden');
    els.playTitle.textContent = meta.title || 'لعبة';
    els.playAuthor.textContent = meta.author ? ('بواسطة ' + meta.author) : '';
    els.playPlays.textContent = meta.plays != null ? ('▶ ' + meta.plays) : '';
    els.stageEmpty.style.display = 'none';
  }

  function exitPlayMode(goHome) {
    if (!playMode) return;
    playMode = false;
    document.body.classList.remove('play-mode');
    els.playBar.classList.add('hidden');
    if (engine) engine.stop();
    if (current.published) {
      /* never leave someone else's source sitting in the editor */
      current = { id: null, title: 'لعبة جديدة', tag: '' };
      els.gameTitle.textContent = 'لعبة جديدة';
      setCode(LZ.Examples[4].code);
    }
    if (/^#p=/.test(location.hash || '')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    if (goHome) show('home');
  }

  function playPublished(id) {
    if (!LZ.Store.available()) {
      toast('اللعب من اللاعبين محتاج مشروع Firebase', 3500);
      els.communityNote.textContent = 'عشان تلعب ألعاب منشورة لازم مشروع Firebase في net/firebase-config.js.';
      return;
    }
    openModal('بجيب اللعبة', '<p class="pub-hint">لحظة واحدة...</p>');
    LZ.Store.get(id, function (err, g) {
      els.modal.classList.add('hidden');
      if (err) { toast('مش لاقي اللعبة', 3500); log('خطأ: ' + (err.message || err), 'err'); return; }
      var code;
      try { code = LZ.Store.codeOf(g); } catch (e) { toast('اللعبة تالفة', 3000); return; }
      current = { id: null, title: g.title, tag: g.tag || '', published: g.id };
      els.gameTitle.textContent = g.title;
      setCode(code);
      show('create');
      enterPlayMode({ title: g.title, author: g.author, plays: g.plays || 0 });
      run();
      LZ.Store.addPlay(g.id);
    });
  }

  function renderCommunity() {
    if (LZ.Discover) { LZ.Discover.renderCommunity(); return; }
    if (!els.communityGrid) return;
    els.communityNote.textContent = '';
    if (!LZ.Store.available()) {
      els.communityGrid.innerHTML = '';
      els.communityNote.textContent = 'النشر واللعب من اللاعبين بيشتغل بعد ما تحط مشروع Firebase في net/firebase-config.js.';
      return;
    }
    els.communityGrid.innerHTML = '<div class="empty">بيحمّل...</div>';
    LZ.Store.list(function (err, games) {
      els.communityGrid.innerHTML = '';
      if (err) {
        els.communityNote.textContent = 'مش قادر أجيب الألعاب: ' + (err.message || err) +
          ' — لو دي أول مرة، الصق قواعد net/firestore.rules في تبويب Rules.';
        return;
      }
      if (!games.length) {
        els.communityGrid.innerHTML = '<div class="empty">مفيش ألعاب منشورة لسه. كن أول واحد ينشر لعبة.</div>';
        return;
      }
      games.forEach(function (g) {
        els.communityGrid.appendChild(makeCard({
          title: g.title || 'لعبة',
          meta: 'بواسطة ' + (g.author || 'لاعب') + ' · ▶ ' + (g.plays || 0) + ' لعبة',
          thumb: THUMB_BY_TAG[g.tag] || 'thumbs/blank.png',
          tag: g.tag || '',
          onPlay: function () { playPublished(g.id); }
        }));
      });
    });
  }

  function openPublish() {
    if (!LZ.Store.available()) {
      openModal('نشر اللعبة',
        '<p class="pub-hint">النشر بيشتغل بعد ما تحط مشروع Firebase في <code>net/firebase-config.js</code>.' +
        '<br>دلوقتي ألعابك بتتحفظ على جهازك بس (زر حفظ).</p>');
      return;
    }
    var code = els.code.value;
    try {
      LZ.Lang.parse(code);
    } catch (e) {
      toast('الكود فيه خطأ في السطر ' + (e.line || '?') + ' — صلّحه الأول', 3500);
      showParseError(e);
      return;
    }
    var safety = LZ.Safety.checkGame(current.title || 'لعبة', code);
    if (!safety.ok) { toast('ممنوع: ' + safety.reason, 3500); return; }

    var author = localStorage.getItem('lz.name') || 'لاعب';
    var tagOpts = PUB_TAGS.map(function (t) {
      return '<option value="' + t + '"' + (t === (current.tag || '') ? ' selected' : '') + '>' + t + '</option>';
    }).join('');
    openModal('نشر اللعبة',
      '<label>اسم اللعبة</label><input id="pubTitle" maxlength="40" value="' + (current.title || 'لعبة').replace(/"/g, '&quot;') + '">' +
      '<label>اسمك اللي هيظهر عليها</label><input id="pubAuthor" maxlength="14" value="' + author.replace(/"/g, '&quot;') + '">' +
      '<label>نوع اللعبة (بيحدد صورة الغلاف)</label><select id="pubTag" class="select">' + tagOpts + '</select>' +
      '<p class="pub-hint">الكود بيتخزن مشفّر واللاعبين بيشوفوا اللعبة بس، من غير ما يفتحوا الكود. ' +
      'الغلاف بيتختار من صور المنصة (مفيش رفع صور).</p>' +
      '<div class="pub-actions"><button class="btn primary" id="pubGo">انشر دلوقتي</button></div>',
      'إلغاء');

    $('#pubGo').onclick = function () {
      var title = ($('#pubTitle').value || '').trim();
      var name = ($('#pubAuthor').value || '').trim();
      var tag = $('#pubTag').value;
      var tCheck = LZ.Safety.checkGame(title || 'لعبة', code);
      if (!tCheck.ok) { toast('ممنوع: ' + tCheck.reason, 3500); return; }
      var nCheck = LZ.Safety.checkName(name || 'لاعب');
      if (!nCheck.ok) { toast(nCheck.reason, 3500); return; }
      var btn = $('#pubGo');
      btn.disabled = true;
      btn.textContent = 'بينشر...';
      LZ.Store.publish({ title: title || 'لعبة', author: nCheck.name, tag: tag, thumb: tag, code: code }, function (err, res) {
        if (err) {
          btn.disabled = false;
          btn.textContent = 'انشر دلوقتي';
          toast('مش قادر أنشر — اتأكد من قواعد Firestore', 4000);
          log('خطأ النشر: ' + (err.message || err), 'err');
          return;
        }
        current.title = title || 'لعبة';
        current.tag = tag;
        els.gameTitle.textContent = current.title;
        var url = location.origin + location.pathname + '#p=' + res.id;
        var local = /^file:/.test(location.protocol);
        els.modalTitle.textContent = 'اللعبة اتنشرت ✅';
        els.modalBody.innerHTML =
          '<p class="pub-hint">' + (local
            ? 'اللعبة محفوظة على السيرفر. اللينك هيشتغل بعد ما ترفع الموقع (Firebase Hosting أو Netlify).'
            : 'ابعت اللينك ده لأي حد — هيلعب اللعبة على طول من غير ما يشوف الكود.') + '</p>' +
          '<div class="pub-link"><input id="pubUrl" readonly value="' + url.replace(/"/g, '&quot;') + '">' +
          '<button class="btn primary small" id="pubCopy">نسخ</button></div>' +
          '<p class="pub-hint">الكود عندك بس. تقدر تنشر نسخة جديدة في أي وقت.</p>';
        $('#pubCopy').onclick = function () {
          var inp = $('#pubUrl');
          inp.select();
          try {
            if (navigator.clipboard) navigator.clipboard.writeText(url);
            else document.execCommand('copy');
            this.textContent = 'اتنسخ ✓';
          } catch (e) { this.textContent = 'اختار وانسخ'; }
        };
        renderCommunity();
        log('اتنشرت: ' + current.title + ' — ' + url, 'ok');
      });
    };
  }

  function openSettings() {
    var on = LZ.Settings.swapAD();
    openModal('التحكم',
      '<label><input type="checkbox" id="swapAD" style="width:auto;margin-inline-end:8px"' + (on ? ' checked' : '') + '> اعكس A و D</label>' +
      '<p class="pub-hint">الافتراضي: <b>A</b> شمال، <b>D</b> يمين (والأسهم برضه). ' +
      'لو حسيت الاتجاه مقلوب عندك، علّم هنا وهيتحفظ على جهازك.</p>');
    $('#swapAD').onchange = function () {
      LZ.Settings.set('swapAD', this.checked);
      toast(this.checked ? 'A يمين و D شمال' : 'A شمال و D يمين');
    };
  }

  function routeHash() {
    var m = /^#p=([A-Za-z0-9_-]{3,40})/.exec(location.hash || '');
    if (m) playPublished(m[1]);
  }

  /* ---------------- learn page ---------------- */

  function renderReference() {
    var html = '';
    LZ.Lang.REFERENCE.forEach(function (g) {
      html += '<h2 class="sec-title">' + g.title + '</h2><table><thead><tr><th>الكود</th><th>معناه</th></tr></thead><tbody>';
      g.rows.forEach(function (r) {
        html += '<tr><td><code>' + r[0].replace(/</g, '&lt;') + '</code></td><td class="ar">' + r[1] + '</td></tr>';
      });
      html += '</tbody></table>';
    });
    els.refTable.innerHTML = html;
  }

  /* ---------------- ready-made code snippets ----------------
     Typing on a phone is slow, so the editor can drop a working line or block in at the cursor. */
  var SNIPPETS = [
    { label: 'عملة', code: 'part coin "c1" at 0 1 0 value 1' },
    { label: 'منصة نطة', code: 'part platform "نطة" at 0 0 2 pad 18 label "نط!"' },
    { label: 'سير', code: 'part platform "سير" at 0 0 -4 size 4 0.4 4 belt 6' },
    { label: 'منحدر', code: 'part ramp "طلع" at 0 1.5 -6 size 6 3 6' },
    { label: 'باب بزر', code: 'part box "باب" at 0 1 -8 size 4 2 0.5 color #8b5a2b\npart box "زرار" at 4 0.5 0 size 2 1 1 color #e2504a\n\nwhen player clicks "زرار" do\n  open "باب" in 1 seconds\nend' },
    { label: 'عدو بيجري وراك', code: 'part box "عدو" at 0 1 -12 size 1.4 2 1.4 color #e2504a damage 20\nchase "عدو" speed 4' },
    { label: 'مؤقت وكسب/خسارة', code: 'when start do\n  countdown 30\nend\n\nwhen timer ends do\n  win\nend' },
    { label: 'اجمع أي عملة', code: 'when player touches coin do\n  score + 1\n  remove touched\nend' },
    { label: 'شاشة فوق', code: 'when start do\n  hud "اكتب هدفك هنا"\nend' },
    { label: 'صحة وموت', code: 'health 100\n\nwhen player dies do\n  say "خسرت"\n  restart\nend' },
    { label: 'واجهة: عنوان', code: 'gui panel "شريط" at 4 3 size 92 10 color #0b1220 round 12\ngui text "عنوان" "اسم اللعبة" at 8 6 font 18 color #ffffff' },
    { label: 'واجهة: شريط صحة', code: 'gui bar "صحة" at 8 84 size 60 4 color #e2504a value 100 max 100' },
    { label: 'واجهة: زرار', code: 'gui button "زر" "ابدأ" at 6 70 size 40 9 color #4f46e5\n\nwhen player taps "زر" do\n  hud "بدأت!"\nend' },
    { label: 'واجهة: قائمة', code: 'gui menu "قائمة" "اختار" at 10 24 size 50 46 items "ابدأ" "مساعدة" "خروج"\ngui button "فتح" "القائمة" at 62 74 size 32 9 color #4f46e5\n\nwhen player taps "فتح" do\n  gui open "قائمة"\nend\n\nwhen player taps "مساعدة" do\n  gui close "قائمة"\n  hud "المساعدة: اجمع العملات"\nend' },
    { label: 'واجهة: نافذة سؤال', code: 'gui dialog "تأكيد" "تبدأ من جديد؟" yes "أيوه" no "لأ" at 8 36 size 84 28\n\nwhen player taps "تأكيد" do\n  gui hide "تأكيد"\nend' },
    { label: 'واجهة: أيقونة', code: 'gui image "عملة" coin at 84 4 size 9 7' },
    { label: 'واجهة: متصدرين', code: 'gui board "مت" at 62 16 size 34 34 color #0b1220\n\nwhen start do\n  gui set "مت" row "علي" 10\n  gui set "مت" row "سارة" 14\nend' }
  ];

  function insertSnippet(code) {
    var ta = els.code;
    var at = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    var before = ta.value.slice(0, at);
    var after = ta.value.slice(ta.selectionEnd == null ? at : ta.selectionEnd);
    var pad = before && !/\n$/.test(before) ? '\n' : '';
    var text = pad + code + '\n';
    ta.value = before + text + after;
    var pos = before.length + text.length;
    ta.selectionStart = ta.selectionEnd = pos;
    updateGutter();
    updateLineInfo();
    pushHistory();
    toast('اتضاف الكود — عدّل الأرقام براحتك', 2000);
  }

  function openSnippets() {
    var html = '<p class="pub-hint">دوس على حاجة تتحط في الكود في مكان المؤشر، وبعدها عدّل الأرقام.</p>' +
      '<div class="snip-grid">';
    SNIPPETS.forEach(function (sn, i) {
      html += '<button class="btn ghost snip" data-i="' + i + '">' + sn.label + '</button>';
    });
    html += '</div>';
    openModal('كود جاهز', html);
    Array.prototype.forEach.call(els.modalBody.querySelectorAll('.snip'), function (b) {
      b.onclick = function () {
        insertSnippet(SNIPPETS[Number(b.dataset.i)].code);
        els.modal.classList.add('hidden');
        show('create');
      };
    });
  }

  /* ---------------- Lazem AI: describe a game, look at the code, then accept it ---------------- */
  function openAI() {
    var starters = (LZ.AI && LZ.AI.STARTERS) || [];
    var html = '<p class="pub-hint">اكتب اللعبة اللي عايزها بالعربي، ولازم AI هيكتب الكود. مش هيغيّر كودك غير لما تدوس «حطّه في المحرر».</p>' +
      '<textarea id="aiPrompt" class="ai-prompt" rows="3" placeholder="مثال: اعملي لعبة اجمع 10 عملات واهرب من الوحش"></textarea>' +
      '<div class="ai-starters" id="aiStarters">' +
      starters.map(function (st, i) { return '<button class="btn ghost snip" data-ai="' + i + '">' + st.title + '</button>'; }).join('') +
      '</div>' +
      '<div class="ai-row"><button class="btn primary" id="aiGo">اكتب اللعبة</button>' +
      '<button class="btn ghost" id="aiClear">فضّي</button></div>' +
      '<div id="aiStatus" class="ai-status"></div>' +
      '<textarea id="aiCode" class="ai-code hidden" readonly spellcheck="false"></textarea>' +
      '<div class="ai-row hidden" id="aiActions">' +
      '<button class="btn primary" id="aiApply">حطّه في المحرر</button>' +
      '<button class="btn ghost" id="aiPlay">حطّه وجرّبها</button>' +
      '<button class="btn ghost" id="aiRetry">جرّب تاني</button>' +
      '</div>';
    openModal('لازم AI', html);
    var promptEl = document.getElementById('aiPrompt');
    var statusEl = document.getElementById('aiStatus');
    var codeEl = document.getElementById('aiCode');
    var actionsEl = document.getElementById('aiActions');

    function setStatus(t, kind) {
      statusEl.textContent = t || '';
      statusEl.className = 'ai-status' + (kind ? ' ' + kind : '');
    }
    function showCode(code, note) {
      codeEl.value = code;
      codeEl.classList.remove('hidden');
      actionsEl.classList.remove('hidden');
      var chk = (LZ.AI && LZ.AI.check) ? LZ.AI.check(code) : { ok: true };
      if (!chk.ok) setStatus('الكود فيه حاجة محتاجة تتظبط: ' + chk.error, 'err');
      else setStatus(note || 'الكود جاهز — دوس «حطّه في المحرر»', 'ok');
    }
    function bestStarter(q) {
      var words = String(q || '').split(/\s+/).filter(function (w) { return w.length > 2; });
      var best = null, bestScore = 0;
      starters.forEach(function (st) {
        var score = 0;
        words.forEach(function (w) { if (st.title.indexOf(w) >= 0) score += 2; });
        if (/منيو|قائمة|واجهة|gui/i.test(q) && /منيو|قائمة/.test(st.title)) score += 2;
        if (/عملات|عملة|اجمع/.test(q) && /عملات/.test(st.title)) score += 2;
        if (/وحش|اهرب|خطر/.test(q) && /وحش/.test(st.title)) score += 2;
        if (/باركور|نط|قفز/.test(q) && /باركور/.test(st.title)) score += 2;
        if (/متاهة/.test(q) && /متاهة/.test(st.title)) score += 2;
        if (/وقت|سباق/.test(q) && /سباق|وقت/.test(st.title)) score += 2;
        if (score > bestScore) { bestScore = score; best = st; }
      });
      return best || starters[0];
    }
    function fallbackNote(q) {
      var st = bestStarter(q);
      if (st) {
        showCode(st.code, 'مفيش نت أو الخدمة مش ردّت، فحطّيتلك أقرب قالب جاهز: ' + st.title + ' — تقدر تدوس «جرّب تاني» بعد شوية');
      } else {
        setStatus('مفيش نت أو الخدمة مش ردّت. اختار قالب جاهز من فوق، أو جرّب تاني بعد شوية.', 'err');
      }
    }

    document.getElementById('aiStarters').onclick = function (ev) {
      var b = ev.target.closest('[data-ai]');
      if (!b) return;
      var st = starters[Number(b.dataset.ai)];
      if (!st) return;
      promptEl.value = st.title;
      showCode(st.code, 'قالب جاهز: ' + st.title);
    };
    document.getElementById('aiClear').onclick = function () {
      promptEl.value = '';
      codeEl.value = '';
      codeEl.classList.add('hidden');
      actionsEl.classList.add('hidden');
      setStatus('');
    };
    try { var last = localStorage.getItem('lz.ai.prompt'); if (last) promptEl.value = last; } catch (e) { /* ignore */ }
    document.getElementById('aiRetry').onclick = function () { document.getElementById('aiGo').onclick(); };
    document.getElementById('aiGo').onclick = function () {
      var q = String(promptEl.value || '').trim();
      if (!q) { setStatus('اكتب طلبك الأول', 'err'); return; }
      try { localStorage.setItem('lz.ai.prompt', q); } catch (e) { /* ignore */ }
      if (!LZ.AI) { fallbackNote(q); return; }
      setStatus('بيسأل لازم AI...');
      LZ.AI.generate(q, setStatus).then(function (code) {
        var chk = LZ.AI.check(code);
        if (chk.ok) { showCode(code, 'لازم AI كتب اللعبة — راجعها وبعدين دوس «حطّه في المحرر»'); return code; }
        setStatus('بيصلّح الكود...');
        return LZ.AI.repair(code, chk.error).then(function (fixed) {
          var chk2 = LZ.AI.check(fixed);
          if (chk2.ok) { showCode(fixed, 'لازم AI صلّح الكود — راجعه وبعدين دوس «حطّه في المحرر»'); return fixed; }
          setStatus('بيصلّح تاني...');
          return LZ.AI.repair(fixed, chk2.error).then(function (fixed2) {
            showCode(fixed2, 'لازم AI صلّح الكود — راجعه وبعدين دوس «حطّه في المحرر»');
            return fixed2;
          }, function () { showCode(code, null); setStatus('الكود محتاج تتظبط: ' + chk2.error + ' — جرّب تاني أو اختار قالب جاهز', 'err'); });
        }, function () {
          showCode(code, null);
          setStatus('الكود فيه حاجة محتاجة تتظبط: ' + chk.error + ' — جرّب «اكتب اللعبة» تاني أو اختار قالب جاهز', 'err');
        });
      }).catch(function (err) { if (window.console) console.warn('AI error', err && (err.message || err)); fallbackNote(q); });
    };
    document.getElementById('aiApply').onclick = function () {
      var code = String(codeEl.value || '').trim();
      if (!code) return;
      LZApp.setCode(code);
      els.modal.classList.add('hidden');
      show('create');
      toast('الكود اتحط في المحرر — دوس تشغيل', 2500);
    };
    document.getElementById('aiPlay').onclick = function () {
      var code = String(codeEl.value || '').trim();
      if (!code) return;
      LZApp.setCode(code);
      els.modal.classList.add('hidden');
      show('create');
      setTimeout(function () { LZApp.run(); }, 120);
    };
  }

  /* ---------------- modal ---------------- */

  function openModal(title, bodyHTML, closeLabel) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = bodyHTML;
    els.modalClose.textContent = closeLabel || 'تمام';
    els.modal.classList.remove('hidden');
    els.modalClose.onclick = function () { els.modal.classList.add('hidden'); };
  }

  /* ---------------- multiplayer ---------------- */

  function setBadge(state, msg) {
    var b = els.netBadge;
    b.classList.remove('on', 'off');
    if (state === 'firestore' || state === 'rtdb' || state === 'firebase') {
      b.classList.add('on'); b.textContent = 'أونلاين';
    } else if (state === 'broadcast') {
      b.classList.add('on'); b.textContent = 'لوكال';
    } else if (state === 'connecting') {
      b.textContent = 'بيوصل...';
    } else {
      b.classList.add('off'); b.textContent = 'أوفلاين';
    }
    els.hudMode.textContent = b.textContent;
    if (msg) {
      log('شبكة: ' + msg, 'warn');
      if (/permission|insufficient/i.test(msg)) {
        log('قواعد Firestore مش مسموحة. الصق محتوى net/firestore.rules في تبويب Rules في الكونسول.', 'err');
        toast('محتاج تفعيل قواعد Firestore', 4000);
      }
    }
  }

  var aiBtn = document.getElementById('aiBtn');
  if (aiBtn) aiBtn.onclick = openAI;

  var bBtn = document.getElementById('builderBtn');
  if (bBtn) bBtn.onclick = function () { if (LZ.Builder) LZ.Builder.toggle(); };

  var frBtn = document.getElementById('friendsBtn');
  if (frBtn) frBtn.onclick = function () { if (LZ.Friends) LZ.Friends.open(); };
  if (LZ.Friends) { LZ.Friends.start(); }
  if (LZ.Profile && LZ.Profile.pullServer) LZ.Profile.pullServer();
  if (LZ.Profile && LZ.Profile.claimDaily) setTimeout(function () { LZ.Profile.claimDaily(); }, 1500);
  if (LZ.Discover && LZ.Discover.openFromLink) setTimeout(function () { LZ.Discover.openFromLink(); }, 1200);

  net.on('status', function (s, msg) { setBadge(s, msg); });
  net.on('peer', function (id, name, color) {
    ensureEngine();
    engine.addRemote(id, name, color);
    log('دخل اللاعب: ' + (name || id), 'info');
    toast('دخل ' + (name || 'لاعب'));
  });
  net.on('peerMove', function (id, pos, ts) { if (engine) engine.updateRemote(id, pos, ts); });
  net.on('leave', function (id) { if (engine) engine.removeRemote(id); });
  net.on('chat', function (id, name, text) {
    var d = document.createElement('div');
    d.textContent = (name || 'لاعب') + ': ' + text;
    els.chatLog.appendChild(d);
    els.chatLog.scrollTop = els.chatLog.scrollHeight;
  });

  /* A game is a session, like Roblox: pressing Play drops you in with anyone else who is
     playing the same game. The room code is still the mechanism underneath - it is just
     derived from the game instead of being something the player has to type. */
  var currentRoom = null;

  function sessionRoom(key) {
    var s = String(key || 'lobby'), h = 0;
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) >>> 0; }
    return 's' + h.toString(36).slice(0, 7);
  }

  function joinSessionName(room) {
    var name = localStorage.getItem('lz.name') || 'لاعب';
    var chk = LZ.Safety.checkName(name);
    if (chk.ok) name = chk.name;
    if (netOn && currentRoom === room) return room;
    if (netOn) { try { net.disconnect(); } catch (e) { /* ignore */ } }
    net.connect({ room: room, name: name });
    netOn = true;
    currentRoom = room;
    if (els.chatBox) els.chatBox.classList.remove('hidden');
    log('دخلت السيرفر: ' + room, 'ok');
    return room;
  }

  function joinSession(key) { return joinSessionName(sessionRoom(key)); }

  function openRoom() {
    var savedName = localStorage.getItem('lz.name') || 'لاعب';
    var savedRoom = localStorage.getItem('lz.room') || String(1000 + Math.floor(Math.random() * 9000));
    var online = window.LZ_FIREBASE_CONFIG && window.LZ_FIREBASE_CONFIG.projectId;
    openModal('لعب أونلاين',
      '<label>اسمك (من غير إيميل ولا باسورد)</label><input id="mName" maxlength="14" value="' + savedName + '">' +
      '<label>كود الغرفة — نفس الكود = نفس اللعبة</label><input id="mRoom" maxlength="10" value="' + savedRoom + '">' +
      '<div id="mStatus" style="font-size:12px;color:#93a1b8;line-height:1.7;margin-top:6px">' +
      (online
        ? 'متصل بمشروع ' + window.LZ_FIREBASE_CONFIG.projectId + ': أي حد يفتح نفس اللعبة بنفس الكود هيدخل معاك.'
        : 'دلوقتي لوكال بين التابات.') +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
      '<button class="btn primary" id="mJoin">اتصل</button>' +
      '<button class="btn ghost" id="mLeave">اقفل الاتصال</button></div>');

    $('#mJoin').onclick = function () {
      var name = $('#mName').value.trim() || 'لاعب';
      var room = $('#mRoom').value.trim() || 'lobby';
      var chk = LZ.Safety.checkName(name);
      if (!chk.ok) { $('#mStatus').textContent = chk.reason; return; }
      localStorage.setItem('lz.name', chk.name);
      localStorage.setItem('lz.room', room);
      els.playerName.value = chk.name;
      net.connect({ room: room, name: chk.name });
      netOn = true;
      els.chatBox.classList.remove('hidden');
      els.modal.classList.add('hidden');
      log('اتصلت بغرفة ' + room, 'ok');
    };
    $('#mLeave').onclick = function () {
      net.disconnect(); netOn = false;
      els.chatBox.classList.add('hidden');
      els.modal.classList.add('hidden');
    };
  }

  els.chatInput && els.chatInput.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var v = els.chatInput.value.trim();
    if (!v) return;
    var r = net.chat(v);
    if (!r.ok) { toast(r.text || 'رسالة ممنوعة'); els.chatInput.value = ''; return; }
    var d = document.createElement('div');
    d.className = 'me';
    d.textContent = 'أنا: ' + r.text;
    els.chatLog.appendChild(d);
    els.chatLog.scrollTop = els.chatLog.scrollHeight;
    els.chatInput.value = '';
  });

  /* ---------------- wiring ---------------- */

  els.tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (b) show(b.dataset.view);
  });
  $$('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.goto === 'create') {
        current = { id: null, title: 'لعبة جديدة', tag: '' };
        els.gameTitle.textContent = 'لعبة جديدة';
        setCode(LZ.Examples[4].code);
      }
      show(b.dataset.goto);
    });
  });

  els.runBtn.onclick = run;
  els.stopBtn.onclick = stop;
  els.restartBtn.onclick = function () { run(); };
  els.saveBtn.onclick = function () { saveCurrent(current.title); };
  if (els.copyBtn) els.copyBtn.onclick = function () {
    /* a fresh copy: new id, so saving it never overwrites the game he started from */
    var list = loadGames();
    var title = (current.title || 'لعبة') + ' (نسخة)';
    var entry = { id: 'g' + Date.now(), title: title, code: els.code.value, saved: Date.now() };
    list.unshift(entry);
    saveGames(list);
    current = { id: entry.id, title: title, tag: current.tag || '' };
    els.gameTitle.textContent = title;
    renderMine();
    toast('اتعملت نسخة: ' + title, 2200);
  };
  els.exportBtn.onclick = function () {
    var blob = new Blob([els.code.value], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (current.title || 'game').replace(/[\\/:*?"<>|]/g, '-') + LZ.Lang.META.ext;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
  };
  els.importBtn.onclick = function () { els.importFile.click(); };
  els.importFile.onchange = function () {
    var f = els.importFile.files[0];
    if (!f) return;
    var r = new FileReader();
    r.onload = function () { setCode(String(r.result)); show('create'); log('اتحمّل: ' + f.name, 'ok'); };
    r.readAsText(f);
    els.importFile.value = '';
  };
  els.fullBtn.onclick = function () {
    var el = document.querySelector('.stage-pane');
    if (!document.fullscreenElement) el.requestFullscreen && el.requestFullscreen();
    else document.exitFullscreen && document.exitFullscreen();
  };
  if (els.roomBtn) els.roomBtn.onclick = openRoom;   /* no room button in the bar any more */
  els.publishBtn.onclick = openPublish;
  els.playExit.onclick = function () { exitPlayMode(true); };
  if (els.playPause) els.playPause.onclick = function () {
    if (!engine) return;
    var on = !(engine.state && engine.state.paused);
    engine.setPaused(on);
    toast(on ? 'وقفة — دوس كمّل' : 'كمّلنا', 1200);
  };
  els.refreshCommunity.onclick = renderCommunity;
  els.settingsBtn.onclick = openSettings;
  window.addEventListener('hashchange', routeHash);
  els.playerName.value = localStorage.getItem('lz.name') || 'لاعب';
  els.playerName.onchange = function () {
    var chk = LZ.Safety.checkName(els.playerName.value);
    if (!chk.ok) { toast(chk.reason); els.playerName.value = localStorage.getItem('lz.name') || 'لاعب'; return; }
    localStorage.setItem('lz.name', chk.name);
  };

  LZ.Examples.forEach(function (ex) {
    var o = document.createElement('option');
    o.value = ex.id; o.textContent = ex.title;
    els.exampleSelect.appendChild(o);
  });
  els.exampleSelect.onchange = function () {
    var ex = LZ.Examples.filter(function (x) { return x.id === els.exampleSelect.value; })[0];
    if (ex) openExample(ex, true);
  };

  /* ---------------- boot ---------------- */

  renderReference();
  /* phone controls exist from the start; they only show up when touch is detected */
  if (LZ.TouchControls) {
    touchPad = LZ.TouchControls.mount(document.querySelector('.canvas-wrap'), function () { return engine; });
  }
  renderHome();
  setCode(LZ.Examples[0].code);
  current = { id: null, title: LZ.Examples[0].title, tag: TAGS['ex-coins'] };
  els.gameTitle.textContent = current.title;
  setBadge('offline');
  routeHash();
  log('Lazem-blox جاهزة. اللغة: ' + LZ.Lang.META.name + ' ' + LZ.Lang.META.version, 'ok');

  function openMine(id, autoplay) {
    var g = loadGames().filter(function (x) { return x.id === id; })[0];
    if (!g) return false;
    current = { id: g.id, title: g.title, tag: 'لعبتي' };
    els.gameTitle.textContent = g.title;
    setCode(g.code);
    show('create');
    if (autoplay) run();
    return true;
  }

  function newGame() {
    current = { id: null, title: 'لعبة جديدة', tag: '' };
    els.gameTitle.textContent = 'لعبة جديدة';
    setCode(LZ.Examples[4].code);
    show('create');
  }

  /* ---------- on-screen GUI a game builds (ScreenGui-like) ---------- */
  var ICONS = {
    coin: '🪙', heart: '❤️', star: '⭐', key: '🔑', sword: '⚔️', clock: '⏱️',
    trophy: '🏆', skull: '💀', bolt: '⚡', flag: '🚩', gift: '🎁', fire: '🔥',
    crown: '👑', gem: '💎', shield: '🛡️', rocket: '🚀', ball: '⚽', car: '🏎️'
  };
  var LZGui = (function () {
    var elsById = {};
    var pending = {};
    var timerTick = null;
    var autoTick = null;
    function layer() { return document.getElementById('guiLayer'); }
    function bestKey() {
      var name = (engine && engine.state && engine.state.worldName) || '';
      if (!name) {
        var el = document.getElementById('gameTitle');
        name = (el && el.textContent) || 'game';
      }
      return 'lz.best.' + name;
    }
    function bestScore() {
      try { return Number(localStorage.getItem(bestKey()) || 0) || 0; } catch (e) { return 0; }
    }
    function setStyle(g) {
      var s = g.spec || {}, el = g.el;
      if (s.x != null) el.style.left = s.x + '%';
      if (s.y != null) el.style.top = s.y + '%';
      if (s.w != null) el.style.width = s.w + '%';
      if (s.h != null) el.style.height = s.h + '%';
      if (s.font) el.style.fontSize = s.font + 'px';
      if (s.round != null) el.style.borderRadius = s.round + 'px';
      if (s.color) {
        if (s.kind === 'text') el.style.color = s.color;
        else if (s.kind === 'bar' && g.fill) g.fill.style.background = s.color;
        else el.style.background = s.color;
      }
      if (s.textColor) el.style.color = s.textColor;
      if (s.kind === 'bar' && g.fill) {
        var max = Number(s.max) || 100;
        var v = (s.value == null ? max : Number(s.value)) || 0;
        g.fill.style.width = Math.max(0, Math.min(100, (v / max) * 100)) + '%';
        if (g.num) g.num.textContent = Math.round(v) + ' / ' + Math.round(max);
      }
    }
    var api = {
      clear: function () {
        var l = layer(); if (l) l.innerHTML = '';
        renderItemStrip([]);
        bagPanels = [];
        elsById = {};
        document.body.classList.remove('game-has-pad');
        document.body.classList.remove('game-has-jump');
      },
      add: function (spec) {
        var l = layer(); if (!l || !spec) return;
        var id = String(spec.name || ('gui' + (Object.keys(elsById).length + 1)));
        if (elsById[id]) { if (elsById[id].el.parentNode) elsById[id].el.parentNode.removeChild(elsById[id].el); delete elsById[id]; }
        var kind = spec.kind || 'text';
        var el = document.createElement(kind === 'button' ? 'button' : 'div');
        el.className = 'gui-el gui-' + kind;
        el.dataset.gui = id;
        var fill = null, rowsEl = null;
        var barNum = null;
        if (kind === 'bar') {
          fill = document.createElement('i'); el.appendChild(fill);
          if (spec.number) {
            barNum = document.createElement('b');
            barNum.className = 'gui-bar-num';
            barNum.setAttribute('dir', 'ltr');   /* keep "70 / 100" reading the right way round */
            el.appendChild(barNum);
          }
        }
        else if (kind === 'button') {
          el.type = 'button'; el.textContent = spec.text || id;
          if (spec.hold) {
            /* a button you keep your finger on: fires hold / release instead of a tap */
            var down = function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              el.classList.add('gui-held');
              if (engine) {
                if (spec.sound && engine.onSound) { try { engine.onSound(spec.sound); } catch (e3) {} }
                engine.setHeld(id, true); engine.emit('hold:' + id, { name: id });
              }
            };
            var up = function (ev) {
              if (ev) { ev.preventDefault(); ev.stopPropagation(); }
              el.classList.remove('gui-held');
              if (engine) { engine.setHeld(id, false); engine.emit('release:' + id, { name: id }); }
            };
            el.addEventListener('pointerdown', down);
            el.addEventListener('pointerup', up);
            el.addEventListener('pointercancel', up);
            el.addEventListener('pointerleave', up);
            el.addEventListener('touchstart', function (ev) { ev.preventDefault(); }, { passive: false });
          }
        }
        else if (kind === 'menu') {
          var mt = document.createElement('div'); mt.className = 'gui-menu-title'; mt.textContent = spec.text || id;
          el.appendChild(mt);
          (spec.items || []).forEach(function (label) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'gui-menu-item'; b.textContent = label;
            b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, label, spec); });
            el.appendChild(b);
          });
        }
        else if (kind === 'dialog') {
          var dm = document.createElement('div'); dm.className = 'gui-dialog-msg'; dm.textContent = spec.text || '';
          el.appendChild(dm);
          var row = document.createElement('div'); row.className = 'gui-dialog-row';
          var yesB = document.createElement('button'); yesB.type = 'button'; yesB.className = 'gui-dialog-btn gui-yes'; yesB.textContent = spec.yes || 'أيوه';
          var noB = document.createElement('button'); noB.type = 'button'; noB.className = 'gui-dialog-btn gui-no'; noB.textContent = spec.no || 'لأ';
          yesB.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, 'yes', spec); });
          noB.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, 'no', spec); });
          row.appendChild(yesB); row.appendChild(noB); el.appendChild(row);
        }
        else if (kind === 'list') {
          var lt = document.createElement('div'); lt.className = 'gui-menu-title'; lt.textContent = spec.text || id;
          el.appendChild(lt);
          (spec.items || []).forEach(function (label) {
            var rb = document.createElement('button'); rb.type = 'button'; rb.className = 'gui-list-row'; rb.textContent = label;
            rb.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, label, spec); });
            el.appendChild(rb);
          });
        }
        else if (kind === 'bag') {
          /* the bag: every carried item with its count, tap one to use it */
          var bagTitle = document.createElement('div');
          bagTitle.className = 'gui-menu-title';
          bagTitle.textContent = spec.text || 'الحقيبة';
          el.appendChild(bagTitle);
          var bagRows = document.createElement('div');
          bagRows.className = 'gui-bag-rows';
          el.appendChild(bagRows);
          var drawBag = function (list) {
            bagRows.innerHTML = '';
            var items = (list || []).filter(function (x) { return x; });
            if (!items.length) {
              var none = document.createElement('div');
              none.className = 'gui-bag-empty';
              none.textContent = 'فاضية';
              bagRows.appendChild(none);
              return;
            }
            items.forEach(function (it) {
              var nm = (typeof it === 'string') ? it : it.name;
              var n = (typeof it === 'string') ? 1 : (Number(it.count) || 1);
              var b = document.createElement('button');
              b.type = 'button';
              b.className = 'gui-bag-item';
              b.textContent = n > 1 ? (nm + ' (' + n + ')') : nm;
              b.addEventListener('click', function (ev) {
                ev.preventDefault(); ev.stopPropagation();
                api.fire(id, nm, spec);
              });
              bagRows.appendChild(b);
            });
          };
          drawBag(engine && engine.itemList ? engine.itemList() : []);
          bagPanels.push({ el: el, draw: drawBag });
        }
        else if (kind === 'input') {
          var inp = document.createElement('input');
          inp.type = 'text'; inp.className = 'gui-input-field'; inp.placeholder = spec.text || '';
          inp.addEventListener('input', function () {
            if (engine) engine.emit('guiinput', { name: id, value: inp.value });
          });
          inp.addEventListener('click', function (ev) { ev.stopPropagation(); });
          el.appendChild(inp);
          el.classList.add('gui-input');
        }
        else if (kind === 'slider') {
          var sl = document.createElement('input');
          sl.type = 'range';
          sl.className = 'gui-slider-field';
          sl.min = String(spec.min == null ? 0 : spec.min);
          sl.max = String(spec.max == null ? 100 : spec.max);
          sl.step = String(spec.step == null ? 1 : spec.step);
          sl.value = String(spec.value == null ? (spec.min == null ? 0 : spec.min) : spec.value);
          sl.addEventListener('input', function () {
            if (engine) engine.emit('guislider', { name: id, value: Number(sl.value) });
            api.fire(id, sl.value, spec);
          });
          sl.addEventListener('click', function (ev) { ev.stopPropagation(); });
          el.appendChild(sl);
          el.classList.add('gui-slider');
        }
        else if (kind === 'pad') {
          var dirs = [['▲', 0, -1, 'up'], ['◀', -1, 0, 'left'], ['▶', 1, 0, 'right'], ['▼', 0, 1, 'down']];
          el.className = 'gui-el gui-pad';
          dirs.forEach(function (d) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'gui-pad-btn gui-pad-' + d[3];
            b.textContent = d[0];
            b.addEventListener('pointerdown', function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              if (engine) { engine.setTouchMove(d[1], d[2]); }
              try { b.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
            });
            var stop = function (ev) { if (ev) ev.preventDefault(); if (engine) engine.clearTouchMove(); };
            b.addEventListener('pointerup', stop);
            b.addEventListener('pointercancel', stop);
            b.addEventListener('pointerleave', stop);
            b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
            el.appendChild(b);
          });
        }
        else if (kind === 'jump') {
          el.type = 'button';
          el.textContent = spec.text || 'نط';
          el.addEventListener('click', function (ev) {
            ev.preventDefault(); ev.stopPropagation();
            if (engine && engine.touchJump) engine.touchJump();
            api.fire(id, null, spec);
          });
        }
        else if (kind === 'counter') {
          el.textContent = 'النقاط 0';
        }
        else if (kind === 'best') {
          el.textContent = 'أفضل: ' + bestScore();
        }
        else if (kind === 'team') {
          el.textContent = 'الفريق: —';
        }
        else if (kind === 'timer') {
          el.textContent = '⏱ 0';
        }
        else if (kind === 'image') {
          el.textContent = ICONS[String(spec.icon || 'star').toLowerCase()] || ICONS.star;
        }
        else if (kind === 'board') {
          var bt = document.createElement('div'); bt.className = 'gui-menu-title'; bt.textContent = spec.text || 'المتصدرين';
          el.appendChild(bt);
          rowsEl = document.createElement('div'); rowsEl.className = 'gui-board-rows';
          el.appendChild(rowsEl);
        }
        else if (spec.text) el.textContent = spec.text;
        if (spec.auto && !fill) el.setAttribute('dir', 'ltr');   /* a number should not flip inside Arabic text */
        var g = { el: el, spec: spec, fill: fill, rowsEl: rowsEl, rows: [], num: barNum };
        setStyle(g);
        if (kind === 'input' || kind === 'slider') el.style.pointerEvents = 'auto';
        if (kind === 'button') {
          el.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, null, spec); });
        } else if (spec.tap || kind === 'image' || kind === 'text') {
          /* text and icons can be tapped too, or any element marked `tap` */
          el.style.pointerEvents = 'auto';
          el.style.cursor = 'pointer';
          el.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); api.fire(id, null, spec); });
        }
        if (kind === 'menu' || kind === 'dialog') el.classList.add('gui-hidden');
        l.appendChild(el);
        elsById[id] = g;
        /* a game that brings its own arrows or jump button replaces the built-in ones */
        if (kind === 'pad') document.body.classList.add('game-has-pad');
        if (kind === 'jump') document.body.classList.add('game-has-jump');
        if (kind === 'team' && engine) {
          var want = spec.team ? String(spec.team) : '';
          var setTeam = function (payload) {
            var teams = (payload && payload.teams) || engine.teams || {};
            if (want) {
              var mine = teams[want];
              g.el.textContent = want + ': ' + (mine == null ? 0 : mine);
              return;
            }
            var t = (payload && payload.team) || (engine.state && engine.state.team) || '—';
            var sc = (payload && payload.score) || (engine.state && engine.state.teamScore) || 0;
            g.el.textContent = 'الفريق: ' + t + ' — ' + sc;
          };
          engine.on('teamchange', setTeam);
          setTeam(null);
        }
        if (kind === 'best' && engine) {
          var updateBest = function (sc) {
            var key = bestKey();
            var cur = 0;
            try { cur = Number(localStorage.getItem(key) || 0) || 0; } catch (e) { cur = 0; }
            if (Number(sc) > cur) {
              try { localStorage.setItem(key, String(Number(sc))); } catch (e) { /* ignore */ }
              cur = Number(sc);
            }
            g.el.textContent = 'أفضل: ' + cur;
          };
          engine.on('scorechange', updateBest);
        }
        if (kind === 'counter' && engine) {
          if (spec.varName) {
            var setVarCounter = function () {
              var v = (engine.state && engine.state.vars && Number(engine.state.vars[spec.varName])) || 0;
              g.el.innerHTML = spec.text ? (spec.text + ' <span dir="ltr" style="unicode-bidi:isolate">' + v + '</span>') : String(v);
            };
            engine.on('countchange', setVarCounter);
            engine.on('scorechange', setVarCounter);
            setVarCounter();
          } else {
            var setCounter = function (sc) {
              var goal = (engine.state && engine.state.goal) || 0;
              g.el.innerHTML = 'النقاط <span dir="ltr" style="unicode-bidi:isolate">' + sc + (goal ? (' / ' + goal) : '') + '</span>';
            };
            engine.on('scorechange', setCounter);
            setCounter((engine.state && engine.state.score) || 0);
          }
        }
        if (spec.auto && kind !== 'team' && kind !== 'counter' && !autoTick) {
          autoTick = setInterval(function () {
            if (!engine || !engine.state) return;
            var st = engine.state;
            Object.keys(elsById).forEach(function (k) {
              var gg = elsById[k];
              if (!gg || !gg.spec || !gg.spec.auto) return;
              if (!gg.fill) {
                /* a plain text element can follow a number too */
                var tmax = Number(gg.spec.max) || 0, tv = 0;
                if (gg.spec.auto === 'health') { tv = (st.health === undefined ? 100 : st.health); }
                else if (gg.spec.auto === 'score') { tv = st.score || 0; if (!tmax) tmax = st.goal || 0; }
                else if (gg.spec.auto === 'combo') { tv = st.combo || 0; }
                else if (gg.spec.auto === 'coins') { tv = st.coins || 0; }
                else if (gg.spec.auto === 'badges') { tv = (engine && engine.badgeCount ? engine.badgeCount() : 0); }
                else if (gg.spec.auto === 'timer') { tv = Math.ceil(st.countdownLeft || 0); }
                else if (gg.spec.auto === 'alarm') { tv = st.alarm || 0; if (!tmax) tmax = st.alarmMax || 0; }
                else if (gg.spec.auto === 'level') { tv = st.level || 1; if (!tmax) tmax = st.levelTotal || 0; }
                else if (gg.spec.auto === 'part') {
                  var pp = engine.parts && engine.parts[gg.spec.autoPart];
                  tv = pp ? (pp.health === undefined ? (pp.hp || 0) : pp.health) : 0;
                }
                gg.el.innerHTML = tmax ? ('<span dir="ltr" style="unicode-bidi:isolate">' + Math.round(tv) + ' / ' + Math.round(tmax) + '</span>') : String(Math.round(tv));
                return;
              }
              var max = Number(gg.spec.max) || 100;
              var v = 0;
              if (gg.spec.auto === 'part') {
                var pr = engine.parts && engine.parts[gg.spec.autoPart];
                if (!pr && engine.parts) {
                  /* the name did not match: fall back to the first part that has health */
                  var pk = Object.keys(engine.parts);
                  for (var qi = 0; qi < pk.length; qi++) {
                    var cand = engine.parts[pk[qi]];
                    if (cand && cand.hp !== undefined) { pr = cand; break; }
                  }
                }
                if (!pr) { gg.fill.style.width = '0%'; return; }
                max = Number(gg.spec.max) || Number(pr.hp) || 10;
                v = (pr.health === undefined ? max : pr.health);
              }
              else if (gg.spec.auto === 'health') { max = Number(gg.spec.max) || 100; v = (st.health === undefined ? 100 : st.health); }
              else if (gg.spec.auto === 'shield') {
                max = Number(gg.spec.max) || 10;
                var leftShield = st.shieldUntil ? Math.max(0, (st.shieldUntil - performance.now()) / 1000) : 0;
                v = Math.min(max, leftShield);
              }
              else if (gg.spec.auto === 'score') { max = Number(gg.spec.max) || (st.goal || 10); v = st.score || 0; }
              else if (gg.spec.auto === 'alarm') { max = Number(gg.spec.max) || (st.alarmMax || 3); v = st.alarm || 0; }
              else { max = Number(gg.spec.max) || Math.max(1, st.countdownTotal || 1); v = st.countdownLeft || 0; }
              gg.fill.style.width = Math.max(0, Math.min(100, (v / max) * 100)) + '%';
              if (gg.num) gg.num.textContent = Math.round(v) + ' / ' + Math.round(max);
            });
          }, 150);
        }
        if (kind === 'timer' && !timerTick) {
          timerTick = setInterval(function () {
            Object.keys(elsById).forEach(function (k) {
              var gg = elsById[k];
              if (!gg || gg.spec.kind !== 'timer' || !engine || !engine.state) return;
              var left = Math.ceil(engine.state.countdownLeft || 0);
              gg.el.textContent = '⏱ ' + left;
            });
          }, 200);
        }
        /* a game can set rows or text before the element is built (when start runs first) */
        var q = pending[id];
        if (q) { delete pending[id]; q.forEach(function (c) { api.set(id, c[0], c[1]); }); }
      },
      fire: function (id, item, spec) {
        try { if (spec && typeof spec.onTap === 'function') spec.onTap({ name: id, item: item }); } catch (e) { /* keep the tap alive */ }
        if (spec && spec.sound && engine && engine.onSound) { try { engine.onSound(spec.sound); } catch (e2) { /* a bad sound name never blocks the tap */ } }
        if (engine) {
          engine.emit('tap:' + id, { name: id, item: item });
          if (item) engine.emit('tap:' + item, { name: id, item: item });
        }
      },
      set: function (id, prop, value) {
        var g = elsById[id];
        if (!g) { (pending[id] = pending[id] || []).push([prop, value]); return; }
        if (prop === 'row') {
          var rn = String((value && value[0]) || ''), rs = Number((value && value[1]) || 0);
          g.rows = (g.rows || []).filter(function (r) { return r[0] !== rn; });
          g.rows.push([rn, rs]);
          g.rows.sort(function (a, b) { return b[1] - a[1]; });
          g.rows = g.rows.slice(0, 5);
          if (g.rowsEl) {
            g.rowsEl.innerHTML = '';
            g.rows.forEach(function (r, i) {
              var row = document.createElement('div'); row.className = 'gui-board-row';
              row.textContent = (i + 1) + '. ' + r[0] + ' — ' + r[1];
              g.rowsEl.appendChild(row);
            });
          }
          return;
        }
        if (prop === 'text' || prop === 'label') {
          if (typeof value === 'number') value = String(Math.round(value * 100) / 100);
          var inp = g.el.querySelector('.gui-input-field');
          if (inp) { inp.value = String(value == null ? '' : value); return; }
          var t = g.el.querySelector('.gui-menu-title');
          if (t) { t.textContent = String(value == null ? '' : value); g.spec.text = value; return; }
          g.el.textContent = String(value == null ? '' : value); g.spec.text = value;
        }
        else if (prop === 'value' || prop === 'health' || prop === 'score') {
          var slEl = g.el.querySelector('.gui-slider-field');
          if (slEl) { slEl.value = String(Number(value) || 0); g.spec.value = Number(value) || 0; return; }
          var max = Number(g.spec.max) || 100;
          var v = Math.max(0, Math.min(max, Number(value) || 0));
          if (g.fill) g.fill.style.width = (v / max * 100) + '%';
          if (g.num) g.num.textContent = Math.round(v) + ' / ' + Math.round(max);
        }
        else if (prop === 'color') {
          if (g.fill) g.fill.style.background = value;
          else if (g.spec.kind === 'text') g.el.style.color = value;
          else g.el.style.background = value;
        }
        else if (prop === 'icon') {
          var glyph = ICONS[String(value || 'star').toLowerCase()];
          if (glyph) g.el.textContent = glyph;
        }
        else if (prop === 'font') g.el.style.fontSize = Number(value) + 'px';
        else if (prop === 'x') g.el.style.left = Number(value) + '%';
        else if (prop === 'y') g.el.style.top = Number(value) + '%';
        else if (prop === 'w') g.el.style.width = Number(value) + '%';
        else if (prop === 'h') g.el.style.height = Number(value) + '%';
        else if (prop === 'max') { g.spec.max = Number(value) || 100; }
      },
      anim: function (id, kind) {
        var g = elsById[id]; if (!g) return;
        var cls = 'gui-anim-' + String(kind || 'pop');
        g.el.classList.remove('gui-anim-pop', 'gui-anim-shake', 'gui-anim-slide');
        /* force a reflow so the same animation can play twice in a row */
        void g.el.offsetWidth;
        g.el.classList.add(cls);
        setTimeout(function () { if (g.el) g.el.classList.remove(cls); }, 620);
      },
      show: function (id) {
        var g = elsById[id]; if (!g) return;
        g.el.classList.remove('gui-hidden');
        /* a panel brings back the things that were drawn on it */
        if (g.hiddenKids && g.hiddenKids.length) {
          g.hiddenKids.forEach(function (k) { var o = elsById[k]; if (o) o.el.classList.remove('gui-hidden'); });
          g.hiddenKids = [];
        }
        if (g.spec && (g.spec.kind === 'menu' || g.spec.kind === 'dialog')) api.anim(id, 'pop');
      },
      hide: function (id) {
        var g = elsById[id]; if (!g) return;
        /* measure first: once it is hidden the box is 0x0 and nothing matches */
        var panelRect = (g.spec && g.spec.kind === 'panel' && !(g.hiddenKids && g.hiddenKids.length)) ? g.el.getBoundingClientRect() : null;
        g.el.classList.add('gui-hidden');
        /* hiding a panel hides whatever is sitting on it, so a panel behaves like a screen */
        if (panelRect) {
          var r = panelRect;
          g.hiddenKids = [];
          Object.keys(elsById).forEach(function (k) {
            if (k === id) return;
            var o = elsById[k];
            if (!o || o.el.classList.contains('gui-hidden')) return;
            var b = o.el.getBoundingClientRect();
            var cx = b.x + b.width / 2, cy = b.y + b.height / 2;
            if (cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.height) {
              o.el.classList.add('gui-hidden');
              g.hiddenKids.push(k);
            }
          });
        }
      },
      handle: function (cmd) {
        if (!cmd) return;
        if (cmd.op === 'clear') return api.clear();
        if (cmd.op === 'add') return api.add(cmd.spec);
        if (cmd.op === 'show') return api.show(cmd.name);
        if (cmd.op === 'hide') return api.hide(cmd.name);
        if (cmd.op === 'set') return api.set(cmd.name, cmd.prop, cmd.value);
        if (cmd.op === 'anim') return api.anim(cmd.name, cmd.prop);
      },
      count: function () { return Object.keys(elsById).length; }
    };
    return api;
  })();
  LZ.Gui = LZGui;

  window.LZApp = {
    run: run, stop: stop, engine: function () { return engine; },
    openExample: openExample, openMine: openMine, newGame: newGame, show: show, toast: toast,
    openCode: function (title, code) {
      current = { id: null, title: title || 'لعبة', tag: '' };
      els.gameTitle.textContent = current.title;
      setCode(code || '');
      show('create');
    },
    playExample: playExample,
    setCode: setCode, code: function () { return els.code.value; },
    playMode: function () { return playMode; },
    joinSession: joinSession, joinSessionName: joinSessionName, sessionRoom: sessionRoom,
    openModal: openModal, closeModal: function () { els.modal.classList.add('hidden'); },
    myGames: loadGames,
    removeMine: function (id) {
      saveGames(loadGames().filter(function (x) { return x.id !== id; }));
      if (LZ.Discover) LZ.Discover.renderMine();
      toast('اتمسحت');
    },
    removePublished: function (id, cb) {
      if (!LZ.Store || !LZ.Store.remove) { if (cb) cb(new Error('مش متاح')); return; }
      LZ.Store.remove(id, function (err) {
        if (err) { toast('مش قادر أمسح اللعبة — القواعد لازم تسمح لصاحبها يمسحها', 4000); }
        else { toast('اللعبة اتمسحت'); if (LZ.Discover) LZ.Discover.reload(); }
        if (cb) cb(err);
      });
    },
    parse: function (src) { return LZ.Lang.parse(src); },
    play: playPublished, exitPlay: exitPlayMode, publish: openPublish,
    community: renderCommunity, playMode: function () { return playMode; },
    currentRoom: function () { return currentRoom; },
    code: function () { return els.code ? els.code.value : ''; },
    setCode: function (t) { setCode(t); },
    touchPad: function () { return touchPad; }
  };
})();
