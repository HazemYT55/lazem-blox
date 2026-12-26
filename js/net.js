/* Multiplayer. Three transports behind one interface:
   - broadcast: zero setup, works between tabs/windows on the same machine (needs http://, see start.py)
   - firestore: real online play, free plan, needs only the project config (net/firebase-config.js)
   - rtdb:      real online play with true presence, used when a databaseURL is configured
   Optional: set useAnonymousAuth: true in the config (after turning on Authentication > Anonymous
   in the Firebase console) and the same name-only flow also signs in a silent guest account. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  LZ.NetStats = { writes: 0, skips: 0, refused: 0, startedAt: Date.now() };

  var COLORS = ['#2fa84f', '#3b6be2', '#f28c28', '#8a4bdb', '#1f9e8f', '#e2504a', '#f2c14e'];
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';

  function uid() { return 'p' + Math.random().toString(36).slice(2, 8); }
  function pickColor() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }
  function cleanPos(p) { return [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100, Math.round(p[2] * 100) / 100]; }

  var scriptState = Object.create(null);
  function loadScript(src, cb) {
    var st = scriptState[src];
    if (st === 'done') return cb(null);
    if (st && st.waiting) { st.waiting.push(cb); return; }
    var entry = { waiting: [cb] };
    scriptState[src] = entry;
    var s = document.createElement('script');
    s.src = src;
    s.onload = function () {
      scriptState[src] = 'done';
      entry.waiting.forEach(function (fn) { fn(null); });
    };
    s.onerror = function () {
      scriptState[src] = null;
      entry.waiting.forEach(function (fn) { fn(new Error('مش قادر أحمل ' + src)); });
    };
    document.head.appendChild(s);
  }

  function loadFirebase(cfg, needs, cb) {
    function chain() {
      if (!root.firebase.apps.length) root.firebase.initializeApp(cfg);
      if (needs === 'firestore') loadScript(SDK + 'firebase-firestore-compat.js', function (e) { cb(e); });
      else cb(null);
    }
    if (root.firebase && root.firebase.apps) { chain(); return; }
    loadScript(SDK + 'firebase-app-compat.js', function (e) {
      if (e) return cb(e);
      chain();
    });
  }

  /* ---------- 1. local tabs ---------- */

  function BroadcastTransport(room, id) {
    var ch = null, onMsg = null, onStat = null;
    return {
      kind: 'broadcast', minSendMs: 120,
      start: function () {
        if (typeof root.BroadcastChannel === 'undefined') {
          if (onStat) onStat('error', 'المتصفح مش بيسمح باللعب المحلي. شغّل start.py.');
          return;
        }
        ch = new root.BroadcastChannel('lz-world-' + room);
        ch.onmessage = function (e) { if (onMsg) onMsg(e.data); };
        if (onStat) onStat('broadcast');
      },
      send: function (m) { if (ch) { try { ch.postMessage(m); } catch (e) { /* ignore */ } } },
      onMessage: function (fn) { onMsg = fn; },
      onStatus: function (fn) { onStat = fn; },
      close: function () { if (ch) ch.close(); }
    };
  }

  /* ---------- 2. Firestore ---------- */

  function FirestoreTransport(room, id, cfg) {
    var onMsg = null, onStat = null, db = null, meRef = null, unsubs = [];
    var myUid = null;   /* the signed-in guest id: our presence document must be keyed by it */
    var lastSent = null, lastSentAt = 0;   /* what we last wrote, so we never write a frame that did not change */

    function status(s, msg) { if (onStat) onStat(s, msg); }

    function boot() {
      try {
        db = root.firebase.firestore();
        var u = root.firebase.auth && root.firebase.auth().currentUser;
        if (u && u.uid) myUid = u.uid;
        var roomRef = db.collection('rooms').doc(room);
        meRef = roomRef.collection('players').doc(myUid || id);
        var first = { name: String(id).slice(0, 14), color: '#888', pos: [0, 0, 0], score: 0, ts: Date.now() };
        if (myUid) first.owner = myUid;
        meRef.set(first, { merge: true }).then(function () {
          root.__lzPresence = 'ok';
          status('firestore');
        }).catch(function (e) {
          root.__lzPresence = 'refused: ' + (e && (e.code || '') + ' ' + (e.message || e));
          status('error', 'السيرفر رفض حفظ حضورك. اللعب الأونلاين محتاج إذن الكتابة في قاعدة البيانات.');
        });
        unsubs.push(roomRef.collection('players').onSnapshot(function (snap) {
          snap.docChanges().forEach(function (ch) {
            if (ch.doc.id === (myUid || id)) return;
            if (ch.type === 'removed') { if (onMsg) onMsg({ t: 'bye', id: ch.doc.id }); return; }
            var v = ch.doc.data() || {};
            if (onMsg) onMsg({ t: 'state', id: ch.doc.id, name: v.name, color: v.color, pos: v.pos, score: v.score });
          });
        }, function (e) { status('error', e.message); }));
        unsubs.push(roomRef.collection('chat').orderBy('ts').limitToLast(30).onSnapshot(function (snap) {
          snap.docChanges().forEach(function (ch) {
            if (ch.type !== 'added') return;
            var v = ch.doc.data() || {};
            if (onMsg) onMsg({ t: 'chat', id: v.id, name: v.name, text: v.text, ts: v.ts });
          });
        }));
      } catch (e) {
        status('error', e.message);
      }
    }

    return {
      kind: 'firestore', minSendMs: 700,
      start: function () {
        loadFirebase(cfg, 'firestore', function (err) {
          if (err) { status('error', err.message); return; }
          if (cfg.useAnonymousAuth) {
            loadScript(SDK + 'firebase-auth-compat.js', function (e2) {
              if (e2) { status('error', e2.message); return; }
              root.firebase.auth().signInAnonymously().then(boot).catch(function (e3) {
                status('error', 'الدخول المجهول مقفول في المشروع: ' + e3.message);
              });
            });
            return;
          }
          boot();
        });
      },
      send: function (m) {
        if (!meRef || !db) return;
        try {
          if (m.t === 'state') {
            var nowMs = Date.now();
            var changed = !lastSent
              || Math.abs(m.pos[0] - lastSent.pos[0]) > 0.05
              || Math.abs(m.pos[1] - lastSent.pos[1]) > 0.05
              || Math.abs(m.pos[2] - lastSent.pos[2]) > 0.05
              || m.score !== lastSent.score;
            /* a quiet player still needs a heartbeat now and then so they count as present */
            var stale = nowMs - lastSentAt > 5000;
            if (!changed && !stale) { LZ.NetStats.skips++; return; }
            lastSent = { pos: m.pos.slice(), score: m.score };
            lastSentAt = nowMs;
            var doc = { name: m.name, color: m.color, pos: m.pos, score: m.score, ts: nowMs };
            if (myUid) doc.owner = myUid;
            LZ.NetStats.writes++;
            meRef.set(doc, { merge: true }).catch(function (e) {
              LZ.NetStats.refused++;
              if (root.console) root.console.warn('presence refused: ' + (e && e.message));
            });
          } else if (m.t === 'chat') {
            db.collection('rooms').doc(room).collection('chat').add({ id: m.id, name: m.name, text: m.text, ts: Date.now() });
          }
        } catch (e) { /* offline: keep playing */ }
      },
      onMessage: function (fn) { onMsg = fn; },
      onStatus: function (fn) { onStat = fn; },
      close: function () {
        unsubs.forEach(function (u) { try { u(); } catch (e) { /* ignore */ } });
        if (meRef) { try { meRef.delete(); } catch (e) { /* ignore */ } }
      }
    };
  }

  /* ---------- 3. Realtime Database ---------- */

  function RtdbTransport(room, id, cfg) {
    var onMsg = null, onStat = null, meRef = null, roomRef = null;
    function status(s, msg) { if (onStat) onStat(s, msg); }

    return {
      kind: 'rtdb', minSendMs: 250,
      start: function () {
        loadFirebase(cfg, 'rtdb', function (err) {
          if (err) { status('error', err.message); return; }
          try {
            var db = root.firebase.database();
            roomRef = db.ref('rooms/' + room);
            meRef = roomRef.child('players/' + id);
            function handle(snap) {
              var v = snap.val();
              if (!v || snap.key === id) return;
              if (onMsg) onMsg({ t: 'state', id: snap.key, name: v.name, color: v.color, pos: v.pos, score: v.score });
            }
            roomRef.child('players').on('child_added', handle);
            roomRef.child('players').on('child_changed', handle);
            roomRef.child('players').on('child_removed', function (snap) { if (onMsg) onMsg({ t: 'bye', id: snap.key }); });
            roomRef.child('chat').limitToLast(30).on('child_added', function (snap) {
              var v = snap.val();
              if (v && onMsg) onMsg({ t: 'chat', id: v.id, name: v.name, text: v.text, ts: v.ts });
            });
            meRef.onDisconnect().remove();
            status('rtdb');
          } catch (e) { status('error', e.message); }
        });
      },
      send: function (m) {
        if (!meRef) return;
        if (m.t === 'state') meRef.update({ name: m.name, color: m.color, pos: m.pos, score: m.score, ts: Date.now() });
        else if (m.t === 'chat') roomRef.child('chat').push({ id: m.id, name: m.name, text: m.text, ts: Date.now() });
      },
      onMessage: function (fn) { onMsg = fn; },
      onStatus: function (fn) { onStat = fn; },
      close: function () {
        try { if (meRef) meRef.remove(); if (roomRef) roomRef.off(); } catch (e) { /* ignore */ }
      }
    };
  }

  /* ---------- net ---------- */

  function Net() {
    this.id = uid();
    this.color = pickColor();
    this.room = null;
    this.name = '';
    this.transport = null;
    this.peers = Object.create(null);
    this.handlers = { peer: null, peerMove: null, leave: null, chat: null, status: null };
    this._timer = null;
    this._lastSend = 0;
    this.lastState = null;
  }

  Net.prototype = {
    on: function (ev, fn) { this.handlers[ev] = fn; },

    connect: function (opts) {
      var self = this;
      this.disconnect();
      this.room = String(opts.room || 'lobby');
      this.name = String(opts.name || 'لاعب');
      var cfg = root.LZ_FIREBASE_CONFIG;
      var t;
      if (cfg && cfg.databaseURL) t = RtdbTransport(this.room, this.id, cfg);
      else if (cfg && cfg.projectId) t = FirestoreTransport(this.room, this.id, cfg);
      else t = BroadcastTransport(this.room, this.id);
      this.transport = t;
      t.onMessage(function (m) { self._recv(m); });
      t.onStatus(function (s, msg) { if (self.handlers.status) self.handlers.status(s, msg); });
      t.start();
      this._timer = setInterval(function () {
        if (self.lastState && self.transport) {
          self.transport.send(Object.assign({ t: 'state', id: self.id, name: self.name, color: self.color }, self.lastState));
        }
        self._prune();
      }, 900);
      return this;
    },

    disconnect: function () {
      if (this._timer) { clearInterval(this._timer); this._timer = null; }
      if (this.transport) {
        try { this.transport.send({ t: 'bye', id: this.id }); this.transport.close(); } catch (e) { /* ignore */ }
      }
      this.transport = null;
      var ids = Object.keys(this.peers);
      for (var i = 0; i < ids.length; i++) {
        if (this.handlers.leave) this.handlers.leave(ids[i]);
        delete this.peers[ids[i]];
      }
      if (this.handlers.status) this.handlers.status('offline');
    },

    pushState: function (pos, score) {
      this.lastState = { pos: cleanPos(pos), score: score };
      var min = (this.transport && this.transport.minSendMs) || 300;
      var now = performance.now();
      if (now - this._lastSend < min) return;
      this._lastSend = now;
      if (this.transport) {
        this.transport.send(Object.assign({ t: 'state', id: this.id, name: this.name, color: this.color }, this.lastState));
      }
    },

    chat: function (text) {
      var f = LZ.Safety.filterChat(text);
      if (!f.ok) return f;
      if (this.transport) this.transport.send({ t: 'chat', id: this.id, name: this.name, text: f.text });
      return f;
    },

    _recv: function (m) {
      if (!m || !m.t || m.id === this.id) return;
      if (m.t === 'bye') {
        if (this.peers[m.id]) { delete this.peers[m.id]; if (this.handlers.leave) this.handlers.leave(m.id); }
        return;
      }
      if (m.t === 'state') {
        var fresh = !this.peers[m.id];
        this.peers[m.id] = { name: m.name, color: m.color, pos: m.pos, score: m.score, seen: Date.now() };
        if (fresh && this.handlers.peer) this.handlers.peer(m.id, m.name, m.color);
        if (this.handlers.peerMove) this.handlers.peerMove(m.id, m.pos);
        return;
      }
      if (m.t === 'chat') {
        var f = LZ.Safety.filterChat(m.text);
        if (this.handlers.chat) this.handlers.chat(m.id, m.name, f.ok ? f.text : '(ممنوع)');
      }
    },

    _prune: function () {
      var now = Date.now(), self = this;
      Object.keys(this.peers).forEach(function (id) {
        if (now - self.peers[id].seen > 6000) {
          delete self.peers[id];
          if (self.handlers.leave) self.handlers.leave(id);
        }
      });
    }
  };

  /* ---------- published games (Firestore) ----------
     One doc per published game in `published/{id}`:
       title, author, tag, thumb, pack (scrambled source), len, plays, ts
     Players only ever get the scrambled `pack`; the readable code never leaves the editor. */

  function storeDb(cb) {
    var cfg = root.LZ_FIREBASE_CONFIG;
    if (!cfg || !cfg.projectId) return cb(new Error('مفيش مشروع Firebase في net/firebase-config.js'));
    loadFirebase(cfg, 'firestore', function (e) {
      if (e) return cb(e);
      try { cb(null, root.firebase.firestore()); } catch (e2) { cb(e2); }
    });
  }

  function newId() { return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  LZ.Store = {
    /* the raw handle, for the few features that read rooms directly (lobbies, presence) */
    db: function (cb) { storeDb(cb); },

    available: function () {
      var c = root.LZ_FIREBASE_CONFIG;
      return !!(c && c.projectId);
    },

    publish: function (game, cb) {
      storeDb(function (e, db) {
        if (e) return cb(e);
        var id = newId();
        var doc = {
          title: String(game.title || 'لعبة').slice(0, 40),
          author: String(game.author || 'لاعب').slice(0, 14),
          tag: String(game.tag || '').slice(0, 12),
          thumb: String(game.thumb || '').slice(0, 20),
          pack: LZ.Pack.pack(game.code, id),
          len: String(game.code || '').length,
          plays: 0,
          ts: Date.now()
        };
        /* the signed-in guest id, so the owner (and only the owner) can delete it later */
        var me = LZ.Store.myUid();
        if (me) doc.owner = me;
        db.collection('published').doc(id).set(doc).then(function () {
          cb(null, { id: id, doc: doc });
        }).catch(function (err) { cb(err); });
      });
    },

    list: function (cb, limit) {
      storeDb(function (e, db) {
        if (e) return cb(e);
        db.collection('published').orderBy('ts', 'desc').limit(limit || 24).get().then(function (snap) {
          var out = [];
          snap.forEach(function (d) {
            var v = d.data() || {};
            out.push({ id: d.id, title: v.title, author: v.author, tag: v.tag, thumb: v.thumb, plays: v.plays, ts: v.ts, pack: v.pack, owner: v.owner || '' });
          });
          cb(null, out);
        }).catch(function (err) { cb(err); });
      });
    },

    get: function (id, cb) {
      storeDb(function (e, db) {
        if (e) return cb(e);
        db.collection('published').doc(String(id)).get().then(function (d) {
          if (!d.exists) return cb(new Error('اللعبة مش موجودة'));
          var v = d.data() || {};
          v.id = d.id;
          cb(null, v);
        }).catch(function (err) { cb(err); });
      });
    },

    /* only the play counter may change, so the rules allow exactly this update */
    addPlay: function (id) {
      storeDb(function (e, db) {
        if (e || !db) return;
        try {
          db.collection('published').doc(String(id)).update({
            plays: root.firebase.firestore.FieldValue.increment(1)
          }).catch(function () { /* counter is cosmetic */ });
        } catch (err) { /* ignore */ }
      });
    },

    codeOf: function (doc) { return LZ.Pack.unpack(doc.pack, doc.id); },

    /* who is signed in (the anonymous guest id) — used for "my published games" and delete */
    myUid: function () {
      try { return (LZ.Friends && LZ.Friends.myUid) || null; } catch (e) { return null; }
    },

    /* delete one of my own published games. The Firestore rules allow it only for the
       document's owner, so a mismatch fails here instead of deleting someone else's game. */
    remove: function (id, cb) {
      storeDb(function (e, db) {
        if (e) return cb(e);
        db.collection('published').doc(String(id)).delete().then(function () { cb(null); })
          .catch(function (err) { cb(err); });
      });
    },

    /* the published games whose owner is me */
    listMine: function (cb) {
      var me = LZ.Store.myUid();
      if (!me) return cb(null, []);
      LZ.Store.list(function (err, games) {
        if (err) return cb(err);
        cb(null, (games || []).filter(function (g) { return g.owner === me; }));
      }, 60);
    }
  };

  LZ.Net = { create: function () { return new Net(); } };
})(typeof window !== 'undefined' ? window : globalThis);
