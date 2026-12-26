/* Lazem-blox — the player-facing platform: a Roblox-style discovery home, a game page and
   a profile. It reads the same data the app already uses (the built-in games, the published
   games from Firestore, the games saved in this browser) and never invents a number: every
   count on a card is a real stored count, and a "playing now" badge only appears when a real
   presence count exists. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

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
  var TAGS = {
    'ex-coins': 'جمع', 'ex-parkour': 'باركور', 'ex-clicker': 'دوس', 'ex-maze': 'متاهة', 'ex-blank': 'من الصفر',
    'ex-course': 'باركور', 'ex-guard': 'قتال', 'ex-door': 'ألغاز'
  };
  var CREATOR_SELF = 'Lazem-blox';

  /* the six chips he asked for, each one a real filter over real games */
  var CHIPS = [
    { id: 'all', label: 'الكل' },
    { id: 'top', label: 'أشهر' },
    { id: 'new', label: 'جديد' },
    { id: 'adventure', label: 'مغامرات' },
    { id: 'race', label: 'سباق' },
    { id: 'puzzle', label: 'ألغاز' }
  ];

  var state = {
    chip: 'all',
    search: '',
    current: null,
    myVote: null,
    published: [],
    publishedLoaded: false,
    publishedError: null
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function $(s) { return document.querySelector(s); }

  /* ---------------- the real numbers ---------------- */

  /* How many people are playing this game right now. There is no presence backend yet:
     the published document only lets the play counter change, so nothing writes a
     "who is here" field. Until that exists this returns null and no badge is drawn,
     rather than printing a made-up number. */
  function presence(gameId) {
    return null;
  }

  function playsOf(g) {
    return typeof g.plays === 'number' ? g.plays : (g.plays ? Number(g.plays) : 0);
  }

  /* ---------------- the games, from the three real sources ---------------- */

  function exampleGames() {
    return (LZ.Examples || []).map(function (ex) {
      return {
        key: 'ex:' + ex.id,
        kind: 'example',
        id: ex.id,
        title: ex.title,
        creator: CREATOR_SELF,
        tag: TAGS[ex.id] || '',
        thumb: THUMBS[ex.id] || '',
        desc: ex.desc || '',
        plays: null,
        ts: 0,
        code: ex.code || '',
        example: ex
      };
    });
  }

  function myGames() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('lz.games') || '[]'); } catch (e) { list = []; }
    var local = list.map(function (g) {
      return {
        key: 'mine:' + g.id,
        kind: 'mine',
        id: g.id,
        title: g.title || 'لعبة',
        creator: 'أنا',
        tag: 'لعبتي',
        thumb: '',
        desc: '',
        plays: null,
        ts: g.saved || 0,
        code: g.code || '',
        saved: g.saved || 0
      };
    });
    /* my published games live here too, so duplicates can be deleted from one place */
    var me = (LZ.Store && LZ.Store.myUid) ? LZ.Store.myUid() : null;
    var minePublished = me ? publishedGames().filter(function (g) { return g.owner === me; }) : [];
    return minePublished.concat(local);
  }

  function publishedGames() {
    return state.published.map(function (g) {
      return {
        key: 'pub:' + g.id,
        kind: 'published',
        id: g.id,
        title: g.title || 'لعبة',
        creator: g.author || 'لاعب',
        tag: g.tag || '',
        thumb: THUMB_BY_TAG[g.tag] || 'thumbs/blank.png',
        desc: '',
        plays: playsOf(g),
        ts: g.ts || 0,
        owner: g.owner || '',
        code: ''
      };
    });
  }

  function allGames() {
    return publishedGames().concat(exampleGames()).concat(myGames());
  }

  /* a racing game: the code drives a car, or the name says so. Published games do not
     ship their code to the page, so for those the name and the tag are what we have. */
  function hasCar(g) {
    var src = String(g.code || '');
    if (/look\s+car|part\s+(car|truck|عربية|سيارة|شاحنة)/.test(src)) return true;
    var words = (g.title + ' ' + g.tag).toLowerCase();
    return /race|racer|racing|car|drive|سباق|سيار|عربي|شاحن|سواق/.test(words);
  }

  function matchesChip(g, chip) {
    if (chip === 'all') return true;
    if (chip === 'top' || chip === 'new') return true;
    if (chip === 'adventure') return g.tag === 'باركور' || g.tag === 'متاهة';
    if (chip === 'race') return hasCar(g) || /سباق/.test(g.title);
    if (chip === 'puzzle') return g.tag === 'دوس' || g.tag === 'متاهة';
    return true;
  }

  function applyView(list) {
    var chip = state.chip;
    var q = state.search.trim().toLowerCase();
    var out = list.filter(function (g) { return matchesChip(g, chip); });
    if (q) {
      out = out.filter(function (g) {
        return (g.title + ' ' + g.creator).toLowerCase().indexOf(q) >= 0;
      });
    }
    if (chip === 'top') {
      out.sort(function (a, b) { return (playsOf(b) || 0) - (playsOf(a) || 0); });
    } else if (chip === 'new') {
      out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    }
    return out;
  }

  /* ---------------- one card ---------------- */

  function card(g) {
    var d = el('div', 'rb-card');
    d.setAttribute('data-key', g.key);

    var thumb = el('div', 'rb-thumb');
    if (g.thumb) {
      var img = el('img');
      img.src = g.thumb;
      img.alt = g.title;
      img.loading = 'lazy';
      thumb.appendChild(img);
    } else {
      thumb.appendChild(el('div', 'rb-noimg', '🎮'));
    }
    if (g.tag) thumb.appendChild(el('span', 'rb-tagpill', g.tag));

    var now = presence(g.id);
    if (now != null && now > 0) thumb.appendChild(el('span', 'rb-now', '🟢 ' + now));

    /* a real play count where the platform stores one */
    if (g.kind === 'published') {
      thumb.appendChild(el('span', 'rb-plays', '▶ ' + (playsOf(g) || 0)));
    }

    var play = el('button', 'rb-play', '▶');
    play.title = 'العب';
    play.onclick = function (ev) { ev.stopPropagation(); openGame(g, true); };
    thumb.appendChild(play);

    /* only my own things get a delete button */
    if (g.kind === 'mine' || (g.kind === 'published' && g.owner && g.owner === ((LZ.Store && LZ.Store.myUid) ? LZ.Store.myUid() : null))) {
      var del = el('button', 'rb-del', '🗑');
      del.title = 'امسح اللعبة';
      del.setAttribute('aria-label', 'امسح اللعبة');
      del.onclick = function (ev) { ev.stopPropagation(); confirmDelete(g); };
      thumb.appendChild(del);
    }
    d.appendChild(thumb);

    var body = el('div', 'rb-body');
    body.appendChild(el('div', 'rb-name', g.title));
    var cr = el('div', 'rb-creator');
    cr.appendChild(document.createTextNode('بواسطة '));
    cr.appendChild(el('b', null, g.creator));
    body.appendChild(cr);
    d.appendChild(body);

    d.onclick = function () { openGamePage(g); };
    return d;
  }

  function isMine(g) {
    var me = (LZ.Store && LZ.Store.myUid) ? LZ.Store.myUid() : null;
    return !!(g && g.kind === 'published' && me && g.owner === me);
  }

  /* ---------------- deleting ---------------- */

  /* deleting is permanent, so it always asks first, in Arabic, with the game's own name */
  function confirmDelete(g) {
    if (LZApp && LZApp.openModal) {
      LZApp.openModal('امسح "' + g.title + '"',
        '<p class="pub-hint">اللعبة هتتشال خالص ومش هترجع. متأكد؟</p>' +
        '<div class="pub-actions"><button class="btn primary" id="delYes">امسح خلاص</button>' +
        '<button class="btn ghost" id="delNo">لا، سيبها</button></div>', 'إلغاء');
      var yes = document.getElementById('delYes');
      var no = document.getElementById('delNo');
      /* the dialog already has its own two answers, so the generic close button is hidden here */
      var closeBtn = document.getElementById('modalClose');
      if (closeBtn) closeBtn.style.display = 'none';
      function restoreClose() { if (closeBtn) closeBtn.style.display = ''; }
      if (no) no.onclick = function () { restoreClose(); LZApp.closeModal(); };
      if (yes) yes.onclick = function () {
        restoreClose();
        LZApp.closeModal();
        doDelete(g);
      };
      return;
    }
    if (window.confirm('امسح "' + g.title + '" خلاص؟')) doDelete(g);
  }

  function doDelete(g) {
    if (g.kind === 'mine') {
      if (LZApp && LZApp.removeMine) LZApp.removeMine(g.id);
      else {
        var list = [];
        try { list = JSON.parse(localStorage.getItem('lz.games') || '[]'); } catch (e) { list = []; }
        localStorage.setItem('lz.games', JSON.stringify(list.filter(function (x) { return x.id !== g.id; })));
        renderMine(); renderGrid();
      }
      return;
    }
    if (g.kind === 'published') {
      if (LZApp && LZApp.removePublished) {
        LZApp.removePublished(g.id, function () { renderMine(); renderGrid(); });
      }
      return;
    }
  }

  /* ---------------- opening a game ---------------- */

  /* step 1 keeps today's behaviour: a card opens the game straight away.
     step 2 turns this into the game page. */
  /* Playing means joining one of the game's lobbies. If a lobby has room and people in it,
     that is where he goes; otherwise he starts a fresh one. */
  function playInLobby(g, lobbyName) {
    if (LZApp && LZApp.joinSessionName) LZApp.joinSessionName(lobbyName);
    if (LZ.Profile && LZ.Profile.awardPlay) LZ.Profile.awardPlay(g.key);
    if (g.kind === 'example') {
      if (LZApp && LZApp.playExample) LZApp.playExample(g.example);
      return;
    }
    if (g.kind === 'mine') {
      if (LZApp && LZApp.openMine) LZApp.openMine(g.id, true);
      return;
    }
    if (g.kind === 'published') {
      if (LZApp && LZApp.play) LZApp.play(g.id);
    }
  }

  function openGame(g, autoplay) {
    if (autoplay === false) {
      if (g.kind === 'example' && LZApp && LZApp.openExample) { LZApp.openExample(g.example, false); return; }
      if (g.kind === 'mine' && LZApp && LZApp.openMine) { LZApp.openMine(g.id, false); return; }
      /* my own published game opens in the editor, the way Roblox lets you edit your own place */
      if (g.kind === 'published' && isMine(g) && LZ.Store && LZApp && LZApp.openCode) {
        LZ.Store.get(g.id, function (err, doc) {
          if (err) { if (LZApp.toast) LZApp.toast('مش قادر أفتح اللعبة', 2500); return; }
          var code = '';
          try { code = LZ.Store.codeOf(doc); } catch (e) { if (LZApp.toast) LZApp.toast('اللعبة تالفة', 2500); return; }
          LZApp.openCode(g.title, code);
        });
        return;
      }
    }
    if (LZ.Lobbies && LZ.Lobbies.pick) {
      LZ.Lobbies.pick(g.title, function (lobby) { playInLobby(g, lobby.name); });
      return;
    }
    playInLobby(g, (LZApp && LZApp.sessionRoom) ? LZApp.sessionRoom(g.key) : 'lobby');
  }


  /* ---------------- share + leaderboard on the game page ---------------- */

  function addShareAndBoard(g) {
    var host = document.getElementById('gpLobbies');
    if (!host || !host.parentNode) return;

    var oldShare = document.getElementById('gpShare');
    if (oldShare) oldShare.parentNode.removeChild(oldShare);
    var oldBoard = document.getElementById('gpBoard');
    if (oldBoard) oldBoard.parentNode.removeChild(oldBoard);

    var share = el('button', 'btn ghost gp-share', 'شارك اللعبة');
    share.id = 'gpShare';
    share.onclick = function () {
      var link = location.origin + location.pathname + '?game=' + encodeURIComponent(g.id || '');
      function done() { if (LZApp && LZApp.toast) LZApp.toast('اللينك اتنسخ', 2000); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(function () { fallbackCopy(link, done); });
      } else fallbackCopy(link, done);
    };
    host.parentNode.insertBefore(share, host.nextSibling);

    var board = el('div', 'lb-board');
    board.id = 'gpBoard';
    board.appendChild(el('div', 'fr-empty', 'بجيب النتايج…'));
    host.parentNode.insertBefore(board, share.nextSibling);
    loadBoard(g.title, board);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) { if (LZApp && LZApp.toast) LZApp.toast('مش قادر أنسخ اللينك', 2500); }
  }

  /* the leaderboard is built from the scores already in the presence documents: no new rules */
  function loadBoard(title, box) {
    if (!(LZ.Store && LZ.Store.db)) { box.innerHTML = ''; box.appendChild(el('div', 'fr-empty', 'مفيش نتايج.')); return; }
    LZ.Store.db(function (err, d) {
      if (err || !d) return;
      var names = [];
      for (var i = 1; i <= 6; i++) names.push(String(title).replace(/[\/\\#]/g, '') + '-lobby#' + i);
      var rows = [], left = names.length, now = Date.now();
      names.forEach(function (room) {
        d.collection('rooms').doc(room).collection('players').get().then(function (snap) {
          snap.forEach(function (doc) {
            var v = doc.data() || {};
            if (typeof v.ts !== 'number' || now - v.ts > 45000) return;
            if (typeof v.score !== 'number' || v.score <= 0) return;
            rows.push({ name: String(v.name || 'لاعب').slice(0, 14), score: v.score });
          });
          if (--left === 0) paint();
        }).catch(function () { if (--left === 0) paint(); });
      });
      function paint() {
        rows.sort(function (a, b) { return b.score - a.score; });
        var seen = {}, top = [];
        for (var k = 0; k < rows.length && top.length < 8; k++) {
          if (seen[rows[k].name]) continue;
          seen[rows[k].name] = 1;
          top.push(rows[k]);
        }
        box.innerHTML = '';
        box.appendChild(el('div', 'fr-sec', 'أعلى النتايج دلوقتي'));
        if (!top.length) { box.appendChild(el('div', 'fr-empty', 'مفيش حد سجّل نتيجة في اللعبة دي دلوقتي.')); return; }
        top.forEach(function (r, i) {
          var line = el('div', 'lb-board-row');
          line.appendChild(el('span', null, (i + 1) + '. ' + r.name));
          line.appendChild(el('b', null, String(r.score)));
          box.appendChild(line);
        });
      }
    });
  }

  /* ?game=<id> opens that game's page straight away, so a shared link lands somewhere useful */
  function openFromLink() {
    var m = /[?&]game=([^&]+)/.exec(location.search || '');
    if (!m) return false;
    var id = decodeURIComponent(m[1]);
    var tries = 0;
    function look() {
      var found = null;
      state.published.forEach(function (x) { if (x.id === id) found = x; });
      if (!found) {
        if (tries++ < 12) { setTimeout(look, 700); return; }
        return;
      }
      openGamePage(publishedGames().filter(function (x) { return x.id === id; })[0]);
    }
    look();
    return true;
  }

  /* ---------------- the game page ---------------- */

  function gamePageCard(g) {
    return card(g);
  }

  function fillThumb(box, g) {
    box.innerHTML = '';
    if (g.thumb) {
      var img = el('img');
      img.src = g.thumb;
      img.alt = g.title;
      box.appendChild(img);
    } else {
      box.appendChild(el('div', 'rb-noimg', '🎮'));
    }
  }

  function votesOf(g) {
    var v = g.votes || {};
    return { likes: typeof v.likes === 'number' ? v.likes : 0, dislikes: typeof v.dislikes === 'number' ? v.dislikes : 0 };
  }

  function openGamePage(g) {
    state.current = g;
    var title = document.getElementById('gpTitle');
    var kicker = document.getElementById('gpKicker');
    var sub = document.getElementById('gpSub');
    var stats = document.getElementById('gpStats');
    var desc = document.getElementById('gpDesc');
    var thumb = document.getElementById('gpThumb');
    var play = document.getElementById('gpPlay');
    addShareAndBoard(g);
    var like = document.getElementById('gpLike');
    var dislike = document.getElementById('gpDislike');
    if (!title) return;

    fillThumb(thumb, g);
    title.textContent = g.title;
    kicker.textContent = g.kind === 'published' ? 'لعبة منشورة' : (g.kind === 'mine' ? 'لعبتي' : 'لعبة جاهزة');

    sub.innerHTML = '';
    sub.appendChild(document.createTextNode('بواسطة '));
    sub.appendChild(el('b', null, g.creator));

    stats.innerHTML = '';
    function stat(label, value) {
      var d = el('div', 'gp-stat');
      d.appendChild(document.createTextNode(label + ' '));
      d.appendChild(el('b', null, String(value)));
      stats.appendChild(d);
    }
    if (g.kind === 'published') {
      stat('▶ اتلعبت', (playsOf(g) || 0) + ' مرة');
      if (LZ.Lobbies && LZ.Store && LZ.Store.available && LZ.Store.available()) {
        var statEl = el('div', 'gp-stat');
        statEl.appendChild(document.createTextNode('🟢 دلوقتي '));
        var numEl = el('b', null, '…');
        statEl.appendChild(numEl);
        stats.appendChild(statEl);
        LZ.Lobbies.playingNow(g.title, function (total) { numEl.textContent = String(total); });
      }
      if (g.tag) stat('النوع', g.tag);
    } else {
      stat('النوع', g.tag || 'لعبة');
      if (g.kind === 'mine') stat('آخر حفظ', new Date(g.saved || g.ts || Date.now()).toLocaleDateString('ar-EG'));
    }

    desc.textContent = g.desc || (g.kind === 'published'
      ? 'لعبة منشورة من ' + g.creator + '. اضغط العب وهتلاقي نفسك جواها على طول، والكود بتاعها مش ظاهر.'
      : 'لعبة جاهزة من Lazem-blox. تقدر تلعبها أو تفتح كودها وتعدّل عليه.');

    /* his coin balance and a favourite star, right where he decides to play */
    var purse = document.getElementById('gpPurse');
    if (!purse) {
      purse = el('div', 'gp-purse');
      purse.id = 'gpPurse';
      play.parentNode.insertBefore(purse, play);
    }
    if (LZ.Profile) purse.textContent = '🪙 ' + LZ.Profile.load().coins + ' لان';

    var fav = document.getElementById('gpFav');
    if (!fav) {
      fav = el('button', 'gp-vote');
      fav.id = 'gpFav';
      play.parentNode.insertBefore(fav, play.nextSibling);
    }
    fav.style.display = '';
    var on = LZ.Profile ? LZ.Profile.isFavourite(g.key) : false;
    fav.textContent = on ? '★ في المفضلة' : '☆ المفضلة';
    fav.className = 'gp-vote' + (on ? ' on' : '');
    fav.onclick = function () {
      if (!LZ.Profile) return;
      var added = LZ.Profile.toggleFavourite(g);
      fav.textContent = added ? '★ في المفضلة' : '☆ المفضلة';
      fav.className = 'gp-vote' + (added ? ' on' : '');
      if (LZApp && LZApp.toast) LZApp.toast(added ? 'اتضافت للمفضلة ✓' : 'اتشالت من المفضلة', 1800);
    };

    var v = votesOf(g);
    document.getElementById('gpLikes').textContent = v.likes;
    document.getElementById('gpDislikes').textContent = v.dislikes;
    like.className = 'gp-vote' + (state.myVote === 'like' ? ' on' : '');
    dislike.className = 'gp-vote' + (state.myVote === 'dislike' ? ' on' : '');
    like.onclick = function () { vote(g, 'like'); };
    dislike.onclick = function () { vote(g, 'dislike'); };

    play.onclick = function () { openGame(g, true); };
    if (g.kind !== 'published') {
      var edit = document.getElementById('gpEdit');
      if (!edit) {
        edit = el('button', 'gp-vote', '✎ شوف الكود');
        edit.id = 'gpEdit';
        play.parentNode.insertBefore(edit, play.nextSibling);
      }
      edit.style.display = '';
      edit.onclick = function () { openGame(g, false); };
    } else {
      var e2 = document.getElementById('gpEdit');
      if (e2) e2.style.display = 'none';
    }

    /* the owner can delete the game from its own page too */
    var gdel = document.getElementById('gpDel');
    var meUid = (LZ.Store && LZ.Store.myUid) ? LZ.Store.myUid() : null;
    /* my own published game also gets the edit button */
    if (g.kind === 'published' && meUid && g.owner === meUid) {
      var ownEdit = document.getElementById('gpEdit');
      if (!ownEdit) {
        ownEdit = el('button', 'gp-vote', '✎ شوف الكود');
        ownEdit.id = 'gpEdit';
        play.parentNode.insertBefore(ownEdit, play.nextSibling);
      }
      ownEdit.style.display = '';
      ownEdit.onclick = function () { openGame(g, false); };
    }
    var canDelete = g.kind === 'mine' || (g.kind === 'published' && g.owner && meUid && g.owner === meUid);
    if (canDelete) {
      if (!gdel) {
        gdel = el('button', 'gp-vote gp-del', '🗑 امسح اللعبة');
        gdel.id = 'gpDel';
        play.parentNode.insertBefore(gdel, play.nextSibling);
      }
      gdel.style.display = '';
      gdel.onclick = function () {
        confirmDelete(g);
      };
    } else if (gdel) {
      gdel.style.display = 'none';
    }

    renderLobbies(g);
    renderSimilar(g);
    if (LZApp && LZApp.show) LZApp.show('game');
    window.scrollTo(0, 0);
  }

  /* a vote is a real counter: it is written where the game lives, and the number on screen
     only moves when the write really happened. */
  function vote(g, kind) {
    if (state.myVote === kind) return;
    var done = function (ok, err) {
      if (!ok) {
        if (LZApp && LZApp.toast) LZApp.toast('التقييم لسه مش متفعّل', 2600);
        return;
      }
      state.myVote = kind;
      /* his coin balance and a favourite star, right where he decides to play */
    var purse = document.getElementById('gpPurse');
    if (!purse) {
      purse = el('div', 'gp-purse');
      purse.id = 'gpPurse';
      play.parentNode.insertBefore(purse, play);
    }
    if (LZ.Profile) purse.textContent = '🪙 ' + LZ.Profile.load().coins + ' لان';

    var fav = document.getElementById('gpFav');
    if (!fav) {
      fav = el('button', 'gp-vote');
      fav.id = 'gpFav';
      play.parentNode.insertBefore(fav, play.nextSibling);
    }
    fav.style.display = '';
    var on = LZ.Profile ? LZ.Profile.isFavourite(g.key) : false;
    fav.textContent = on ? '★ في المفضلة' : '☆ المفضلة';
    fav.className = 'gp-vote' + (on ? ' on' : '');
    fav.onclick = function () {
      if (!LZ.Profile) return;
      var added = LZ.Profile.toggleFavourite(g);
      fav.textContent = added ? '★ في المفضلة' : '☆ المفضلة';
      fav.className = 'gp-vote' + (added ? ' on' : '');
      if (LZApp && LZApp.toast) LZApp.toast(added ? 'اتضافت للمفضلة ✓' : 'اتشالت من المفضلة', 1800);
    };

    var v = votesOf(g);
      v[kind === 'like' ? 'likes' : 'dislikes'] += 1;
      g.votes = v;
      document.getElementById('gpLikes').textContent = v.likes;
      document.getElementById('gpDislikes').textContent = v.dislikes;
      document.getElementById('gpLike').className = 'gp-vote' + (state.myVote === 'like' ? ' on' : '');
      document.getElementById('gpDislike').className = 'gp-vote' + (state.myVote === 'dislike' ? ' on' : '');
    };
    if (LZ.Store && LZ.Store.vote) {
      LZ.Store.vote(g.id, kind, done);
      return;
    }
    done(false);
  }

  /* the server list: every public lobby with its real player count, kept fresh while
     the page is open so a lobby filling up shows up without a reload */
  var lobbyTimer = null;
  function renderLobbies(g) {
    if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; }
    lobbyTimer = setInterval(function () {
      if (!document.getElementById('view-game').classList.contains('active')) {
        clearInterval(lobbyTimer); lobbyTimer = null; return;
      }
      paintLobbies(g);
    }, 8000);
    paintLobbies(g);
  }

  function paintLobbies(g) {
    var box = document.getElementById('gpLobbies');
    if (!box) return;
    box.innerHTML = '';
    if (!(LZ.Lobbies && LZ.Store && LZ.Store.available && LZ.Store.available())) {
      box.appendChild(el('div', 'empty', 'قائمة السيرفرات بتشتغل لما المشروع يتوصل.'));
      return;
    }
    box.appendChild(el('div', 'empty', 'بيدوّر على سيرفرات…'));
    LZ.Lobbies.list(g.title, function (lobbies) {
      box.innerHTML = '';
      var total = 0;
      lobbies.forEach(function (l) { total += l.count; });
      var head = el('div', 'gp-lobby-head');
      head.appendChild(el('span', null, 'السيرفرات'));
      head.appendChild(el('span', 'gp-lobby-total', '🟢 ' + total + ' بيلعبوا دلوقتي'));
      box.appendChild(head);

      lobbies.forEach(function (l) {
        var row = el('div', 'gp-lobby');
        row.appendChild(el('b', null, l.name));
        row.appendChild(el('span', 'gp-lobby-count', l.count + ' / ' + l.cap));
        var b = el('button', 'gp-lobby-join', l.count >= l.cap ? 'مليان' : 'دخول');
        if (l.count >= l.cap) b.disabled = true;
        else b.onclick = function () { playInLobby(g, l.name); };
        row.appendChild(b);
        box.appendChild(row);
      });

      var privateRow = el('div', 'gp-lobby private');
      privateRow.appendChild(el('b', null, 'سيرفر خاص'));
      privateRow.appendChild(el('span', 'gp-lobby-count', 'لأصحابك بس'));
      var pb = el('button', 'gp-lobby-join', 'اعمل واحد');
      pb.onclick = function () {
        var lob = LZ.Lobbies.createPrivate(g.title);
        playInLobby(g, lob.name);
      };
      privateRow.appendChild(pb);
      box.appendChild(privateRow);
    });
  }

  function renderSimilar(g) {
    var box = document.getElementById('gpSimilar');
    if (!box) return;
    box.innerHTML = '';
    var pool = allGames().filter(function (x) { return x.key !== g.key; });
    var same = pool.filter(function (x) { return x.tag && x.tag === g.tag; });
    var rest = pool.filter(function (x) { return same.indexOf(x) < 0; });
    var list = same.concat(rest).slice(0, 6);
    list.forEach(function (x) { box.appendChild(gamePageCard(x)); });
    if (!list.length) box.appendChild(el('div', 'empty', 'مفيش ألعاب تانية لسه.'));
  }

  /* ---------------- banner ---------------- */

  function featured() {
    var pub = publishedGames();
    if (pub.length) {
      pub.sort(function (a, b) { return (playsOf(b) || 0) - (playsOf(a) || 0); });
      return pub[0];
    }
    var ex = exampleGames();
    return ex[0] || null;
  }

  function renderBanner() {
    var box = $('#featureCard');
    if (!box) return;
    var g = featured();
    box.className = 'rb-banner';
    box.innerHTML = '';
    if (!g) { box.style.display = 'none'; return; }
    box.style.display = '';
    if (g.thumb) box.style.backgroundImage = 'url("' + g.thumb + '")';

    var body = el('div', 'rb-banner-body');
    body.appendChild(el('span', 'rb-kicker', 'مميزة'));
    body.appendChild(el('h1', null, g.title));

    var meta = el('div', 'rb-banner-meta');
    meta.appendChild(document.createTextNode('بواسطة '));
    meta.appendChild(el('b', null, g.creator));
    if (g.kind === 'published') {
      meta.appendChild(document.createTextNode(' · ▶ ' + (playsOf(g) || 0) + ' مرة'));
    } else {
      meta.appendChild(document.createTextNode(' · لعبة جاهزة'));
    }
    body.appendChild(meta);

    if (g.kind === 'published') {
      body.appendChild(el('p', null, 'لعبة منشورة من لاعب زيك. اضغط العب وهتلاقي نفسك جواها على طول.'));
    } else {
      body.appendChild(el('p', null, g.desc || 'لعبة جاهزة تشوف كودها وتعدّلها وتلعبها.'));
    }

    var actions = el('div', 'rb-banner-actions');
    var play = el('button', 'btn primary', '▶ العب');
    play.onclick = function () { openGame(g, true); };
    actions.appendChild(play);
    if (g.kind === 'example') {
      var edit = el('button', 'btn ghost', 'شوف الكود');
      edit.onclick = function () { openGame(g, false); };
      actions.appendChild(edit);
    }
    body.appendChild(actions);
    box.appendChild(body);
  }

  /* ---------------- chips + search ---------------- */

  function renderChips() {
    var box = $('#chips');
    if (!box) return;
    box.className = 'rb-chips';
    box.innerHTML = '';
    CHIPS.forEach(function (c) {
      var b = el('button', 'rb-chip' + (state.chip === c.id ? ' active' : ''), c.label);
      b.onclick = function () { state.chip = c.id; renderChips(); renderGrid(); };
      box.appendChild(b);
    });
  }

  function renderSearch() {
    var box = $('#searchBox');
    if (!box || box.dataset.wired) return;
    box.dataset.wired = '1';
    box.addEventListener('input', function () {
      state.search = box.value || '';
      renderGrid();
    });
  }

  /* ---------------- shelves ---------------- */

  function renderGrid() {
    var box = $('#gameGrid');
    if (!box) return;
    box.className = 'rb-grid';
    box.innerHTML = '';
    var list = applyView(allGames());
    var title = $('#rbGridTitle');
    if (title) {
      var chip = CHIPS.filter(function (c) { return c.id === state.chip; })[0];
      title.textContent = chip && chip.id !== 'all' ? 'ألعاب · ' + chip.label : 'ألعاب';
    }
    var count = $('#rbGridCount');
    if (count) count.textContent = list.length + ' لعبة';
    if (!list.length) {
      box.appendChild(el('div', 'empty', state.search ? 'مفيش لعبة بالاسم ده.' : 'مفيش ألعاب في الفئة دي لسه.'));
      return;
    }
    list.forEach(function (g) { box.appendChild(card(g)); });
  }

  function renderCommunity() {
    var box = $('#communityGrid');
    if (!box) return;
    box.className = 'rb-grid';
    box.innerHTML = '';
    var note = $('#communityNote');
    if (!LZ.Store || !LZ.Store.available || !LZ.Store.available()) {
      if (note) note.textContent = 'النشر واللعب من اللاعبين بيشتغل بعد ما تحط مشروع Firebase في net/firebase-config.js.';
      return;
    }
    if (!state.publishedLoaded) {
      box.appendChild(el('div', 'empty', 'بيحمّل…'));
      return;
    }
    if (state.publishedError) {
      if (note) note.textContent = 'مش قادر أجيب الألعاب: ' + state.publishedError;
      return;
    }
    if (note) note.textContent = '';
    var list = publishedGames();
    if (!list.length) {
      box.appendChild(el('div', 'empty', 'مفيش ألعاب منشورة لسه. كن أول واحد ينشر لعبة.'));
      return;
    }
    list.forEach(function (g) { box.appendChild(card(g)); });
  }

  function renderMine() {
    var box = $('#myGrid');
    if (!box) return;
    box.className = 'rb-grid';
    box.innerHTML = '';
    var list = myGames();
    list.forEach(function (g) { box.appendChild(card(g)); });
    var add = el('div', 'rb-card');
    var t = el('div', 'rb-thumb');
    t.appendChild(el('div', 'rb-noimg', '＋'));
    add.appendChild(t);
    var b = el('div', 'rb-body');
    b.appendChild(el('div', 'rb-name', 'لعبة جديدة'));
    b.appendChild(el('div', 'rb-creator', 'ابدأ من الصفر'));
    add.appendChild(b);
    add.onclick = function () {
      if (LZApp && LZApp.newGame) LZApp.newGame();
    };
    box.appendChild(add);
  }

  /* ---------------- data ---------------- */

  function loadPublished(done) {
    if (!LZ.Store || !LZ.Store.available || !LZ.Store.available()) {
      state.publishedLoaded = true;
      renderCommunity(); renderGrid();
      if (done) done();
      return;
    }
    LZ.Store.list(function (err, games) {
      state.publishedLoaded = true;
      state.published = err ? [] : (games || []);
      state.publishedError = err ? (err.message || String(err)) : null;
      renderBanner(); renderGrid(); renderCommunity();
      if (done) done();
    });
  }

  function render() {
    renderBanner();
    renderChips();
    renderSearch();
    renderGrid();
    renderMine();
    renderCommunity();
    loadPublished();
  }

  /* app.js renders the home once before this file exists, so take the page over now */
  if (document.getElementById('gameGrid')) {
    render();
    wireBack();
    var rb = document.getElementById('refreshGames');
    if (rb) rb.onclick = function () { reload(); };
  }

  function reload() {
    state.publishedLoaded = false;
    renderGrid();
    loadPublished();
  }

  function wireBack() {
    var back = document.getElementById('gpBack');
    if (!back) return;
    back.onclick = function () {
      if (LZApp && LZApp.show) LZApp.show('home');
      window.scrollTo(0, 0);
    };
  }

  LZ.Discover = {
    render: render,
    reload: reload,
    openGamePage: openGamePage, openFromLink: openFromLink, loadBoard: loadBoard,
    renderGrid: renderGrid,
    renderCommunity: renderCommunity,
    renderMine: renderMine,
    renderBanner: renderBanner,
    presence: presence,
    games: allGames,
    state: function () { return state; },
    setChip: function (id) { state.chip = id; renderChips(); renderGrid(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
