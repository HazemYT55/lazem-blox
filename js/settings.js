/* Lazem-blox — tiny settings store (localStorage). No accounts, no sync. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};
  var KEY = 'lz.settings';

  function all() {
    try { return JSON.parse(root.localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  LZ.Settings = {
    get: function (k, dflt) {
      var o = all();
      return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : dflt;
    },
    set: function (k, v) {
      var o = all();
      o[k] = v;
      try { root.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ }
      return v;
    },
    /* A = left, D = right by default. Flip this one flag if the controls feel mirrored. */
    swapAD: function () { return !!all().swapAD; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
