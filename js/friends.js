/* Lazem-blox — friends, on the real database.
   Rules in force (measured): a player may read and write only their own users/{uid}
   document; a friend request is one document in friendRequests named <from>_<to>, which the
   sender may only create and the recipient may only answer with accepted or declined.
   Presence stays real through the hall entry: every player writes one presence document in
   room "lazem-hall" carrying their username and the server they are in. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var HALL = 'lazem-hall';
  var FKEY = 'lz.friends';       /* local cache, used when the server cannot be reached */
  var FRESH_MS = 45000;

  function db(cb) {
    if (!(LZ.Store && LZ.Store.db)) return cb(new Error('مفيش اتصال'));
    LZ.Store.db(cb);
  }

  var authLoading = null;
  function loadAuth(cb) {
    if (root.firebase && root.firebase.auth) return cb(null);
    if (authLoading) { authLoading.push(cb); return; }
    authLoading = [cb];
    var s = document.createElement('script');
    s.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js';
    s.onload = function () { authLoading.forEach(function (fn) { fn(null); }); authLoading = null; };
    s.onerror = function () { authLoading.forEach(function (fn) { fn(new Error('مش قادر أحمل الدخول')); }); authLoading = null; };
    document.head.appendChild(s);
  }

  function ensureAuth(cb) {
    if (!root.firebase || !root.firebase.apps || !root.firebase.apps.length) return cb(new Error('مفيش اتصال'));
    loadAuth(function (e) {
      if (e) return cb(e);
      var a = root.firebase.auth();
      if (a.currentUser) return cb(null, a.currentUser.uid);
      a.signInAnonymously().then(function (cred) { cb(null, cred.user.uid); })
        .catch(function (e2) { cb(e2); });
    });
  }

  function myName() {
    if (root.__lzName) return String(root.__lzName).slice(0, 14);
    var n = 'لاعب';
    try { n = localStorage.getItem('lz.name') || 'لاعب'; } catch (e) { /* ignore */ }
    return String(n).slice(0, 14);
  }

  function myUsername() {
    try { if (LZ.Profile) return String(LZ.Profile.load().username || myName()).slice(0, 20); } catch (e) { /* ignore */ }
    return myName();
  }

  function myRoom() {
    try { if (root.LZApp && LZApp.currentRoom && LZApp.playMode()) return String(LZApp.currentRoom()); } catch (e) { /* ignore */ }
    return '';
  }

  /* ---------- presence in the hall: username + the server I am in ---------- */

  function beat(cb) {
    db(function (err, d) {
      if (err || !d) { if (cb) cb(err); return; }
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) { if (cb) cb(e2 || new Error('مش قادر أدخل')); return; }
        LZ.Friends.myUid = uid;
        var doc = { name: myUsername(), color: myRoom(), pos: [0, 0, 0], score: 0, ts: Date.now(), owner: uid };
        d.collection('rooms').doc(HALL).collection('players').doc(uid).set(doc, { merge: true })
          .then(function () { LZ.Friends.lastBeat = Date.now(); if (cb) cb(null, uid); })
          .catch(function (e3) { LZ.Friends.lastError = String(e3 && e3.message); if (cb) cb(e3); });
      });
    });
  }

  function online(cb) {
    db(function (err, d) {
      if (err || !d) return cb([]);
      d.collection('rooms').doc(HALL).collection('players').get().then(function (snap) {
        var now = Date.now(), out = [];
        snap.forEach(function (doc) {
          var v = doc.data() || {};
          if (typeof v.ts !== 'number' || now - v.ts >= FRESH_MS) return;
          out.push({ uid: doc.id, name: v.name || 'لاعب', room: v.color || '', ts: v.ts });
        });
        out.sort(function (a, b) { return b.ts - a.ts; });
        cb(out);
      }).catch(function () { cb([]); });
    });
  }

  /* ---------- my own document: friends list ---------- */

  function localFriends() {
    try { return JSON.parse(localStorage.getItem(FKEY) || '[]'); } catch (e) { return []; }
  }
  function saveLocal(list) {
    try { localStorage.setItem(FKEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }

  function myDoc(cb) {
    db(function (err, d) {
      if (err || !d) return cb(null);
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) return cb(null);
        LZ.Friends.myUid = uid;
        d.collection('users').doc(uid).get().then(function (doc) {
          cb(doc.exists ? doc.data() : {});
        }).catch(function () { cb(null); });
      });
    });
  }

  /* write the friends list back to my own document, keeping every other field */
  function writeFriends(list, cb) {
    var clean = (list || []).slice(0, 60).map(function (f) {
      return { uid: String(f.uid), name: String(f.name || 'لاعب').slice(0, 14) };
    });
    /* the whole player document goes with it: the rules check every field on a create, so a
       friends-only write would be refused the first time this player has no document yet */
    var p = null;
    try { p = LZ.Profile ? LZ.Profile.load() : null; } catch (e) { p = null; }
    var doc = {
      name: String((p && p.name) || 'لاعب').slice(0, 14),
      username: String((p && p.username) || 'player').slice(0, 20),
      avatar: { equipped: (p && p.equipped) || {} },
      coins: Math.max(0, Math.round(Number(p && p.coins) || 0)),
      owned: ((p && p.owned) || []).slice(0, 60),
      favourites: ((p && p.favourites) || []).slice(0, 60),
      joined: Number(p && p.joined) || Date.now(),
      friends: clean,
      ts: Date.now()
    };
    db(function (err, d) {
      if (err || !d) { if (cb) cb(err); return; }
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) { if (cb) cb(e2); return; }
        d.collection('users').doc(uid).set(doc, { merge: true })
          .then(function () { saveLocal(clean); if (cb) cb(null, clean); })
          .catch(function (e3) { LZ.Friends.lastError = String(e3 && e3.message); if (cb) cb(e3); });
      });
    });
  }

  function addFriendToList(f, cb) {
    myDoc(function (doc) {
      var list = (doc && doc.friends) || [];
      var found = false;
      for (var i = 0; i < list.length; i++) if (list[i].uid === f.uid) { found = true; list[i].name = f.name; }
      if (!found) list.push({ uid: f.uid, name: f.name });
      writeFriends(list, cb);
    });
  }

  function removeFriend(uid, cb) {
    myDoc(function (doc) {
      var list = ((doc && doc.friends) || []).filter(function (f) { return f.uid !== uid; });
      writeFriends(list, cb);
    });
  }

  /* ---------- requests ---------- */

  function reqId(fromUid, toUid) { return fromUid + '_' + toUid; }

  function sendRequest(person, cb) {
    db(function (err, d) {
      if (err || !d) { if (cb) cb(err); return; }
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) { if (cb) cb(e2); return; }
        var id = reqId(uid, person.uid);
        d.collection('friendRequests').doc(id).set({
          from: uid, to: person.uid, fromName: myUsername(), status: 'pending', ts: Date.now()
        }).then(function () { if (cb) cb(null); })
          .catch(function (e3) { if (cb) cb(e3); });
      });
    });
  }

  function incoming(cb) {
    db(function (err, d) {
      if (err || !d) return cb([]);
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) return cb([]);
        d.collection('friendRequests').where('to', '==', uid).get().then(function (snap) {
          var out = [];
          snap.forEach(function (doc) {
            var v = doc.data() || {};
            if (v.status !== 'pending') return;
            out.push({ id: doc.id, from: v.from, name: v.fromName || 'لاعب', ts: v.ts });
          });
          cb(out);
        }).catch(function () { cb([]); });
      });
    });
  }

  function answer(req, status, cb) {
    db(function (err, d) {
      if (err || !d) { if (cb) cb(err); return; }
      d.collection('friendRequests').doc(req.id).update({ status: status })
        .then(function () {
          if (status === 'accepted') addFriendToList({ uid: req.from, name: req.name }, function (e3, list) {
            try { if (LZ.Profile && LZ.Profile.awardBadge) LZ.Profile.awardBadge('friend'); } catch (eB) { /* ignore */ }
            /* draw again once the answered request has left the pending list */
            setTimeout(function () { if (LZ.Friends.render) LZ.Friends.render(); }, 900);
            if (cb) cb(e3, list);
          });
          else { setTimeout(function () { if (LZ.Friends.render) LZ.Friends.render(); }, 900); if (cb) cb(null); }
        })
        .catch(function (e2) { if (cb) cb(e2); });
    });
  }

  /* requests I sent: when the other player accepted, add them to my list and clear the note */
  function outgoing(cb) {
    db(function (err, d) {
      if (err || !d) return cb([]);
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) return cb([]);
        d.collection('friendRequests').where('from', '==', uid).get().then(function (snap) {
          var out = [];
          snap.forEach(function (doc) {
            var v = doc.data() || {};
            out.push({ id: doc.id, to: v.to, status: v.status, ts: v.ts });
          });
          cb(out);
        }).catch(function () { cb([]); });
      });
    });
  }

  /* "Car Racer-lobby#2" -> "Car Racer" */
  function gameOf(room) {
    var s = String(room || '');
    var i = s.indexOf('-lobby#');
    return i > 0 ? s.slice(0, i) : s;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  var body = null;
  var cache = { friends: [], requests: [], people: [] };

  function row(dotOn, name, state, actions) {
    var r = el('div', 'fr-row');
    r.appendChild(el('span', 'fr-dot ' + (dotOn ? 'on' : 'off')));
    var who = el('div', 'fr-who');
    who.appendChild(el('div', 'fr-name', name));
    who.appendChild(el('div', 'fr-state', state));
    r.appendChild(who);
    (actions || []).forEach(function (a) { r.appendChild(a); });
    return r;
  }

  function btn(label, cls, fn) {
    var b = el('button', 'btn small ' + (cls || ''), label);
    b.onclick = fn;
    return b;
  }

  function render() {
    if (!body) return;
    body.innerHTML = '';
    var head = el('div', 'fr-head');
    head.appendChild(el('span', 'fr-title', 'أصحابي'));
    head.appendChild(btn('اقفل', 'ghost', close));
    body.appendChild(head);

    /* incoming requests */
    body.appendChild(el('div', 'fr-sec', 'طلبات صداقة'));
    var reqBox = el('div', 'fr-list');
    reqBox.appendChild(el('div', 'fr-empty', 'مفيش طلبات جديدة.'));
    body.appendChild(reqBox);

    /* my friends */
    body.appendChild(el('div', 'fr-sec', 'أصحابي'));
    var listBox = el('div', 'fr-list');
    listBox.appendChild(el('div', 'fr-empty', 'لسه مضفتش حد.'));
    body.appendChild(listBox);

    /* everyone online now */
    body.appendChild(el('div', 'fr-sec', 'اللاعبين الأونلاين دلوقتي'));
    var allBox = el('div', 'fr-list');
    allBox.appendChild(el('div', 'fr-empty', 'بدور…'));
    body.appendChild(allBox);

    var note = el('div', 'fr-note', 'الطلب بيوصل للتاني على السيرفر، ولازم هو يقبله. القائمة بتتحفظ على حسابك.');
    body.appendChild(note);

    myDoc(function (doc) {
      cache.friends = ((doc && doc.friends) || []).slice(0, 60);
      saveLocal(cache.friends);
      outgoing(function (outs) {
        var accepted = outs.filter(function (o) { return o.status === 'accepted'; });
        if (!accepted.length) return paint();
        /* they said yes: put them on my list, then clear the answered request */
        var added = 0;
        accepted.forEach(function (o) {
          var known = false;
          for (var i = 0; i < cache.friends.length; i++) if (cache.friends[i].uid === o.to) known = true;
          if (!known) { cache.friends.push({ uid: o.to, name: nameOf(o.to) }); added++; }
        });
        writeFriends(cache.friends, function () {
          accepted.forEach(function (o) {
            db(function (e, d) { if (!e && d) d.collection('friendRequests').doc(o.id).delete().catch(function () {}); });
          });
          if (added && LZApp && LZApp.toast) LZApp.toast('بقى صاحبك');
          paint();
        });
      });
    });

    function nameOf(uid) {
      for (var i = 0; i < cache.people.length; i++) if (cache.people[i].uid === uid) return cache.people[i].name;
      return 'صاحب';
    }

    function paint() {
      /* refresh the pending requests first, so an answered one leaves the list immediately */
      incoming(function (fresh) {
        cache.requests = fresh;
        drawFriends(listBox);
        drawRequests(reqBox);
        drawPeople(allBox);
      });
    }
  }

  function drawFriends(box) {
    box.innerHTML = '';
    if (!cache.friends.length) { box.appendChild(el('div', 'fr-empty', 'لسه مضفتش حد. ابعت طلب من اللي أونلاين تحت.')); return; }
    cache.friends.forEach(function (f) {
      var p = null;
      for (var i = 0; i < cache.people.length; i++) if (cache.people[i].uid === f.uid) p = cache.people[i];
      var state = 'مش أونلاين';
      var actions = [btn('شيل', 'ghost', function () { removeFriend(f.uid, function () { render(); }); })];
      if (p) {
        var g = gameOf(p.room);
        state = g ? ('بيلعب ' + g) : 'أونلاين';
        if (p.room) actions.unshift(btn('دخول', '', function () { joinRoom(p.room); }));
      }
      box.appendChild(row(!!p, f.name, state, actions));
    });
  }

  function drawRequests(box) {
    box.innerHTML = '';
    if (!cache.requests.length) { box.appendChild(el('div', 'fr-empty', 'مفيش طلبات جديدة.')); return; }
    cache.requests.forEach(function (r) {
      var actions = [
        btn('اقبل', '', function () { answer(r, 'accepted', function () { render(); }); }),
        btn('ارفض', 'ghost', function () { answer(r, 'declined', function () { render(); }); })
      ];
      box.appendChild(row(true, r.name, 'عايز يبقى صاحبك', actions));
    });
  }

  function drawPeople(box) {
    box.innerHTML = '';
    var shown = 0;
    cache.people.forEach(function (p) {
      if (p.uid === LZ.Friends.myUid) return;
      var already = false;
      for (var i = 0; i < cache.friends.length; i++) if (cache.friends[i].uid === p.uid) already = true;
      if (already) return;
      shown++;
      var g = gameOf(p.room);
      box.appendChild(row(true, p.name, g ? ('بيلعب ' + g) : 'أونلاين', [
        btn('+ صاحب', '', function () {
          sendRequest(p, function (e) {
            if (e) { if (LZApp && LZApp.toast) LZApp.toast('الطلب مش راح: ' + (e.message || '')); return; }
            if (LZApp && LZApp.toast) LZApp.toast('الطلب راح لـ ' + p.name);
            render();
          });
        })
      ]));
    });
    if (!shown) box.appendChild(el('div', 'fr-empty', 'مفيش حد تاني أونلاين دلوقتي.'));
  }

  function joinRoom(room) {
    if (!room) return;
    close();
    if (root.LZApp) {
      if (LZApp.show) LZApp.show('play');
      LZApp.joinSessionName(room);
      if (LZApp.toast) LZApp.toast('دخلت ' + room);
    }
  }

  function open() {
    var panel = document.getElementById('friendsPanel');
    if (!panel) return;
    panel.classList.remove('hidden');
    body = document.getElementById('friendsBody');
    body.innerHTML = '<div class="fr-empty">بدور…</div>';
    beat();
    online(function (people) {
      cache.people = people;
      incoming(function (reqs) {
        cache.requests = reqs;
        render();
      });
    });
  }
  function close() {
    var panel = document.getElementById('friendsPanel');
    if (panel) panel.classList.add('hidden');
  }

  var timer = null;
  function start() {
    beat();
    if (timer) clearInterval(timer);
    timer = setInterval(beat, 25000);
  }

  LZ.Friends = {
    open: open, close: close, start: start, beat: beat, online: online,
    friends: localFriends, removeFriend: removeFriend, sendRequest: sendRequest,
    incoming: incoming, answer: answer, gameOf: gameOf, render: render, outgoing: outgoing,
    myDoc: myDoc, writeFriends: writeFriends, pushUser: pushUser, pullUser: pullUser
  };

  /* ---------- the player's own document (avatar, coins, friends) ---------- */

  function pushUser(p, cb) {
    db(function (err, d) {
      if (err || !d) { if (cb) cb(err); return; }
      ensureAuth(function (e2, uid) {
        if (e2 || !uid) { if (cb) cb(e2); return; }
        var doc = {
          name: String(p.name || 'لاعب').slice(0, 14),
          username: String(p.username || 'player').slice(0, 20),
          avatar: { equipped: p.equipped || {} },
          coins: Math.max(0, Math.round(Number(p.coins) || 0)),
          owned: (p.owned || []).slice(0, 60),
          favourites: (p.favourites || []).slice(0, 60),
          joined: Number(p.joined) || Date.now(),
          ts: Date.now()
        };
        d.collection('users').doc(uid).set(doc, { merge: true })
          .then(function () { LZ.Friends.myUid = uid; if (cb) cb(null, uid); })
          .catch(function (e3) { LZ.Friends.userError = String(e3 && e3.message); if (cb) cb(e3); });
      });
    });
  }

  function pullUser(cb) {
    myDoc(function (doc) { cb(doc); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
