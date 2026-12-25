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
    { id: 'tree', label: 'شجرة', size: [2, 3, 2] }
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

  function fillProps() {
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

    var matRow = el('div', 'b-row');
    matRow.appendChild(el('span', 'b-lab', 'المادة'));
    [['عادي', null], ['لمعة', 'glow'], ['نطاط', 'bounce']].forEach(function (m) {
      var cur = m[1] === 'glow' ? p.glow : m[1] === 'bounce' ? p.bounce : (!p.glow && !p.bounce);
      var mb = el('button', 'btn small' + (cur ? '' : ' ghost'), m[0]);
      mb.onclick = function () {
        p.glow = m[1] === 'glow';
        p.bounce = m[1] === 'bounce';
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
