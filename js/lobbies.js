/* Lazem-blox — lobbies: every game has servers, the way Roblox does.
   A lobby is a room named after the game: "Car Racer-lobby#1", "Car Racer-lobby#2", and a
   private one is "Car Racer-lobby#sec1". The counts here are real: a lobby's count is the
   number of players whose presence document in that room is fresh. Nothing is estimated. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var MAX_PUBLIC = 6;        /* how many public lobbies we look for */
  var LOBBY_CAP = 8;         /* a lobby is full at this many players */
  var FRESH_MS = 45000;      /* a presence document older than this is not a player */

  function clean(name) {
    return String(name || 'لعبة').replace(/[\/\\#]/g, '').trim().slice(0, 28) || 'لعبة';
  }

  function publicName(gameTitle, n) { return clean(gameTitle) + '-lobby#' + n; }
  function privateName(gameTitle, n) { return clean(gameTitle) + '-lobby#sec' + n; }

  function db(cb) {
    if (!(LZ.Store && LZ.Store.db)) return cb(new Error('مفيش اتصال'));
    LZ.Store.db(cb);
  }

  /* how many real players are in this room right now */
  function countIn(name, cb) {
    db(function (err, d) {
      if (err || !d) { LZ.Lobbies.lastError = String(err && err.message || 'no db'); return cb(0); }
      var now = Date.now();
      d.collection('rooms').doc(name).collection('players').get().then(function (snap) {
        var n = 0;
        snap.forEach(function (doc) {
          var v = doc.data() || {};
          if (typeof v.ts === 'number' && now - v.ts < FRESH_MS) n++;
        });
        cb(n);
      }).catch(function (e) { LZ.Lobbies.lastError = String(e && e.message || e); cb(0); });
    });
  }

  /* the public lobby list for one game, with real counts */
  function list(gameTitle, cb) {
    var names = [];
    for (var i = 1; i <= MAX_PUBLIC; i++) names.push({ n: i, name: publicName(gameTitle, i) });
    var out = [];
    var left = names.length;
    if (!left) return cb([]);
    names.forEach(function (entry) {
      countIn(entry.name, function (c) {
        out.push({ n: entry.n, name: entry.name, count: c, cap: LOBBY_CAP, isPrivate: false });
        if (--left === 0) {
          out.sort(function (a, b) { return a.n - b.n; });
          cb(out);
        }
      });
    });
  }

  /* the total number of people playing this game = the sum of its public lobbies */
  function playingNow(gameTitle, cb) {
    list(gameTitle, function (lobbies) {
      var total = 0;
      lobbies.forEach(function (l) { total += l.count; });
      cb(total, lobbies);
    });
  }

  /* Play: the fullest lobby that still has room, else a fresh one */
  function pick(gameTitle, cb) {
    list(gameTitle, function (lobbies) {
      var best = null;
      lobbies.forEach(function (l) {
        if (l.count >= LOBBY_CAP) return;
        if (!best || l.count > best.count) best = l;
      });
      if (best && best.count > 0) return cb(best);
      if (best) return cb(best);           /* an empty lobby #1 is still a lobby */
      cb({ n: 1, name: publicName(gameTitle, 1), count: 0, cap: LOBBY_CAP, isPrivate: false });
    });
  }

  /* a private lobby of his own: numbered from 1, remembered on this device */
  function createPrivate(gameTitle) {
    var key = 'lz.privcount.' + clean(gameTitle);
    var n = 1;
    try { n = Number(localStorage.getItem(key) || 0) + 1; } catch (e) { n = 1; }
    try { localStorage.setItem(key, String(n)); } catch (e) { /* ignore */ }
    return { n: n, name: privateName(gameTitle, n), count: 0, cap: LOBBY_CAP, isPrivate: true };
  }

  LZ.Lobbies = {
    publicName: publicName, privateName: privateName,
    countIn: countIn, list: list, playingNow: playingNow, pick: pick,
    createPrivate: createPrivate, LOBBY_CAP: LOBBY_CAP, MAX_PUBLIC: MAX_PUBLIC
  };
})(typeof window !== 'undefined' ? window : globalThis);
