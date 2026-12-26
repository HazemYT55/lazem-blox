/* Lazem-blox — packing for published games.
   A published game's source is stored scrambled, so a player never sees readable Sahl
   code in the page, in the network tab, or in the Firebase console. This is obfuscation,
   NOT encryption: the browser has to run the game, so the code is always in memory and
   someone who really knows what they're doing can get it back. Real hiding needs the
   game to run on a server (see docs/ROADMAP.md, "phase 3"). */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var SALT = 'lazem-blox|sahl|v1';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  /* per-game key stream: FNV-1a over the id, then xorshift32. Two games never share a
     keystream, so the same code published twice does not even look the same on the wire. */
  function keyFor(id) {
    var s = SALT + '|' + String(id || 'x'), i;
    var h = 0x811c9dc5;
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    var out = [];
    for (i = 0; i < 32; i++) {
      h ^= (h << 13) >>> 0; h >>>= 0;
      h ^= h >>> 17;
      h ^= (h << 5) >>> 0; h >>>= 0;
      out.push(h & 0xff);
    }
    return out;
  }

  function utf8(str) {
    var out = [], i, c;
    for (i = 0; i < str.length; i++) {
      c = str.codePointAt(i);
      if (c > 0xffff) i++;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function fromUtf8(bytes) {
    var out = '', i = 0, b, c;
    while (i < bytes.length) {
      b = bytes[i++];
      if (b < 0x80) c = b;
      else if (b < 0xe0) c = ((b & 31) << 6) | (bytes[i++] & 63);
      else if (b < 0xf0) c = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
      else c = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
      out += String.fromCodePoint(c);
    }
    return out;
  }

  function b64enc(bytes) {
    var out = '', i, n;
    for (i = 0; i < bytes.length; i += 3) {
      n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] +
        (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') +
        (i + 2 < bytes.length ? B64[n & 63] : '=');
    }
    return out;
  }

  function b64dec(str) {
    var out = [], i, n;
    str = String(str).replace(/[^A-Za-z0-9+/]/g, '');
    for (i = 0; i < str.length; i += 4) {
      n = (B64.indexOf(str[i]) << 18) | (B64.indexOf(str[i + 1]) << 12) |
        ((B64.indexOf(str[i + 2]) & 63) << 6) | (B64.indexOf(str[i + 3]) & 63);
      out.push((n >> 16) & 255);
      if (i + 2 < str.length) out.push((n >> 8) & 255);
      if (i + 3 < str.length) out.push(n & 255);
    }
    return out;
  }

  function xors(bytes, key) {
    var out = new Array(bytes.length);
    for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ key[i % key.length];
    return out;
  }

  LZ.Pack = {
    version: 1,
    pack: function (code, id) {
      return '1.' + b64enc(xors(utf8(String(code)), keyFor(id)));
    },
    unpack: function (payload, id) {
      var p = String(payload || '');
      if (p.slice(0, 2) !== '1.') throw new Error('صيغة لعبة غير معروفة');
      return fromUtf8(xors(b64dec(p.slice(2)), keyFor(id)));
    },
    isPacked: function (s) { return /^1\.[A-Za-z0-9+/=]+$/.test(String(s || '')); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
