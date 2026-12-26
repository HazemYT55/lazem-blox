/* Lazem-blox — roles without a server.
   Every client can read every presence document in the room, so every client can work out the
   same answer from the same list: sort the player uids, the first is the murderer, the second
   the sheriff, everyone else an innocent. Nothing is written, so nothing can disagree. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  function sortUids(list) {
    return list.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
  }

  /* the order everyone agrees on: [murderer, sheriff, innocents...] */
  function order(uids) {
    var sorted = sortUids(uids || []);
    var out = [];
    for (var i = 0; i < sorted.length; i++) {
      out.push({ uid: sorted[i], role: i === 0 ? 'murderer' : i === 1 ? 'sheriff' : 'innocent', index: i });
    }
    return out;
  }

  function forMe(uids, myUid) {
    var list = order(uids);
    for (var i = 0; i < list.length; i++) if (list[i].uid === myUid) {
      list[i].isAuthority = (i === 0);      /* the lowest uid decides when the round ends */
      return list[i];
    }
    return { uid: myUid, role: 'innocent', index: -1, isAuthority: false };
  }

  /* teams for a 1v1: alternate along the same agreed order */
  function teams(uids) {
    var list = order(uids), out = [];
    for (var i = 0; i < list.length; i++) out.push({ uid: list[i].uid, team: (i % 2 === 0 ? 'red' : 'blue') });
    return out;
  }

  LZ.Roles = { order: order, forMe: forMe, teams: teams };
})(typeof window !== 'undefined' ? window : globalThis);
