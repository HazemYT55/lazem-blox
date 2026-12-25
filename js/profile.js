/* Lazem-blox — the player's profile and avatar: who they are, what they look like, what
   they own, and their Lazem coins. The look is saved in the player record and applied to
   the 3D player in game, so what he picks is what he wears. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var KEY = 'lz.profile.v1';

  var SKIN = ['#f0c090', '#e0a97a', '#c98a5e', '#a3673f', '#7a4a2b'];
  var SHIRT = ['#2f6df6', '#e2504a', '#2fa84f', '#f2c14e', '#8a4bdb', '#1f9e8f', '#f28c28', '#8f9bb3'];
  var PANTS = ['#1e2a44', '#3a3f4b', '#5a3b2a', '#2b4a6b', '#4a2b4a', '#2f4a3a'];
  var HAIR_COLOR = ['#1b1f27', '#5a3b2a', '#c98a5e', '#f2c14e', '#8a4bdb', '#2fa84f'];
  var HAIR = [
    { id: 'short', name: 'قصير', price: 0 },
    { id: 'spiky', name: 'شوكة', price: 0 },
    { id: 'long', name: 'طويل', price: 0 }
  ];

  /* a small catalogue. Two things are free so a new player can change something at once;
     nothing on a face, nothing revealing, no money for looks alone. */
  var ITEMS = [
    { id: 'cap', name: 'كاب', kind: 'hat', price: 0, color: '#e2504a' },
    { id: 'beanie', name: 'طاقية', kind: 'hat', price: 15, color: '#2f6df6' },
    { id: 'crown', name: 'تاج', kind: 'hat', price: 60, color: '#f2c14e' },
    { id: 'glasses', name: 'نظارة', kind: 'acc', price: 25, color: '#1b1f27' },
    { id: 'bag', name: 'شنطة', kind: 'acc', price: 30, color: '#8b5a2b' },
    { id: 'scarf', name: 'وشاح', kind: 'acc', price: 20, color: '#2fa84f' }
  ];

  var P = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function $(s) { return document.querySelector(s); }

  function makeUsername(name) {
    var base = String(name || 'player').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '');
    if (!base) base = 'player';
    var tail = '';
    try { tail = localStorage.getItem('lz.usertail') || ''; } catch (e) { /* ignore */ }
    if (!tail) {
      tail = String(Math.floor(1000 + Math.random() * 9000));
      try { localStorage.setItem('lz.usertail', tail); } catch (e) { /* ignore */ }
    }
    return base + tail;
  }

  function defaultProfile() {
    var name = 'لاعب';
    try { name = localStorage.getItem('lz.name') || 'لاعب'; } catch (e) { /* ignore */ }
    return {
      name: name,
      username: makeUsername(name),
      joined: Date.now(),
      coins: 0,
      owned: ['short', 'cap'],
      equipped: {
        body: SKIN[0], shirt: SHIRT[0], pants: PANTS[0],
        hair: 'short', hairColor: HAIR_COLOR[0], hat: null, acc: null
      },
      favourites: [],
      played: []
    };
  }

  function load() {
    if (P) return P;
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    P = (raw && typeof raw === 'object') ? raw : defaultProfile();
    var d = defaultProfile();
    if (!P.equipped) P.equipped = d.equipped;
    ['body', 'shirt', 'pants', 'hair', 'hairColor', 'hat', 'acc'].forEach(function (k) {
      if (P.equipped[k] === undefined) P.equipped[k] = d.equipped[k];
    });
    if (!P.owned) P.owned = d.owned.slice();
    if (!P.favourites) P.favourites = [];
    if (!P.played) P.played = [];
    if (typeof P.coins !== 'number') P.coins = 0;
    if (!P.username) P.username = makeUsername(P.name);
    if (!P.joined) P.joined = Date.now();
    return P;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(load())); } catch (e) { /* private mode */ }
    paint();
    applyToEngine();
    pushServer();
  }

  /* the same record, kept on the server under this player's guest id, so it survives a
     cleared cache. It is tied to this browser's guest account: another device is a different
     guest id, so the record does not follow him there yet. */
  function pushServer() {
    if (!(LZ.Friends && LZ.Friends.pushUser)) return;
    LZ.Friends.pushUser(load());
  }

  function pullServer() {
    if (!(LZ.Friends && LZ.Friends.pullUser)) return;
    LZ.Friends.pullUser(function (remote) {
      if (!remote) return;
      var p = load();
      var eq = (remote.avatar && remote.avatar.equipped) || null;
      if (eq) {
        ['body', 'shirt', 'pants', 'hair', 'hairColor', 'hat', 'acc'].forEach(function (k) {
          if (eq[k] !== undefined && eq[k] !== null) p.equipped[k] = eq[k];
        });
      }
      if (typeof remote.coins === 'number') p.coins = remote.coins;
      if (remote.username) p.username = remote.username;
      if (remote.owned && remote.owned.length) p.owned = remote.owned;
      if (remote.favourites) p.favourites = remote.favourites;
      if (remote.joined) p.joined = remote.joined;
      try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* ignore */ }
      paint();
      applyToEngine();
    });
  }


  /* ---------------- daily reward and badges ---------------- */

  var DAILY_COINS = 10;
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function claimDaily() {
    var p = load();
    var last = null;
    try { last = localStorage.getItem('lz.daily'); } catch (e) { last = null; }
    if (last === todayKey()) return 0;
    try { localStorage.setItem('lz.daily', todayKey()); } catch (e) { /* ignore */ }
    p.coins = (p.coins || 0) + DAILY_COINS;
    save();
    if (LZApp && LZApp.toast) LZApp.toast('مكافأة اليوم +' + DAILY_COINS + ' لان', 2600);
    return DAILY_COINS;
  }

  /* badges live inside the owned list, which the published rules already allow */
  var BADGES = [
    { id: 'first', name: 'أول لعبة', hint: 'العب أي لعبة مرة' },
    { id: 'explorer', name: 'مستكشف', hint: 'العب 3 ألعاب مختلفة' },
    { id: 'rich', name: 'غني', hint: 'اجمع 100 لان' },
    { id: 'friend', name: 'صاحب', hint: 'اقبل أول صاحب' }
  ];

  function badgeKey(id) { return 'badge:' + id; }

  function hasBadge(id) {
    var p = load();
    return (p.owned || []).indexOf(badgeKey(id)) >= 0;
  }

  function awardBadge(id) {
    if (!id || hasBadge(id)) return false;
    var p = load();
    p.owned = p.owned || [];
    p.owned.push(badgeKey(id));
    save();
    var b = null;
    for (var i = 0; i < BADGES.length; i++) if (BADGES[i].id === id) b = BADGES[i];
    if (LZApp && LZApp.toast) LZApp.toast('شارة جديدة: ' + (b ? b.name : id), 2800);
    return true;
  }

  function checkBadges() {
    var p = load();
    if ((p.played || []).length >= 1) awardBadge('first');
    if ((p.played || []).length >= 3) awardBadge('explorer');
    if ((p.coins || 0) >= 100) awardBadge('rich');
  }

  function myBadges() {
    var out = [];
    for (var i = 0; i < BADGES.length; i++) if (hasBadge(BADGES[i].id)) out.push(BADGES[i]);
    return out;
  }

  /* ---------------- what the 3D player wears ---------------- */

  function look() {
    var e = load().equipped;
    return {
      body: e.body, shirt: e.shirt, pants: e.pants,
      hair: e.hair, hairColor: e.hairColor, hat: e.hat, acc: e.acc
    };
  }

  function applyToEngine() {
    var eng = (LZApp && LZApp.engine) ? LZApp.engine() : null;
    if (eng && eng.avatarLook) eng.avatarLook(look());
  }

  /* ---------------- coins ---------------- */

  var PLAY_REWARD = 2;
  var FIRST_PLAY_BONUS = 10;

  function awardPlay(gameKey) {
    var p = load();
    var first = gameKey && p.played.indexOf(gameKey) < 0;
    var gain = PLAY_REWARD + (first ? FIRST_PLAY_BONUS : 0);
    if (first) p.played.push(gameKey);
    p.coins += gain;
    save();
    if (LZApp && LZApp.toast) LZApp.toast('+' + gain + ' لان' + (first ? ' (أول مرة تلعبها)' : ''), 2200);
    checkBadges();
    return gain;
  }

  function spend(n) {
    var p = load();
    if (p.coins < n) return false;
    p.coins -= n;
    save();
    return true;
  }

  /* ---------------- favourites ---------------- */

  function isFavourite(key) { return load().favourites.indexOf(key) >= 0; }

  function toggleFavourite(game) {
    var p = load();
    var i = p.favourites.indexOf(game.key);
    if (i >= 0) p.favourites.splice(i, 1);
    else p.favourites.push(game.key);
    save();
    return i < 0;
  }

  function favouriteGames() {
    var p = load();
    var all = (LZ.Discover && LZ.Discover.games) ? LZ.Discover.games() : [];
    var out = [];
    p.favourites.forEach(function (k) {
      for (var i = 0; i < all.length; i++) if (all[i].key === k) { out.push(all[i]); break; }
    });
    return out;
  }

  /* ---------------- the blocky avatar ---------------- */

  function avatarNode(size) {
    var e = load().equipped;
    var av = el('div', 'av' + (size === 'big' ? ' av-big' : ''));
    var hat = ITEMS.filter(function (i) { return i.id === e.hat; })[0];
    var acc = ITEMS.filter(function (i) { return i.id === e.acc; })[0];

    if (hat) {
      var h = el('div', 'av-hat');
      h.style.background = hat.color;
      if (hat.id === 'crown') h.classList.add('av-crown');
      if (hat.id === 'beanie') h.classList.add('av-beanie');
      av.appendChild(h);
    }
    if (e.hair) {
      var hair = el('div', 'av-hair av-hair-' + e.hair);
      hair.style.background = e.hairColor;
      av.appendChild(hair);
    }
    var head = el('div', 'av-head');
    head.style.background = e.body;
    av.appendChild(head);

    if (acc && acc.id === 'glasses') {
      var g = el('div', 'av-glasses');
      g.style.background = acc.color;
      av.appendChild(g);
    }
    var row = el('div', 'av-row');
    var armL = el('div', 'av-arm');
    armL.style.background = e.shirt;
    var torso = el('div', 'av-torso');
    torso.style.background = e.shirt;
    var armR = el('div', 'av-arm');
    armR.style.background = e.shirt;
    row.appendChild(armL); row.appendChild(torso); row.appendChild(armR);
    av.appendChild(row);

    if (acc && acc.id === 'scarf') {
      var s = el('div', 'av-scarf');
      s.style.background = acc.color;
      av.appendChild(s);
    }
    var legs = el('div', 'av-row');
    var l1 = el('div', 'av-leg'); l1.style.background = e.pants;
    var l2 = el('div', 'av-leg'); l2.style.background = e.pants;
    legs.appendChild(l1); legs.appendChild(l2);
    av.appendChild(legs);

    if (acc && acc.id === 'bag') {
      var b = el('div', 'av-bag');
      b.style.background = acc.color;
      av.appendChild(b);
    }
    return av;
  }

  /* ---------------- the profile page ---------------- */

  function cardFor(g) {
    var d = el('div', 'rb-card');
    var t = el('div', 'rb-thumb');
    if (g.thumb) { var img = el('img'); img.src = g.thumb; img.alt = g.title; t.appendChild(img); }
    else t.appendChild(el('div', 'rb-noimg', '🎮'));
    d.appendChild(t);
    var b = el('div', 'rb-body');
    b.appendChild(el('div', 'rb-name', g.title));
    var cr = el('div', 'rb-creator');
    cr.appendChild(document.createTextNode('بواسطة '));
    cr.appendChild(el('b', null, g.creator));
    b.appendChild(cr);
    d.appendChild(b);
    d.onclick = function () { if (LZ.Discover) LZ.Discover.openGamePage(g); };
    return d;
  }

  function paint() {
    var p = load();
    var box = $('#profileBody');
    if (!box) return;
    box.innerHTML = '';

    var head = el('div', 'pf-head');
    var avBox = el('div', 'pf-avatar');
    avBox.appendChild(avatarNode('big'));
    head.appendChild(avBox);

    var who = el('div', 'pf-who');
    who.appendChild(el('h1', null, p.name));
    who.appendChild(el('div', 'pf-username', '@' + p.username));
    who.appendChild(el('div', 'pf-joined', 'عضو من ' + new Date(p.joined).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long' })));
    var actions = el('div', 'pf-actions');
    var edit = el('button', 'btn primary', '✎ عدّل الأفاتار');
    edit.onclick = openEditor;
    actions.appendChild(edit);
    who.appendChild(actions);
    head.appendChild(who);

    var coins = el('div', 'pf-coins');
    coins.appendChild(el('div', 'pf-coins-num', String(p.coins)));
    coins.appendChild(el('div', 'pf-coins-lbl', 'لان'));
    coins.appendChild(el('div', 'pf-coins-hint', 'بتكسبها لما تلعب · تصرفها على الأفاتار'));
    head.appendChild(coins);
    box.appendChild(head);

    var fav = el('div', 'rb-shelf');
    var favHead = el('div', 'rb-head');
    favHead.appendChild(el('h2', null, 'المفضلة'));
    fav.appendChild(favHead);
    var favGrid = el('div', 'rb-grid');
    var list = favouriteGames();
    if (!list.length) favGrid.appendChild(el('div', 'empty', 'مفيش ألعاب في المفضلة. افتح أي لعبة واضغط ☆.'));
    else list.forEach(function (g) { favGrid.appendChild(cardFor(g)); });
    fav.appendChild(favGrid);
    box.appendChild(fav);

    var own = el('div', 'rb-shelf');
    var ownHead = el('div', 'rb-head');
    ownHead.appendChild(el('h2', null, 'حاجاتي'));
    own.appendChild(ownHead);
    var ownGrid = el('div', 'pf-items');
    var owned = p.owned.filter(function (id) { return ITEMS.concat(HAIR).some(function (i) { return i.id === id; }); });
    if (!owned.length) {
      ownGrid.appendChild(el('div', 'empty', 'لسه مفيش حاجات. افتح عدّل الأفاتار.'));
    } else {
      owned.forEach(function (id) {
        var it = ITEMS.concat(HAIR).filter(function (i) { return i.id === id; })[0];
        var chip = el('div', 'pf-item');
        var sw = el('div', 'pf-item-sw');
        sw.style.background = it.color || '#8f9bb3';
        chip.appendChild(sw);
        chip.appendChild(el('span', null, it.name));
        ownGrid.appendChild(chip);
      });
    }
    own.appendChild(ownGrid);
    box.appendChild(own);
  }

  /* ---------------- the avatar editor ---------------- */

  var editorBody = null;

  function openEditor() {
    if (!(LZApp && LZApp.openModal)) return;
    LZApp.openModal('عدّل الأفاتار', '', 'تمام');
    editorBody = $('#modalBody');
    if (!editorBody) return;
    renderEditor();
  }

  function renderEditor() {
    var body = editorBody;
    if (!body) return;
    var p = load();
    var scroll = body.scrollTop || 0;
    body.innerHTML = '';

    var wrap = el('div', 'av-editor');
    var preview = el('div', 'av-preview');
    preview.appendChild(avatarNode('big'));
    var purse = el('div', 'av-purse', '🪙 ' + p.coins + ' لان');
    preview.appendChild(purse);
    wrap.appendChild(preview);

    var controls = el('div', 'av-controls');

    function swatches(label, colors, key) {
      var row = el('div', 'av-row-ctl');
      row.appendChild(el('label', null, label));
      var box = el('div', 'av-sw-row');
      colors.forEach(function (c) {
        var b = el('button', 'av-sw' + (p.equipped[key] === c ? ' on' : ''));
        b.style.background = c;
        b.setAttribute('aria-label', label);
        b.onclick = function () {
          p.equipped[key] = c;
          save();
          renderEditor();
        };
        box.appendChild(b);
      });
      row.appendChild(box);
      controls.appendChild(row);
    }

    swatches('لون الجسم', SKIN, 'body');
    swatches('القميص', SHIRT, 'shirt');
    swatches('البنطلون', PANTS, 'pants');
    swatches('لون الشعر', HAIR_COLOR, 'hairColor');

    var hairRow = el('div', 'av-row-ctl');
    hairRow.appendChild(el('label', null, 'الشعر'));
    var hairBox = el('div', 'av-sw-row');
    HAIR.forEach(function (h) {
      var b = el('button', 'av-pill' + (p.equipped.hair === h.id ? ' on' : ''), h.name);
      b.onclick = function () {
        p.equipped.hair = h.id;
        save();
        renderEditor();
      };
      hairBox.appendChild(b);
    });
    hairRow.appendChild(hairBox);
    controls.appendChild(hairRow);

    var catHead = el('div', 'av-row-ctl');
    catHead.appendChild(el('label', null, 'هدوم وحاجات'));
    controls.appendChild(catHead);

    var grid = el('div', 'av-cat');
    ITEMS.forEach(function (it) {
      var owned = p.owned.indexOf(it.id) >= 0;
      var on = p.equipped[it.kind] === it.id;
      var card = el('div', 'av-item' + (on ? ' on' : ''));
      var sw = el('div', 'av-item-sw');
      sw.style.background = it.color;
      card.appendChild(sw);
      card.appendChild(el('div', 'av-item-name', it.name));
      var btn = el('button', 'av-item-btn');
      if (owned) {
        btn.textContent = on ? 'شيلها' : 'ألبسها';
        btn.onclick = function () {
          p.equipped[it.kind] = on ? null : it.id;
          save();
          renderEditor();
        };
      } else if (it.price === 0) {
        btn.textContent = 'مجاني';
        btn.className = 'av-item-btn buy';
        btn.onclick = function () {
          p.owned.push(it.id);
          p.equipped[it.kind] = it.id;
          save();
          renderEditor();
        };
      } else {
        btn.textContent = '🪙 ' + it.price;
        btn.className = 'av-item-btn buy' + (p.coins < it.price ? ' poor' : '');
        btn.onclick = function () {
          if (p.coins < it.price) {
            if (LZApp.toast) LZApp.toast('معاك ' + p.coins + ' لان — ناقصك ' + (it.price - p.coins), 2600);
            return;
          }
          if (!spend(it.price)) return;
          p.owned.push(it.id);
          p.equipped[it.kind] = it.id;
          save();
          if (LZApp.toast) LZApp.toast('اشتريت ' + it.name + ' ✓', 2200);
          renderEditor();
        };
      }
      card.appendChild(btn);
      grid.appendChild(card);
    });
    controls.appendChild(grid);
    wrap.appendChild(controls);
    body.appendChild(wrap);
    body.scrollTop = scroll;
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    var btn = $('#profileBtn');
    if (btn) btn.onclick = function () { if (LZApp && LZApp.show) LZApp.show('profile'); };
    paint();
  }

  LZ.Profile = {
    load: load, save: save, paint: paint, wire: wire, look: look, applyToEngine: applyToEngine,
    awardPlay: awardPlay, spend: spend,
    isFavourite: isFavourite, toggleFavourite: toggleFavourite,
    avatar: avatarNode, items: ITEMS, hair: HAIR, openEditor: openEditor,
    pullServer: pullServer, pushServer: pushServer,
    claimDaily: claimDaily, awardBadge: awardBadge, hasBadge: hasBadge, checkBadges: checkBadges,
    myBadges: myBadges, BADGES: BADGES
  };

  if (document.readyState !== 'loading') wire();
  else document.addEventListener('DOMContentLoaded', wire);
})(typeof window !== 'undefined' ? window : globalThis);
