/* Content safety: chat filter + name/description checks.
   Phase 1 runs in the browser. Phase 2 moves the same rules server-side (Firebase). */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  // Kept short and generic on purpose: this is a first-pass filter, not the final word.
  var BLOCKED = [
    // english
    'fuck', 'shit', 'bitch', 'asshole', 'dick', 'porn', 'sex', 'nude', 'naked', 'rape',
    'drug', 'cocaine', 'heroin', 'gamble', 'casino', 'bet money', 'kys', 'kill yourself',
    // arabic (transliteration + script)
    'شرموط', 'شرموطة', 'كس', 'زب', 'طيز', 'عاهر', 'عاهرة', 'خرا', 'زبالة', 'حقير',
    'سكس', 'جنس', 'عريان', 'عرية', 'قمار', 'مخدرات', 'حشيش', 'انتحر', 'اقتل نفسك'
  ];

  var PII = [
    { re: /\+?\d[\d\s\-]{7,}\d/g, tag: '[رقم]' },
    { re: /[\w.+-]+@[\w-]+\.[\w.]+/g, tag: '[إيميل]' },
    { re: /(https?:\/\/|www\.)\S+/gi, tag: '[لينك]' }
  ];

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u0640]/g, '')
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^a-z0-9\u0621-\u064A\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hits(text) {
    var n = norm(text), out = [];
    for (var i = 0; i < BLOCKED.length; i++) {
      var w = norm(BLOCKED[i]);
      if (!w) continue;
      if (n.indexOf(w) >= 0) out.push(w);
    }
    return out;
  }

  LZ.Safety = {
    BLOCKED: BLOCKED,

    checkText: function (text) {
      var bad = hits(text);
      if (bad.length) return { ok: false, reason: 'الكلام فيه كلمة ممنوعة' };
      if (String(text).length > 300) return { ok: false, reason: 'طويل أوي' };
      return { ok: true };
    },

    filterChat: function (text) {
      var raw = String(text || '').slice(0, 120);
      var cleaned = raw;
      for (var i = 0; i < PII.length; i++) cleaned = cleaned.replace(PII[i].re, PII[i].tag);
      var bad = hits(cleaned);
      if (bad.length) {
        return { ok: false, text: '🚫 رسالة ممنوعة', blocked: true };
      }
      return { ok: true, text: cleaned, blocked: false };
    },

    checkName: function (name) {
      var s = String(name || '').trim();
      if (s.length < 2) return { ok: false, reason: 'الاسم قصير' };
      if (s.length > 14) return { ok: false, reason: 'الاسم طويل (14 حرف)' };
      if (!this.checkText(s).ok) return { ok: false, reason: 'الاسم فيه كلمة ممنوعة' };
      return { ok: true, name: s };
    },

    checkGame: function (title, code) {
      var t = this.checkText(title);
      if (!t.ok) return { ok: false, reason: 'اسم اللعبة: ' + t.reason };
      // no external media at all in phase 1 — the engine has no image/audio API
      if (/<script|fetch\(|XMLHttpRequest|import\s|eval\(/i.test(String(code || ''))) {
        return { ok: false, reason: 'الكود فيه حاجة مش من اللغة' };
      }
      return { ok: true };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
