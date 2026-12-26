/* Lazem-blox — the simple builder.
   It reads the part lines out of the code, lets him add, drag, resize and recolour them with
   the mouse and a few boxes, and writes those same part lines back into the code underneath.
   Everything that is not a part line is left exactly as he wrote it. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  var TYPES = [
    { id: 'box', label: 'صندوق', size: [1, 1, 1] },
    { id: 'ball', label: 'كورة', size: [1, 1, 1] },
    { id: 'coin', label: 'كوين', size: [1, 1, 1] },
    { id: 'wall', label: 'حيطة', size: [4, 2, 1] },
    { id: 'platform', label: 'منصة', size: [3, 1, 3] },
    { id: 'tree', label: 'شجرة', size: [2, 3, 2] },
    { id: 'ramp', label: 'منحدر', size: [4, 2, 4] },
    { id: 'cylinder', label: 'اسطوانة', size: [1.4, 2, 1.4] },
    { id: 'cone', label: 'مخروط', size: [1.6, 2.2, 1.6] },
    { id: 'stairs', label: 'سلم', size: [3, 2, 4] },
    { id: 'pillar', label: 'عمود', size: [1.6, 4, 1.6] },
    { id: 'ring', label: 'حلقة', size: [2.4, 0.8, 2.4] }
  ];

  /* a car and a truck are a few boxes together, so the code stays plain parts */
  var MODELS = {
    car: { label: 'عربية', parts: [
      { type: 'box', dx: 0, dy: 0.4, dz: 0, size: [2.4, 0.7, 1.2], color: '#e2504a' },
      { type: 'box', dx: -0.2, dy: 1.0, dz: 0, size: [1.1, 0.6, 1.1], color: '#f2c14e' },
      { type: 'box', dx: 0.9, dy: 0.15, dz: 0.6, size: [0.5, 0.5, 0.25], color: '#1b1f27' },
      { type: 'box', dx: 0.9, dy: 0.15, dz: -0.6, size: [0.5, 0.5, 0.25], color: '#1b1f27' },
      { type: 'box', dx: -0.9, dy: 0.15, dz: 0.6, size: [0.5, 0.5, 0.25], color: '#1b1f27' },
      { type: 'box', dx: -0.9, dy: 0.15, dz: -0.6, size: [0.5, 0.5, 0.25], color: '#1b1f27' }
    ] },
    truck: { label: 'شاحنة', parts: [
      { type: 'box', dx: 0, dy: 0.5, dz: 0, size: [3.6, 0.6, 1.3], color: '#8f9bb3' },
      { type: 'box', dx: 1.2, dy: 1.1, dz: 0, size: [1.1, 1.1, 1.2], color: '#2fa84f' },
      { type: 'box', dx: -0.9, dy: 1.2, dz: 0, size: [1.8, 1.4, 1.3], color: '#e2504a' },
      { type: 'box', dx: 1.2, dy: 0.2, dz: 0.65, size: [0.55, 0.55, 0.25], color: '#1b1f27' },
      { type: 'box', dx: 1.2, dy: 0.2, dz: -0.65, size: [0.55, 0.55, 0.25], color: '#1b1f27' },
      { type: 'box', dx: -1.0, dy: 0.2, dz: 0.65, size: [0.55, 0.55, 0.25], color: '#1b1f27' },
      { type: 'box', dx: -1.0, dy: 0.2, dz: -0.65, size: [0.55, 0.55, 0.25], color: '#1b1f27' }
    ] }
  };

  var parts = [];        /* { type, name, pos:[x,y,z], size:[a,b,c], color, spin } */
  var selected = -1;
  var counter = 0;
  var canvas = null, ctx = null;

  /* ---------- reading and writing the code ---------- */

  var PART_RE = /^\s*part\s+([A-Za-z\u0621-\u064A]+)\s+"([^"]*)"\s+at\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)(.*)$/;

  function readCode() {
    var src = (root.LZApp && LZApp.code) ? LZApp.code() : '';
    if (!src) {
      var ta = document.getElementById('code');
      src = ta ? ta.value : '';
    }
    return String(src || '').split('\n');
  }

  function loadFromCode() {
    parts = [];
    readCode().forEach(function (line) {
      var m = PART_RE.exec(line);
      if (!m) return;
      var rest = m[6] || '';
      var p = { type: m[1], name: m[2], pos: [Number(m[3]), Number(m[4]), Number(m[5])], size: null, color: null, spin: null };
      var sm = /size\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)/.exec(rest);
      if (sm) p.size = [Number(sm[1]), Number(sm[2]), Number(sm[3])];
      var cm = /color\s+(#[0-9a-fA-F]{3,8})/.exec(rest);
      if (cm) p.color = cm[1];
      var pm = /spin\s+(-?[\d.]+)/.exec(rest);
      if (pm) p.spin = Number(pm[1]);
      var rm = /rotate\s+(-?[\d.]+)/.exec(rest);
      if (rm) p.rotate = Number(rm[1]);
      p.glow = /(^|\s)glow(\s|$)/.test(rest);
      p.bounce = /(^|\s)bounce(\s|$)/.test(rest);
      /* v15 properties */
      var dm = /damage\s+(-?[\d.]+)/.exec(rest); if (dm) p.damage = Number(dm[1]);
      var pm2 = /(^|\s)pad(\s+(-?[\d.]+))?/.exec(rest); if (pm2) p.pad = pm2[3] ? Number(pm2[3]) : 14;
      var bm = /belt\s+(-?[\d.]+)/.exec(rest); if (bm) p.belt = Number(bm[1]);
      var om = /opacity\s+([\d.]+)/.exec(rest); if (om) p.opacity = Number(om[1]);
      var lm = /label\s+"([^"]*)"/.exec(rest); if (lm) p.label = lm[1];
      p.light = /(^|\s)light(\s|$)/.test(rest);
      p.nocollide = /(^|\s)(nocollide|noclip)(\s|$)/.test(rest);
      p.metal = /(^|\s)metal(\s|$)/.test(rest);
      p.kill = /(^|\s)kill(\s|$)/.test(rest);
      p.neon = /(^|\s)neon(\s|$)/.test(rest);
      /* anything the panel does not manage (value, respawn, hp, ...) is kept verbatim
         so opening the builder never silently drops a property he wrote */
      p.extra = rest
        .replace(/size\s+-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+/, '')
        .replace(/color\s+#[0-9a-fA-F]{3,8}/, '')
        .replace(/spin\s+-?[\d.]+/, '')
        .replace(/rotate\s+-?[\d.]+/, '')
        .replace(/damage\s+-?[\d.]+/, '')
        .replace(/\bpad\b(\s+-?[\d.]+)?/, '')
        .replace(/belt\s+-?[\d.]+/, '')
        .replace(/opacity\s+[\d.]+/, '')
        .replace(/label\s+"[^"]*"/, '')
        .replace(/\bglow\b/, '')
        .replace(/\bbounce\b/, '')
        .replace(/\blight\b/, '')
        .replace(/\b(nocollide|noclip)\b/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!p.extra) p.extra = null;
      parts.push(p);
    });
    counter = parts.length;
    if (selected >= parts.length) selected = parts.length - 1;
    draw();
    fillProps();
  }

  function partLine(p) {
    var s = 'part ' + p.type + ' "' + p.name + '" at ' + n(p.pos[0]) + ' ' + n(p.pos[1]) + ' ' + n(p.pos[2]);
    if (p.size) s += ' size ' + n(p.size[0]) + ' ' + n(p.size[1]) + ' ' + n(p.size[2]);
    if (p.color) s += ' color ' + p.color;
    if (p.spin) s += ' spin ' + n(p.spin);
    if (p.glow) s += ' glow';
    if (p.bounce) s += ' bounce';
    if (p.metal) s += ' metal';
    if (p.neon) s += ' neon';
    if (p.kill) s += ' kill';
    if (p.opacity !== undefined && p.opacity !== null && p.opacity !== '') s += ' opacity ' + n(p.opacity);
    if (p.light) s += ' light';
    if (p.nocollide) s += ' nocollide';
    if (p.label) s += ' label "' + String(p.label).replace(/"/g, '') + '"';
    if (p.damage) s += ' damage ' + n(p.damage);
    if (p.pad) s += ' pad ' + n(p.pad);
    if (p.belt) s += ' belt ' + n(p.belt);
    if (p.extra) s += ' ' + p.extra;
    return s;
  }

  function n(v) {
    var x = Math.round(Number(v) * 100) / 100;
    return String(x);
  }

  function writeCode() {
    var lines = readCode();
    var out = [], placed = false;
    for (var i = 0; i < lines.length; i++) {
      if (PART_RE.test(lines[i]) || /^\s*rotate\s+"/.test(lines[i])) {
        if (!placed) {
          parts.forEach(function (p) {
            out.push(partLine(p));
            if (p.rotate) out.push('rotate "' + p.name + '" ' + n(p.rotate));
          });
          placed = true;
        }
        continue;
      }
      out.push(lines[i]);
    }
    if (!placed) parts.forEach(function (p) {
      out.push(partLine(p));
      if (p.rotate) out.push('rotate "' + p.name + '" ' + n(p.rotate));
    });
    var text = out.join('\n');
    if (root.LZApp && LZApp.setCode) LZApp.setCode(text);
    else { var ta = document.getElementById('code'); if (ta) ta.value = text; }
  }

  /* ---------- the top-down plan view ---------- */

  var SCALE = 9;      /* pixels per unit */
  var VIEW = 40;      /* units across */

  function draw() {
    if (!canvas) return;
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);
    /* the baseplate */
    ctx.strokeStyle = '#1f2632';
    ctx.lineWidth = 1;
    for (var g = -VIEW / 2; g <= VIEW / 2; g += 5) {
      var x = toPx(g), y = toPxY(g);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = '#2f3a4b';
    ctx.strokeRect(toPx(-VIEW / 2), toPxY(-VIEW / 2), VIEW * SCALE, VIEW * SCALE);

    parts.forEach(function (p, i) {
      var size = p.size || defaultSize(p.type);
      var w = Math.max(12, size[0] * SCALE), h = Math.max(12, size[2] * SCALE);
      var x = toPx(p.pos[0]) - w / 2;
      var y = toPxY(p.pos[2]) - h / 2;
      ctx.fillStyle = p.color || defaultColor(p.type);
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      if (i === selected) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x + w + 3, y + h + 3, 11, 11);   /* resize handle, just outside the corner */
      }
    });
  }

  function toPx(v) { return canvas.width / 2 + v * SCALE; }          /* X axis */
  function toPxY(v) { return canvas.height / 2 + v * SCALE; }        /* Z axis, drawn downwards */
  function fromPx(px) { return (px - canvas.width / 2) / SCALE; }
  function fromPxY(py) { return (py - canvas.height / 2) / SCALE; }

  function defaultSize(type) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === type) return TYPES[i].size;
    return [1, 1, 1];
  }
  function defaultColor(type) {
    if (type === 'coin') return '#f2c14e';
    if (type === 'tree') return '#2f7d43';
    return '#8f9bb3';
  }

  function hitTest(px, py) {
    var best = -1, bestD = 1e9;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i], size = p.size || defaultSize(p.type);
      var w = Math.max(12, size[0] * SCALE), h = Math.max(12, size[2] * SCALE);
      var x = toPx(p.pos[0]) - w / 2, y = toPxY(p.pos[2]) - h / 2;
      if (px >= x - 6 && px <= x + w + 6 && py >= y - 6 && py <= y + h + 6) return i;
      /* nothing exactly under the finger: remember the nearest one anyway */
      var cx = x + w / 2, cy = y + h / 2;
      var d = Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
      if (d < bestD) { bestD = d; best = i; }
    }
    return bestD < 30 ? best : -1;
  }

  var dragging = false, resizing = false, dragOff = { x: 0, z: 0 };

  function onDown(e) {
    var r = canvas.getBoundingClientRect();
    var px = (e.clientX - r.left) * (canvas.width / r.width);
    var py = (e.clientY - r.top) * (canvas.height / r.height);
    /* the little green square in the corner of the selected part resizes it */
    if (selected >= 0 && parts[selected]) {
      var sp = parts[selected], ssize = sp.size || defaultSize(sp.type);
      var sw = Math.max(12, ssize[0] * SCALE), sh = Math.max(12, ssize[2] * SCALE);
      var sx = toPx(sp.pos[0]) - sw / 2 + sw + 3, sy = toPxY(sp.pos[2]) - sh / 2 + sh + 3;
      if (px >= sx - 6 && px <= sx + 17 && py >= sy - 6 && py <= sy + 17) {
        resizing = true;
        draw();
        return;
      }
    }
    var hit = hitTest(px, py);
    selected = hit;
    if (hit >= 0) {
      dragging = true;
      dragOff.x = fromPx(px) - parts[hit].pos[0];
      dragOff.z = fromPxY(py) - parts[hit].pos[2];
    }
    draw();
    fillProps();
  }

  function onMove(e) {
    if (resizing && selected >= 0 && parts[selected]) {
      var r2 = canvas.getBoundingClientRect();
      var qx = (e.clientX - r2.left) * (canvas.width / r2.width);
      var qy = (e.clientY - r2.top) * (canvas.height / r2.height);
      var rp = parts[selected], rs = rp.size || defaultSize(rp.type);
      var w2 = Math.max(0.5, Math.round(((qx - toPx(rp.pos[0])) * 2 / SCALE) * 10) / 10);
      var d2 = Math.max(0.5, Math.round(((qy - toPxY(rp.pos[2])) * 2 / SCALE) * 10) / 10);
      rp.size = [w2, rs[1], d2];
      draw();
      fillProps();
      return;
    }
    if (!dragging || selected < 0) return;
    var r = canvas.getBoundingClientRect();
    var px = (e.clientX - r.left) * (canvas.width / r.width);
    var py = (e.clientY - r.top) * (canvas.height / r.height);
    var p = parts[selected];
    p.pos[0] = Math.round((fromPx(px) - dragOff.x) * 10) / 10;
    p.pos[2] = Math.round((fromPxY(py) - dragOff.z) * 10) / 10;
    draw();
    fillProps();
    liveUpdate(p);
  }

  function onUp() {
    if (resizing) { resizing = false; writeCode(); return; }
    if (!dragging) return;
    dragging = false;
    writeCode();
  }

  /* if the game is running, move the real object too so the 3D view follows the plan */
  function liveUpdate(p) {
    var eng = (root.LZApp && LZApp.engine) ? LZApp.engine() : null;
    if (!eng || !eng.parts || !eng.parts[p.name]) return;
    var rec = eng.parts[p.name];
    rec.pos.set(p.pos[0], p.pos[1], p.pos[2]);
    rec.baseY = p.pos[1];
    rec.group.position.copy(rec.pos);
  }

  /* ---------- the panel ---------- */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function fillPartList() {
    var box = document.getElementById('bList');
    if (!box) return;
    box.innerHTML = '';
    if (!parts.length) {
      box.appendChild(el('div', 'b-list-empty', 'مفيش أجزاء لسه — ضيف من فوق.'));
      return;
    }
    parts.forEach(function (pt, idx) {
      var row = el('div', 'b-list-row' + (idx === selected ? ' on' : ''));
      row.appendChild(el('span', 'b-list-name', pt.name));
      row.appendChild(el('span', 'b-list-type', pt.type));
      var del = el('button', 'b-list-del', '✕');
      del.title = 'امسح ' + pt.name;
      del.onclick = function (ev) {
        ev.stopPropagation();
        parts.splice(idx, 1);
        if (selected === idx) selected = -1;
        else if (selected > idx) selected--;
        draw();
        fillProps();
        writeCode();
      };
      row.appendChild(del);
      row.onclick = function () { selected = idx; draw(); fillProps(); };
      box.appendChild(row);
    });
  }

  function fillProps() {
    fillPartList();
    var box = document.getElementById('bProps');
    if (!box) return;
    box.innerHTML = '';
    if (selected < 0 || !parts[selected]) {
      box.appendChild(el('div', 'fr-empty', 'دوس على أي حاجة في المربع اللي تحت أو ضيف حاجة من فوق.'));
      return;
    }
    var p = parts[selected];
    var size = p.size || defaultSize(p.type);

    box.appendChild(el('div', 'b-name', p.name));

    function field(label, value, onInput, step) {
      var wrap = el('label', 'b-field');
      wrap.appendChild(el('span', null, label));
      var inp = document.createElement('input');
      inp.type = 'number';
      inp.step = step || '0.5';
      inp.value = value;
      inp.oninput = function () { onInput(Number(inp.value)); };
      wrap.appendChild(inp);
      box.appendChild(wrap);
      return inp;
    }

    field('X', p.pos[0], function (v) { p.pos[0] = v; draw(); liveUpdate(p); writeCode(); });
    field('Y', p.pos[1], function (v) { p.pos[1] = v; liveUpdate(p); writeCode(); });
    field('Z', p.pos[2], function (v) { p.pos[2] = v; draw(); liveUpdate(p); writeCode(); });
    field('عرض', size[0], function (v) { p.size = [v, size[1], size[2]]; draw(); writeCode(); });
    field('طول', size[1], function (v) { p.size = [size[0], v, size[2]]; draw(); writeCode(); });
    field('عمق', size[2], function (v) { p.size = [size[0], size[1], v]; draw(); writeCode(); });

    var col = el('label', 'b-field');
    col.appendChild(el('span', null, 'لون'));
    var ci = document.createElement('input');
    ci.type = 'color';
    ci.value = p.color || defaultColor(p.type);
    ci.oninput = function () { p.color = ci.value; draw(); writeCode(); };
    col.appendChild(ci);
    box.appendChild(col);

    var sp = el('label', 'b-field');
    sp.appendChild(el('span', null, 'لفة (درجة)'));
    var si = document.createElement('input');
    si.type = 'number';
    si.step = '15';
    si.value = p.rotate || 0;
    si.oninput = function () {
      p.rotate = Number(si.value) || null;
      var eng = (root.LZApp && LZApp.engine) ? LZApp.engine() : null;
      if (eng && eng.rotatePart) eng.rotatePart(p.name, Number(si.value) || 0);
      writeCode();
    };
    sp.appendChild(si);
    box.appendChild(sp);

    var sp2 = el('label', 'b-field');
    sp2.appendChild(el('span', null, 'لفة مستمرة'));
    var si2 = document.createElement('input');
    si2.type = 'number';
    si2.step = '0.5';
    si2.value = p.spin || 0;
    si2.oninput = function () { p.spin = Number(si2.value) || null; writeCode(); };
    sp2.appendChild(si2);
    box.appendChild(sp2);

    /* v15: the properties that make a part behave, not just move */
    field('ضرر', p.damage || 0, function (v) { p.damage = v || null; writeCode(); }, '5');
    field('نطة (pad)', p.pad || 0, function (v) { p.pad = v || null; writeCode(); }, '2');
    field('سير (belt)', p.belt || 0, function (v) { p.belt = v || null; writeCode(); }, '1');
    field('شفافية', p.opacity === undefined || p.opacity === null ? 1 : p.opacity,
      function (v) { p.opacity = (v >= 1 || v <= 0) ? null : v; writeCode(); }, '0.1');

    var labRow = el('label', 'b-field');
    labRow.appendChild(el('span', null, 'اسم فوق الجزء'));
    var labIn = document.createElement('input');
    labIn.type = 'text';
    labIn.value = p.label || '';
    labIn.oninput = function () { p.label = labIn.value || null; writeCode(); };
    labRow.appendChild(labIn);
    box.appendChild(labRow);

    var propRow = el('div', 'b-row');
    [['ضوء', 'light'], ['يعدّي منه', 'nocollide'], ['موت', 'kill']].forEach(function (t) {
      var b = el('button', 'btn small' + (p[t[1]] ? '' : ' ghost'), t[0]);
      b.onclick = function () { p[t[1]] = !p[t[1]]; fillProps(); writeCode(); };
      propRow.appendChild(b);
    });
    box.appendChild(propRow);

    var matRow = el('div', 'b-row');
    matRow.appendChild(el('span', 'b-lab', 'المادة'));
    [['عادي', null], ['لمعة', 'glow'], ['نطاط', 'bounce'], ['معدن', 'metal'], ['نيون', 'neon']].forEach(function (m) {
      var cur = m[1] ? !!p[m[1]] : (!p.glow && !p.bounce && !p.metal && !p.neon);
      var mb = el('button', 'btn small' + (cur ? '' : ' ghost'), m[0]);
      mb.onclick = function () {
        p.glow = m[1] === 'glow';
        p.bounce = m[1] === 'bounce';
        p.metal = m[1] === 'metal';
        p.neon = m[1] === 'neon';
        writeCode();
        fillProps();
      };
      matRow.appendChild(mb);
    });
    box.appendChild(matRow);

    var row = el('div', 'b-row');
    var del = el('button', 'btn ghost small', 'امسح');
    del.onclick = function () { parts.splice(selected, 1); selected = -1; draw(); fillProps(); writeCode(); };
    row.appendChild(del);
    var dup = el('button', 'btn ghost small', 'نسخة');
    dup.onclick = function () {
      var c = JSON.parse(JSON.stringify(p));
      c.name = p.name + '_2';
      c.pos = [p.pos[0] + 2, p.pos[1], p.pos[2]];
      parts.push(c);
      selected = parts.length - 1;
      draw(); fillProps(); writeCode();
    };
    row.appendChild(dup);
    box.appendChild(row);
  }

  function addType(type) {
    var p = {
      type: type,
      name: type + '_' + (++counter),
      pos: [0, 1, 0],
      size: defaultSize(type).slice(),
      color: defaultColor(type)
    };
    parts.push(p);
    selected = parts.length - 1;
    draw();
    fillProps();
    writeCode();
  }

  function addModel(key) {
    var m = MODELS[key];
    if (!m) return;
    var base = parts.length;
    m.parts.forEach(function (sp, i) {
      parts.push({
        type: sp.type,
        name: key + '_' + (++counter),
        pos: [sp.dx, sp.dy + 1, sp.dz],
        size: sp.size.slice(),
        color: sp.color
      });
    });
    selected = base;
    draw();
    fillProps();
    writeCode();
  }

  function build() {
    var host = document.getElementById('builderBody');
    if (!host || host.dataset.ready) return;
    host.dataset.ready = '1';
    host.innerHTML = '';

    var tools = el('div', 'b-tools');
    TYPES.forEach(function (t) {
      var b = el('button', 'btn ghost small', t.label);
      b.onclick = function () { addType(t.id); };
      tools.appendChild(b);
    });
    Object.keys(MODELS).forEach(function (k) {
      var b = el('button', 'btn small', MODELS[k].label);
      b.onclick = function () { addModel(k); };
      tools.appendChild(b);
    });
    host.appendChild(tools);

    /* v15.21: GUI elements you can add by tapping, right here in the builder */
    var GUI_ADDS = [
      { label: 'لوحة', code: 'gui panel "لوحة" at 6 4 size 88 10 color #0b1220 round 12' },
      { label: 'نص', code: 'gui text "نص1" "كلام" at 10 6 font 16 color #ffffff' },
      { label: 'شريط صحة', code: 'gui bar "صحة" at 8 84 size 62 4 color #e2504a value 100 max 100' },
      { label: 'زرار', code: 'gui button "زر" "ابدأ" at 6 70 size 40 9 color #4f46e5' },
      { label: 'زرار بصوت', code: 'gui button "زر" "دوس" at 6 70 size 40 9 color #4f46e5 sound "pop"' },
      { label: 'قائمة', code: 'gui menu "قائمة" "اختار" at 10 24 size 50 44 items "ابدأ" "مساعدة"' },
      { label: 'نافذة', code: 'gui dialog "تأكيد" "متأكد؟" yes "أيوه" no "لأ" at 8 36 size 84 26' },
      { label: 'أيقونة', code: 'gui image "أيقونة" coin at 84 4 size 9 7' },
      { label: 'متصدرين', code: 'gui board "مت" at 62 16 size 34 30 color #0b1220' },
      { label: 'عداد نقاط', code: 'gui counter "نقاط" at 62 5 size 32 6' },
      { label: 'عداد وقت', code: 'gui timer "وقت" at 8 14 size 22 6' },
      { label: 'شريط سحب', code: 'gui slider "السرعة" at 8 60 size 60 6 max 30 value 14' },
      { label: 'شريط صحة تلقائي', code: 'gui bar "صحة" at 8 84 size 62 4 color #e2504a auto health' },
      { label: 'شريط وقت تلقائي', code: 'gui bar "وقت" at 8 90 size 62 4 color #4f46e5 auto timer' },
      { label: 'أسهم', code: 'gui pad "اسهم" at 6 70 size 30 22' },
      { label: 'زرار نطة', code: 'gui jump "نطة" "نط" at 74 74 size 22 16' },
      { label: 'خانة كتابة', code: 'gui input "اسمك" "اكتب اسمك" at 8 62 size 60 8' },
      { label: 'قايمة متجر', code: 'gui list "متجر" "اختار" at 8 20 size 52 40 items "سيف 10" "درع 20"' },
      { label: 'أفضل نتيجة', code: 'gui best "أفضل" at 60 12 size 34 6' },
      { label: 'فريقي', code: 'gui team "فريقي" at 8 18 size 40 6' }
    ];
    var guiBar = el('div', 'b-tools b-gui');
    var guiHead = el('div', 'b-gui-head', 'واجهة على الشاشة (GUI)');
    guiBar.appendChild(guiHead);
    GUI_ADDS.forEach(function (g) {
      var b = el('button', 'btn ghost small', g.label);
      b.onclick = function () { addGuiLine(g.code); };
      guiBar.appendChild(b);
    });
    host.appendChild(guiBar);

    /* parts with a behaviour built in, so a kid gets a pet or a monster with one tap */
    var PART_ADDS = [
      { label: 'كلب بيتبعك', code: 'part box "كلب" at 2 0.5 2 size 1 1 1 color #8b5a2b follow 3' },
      { label: 'حاجة مربوطة', code: 'part box "قبعة" at 0 2 0 size 1.1 0.4 1.1 color #4f46e5 weld' },
      { label: 'نيازك', code: 'part ball "نيازك" at 0 13 0 size 1.6 1.6 1.6 color #e2504a damage 15 knock 10 spawner 1.5 max 6 opacity 0.18 nocollide' },
      { label: 'وحش بيضرب', code: 'part box "وحش" at 0 1 -8 size 2 2 2 color #e2504a damage 20 knock 12' },
      { label: 'عدو بيجري وبيرمي', code: 'part box "عدو" at 0 1 -12 size 1.6 2 1.6 color #e2504a hp 3 stopat 7 shoot 2 damage 10\n\nchase "عدو" speed 4' },
      { label: 'درع 8 ثواني', code: 'part ball "درع" at 0 1 -6 size 1.4 1.4 1.4 color #4f46e5 glow shield 8' },
      { label: 'حاجة بترمي نار', code: 'part ball "قذيفة" at 0 3 -12 size 1 1 1 color #e2504a glow damage 10 shoot 1.5 shootspeed 12' },
      { label: 'عملة بترجع', code: 'part coin "عملة" at 2 1 2 value 5 respawn 4' },
      { label: 'زرار بينزل', code: 'part box "زرار" at 4 0.5 0 size 2 1 2 color #e2504a button' },
      { label: 'زرار بتمسكه', code: 'gui button "زر" "امسك" at 30 70 size 40 9 color #4f46e5 hold' },
      { label: 'مصعد بزرار', code: 'part platform "مصعد" at 0 1 -6 size 4 0.6 4 color #4f46e5 lift "زر" liftspeed 5' },
      { label: 'علامة حفظ', code: 'part box "علامة" at 0 1 -8 size 3 2 1 color #4f46e5 checkpoint' },
      { label: 'منصة متحركة', code: 'part platform "منصة" at -8 1 0 size 5 0.6 5 color #4f46e5 path "-8 1 0" "8 1 0" pace 5' }
    ];
    var partBar = el('div', 'b-tools b-gui');
    partBar.appendChild(el('div', 'b-gui-head', 'أجزاء جاهزة (بتتحرك لوحدها)'));
    PART_ADDS.forEach(function (g) {
      var b = el('button', 'btn ghost small', g.label);
      b.onclick = function () { addGuiLine(g.code); };
      partBar.appendChild(b);
    });
    host.appendChild(partBar);

    canvas = document.createElement('canvas');
    canvas.className = 'b-canvas';
    canvas.width = 640;
    canvas.height = 360;
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onUp);
    host.appendChild(canvas);
    ctx = canvas.getContext('2d');

    /* the list of every part in the game: tap to select, ✕ to delete - the quick way to
       clear out the extra copies that pile up */
    var list = el('div', 'b-list');
    list.id = 'bList';
    host.appendChild(list);

    var props = el('div', 'b-props');
    props.id = 'bProps';
    host.appendChild(props);

    var row = el('div', 'b-row');
    var refresh = el('button', 'btn small', 'تحديث المعاينة');
    refresh.onclick = function () {
      writeCode();
      if (root.LZApp && LZApp.play) LZApp.play ? null : null;
      var btn = document.getElementById('runBtn');
      if (btn) btn.click();
    };
    row.appendChild(refresh);
    var reread = el('button', 'btn ghost small', 'اقرأ الكود من تاني');
    reread.onclick = function () { loadFromCode(); };
    row.appendChild(reread);
    host.appendChild(row);

    loadFromCode();
  }

  /* append one GUI line to the game code, then reload the preview */
  function addGuiLine(line) {
    var src = readCode().join('\n');
    var name = (/^(?:gui\s+\w+)\s+"([^"]+)"/.exec(line) || [])[1];
    var use = line;
    if (name && src.indexOf('"' + name + '"') >= 0) {
      var n = 2;
      while (src.indexOf('"' + name + n + '"') >= 0) n++;
      use = line.replace('"' + name + '"', '"' + name + n + '"');
    }
    var next = (src.replace(/\s+$/, '') + '\n' + use + '\n');
    if (root.LZApp && LZApp.setCode) LZApp.setCode(next);
    else { var ta = document.getElementById('code'); if (ta) ta.value = next; }
    loadFromCode();
    try { if (root.LZApp && LZApp.run && !LZApp.playMode()) LZApp.run(); } catch (e) { /* preview only */ }
    if (root.LZApp && LZApp.toast) LZApp.toast('اتضافت ' + (name || 'عنصر') + ' — عدّل مكانها من الكود', 2200);
  }

  function dock() {
    var panel = document.getElementById('builderPanel');
    var stage = document.querySelector('.stage-pane');
    if (panel && stage && panel.parentNode !== stage) stage.appendChild(panel);
  }

  function toggle(force) {
    var panel = document.getElementById('builderPanel');
    if (!panel) return;
    dock();
    var open = force === undefined ? panel.classList.contains('hidden') : force;
    if (open) {
      panel.classList.remove('hidden');
      build();
      loadFromCode();
      /* show the 3D world straight away, so the preview is never an empty box */
      try { if (root.LZApp && LZApp.run && !LZApp.playMode()) LZApp.run(); } catch (e) { /* ignore */ }
    }
    else panel.classList.add('hidden');
  }

  LZ.Builder = { toggle: toggle, reload: loadFromCode, parts: function () { return parts; },
                 selected: function () { return selected; }, hitTest: hitTest, canvas: function () { return canvas; } };
})(typeof window !== 'undefined' ? window : globalThis);
