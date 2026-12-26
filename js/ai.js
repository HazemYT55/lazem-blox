/* Lazem-blox — Lazem AI inside the builder.
   The kid writes what he wants in Arabic, the panel asks Lazem-AI's own engine
   (Pollinations, no key, the same route hazemyt55.github.io/Lazem-AI uses), shows the
   code it would write, and only touches the editor when he taps "حطّه في المحرر".
   The starter prompts below are built-in templates, so they work with the network down. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var GRAMMAR = [
    'You write games in "Sahl", a tiny Arabic/English block language. Output ONLY code, no explanation.',
    'Rules of Sahl:',
    '- one statement per line, blocks open with a line ending in "do" and close with a line "end".',
    '- world "name" ; sky day|sunset|night|space|desert or sky #hex ; ground 40 green ; speed 7 ; jump 10 ; goal 5 ; start 0 1 0 ; camera follow|close|far|first',
    '- part box|ball|coin|wall|platform|tree|ramp|cylinder|cone|stairs|pillar|ring "name" at X Y Z [size W H D] [color #hex|name] [spin] [bounce] [glow] [metal] [neon] [opacity 0.5] [nocollide] [zone] [pattern stripes|checker|dots|bricks|wood|grass|tiles [color]] [label "text"] [damage N] [heal N] [value N] [pad N] [belt N] [hp N] [spawner N] [max N] [respawn N] [speed N] [gravity N] [kill] [sound "coin"] [talk "line the character says when you come close"] [seat] [button] [portal "other part name"]',
    '- gui panel "id" at X Y size W H color #hex round 12 ; gui text "id" "text" at X Y font 18 color #ffffff',
    '- gui bar "id" at X Y size W H color #hex value 100 max 100 ; gui button "id" "label" at X Y size W H color #hex',
    '- gui bar "id" at X Y size W H color #hex auto health (or auto score / auto timer) makes the bar follow the player health, the score or the countdown by itself, no gui set needed',
    '- a part with spawner N drops a copy of itself every N seconds and the copy falls; max N caps how many copies live at once. Make the spawner part itself opacity 0.18 nocollide so the player walks through it.',
    '- group "name" on a part puts it in a group; hide group "name" / show group "name" hide or restore the whole group at once.',
    '- a bar can print its value with the word number: gui bar "hp" at X Y size W H color #hex auto health number.',
    '- follow N makes a part trail the player like a pet; weld makes a part ride with the player (a hat, a sword); knock N on a damaging part sets how hard it throws the player (default 7).',
    '- gui bar "id" at X Y size W H color #hex auto "part name" makes the bar show that part health (its hp), so a boss bar is one line.',
    '- hiding a panel with gui hide also hides the texts and buttons drawn on it, so a help screen is one panel plus its contents.',
    '- sounds: sound "coin" | "win" | "lose" | "jump" | "hit" | "bounce" | "splash" | "whoosh" | "alarm" | "pop" | "boom" | "power" | "sparkle" | "levelup" | "click". A part can carry sound "name" too.',
    '- gui menu "id" "title" at X Y size W H items "a" "b" "c" ; gui dialog "id" "message" yes "yes" no "no" at X Y size W H',
    '- gui image "id" coin at X Y size W H ; gui board "id" at X Y size W H ; gui set "id" row "name" 10',
    '- gui counter "id" at X Y size W H (live score) ; gui timer "id" at X Y size W H (counts down with countdown)',
    '- gui best "id" at X Y size W H (the best score ever saved for this game, kept on the device)',
    '- gui team "id" at X Y size W H (the team name and team score on screen; set them with team "name" N)',
    '- gui pad "id" at X Y size W H (four arrows that move the player) ; gui jump "id" "label" at X Y size W H',
    '- gui list "id" "title" at X Y size W H items "row one" "row two" (tapping a row fires when player taps "id", the row label is in the variable `tapped`)',
    '- gui input "id" "placeholder" at X Y size W H (what the player types is in the variable `typed`)',
    '- gui slider "id" at X Y size W H max 30 value 14 (a draggable bar; its number is in the variable `slider`)',
    '- gui pop "id" / gui shake "id" / gui slide "id" animate an element',
    '- gui show "id" / gui hide "id" / gui open "id" / gui close "id" / gui set "id" text "new" / gui set "id" value 40 / gui set "id" icon star / gui set "id" color #e2504a',
    '- GUI positions are 0-100 percentages of the screen. Keep a top bar under y=14 and keep buttons above y=72 so the thumb sticks do not cover them.',
    '- events: when start do / when player touches "name" do / when player touches coin do / when player clicks "name" do / when player taps "btn" do / when player enters "zone" do / when player leaves "zone" do / when player dies do / when player falls do / when timer ends do / when score is 5 do',
    '- commands inside blocks: score + 1 ; remove "name" ; hide "name" ; show "name" ; color "name" #hex ; move "name" to X Y Z ; teleport player to "name" ; hud "text" ; say "text" ; win ; lose ; restart ; sound "coin" ; spark "name" ; shake ; fade ; countdown 30 ; open "door" in 1 seconds ; set x = 1',
    '- conditions: if score is more than 2 then ... end ; if near "c1" within 3 then ... end',
    '- feedback commands: flash "name" (white blink on a part) ; press happens automatically for `button` parts',
    '- Arabic keywords work too (عالم، ارض، جزء، عندما، لاعب، يلمس، نقاط). Prefer English keywords, Arabic only inside quoted text.',
    '- Keep games small: 4-8 parts, one or two GUI elements, 2-4 events. Always include world, ground, at least one part, a goal and a win condition.',
    '- CRITICAL: put every statement on its own line. Never use ";" or "," to separate statements. A block looks like: "when player touches coin do" then an indented line, then "end" on its own line.',
    '- Do not write any text before or after the code. No titles, no explanation, no markdown fences.',
    '- Colors are always hex, like #2fa84f or #e2504a. Never write a color name.'
  ].join('\n');

  function starter(title, code) { return { title: title, code: code }; }

  var STARTERS = [
    starter('اجمع 10 عملات', [
      'world "اجمع 10 عملات"', 'sky day', 'ground 44 green', 'speed 8', 'jump 11', 'goal 10',
      '',
      'part coin "c1" at 0 1 -6 value 1',
      'part coin "c2" at 4 1 -9 value 1',
      'part coin "c3" at -4 1 -9 value 1',
      'part coin "c4" at 0 2 -13 value 1',
      'part coin "c5" at 5 2 -16 value 1',
      'part coin "c6" at -5 2 -16 value 1',
      '',
      'gui panel "شريط" at 4 3 size 92 9 color #0b1220 round 12',
      'gui text "عنوان" "اجمع العملات" at 8 5 font 16 color #ffffff',
      '',
      'when player touches coin do',
      '  score + 1',
      '  remove touched',
      'end'
    ].join('\n')),
    starter('اهرب من الوحش', [
      'world "اهرب من الوحش"', 'sky sunset', 'ground 50 green', 'speed 9', 'jump 12', 'goal 5',
      '',
      'part coin "c1" at 0 1 -8 value 1',
      'part coin "c2" at 6 1 -12 value 1',
      'part coin "c3" at -6 1 -12 value 1',
      'part box "وحش" at 0 1 -18 size 2 2 2 color #e2504a damage 100',
      'chase "وحش" speed 4',
      '',
      'gui bar "صحة" at 8 84 size 62 4 color #e2504a value 100 max 100',
      '',
      'when player dies do',
      '  hud "الوحش مسكك!"',
      '  restart',
      'end'
    ].join('\n')),
    starter('باركور ونط', [
      'world "باركور"', 'sky day', 'ground 40 #2f7d43', 'speed 8', 'jump 13', 'goal 3',
      '',
      'part platform "p1" at 0 1 -6 size 4 1 4',
      'part platform "p2" at 5 2.5 -10 size 4 1 4',
      'part platform "p3" at 0 4 -14 size 4 1 4',
      'part ramp "طلع" at -5 0 -18 size 5 3 5',
      'part coin "c1" at 0 5 -14 value 1',
      'part coin "c2" at 5 3.5 -10 value 1',
      '',
      'when player falls do',
      '  hud "وقعت! جرّب تاني"',
      'end'
    ].join('\n')),
    starter('متاهة', [
      'world "متاهة"', 'sky night', 'ground 40 #24304a', 'speed 7', 'jump 9', 'goal 1',
      '',
      'part wall "w1" at 0 1 -6 size 10 2 1',
      'part wall "w2" at -5 1 -12 size 1 2 10',
      'part wall "w3" at 5 1 -12 size 1 2 10',
      'part wall "w4" at 0 1 -18 size 10 2 1',
      'part coin "كنز" at 0 1 -20 value 1',
      '',
      'gui text "عنوان" "لاقي الكنز" at 8 5 font 16 color #ffffff'
    ].join('\n')),
    starter('لعبة بمنيو وشريط صحة', [
      'world "لعبة كاملة"', 'sky sunset', 'ground 44 green', 'speed 8', 'jump 11', 'goal 5',
      '',
      'gui panel "شريط" at 4 3 size 92 9 color #0b1220 round 12',
      'gui text "عنوان" "مغامرتي" at 8 5 font 16 color #ffffff',
      'gui bar "صحة" at 8 84 size 62 4 color #e2504a value 100 max 100',
      'gui button "زر" "القائمة" at 62 74 size 32 8 color #4f46e5',
      'gui menu "قائمة" "اختار" at 8 20 size 50 44 items "ابدأ" "مساعدة"',
      'gui dialog "تأكيد" "تبدأ من جديد؟" yes "أيوه" no "لأ" at 8 34 size 84 26',
      '',
      'part coin "c1" at 0 1 -7 value 1',
      'part box "خطر" at 0 1 -13 size 3 2 3 damage 25 color #e2504a',
      '',
      'when player taps "زر" do',
      '  gui open "قائمة"',
      'end',
      '',
      'when player taps "ابدأ" do',
      '  gui close "قائمة"',
      '  gui show "تأكيد"',
      'end',
      '',
      'when player taps "تأكيد" do',
      '  gui hide "تأكيد"',
      '  gui set "عنوان" text "يلا بينا!"',
      'end',
      '',
      'when player touches "خطر" do',
      '  gui set "صحة" value 60',
      'end'
    ].join('\n')),
    starter('أرضية بتتحرك وسير', [
      'world "مصنع"', 'sky day', 'ground 40 #8f9bb3', 'speed 8', 'jump 10', 'goal 3',
      '',
      'part platform "سير" at 0 0 -6 size 4 0.4 8 belt 8',
      'part platform "نطة" at 0 0 -12 pad 18',
      'part box "خطر" at 6 1 -16 size 3 2 3 damage 20 color #e2504a',
      'part coin "c1" at 0 3 -12 value 1',
      '',
      'hud "خد بالك من السير السريع"'
    ].join('\n')),
    starter('سباق ضد الوقت', [
      'world "سباق"', 'sky day', 'ground 50 #2f7d43', 'speed 10', 'jump 11', 'goal 6',
      '',
      'part coin "c1" at 0 1 -8 value 1',
      'part coin "c2" at 6 1 -14 value 1',
      'part coin "c3" at -6 1 -20 value 1',
      '',
      'gui text "عدّاد" "خد 6 عملات قبل ما الوقت يخلص" at 6 5 font 14 color #ffd166',
      '',
      'when start do',
      '  countdown 45',
      'end',
      '',
      'when timer ends do',
      '  hud "خلص الوقت!"',
      '  lose',
      'end'
    ].join('\n')),
    starter('مطر النيازك', [
      'world "مطر النيازك"', 'sky night', 'ground 44 #2f7d43', 'speed 8', 'jump 11', 'goal 5', 'countdown 45',
      '',
      'gui panel "شريط" at 4 3 size 92 9 color #0b1220 round 12',
      'gui text "عنوان" "مطر النيازك" at 8 5 font 16 color #ffffff',
      'gui bar "صحة" at 8 84 size 62 4 color #e2504a auto health',
      'gui counter "نقاط" at 62 5 size 32 6',
      '',
      'part ball "نيازك" at 0 13 0 size 1.6 1.6 1.6 color #e2504a damage 15 spawner 1.4 max 6 opacity 0.18 nocollide',
      'part coin "c1" at 2 1 -7 value 1',
      'part coin "c2" at -3 1 -11 value 1',
      'part coin "c3" at 4 1 -15 value 1',
      '',
      'when player touches coin do',
      '  score + 1',
      '  remove touched',
      'end',
      '',
      'when player dies do',
      '  say "خلصت! جرب تاني"',
      '  restart',
      'end'
    ].join('\n')),
    starter('غرفة فيها باب وسر', [
      'world "الغرفة"', 'sky day', 'ground 30 #8f9bb3', 'speed 7', 'jump 10', 'goal 2',
      '',
      'part box "باب" at 0 1 -10 size 4 2 0.5 color #8b5a2b label "الباب"',
      'part box "زرار" at 5 0.5 0 size 2 1 1 color #e2504a label "دوس"',
      'part coin "c1" at 0 2 -14 value 1',
      '',
      'when player clicks "زرار" do',
      '  open "باب" in 1 seconds',
      '  hud "الباب اتفتح"',
      'end'
    ].join('\n')),
    starter('لعبة بمتصدرين', [
      'world "المتصدرين"', 'sky sunset', 'ground 44 green', 'speed 8', 'goal 5',
      '',
      'gui board "مت" at 62 15 size 34 30 color #0b1220',
      'gui bar "صحة" at 8 84 size 62 4 color #e2504a value 100 max 100',
      'part coin "c1" at 0 1 -7 value 1',
      'part coin "c2" at 4 1 -11 value 1',
      '',
      'when start do',
      '  gui set "مت" row "علي" 10',
      '  gui set "مت" row "سارة" 14',
      'end',
      '',
      'when player touches coin do',
      '  gui set "مت" row "أنت" score',
      '  score + 1',
      '  remove touched',
      'end'
    ].join('\n'))
  ];

  function extractCode(text) {
    var t = String(text || '').replace(/\r/g, '');
    var fence = /```[a-zA-Z]*\n([\s\S]*?)```/.exec(t);
    if (fence) t = fence[1];
    var lines = t.split('\n');
    var start = -1;
    for (var i = 0; i < lines.length; i++) {
      if (/^\s*world\s+["']/.test(lines[i])) { start = i; break; }
    }
    if (start > 0) lines = lines.slice(start);
    var out = [];
    for (var j = 0; j < lines.length; j++) {
      var ln = lines[j];
      if (/^\s*(هنا|هذا|ملاحظة|Note|This |The game|شرح)/i.test(ln)) break;
      out.push(ln);
    }
    return out.join('\n').trim();
  }

  /* the model sometimes flattens everything onto one line with ";" between statements */
  var FIRST_WORDS = ('world sky ground gravity speed jump goal start setspawn look camera part gui when every if ' +
    'say hint title sound score remove hide show move color teleport win lose restart boost patrol chase orbit bob ' +
    'hud countdown set let health damage give take timer button open close fade shake spark freeze unfreeze ' +
    'round roles role npc spawn team kill respawn checkpoint tween spin').split(' ');

  function normalize(code) {
    var t = String(code || '').replace(/\r/g, '');
    t = t.replace(/^\s*[-*]\s*/gm, '');
    var raw = t.split('\n');
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var line = raw[i];
      if (line.indexOf(';') >= 0) {
        var parts = line.split(';');
        for (var j = 0; j < parts.length; j++) if (parts[j].trim()) out.push(parts[j].trim());
      } else if (line.trim()) out.push(line.replace(/\s+$/, ''));
    }
    /* split "… do <first statement>" and "<last statement> end" onto their own lines */
    var res = [];
    for (var k = 0; k < out.length; k++) {
      var ln = out[k].trim();
      var doAt = ln.indexOf(' do ');
      if (doAt > 0 && /^\s*(when|every|if|gui button)/.test(ln)) {
        res.push(ln.slice(0, doAt + 3).trim());
        var rest = ln.slice(doAt + 4).trim();
        var endAt = rest.lastIndexOf(' end');
        if (endAt > 0) {
          if (rest.slice(0, endAt).trim()) res.push('  ' + rest.slice(0, endAt).trim());
          res.push('end');
        } else if (rest) res.push('  ' + rest);
        continue;
      }
      res.push(ln);
    }
    /* throw away anything that is not a Sahl statement: stray prose, brackets, markdown */
    res = res.filter(function (ln) {
      var t = ln.trim();
      if (!t) return true;
      if (t === 'end' || t === 'else') return true;
      if (/^[\[\](){}<>*#|`~+\-]/.test(t) && !/^#/.test(t)) return false;
      var first = t.split(/\s+/)[0].toLowerCase();
      return FIRST_WORDS.indexOf(first) >= 0;
    });
    var text2 = res.join('\n').trim();
    /* a colour name where a hex is expected breaks the parser, so put the hex in */
    var C = (LZ.Lang && LZ.Lang.COLORS) || {};
    /* inline annotations like [rounded] or trailing // notes are not Sahl */
    text2 = text2.replace(/\[[^\]]*\]/g, '');
    text2 = text2.replace(/\s\/\/.*$/gm, '');
    text2 = text2.replace(/\s+--\s+.*$/gm, '');
    text2 = text2.replace(/[ \t]+$/gm, '');
    text2 = text2.replace(/\bcolor\s+([A-Za-z]{3,10})\b/g, function (m, name) {
      var hex = C[String(name).toLowerCase()];
      /* a colour name we know becomes its hex; anything else is dropped rather than left broken */
      return hex ? ('color ' + hex) : '';
    });
    text2 = tidyGui(text2);
    return text2;
  }

  /* the model likes to park a counter on top of a bar or a panel. Nudge the later
     element down until nothing sits on something it should stay clear of. */
  function tidyGui(text) {
    var lines = text.split('\n');
    var boxes = [];
    function defaults(kind) {
      return { panel: [60, 16], text: [34, 6], bar: [40, 4], button: [28, 8], counter: [26, 6], timer: [22, 6],
               best: [26, 6], team: [30, 6], image: [9, 7], board: [34, 26], list: [46, 32], input: [50, 8],
               menu: [46, 34], dialog: [70, 22], slider: [50, 6], pad: [26, 20], jump: [20, 12] }[kind] || [30, 8];
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var m = /^\s*gui\s+([a-z]+)\s+"([^"]*)"(.*)$/.exec(ln);
      if (!m) continue;
      var kind = m[1];
      if (['show', 'hide', 'open', 'close', 'set', 'pop', 'shake', 'slide'].indexOf(kind) >= 0) continue;
      var rest = m[3];
      var at = /\bat\s+(-?[\d.]+)\s+(-?[\d.]+)/.exec(rest);
      if (!at) continue;
      var sz = /\bsize\s+(-?[\d.]+)\s+(-?[\d.]+)/.exec(rest);
      var x = parseFloat(at[1]), y0 = parseFloat(at[2]), y = y0;
      var d = defaults(kind);
      var w = sz ? parseFloat(sz[1]) : d[0], h = sz ? parseFloat(sz[2]) : d[1];
      var moved = true, guard = 0;
      while (moved && guard++ < 40) {
        moved = false;
        for (var b = 0; b < boxes.length; b++) {
          var o = boxes[b];
          var ox = Math.min(x + w, o.x + o.w) - Math.max(x, o.x);
          var oy = Math.min(y + h, o.y + o.h) - Math.max(y, o.y);
          if (ox <= 1 || oy <= 1) continue;
          /* text written on a panel is a title bar, that is on purpose */
          if (kind === 'text' && o.kind === 'panel') continue;
          if (kind === 'panel' && o.kind === 'text') continue;
          y = Math.round(Math.min(97 - h, o.y + o.h + 2) * 10) / 10;
          moved = true;
        }
      }
      if (y !== y0) lines[i] = ln.replace(/\bat\s+(-?[\d.]+)\s+(-?[\d.]+)/, 'at ' + at[1] + ' ' + y);
      boxes.push({ kind: kind, x: x, y: y, w: w, h: h });
    }
    return lines.join('\n');
  }

  function check(code) {
    try { LZ.Lang.parse(code); return { ok: true }; }
    catch (e) { return { ok: false, error: (e && e.message) || 'الكود فيه خطأ' }; }
  }

  function referenceGame() {
    var list = (LZ.Examples || []);
    for (var i = 0; i < list.length; i++) if (list[i].id === 'ex-showcase') return list[i].code;
    return '';
  }

  function generate(prompt, onStatus) {
    var messages = [{ role: 'system', content: GRAMMAR }];
    var ref = referenceGame();
    if (ref) {
      messages.push({ role: 'system', content: 'Here is a complete game that uses menus, a pad, a health bar, a leaderboard and events. Match this level and style:\n' + ref });
    }
    messages.push({ role: 'user', content: 'اكتب لعبة كاملة بكود Sahl للطلب ده: ' + prompt });
    var body = { model: 'openai', messages: messages, temperature: 0.6 };
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 30000) : null;
    if (onStatus) onStatus('بيسأل لازم AI...');
    return fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var text = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      var code = extractCode(text);
      if (!code) throw new Error('مفيش كود في الرد');
      return normalize(code);
    }).then(function (code) {
      if (timer) clearTimeout(timer);
      return code;
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  /* one repair pass: hand the error back and ask for the fixed game */
  function repair(code, errorMessage) {
    var body = {
      model: 'openai',
      messages: [
        { role: 'system', content: GRAMMAR },
        { role: 'user', content: 'صلّح كود اللعبة ده. الخطأ: ' + errorMessage + '\n\n' + code + '\n\nاكتب النسخة الصح كاملة بس، كل أمر في سطر لوحده، من غير شرح.' }
      ],
      temperature: 0.3
    };
    return fetch('https://text.pollinations.ai/openai', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var text = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
        var fixed = normalize(extractCode(text));
        if (!fixed) throw new Error('مفيش كود في الرد');
        return fixed;
      });
  }

  LZ.AI = { STARTERS: STARTERS, GRAMMAR: GRAMMAR, generate: generate, repair: repair, normalize: normalize, extractCode: extractCode, check: check };
})(window);
