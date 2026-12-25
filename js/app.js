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
    publishBtn: $('#publishBtn'),
    playBar: $('#playBar'), playTitle: $('#playTitle'), playAuthor: $('#playAuthor'),
    playPlays: $('#playPlays'), playExit: $('#playExit'),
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
    'ex-blank': 'thumbs/blank.png'
  };
  var THUMB_BY_TAG = {
    'جمع': 'thumbs/coins.png', 'باركور': 'thumbs/parkour.png',
    'دوس': 'thumbs/clicker.png', 'متاهة': 'thumbs/maze.png',
    'من الصفر': 'thumbs/blank.png', 'قتال': 'thumbs/fight.png', 'تصليح': 'thumbs/repair.png'
  };
  var PUB_TAGS = ['جمع', 'باركور', 'دوس', 'متاهة', 'قتال', 'تصليح', 'من الصفر'];
  var TAGS = {
    'ex-coins': 'جمع', 'ex-parkour': 'باركور', 'ex-clicker': 'دوس', 'ex-maze': 'متاهة', 'ex-blank': 'من الصفر'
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
    toast('اتحفظت ✅');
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

  els.code.addEventListener('input', function () { updateGutter(); updateLineInfo(); });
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
  });

  /* ---------------- engine + run ---------------- */


  /* ---------------- on-screen helpers for the language ---------------- */

  var lzTitleTimer = null;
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
      var tones = { beep: [880, 0.12], coin: [1180, 0.09], win: [660, 0.1], lose: [220, 0.22], jump: [520, 0.08] };
      var t = tones[kind] || tones.beep;
      var osc = lzAudio.createOscillator(), g = lzAudio.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(t[0], now);
      if (kind === 'win') osc.frequency.linearRampToValueAtTime(t[0] * 1.6, now + t[1]);
      if (kind === 'lose') osc.frequency.linearRampToValueAtTime(t[0] * 0.6, now + t[1]);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + t[1]);
      osc.connect(g); g.connect(lzAudio.destination);
      osc.start(now); osc.stop(now + t[1] + 0.02);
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

  function ensureEngine() {
    if (engine) return engine;
    engine = LZ.Engine.create(els.stage);
    engine.onSay = function (t) { toast(t); log('say: ' + t, 'info'); };
    engine.onHint = function (t) { toast(t, 1400); log('hint: ' + t, 'info'); };
    engine.onTitle = function (t) { bigTitle(t); log('title: ' + t, 'info'); };
    engine.onButton = function (label, fn) { addGameButton(label, fn); };
    engine.onSound = function (name) { beep(String(name || 'beep')); };
    engine.onCoins = function (d) { addCoins(d); };
    engine.onHealth = function (n) { showHealth(n); if (interp) interp.health = n; };
    engine.onScore = function (s, g) {
      els.hudScore.textContent = 'النقاط ' + s + ' / ' + (g || '∞');
    };
    engine.onEvent = function (name) {
      if (name === 'win') { toast('كسبت! 🎉', 2000); log('🎉 كسبت اللعبة', 'ok'); endScreen(true); }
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
    if (line > 0) {
      var lines = els.code.value.split('\n');
      var start = 0;
      for (var i = 0; i < line - 1 && i < lines.length; i++) start += lines[i].length + 1;
      els.code.focus();
      els.code.setSelectionRange(start, start + (lines[line - 1] || '').length);
    }
  }

  function stop() {
    if (engine) engine.stop();
    els.stageEmpty.style.display = '';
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
    var c = document.createElement('div');
    c.className = 'lz-end-coins';
    c.textContent = 'جمعت ' + earned + ' لان في الجولة دي';
    card.appendChild(c);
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

  window.LZApp = {
    run: run, stop: stop, engine: function () { return engine; },
    openExample: openExample, openMine: openMine, newGame: newGame, show: show, toast: toast,
    playExample: playExample,
    joinSession: joinSession, joinSessionName: joinSessionName, sessionRoom: sessionRoom,
    openModal: openModal, closeModal: function () { els.modal.classList.add('hidden'); },
    myGames: loadGames,
    parse: function (src) { return LZ.Lang.parse(src); },
    play: playPublished, exitPlay: exitPlayMode, publish: openPublish,
    community: renderCommunity, playMode: function () { return playMode; },
    currentRoom: function () { return currentRoom; },
    code: function () { return els.code ? els.code.value : ''; },
    setCode: function (t) { setCode(t); },
    touchPad: function () { return touchPad; }
  };
})();
