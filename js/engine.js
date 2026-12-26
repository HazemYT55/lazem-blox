/* Lazem-blox — 3D engine (Three.js, one file, no build step).
   Blocky avatars, sky gradient, studded baseplate, drifting clouds, cheap materials. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};
  var THREE = root.THREE;

  var DEFAULTS = {
    sky: '#87ceeb', groundSize: 40, groundColor: '#3aa655',
    gravity: 22, speed: 6.5, jump: 9.2, goal: 0, camera: 'follow'
  };

  /* ---------- small texture helpers (no image files, tiny download) ---------- */

  function hexToRgb(hex) {
    var c = new THREE.Color(hex);
    return { r: Math.round(c.r * 255), g: Math.round(c.g * 255), b: Math.round(c.b * 255) };
  }
  function lighten(hex, amt) {
    var c = new THREE.Color(hex), h = {};
    c.getHSL(h);
    c.setHSL(h.h, Math.min(1, h.s * 0.9), Math.min(1, h.l + amt));
    return '#' + c.getHexString();
  }

  function skyTexture(hex) {
    var cv = document.createElement('canvas');
    cv.width = 4; cv.height = 256;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, lighten(hex, -0.08));
    g.addColorStop(0.55, hex);
    g.addColorStop(1, lighten(hex, 0.28));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    var t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* a small health bar that floats over a part with hp (like a Roblox enemy) */
  function makeHpBar(max) {
    var cv = document.createElement('canvas');
    cv.width = 192; cv.height = 32;
    var tex = new THREE.CanvasTexture(cv);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(3.4, 0.6, 1);
    var draw = function (left, total) {
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 192, 32);
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, 192, 32);
      ctx.strokeStyle = '#ffffff88';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, 189, 29);
      var frac = Math.max(0, Math.min(1, total ? left / total : 0));
      ctx.fillStyle = frac > 0.5 ? '#3ddc84' : (frac > 0.25 ? '#ffd166' : '#ff5a4d');
      ctx.fillRect(4, 4, Math.max(0, 184 * frac), 24);
      tex.needsUpdate = true;
    };
    draw(max, max);
    return { sprite: spr, draw: draw };
  }

  /* a speech bubble that floats over a part that has something to say */
  function makeTalkBubble(text) {
    var W = 320, H = 96;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var tex = new THREE.CanvasTexture(cv);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(4.6, 1.38, 1);
    var words = String(text || '').split(/\s+/);
    var lines = [], cur = '';
    ctx.font = '700 26px system-ui, sans-serif';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? (cur + ' ' + words[i]) : words[i];
      if (ctx.measureText(test).width > W - 28 && cur) { lines.push(cur); cur = words[i]; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    lines = lines.slice(0, 3);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 6;
    var r = 18, boxH = Math.min(H - 8, 22 + lines.length * 30);
    var y0 = (H - boxH) / 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(4, y0, W - 8, boxH, r);
    else ctx.rect(4, y0, W - 8, boxH);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0b1220';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], W / 2, y0 + 22 + j * 30);
    }
    tex.needsUpdate = true;
    spr.visible = false;
    return spr;
  }

  function patternTexture(base, kind, accent) {
    var S = 64, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = accent || '#ffffff';
    var i, j;
    if (kind === 'stripes') {
      for (i = 0; i < S; i += 16) ctx.fillRect(i, 0, 8, S);
    } else if (kind === 'checker') {
      for (j = 0; j < S; j += 16) for (i = 0; i < S; i += 16) if (((i + j) / 16) % 2 === 0) ctx.fillRect(i, j, 16, 16);
    } else if (kind === 'dots') {
      for (j = 8; j < S; j += 16) for (i = 8; i < S; i += 16) {
        ctx.beginPath(); ctx.arc(i, j, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'bricks') {
      /* a brick wall: two rows offset, with mortar lines */
      for (j = 0; j < S; j += 16) {
        var off = (Math.floor(j / 16) % 2) ? 8 : 0;
        for (i = -8; i < S; i += 16) ctx.fillRect(i + off, j + 1, 14, 14);
      }
    } else if (kind === 'wood') {
      /* planks with grain lines */
      for (j = 0; j < S; j += 16) {
        ctx.fillRect(0, j + 1, S, 14);
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.moveTo(0, j + 8); ctx.lineTo(S, j + 8); ctx.stroke();
      }
    } else if (kind === 'grass') {
      for (i = 0; i < 90; i++) {
        var gx = Math.random() * S, gy = Math.random() * S;
        ctx.fillRect(gx, gy, 2, 5);
      }
    } else if (kind === 'tiles') {
      ctx.strokeStyle = accent || '#ffffff';
      ctx.lineWidth = 2;
      for (i = 0; i <= S; i += 16) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
      }
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function studTexture(hex) {
    var S = 256, cell = 64;
    var cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, S, S);
    // studs: a soft circle + highlight, Roblox baseplate style
    for (var y = 0; y < S; y += cell) {
      for (var x = 0; x < S; x += cell) {
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.17, 0, Math.PI * 2);
        ctx.fillStyle = lighten(hex, 0.1);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + cell / 2 - 1, y + cell / 2 - 1, cell * 0.07, 0, Math.PI * 2);
        ctx.fillStyle = lighten(hex, 0.18);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,.08)';
    ctx.lineWidth = 2;
    for (var i = 0; i <= S; i += cell) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /* ---------- engine ---------- */

  function Engine(canvas) {
    this.canvas = canvas;
    this.parts = Object.create(null);
    this.solids = [];
    this.triggers = [];
    this.listeners = Object.create(null);
    this.keys = Object.create(null);
    this.touchMove = null; /* {x,z} from the on-screen joystick, screen-relative like the keys */
    this.state = {
      running: false, won: false, lost: false, score: 0, goal: 0, alarm: 0, alarmMax: 0, items: [], itemCounts: {},
      gravity: DEFAULTS.gravity, speed: DEFAULTS.speed, jumpPower: DEFAULTS.jump,
      cameraMode: DEFAULTS.camera, worldName: '', boostUntil: 0, boostFactor: 1, badges: []
    };
    this.clock = null;
    this.yaw = 0;
    this.dragging = false;
    this.dragMoved = 0;
    this.remotes = Object.create(null);
    this.clouds = [];
    this.animTime = 0;
    this.onScore = null;
    this.onSay = null;
    this.onEvent = null;
    this.onRestart = null;
    this._initThree();
    this._bindInput();
  }

  Engine.prototype = {

    _initThree: function () {
      var self = this;
      /* a phone is not a gaming PC: fewer pixels and no shadow pass, so it stays smooth */
      var coarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
      var small = (root.innerWidth || 1024) <= 820;
      this.mobile = coarse || small;
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !this.mobile, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, this.mobile ? 1.5 : 1.75));
      this.renderer.shadowMap.enabled = !this.mobile;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.SRGBColorSpace;

      this.scene = new THREE.Scene();
      this.scene.background = skyTexture(DEFAULTS.sky);
      this.scene.fog = new THREE.Fog(new THREE.Color(lighten(DEFAULTS.sky, 0.18)), 55, 130);

      this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
      this.camera.position.set(0, 8, 12);
      this.camera.lookAt(0, 1, 0);

      this.scene.add(new THREE.HemisphereLight(0xffffff, 0x5b6b86, 1.0));
      var sun = new THREE.DirectionalLight(0xfff4e0, 1.05);
      sun.position.set(18, 30, 14);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      var d = 32;
      sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
      sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
      sun.shadow.camera.far = 110;
      sun.shadow.bias = -0.0008;
      this.scene.add(sun);
      this.sun = sun;

      this.world = new THREE.Group();
      this.scene.add(this.world);

      this.player = {
        pos: new THREE.Vector3(0, 0, 0),
        vel: new THREE.Vector3(),
        radius: 0.45, height: 1.8, grounded: true,
        mesh: null, limbs: null, facing: 0
      };
      this._buildAvatar();
      this._buildClouds();

      this.resize();
      root.addEventListener('resize', function () { self.resize(); });
      if (root.ResizeObserver) {
        new root.ResizeObserver(function () { self.resize(); }).observe(this.canvas.parentElement || this.canvas);
      }
      this._renderOnce();
    },

    /* Blocky R6-style avatar: head, torso, two arms, two legs. No face, no photos. */
    _buildAvatar: function () {
      var group = new THREE.Group();
      var skin = 0xf2c14e, shirt = 0x4338ca, pants = 0x24304a;

      function box(w, h, d, color) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: color }));
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      }

      // natural Roblox proportions (total height 5.2) then scaled to the physics height
      var head = box(1.2, 1.2, 1.2, skin);
      head.position.y = 4.6;
      var torso = box(2, 2, 1, shirt);
      torso.position.y = 3;
      var armL = box(1, 2, 1, shirt);
      armL.position.set(-1.5, 3, 0);
      var armR = box(1, 2, 1, shirt);
      armR.position.set(1.5, 3, 0);
      var legL = box(1, 2, 1, pants);
      legL.position.set(-0.5, 1, 0);
      var legR = box(1, 2, 1, pants);
      legR.position.set(0.5, 1, 0);

      // pivot the limbs from their top so they swing like arms/legs
      function pivot(mesh, y) {
        var p = new THREE.Group();
        p.position.y = y;
        mesh.position.set(0, -1, 0); // pivot from the top; the group carries the offset
        p.add(mesh);
        return p;
      }
      var armLp = pivot(armL, 4), armRp = pivot(armR, 4);
      armLp.position.x = -1.5; armRp.position.x = 1.5;
      var legLp = pivot(legL, 2), legRp = pivot(legR, 2);
      legLp.position.x = -0.52; legRp.position.x = 0.52;

      group.add(head, torso, armLp, armRp, legLp, legRp);
      var s = this.player.height / 5.2;
      group.scale.set(s, s, s);
      group.visible = false;
      this.player.limbs = { armL: armLp, armR: armRp, legL: legLp, legR: legRp, torso: torso, head: head };
      this.player.mesh = group;
      this.scene.add(group);
    },

    /* paint the blocky avatar with the colours and hair he chose on his profile */
    avatarLook: function (look) {
      if (!look || !this.player || !this.player.limbs) return;
      var l = this.player.limbs;
      function paint(target, hex) {
        if (!target || !hex) return;
        var m = target.isMesh ? target : (target.children && target.children[0]);
        if (m && m.material && m.material.color) m.material.color.set(hex);
      }
      paint(l.head, look.body);
      paint(l.torso, look.shirt);
      paint(l.armL, look.shirt);
      paint(l.armR, look.shirt);
      paint(l.legL, look.pants);
      paint(l.legR, look.pants);

      if (this._avatarExtra) {
        this.player.mesh.remove(this._avatarExtra);
        this._avatarExtra = null;
      }
      var extra = new THREE.Group();
      function box(w, h, d, color, x, y, z) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: color }));
        m.position.set(x, y, z);
        m.castShadow = true;
        extra.add(m);
        return m;
      }
      /* head sits at y 4.6, 1.2 tall */
      if (look.hair === 'short') box(1.26, 0.2, 1.26, look.hairColor || '#1b1f27', 0, 5.28, 0);
      else if (look.hair === 'spiky') {
        box(1.26, 0.16, 1.26, look.hairColor || '#1b1f27', 0, 5.24, 0);
        box(0.22, 0.3, 0.22, look.hairColor || '#1b1f27', -0.34, 5.42, -0.2);
        box(0.22, 0.34, 0.22, look.hairColor || '#1b1f27', 0, 5.44, 0.1);
        box(0.22, 0.3, 0.22, look.hairColor || '#1b1f27', 0.34, 5.42, -0.1);
      } else if (look.hair === 'long') {
        box(1.26, 0.2, 1.26, look.hairColor || '#1b1f27', 0, 5.28, 0);
        box(1.26, 1.1, 0.22, look.hairColor || '#1b1f27', 0, 4.62, -0.62);
        box(0.22, 0.9, 1.2, look.hairColor || '#1b1f27', -0.62, 4.66, 0);
        box(0.22, 0.9, 1.2, look.hairColor || '#1b1f27', 0.62, 4.66, 0);
      }
      if (look.hat === 'cap') {
        box(1.3, 0.2, 1.3, '#e2504a', 0, 5.32, 0);
        box(1.2, 0.12, 0.5, '#c23f39', 0, 5.24, 0.78);
      } else if (look.hat === 'beanie') {
        box(1.28, 0.34, 1.28, '#2f6df6', 0, 5.36, 0);
      } else if (look.hat === 'crown') {
        box(1.2, 0.18, 1.2, '#f2c14e', 0, 5.32, 0);
        box(0.2, 0.34, 0.2, '#f2c14e', -0.4, 5.52, 0);
        box(0.2, 0.42, 0.2, '#f2c14e', 0, 5.56, 0);
        box(0.2, 0.34, 0.2, '#f2c14e', 0.4, 5.52, 0);
      }
      if (look.acc === 'glasses') box(1.05, 0.16, 0.08, '#1b1f27', 0, 4.78, 0.62);
      else if (look.acc === 'scarf') box(1.4, 0.22, 1.15, '#2fa84f', 0, 4.06, 0);
      else if (look.acc === 'bag') box(0.9, 1.2, 0.36, '#8b5a2b', 0, 3.0, -0.72);

      this.player.mesh.add(extra);
      this._avatarExtra = extra;
      this._renderOnce();
    },

    _buildClouds: function () {
      var mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
      for (var i = 0; i < 7; i++) {
        var g = new THREE.Group();
        var n = 2 + (i % 3);
        for (var j = 0; j < n; j++) {
          var b = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 4, 1.6 + Math.random(), 3 + Math.random() * 3), mat);
          b.position.set(j * 3.4 - n * 1.4, Math.random() * 0.8, Math.random() * 1.5);
          g.add(b);
        }
        var ang = (i / 7) * Math.PI * 2;
        g.position.set(Math.cos(ang) * (26 + Math.random() * 18), 19 + Math.random() * 9, Math.sin(ang) * (26 + Math.random() * 18));
        this.scene.add(g);
        this.clouds.push({ g: g, speed: 0.35 + Math.random() * 0.5 });
      }
    },

    resize: function () {
      var el = this.canvas.parentElement || this.canvas;
      var w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this._renderOnce();
    },

    /* ---------- input ---------- */

    /* Physical key first, so an Arabic (or any non-Latin) keyboard layout still moves the
       same keys: e.key would be 'ش' for the A key, e.code stays 'KeyA'. */
    _keyName: function (e) {
      var k = (e.key || '').toLowerCase();
      if (k === ' ' || k === 'spacebar' || k === 'space') return ' ';
      if (k.indexOf('arrow') === 0) return k;
      var code = e.code || '';
      if (/^Key[A-Z]$/.test(code)) {
        var ascii = k.length === 1 && k.charCodeAt(0) < 128;
        if (!ascii) return code.slice(3).toLowerCase();
      }
      return k;
    },

    _bindInput: function () {
      var self = this;
      root.addEventListener('keydown', function (e) {
        var k = self._keyName(e);
        if (!self.state.running) return;
        if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) e.preventDefault();
        self.keys[k] = true;
        if (k === ' ') self._tryJump();
        if (k === 'f') self.fireWeapon();
      });
      root.addEventListener('keyup', function (e) { self.keys[self._keyName(e)] = false; });

      var dragId = null, lastX = 0, downX = 0, downY = 0, downAt = 0, movedPx = 0;
      this.canvas.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        /* stop the browser turning this touch into a second, duplicate mouse click */
        if (e.cancelable) e.preventDefault();
        dragId = e.pointerId; lastX = e.clientX;
        downX = e.clientX; downY = e.clientY; downAt = Date.now(); movedPx = 0;
      });
      this.canvas.addEventListener('pointermove', function (e) {
        if (dragId !== e.pointerId) return;
        self.yaw -= (e.clientX - lastX) * 0.006;
        lastX = e.clientX;
        movedPx += Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY);
        downX = e.clientX; downY = e.clientY;
      });
      root.addEventListener('pointerup', function (e) {
        if (dragId !== e.pointerId) return;
        dragId = null;
        /* a short tap is a click: this is how a phone presses a button or a lever */
        if (movedPx < 10 && Date.now() - downAt < 500 && self.state.running) {
          self._touchTapAt = Date.now();
          var tapHit = self._pickAt(e.clientX, e.clientY);
          if (tapHit) {
            var tapRec = self.parts[tapHit];
            if (tapRec && tapRec.button) self.pressPart(tapHit);
            self.emit('click:' + tapHit, { name: tapHit });
          }
          self.emit('click', {});
        }
      });
      root.addEventListener('pointercancel', function () { dragId = null; });

      this.canvas.addEventListener('mousedown', function (e) {
        if (e.button === 0) { self.dragging = true; self.dragMoved = 0; }
      });
      root.addEventListener('mouseup', function (e) {
        if (!self.dragging) return;
        self.dragging = false;
        if (self._touchTapAt && Date.now() - self._touchTapAt < 500) return;   /* the tap already fired */
        if (self.dragMoved < 6 && self.state.running) {
          /* a click that landed on a shape also fires click:<name> */
          var hit = self._pickAt(e.clientX, e.clientY);
          if (hit) {
            var hitRec = self.parts[hit];
            if (hitRec && hitRec.button) self.pressPart(hit);
            self.emit('click:' + hit, { name: hit });
          }
          self.emit('click', {});
        }
      });
      root.addEventListener('mousemove', function (e) {
        if (!self.dragging) return;
        self.yaw -= e.movementX * 0.005;
        self.dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
        /* dragging over a shape rubs it: drag:<name>, at most every 70ms */
        if (!self.state.running) return;
        var now = Date.now();
        if (self._lastDragAt && now - self._lastDragAt < 70) return;
        var name = self._pickAt(e.clientX, e.clientY);
        if (!name) return;
        self._lastDragAt = now;
        self.rubPart(name);
        self.emit('drag:' + name, { name: name });
      });
    },

    /* which shape is under the pointer, if any */
    _pickAt: function (clientX, clientY) {
      if (!root.THREE) return null;
      if (!this._ray) { this._ray = new THREE.Raycaster(); this._pointer = new THREE.Vector2(); }
      var rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      this._pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this._pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this._ray.setFromCamera(this._pointer, this.camera);
      var hits = this._ray.intersectObjects(this.world.children, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        while (o) {
          if (o.userData && o.userData.partName) {
            var rec = this.parts[o.userData.partName];
            if (rec && rec.group.visible) return rec.name;
            break;
          }
          o = o.parent;
        }
      }
      return null;
    },

    /* dirt on a shape: N rubs to clean it. A dirty shape is tinted and says so. */
    setDirt: function (name, n) {
      var r = this.parts[name]; if (!r) return;
      r.dirt = Math.max(0, Math.round(Number(n) || 0));
      this._applyDirt(r);
    },
    _applyDirt: function (r) {
      if (!r.mat) return;
      if (!r.baseColor) r.baseColor = r.mat.color.getHex();
      if (r.dirt > 0) r.mat.color.setHex(0x8a7f6a);
      else r.mat.color.setHex(r.baseColor);
    },
    rubPart: function (name) {
      var r = this.parts[name]; if (!r) return;
      if (!r.dirt) return;
      r.dirt -= 1;
      this._applyDirt(r);
      if (r.dirt <= 0) { r.dirt = 0; this.emit('clean:' + name, { name: name }); }
    },

    setSpares: function (n) {
      this.state.spares = Math.max(0, Math.round(Number(n) || 0));
      if (this.onSpares) this.onSpares(this.state.spares);
    },

    setMaxJumps: function (n) { this.state.maxJumps = Math.max(1, Math.round(Number(n) || 1)); },
    setPaused: function (on) { this.state.paused = !!on; if (this.onPaused) this.onPaused(!!on); },

    _tryJump: function () {
      if (this.state.won || this.state.lost || this.state.paused) return;
      if (this.state.sitting) {
        /* jumping off a seat stands the player up */
        this.state.sitting = null;
        this.player.vel.y = this.state.jumpPower * 0.8;
        this.player.grounded = false;
        this.emit('jump', {});
        return;
      }
      var maxJ = this.state.maxJumps || 1;
      var used = this.state.jumpsUsed || 0;
      if (!this.player.grounded && used >= maxJ - 1) return;
      this.player.vel.y = this.state.jumpPower;
      this.player.grounded = false;
      this.state.jumpsUsed = used + 1;
      this.emit('jump', {});
    },

    /* on-screen controls (phones): x = right, z = forward(-)/back(+), both -1..1 */
    setTouchMove: function (x, z) {
      x = x || 0; z = z || 0;
      if (!x && !z) { this.touchMove = null; return; }
      this.touchMove = { x: x, z: z };
    },
    clearTouchMove: function () { this.touchMove = null; },
    touchJump: function () { this._tryJump(); },
    rotateBy: function (rad) { this.yaw += rad; },

    /* ---------- world API ---------- */

    setWorldName: function (n) { this.state.worldName = n; },
    setSky: function (c) {
      this.scene.background = skyTexture(c);
      if (this.scene.fog) this.scene.fog.color = new THREE.Color(lighten(c, 0.18));
      /* a dark sky darkens the sun too, so night actually looks like night */
      var col = new THREE.Color(c);
      var lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
      if (this.sun) this.sun.intensity = lum < 0.35 ? 0.35 : 1.05;
      this.state.skyDark = lum < 0.35;
    },
    /* rain or snow around the player, or clear to stop it */
    setWeather: function (kind) {
      var k = String(kind || 'clear').toLowerCase();
      this.state.weather = k;
      if (this.weatherPoints) {
        this.scene.remove(this.weatherPoints);
        if (this.weatherPoints.geometry) this.weatherPoints.geometry.dispose();
        if (this.weatherPoints.material) this.weatherPoints.material.dispose();
        this.weatherPoints = null;
      }
      if (k !== 'rain' && k !== 'snow') return;
      var n = 380, pos = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 30;
        pos[i * 3 + 1] = Math.random() * 16;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var mat = new THREE.PointsMaterial({
        color: k === 'snow' ? 0xffffff : 0xa8d4ff,
        size: k === 'snow' ? 0.5 : 0.34,
        transparent: true, opacity: 0.85, depthWrite: false
      });
      var pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      this.weatherPoints = pts;
      this.weatherKind = k;
      this.scene.add(pts);
    },
    _updateWeather: function (dt) {
      var w = this.weatherPoints;
      if (!w) return;
      var arr = w.geometry.attributes.position.array;
      var fall = this.weatherKind === 'snow' ? 3.2 : 19;
      var sway = this.weatherKind === 'snow' ? 1.1 : 0.25;
      for (var i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= fall * dt;
        arr[i] += Math.sin(this.animTime * 1.7 + i) * sway * dt;
        if (arr[i + 1] < 0) { arr[i + 1] = 14 + Math.random() * 3; }
      }
      w.geometry.attributes.position.needsUpdate = true;
      var p = this.player.pos;
      w.position.set(p.x, 0, p.z);
    },
    setGround: function (size, color) {
      if (this.groundMesh) { this.world.remove(this.groundMesh); this.groundMesh = null; }
      var tex = studTexture(color);
      tex.repeat.set(Math.max(3, Math.round(size / 4)), Math.max(3, Math.round(size / 4)));
      var mat = new THREE.MeshLambertMaterial({ map: tex });
      var m = new THREE.Mesh(new THREE.BoxGeometry(size, 1, size), mat);
      m.position.y = -0.5;
      m.receiveShadow = true;
      this.world.add(m);
      this.groundMesh = m;
    },
    setGravity: function (g) { this.state.gravity = g; },
    setSpeed: function (s) { this.state.speed = s; },
    setJump: function (j) { this.state.jumpPower = j; },
    setGoal: function (n) { this.state.goal = n; this._pushScore(); },
    /* a GUI button being held down (used by `lift "زر"`) */
    setHeld: function (name, on) {
      if (!this.state.held) this.state.held = {};
      this.state.held[name] = !!on;
    },
    setPlayerStart: function (p) { this.state.startPos = p; this.state.spawnPart = null; },
    /* spawn at a part, and keep following it if it moves */
    setSpawnPart: function (name) {
      var r = this.parts[name];
      if (!r) return false;
      this.state.spawnPart = name;
      this.state.checkpoint = [r.pos.x, r.pos.y + r.size[1] * 0.5 + 1.2, r.pos.z];
      this.state.startPos = this.state.checkpoint;
      return true;
    },
    setCameraMode: function (m, pos, look) {
      this.state.cameraMode = m;
      this.state.cameraPos = pos || null;
      this.state.cameraLook = look || null;
    },

    _partSize: function (type, size) {
      if (size) return size;
      switch (type) {
        case 'box': return [1, 1, 1];
        case 'wall': return [6, 4, 0.6];
        case 'platform': return [6, 0.5, 6];
        case 'person': return [0.9, 1.85, 0.6];
        case 'coin': return [0.9, 0.9, 0.9];
        case 'ball': return [1, 1, 1];
        case 'tree': return [1.6, 3.2, 1.6];
        case 'ramp': return [6, 3, 4];
        case 'cylinder': return [1.4, 2, 1.4];
        default: return [1, 1, 1];
      }
    },

    addPart: function (p) {
      if (this.parts[p.name]) throw new Error('فيه جزء بنفس الاسم "' + p.name + '"');
      var size = this._partSize(p.partType, p.size);
      var color = p.color || (p.partType === 'coin' ? '#f2c14e' : p.partType === 'tree' ? '#2f7d43' : '#8f9bb3');
      var group = new THREE.Group();
      var mat;
      if (p.metal) {
        mat = new THREE.MeshPhongMaterial({ color: color, shininess: 90, specular: 0x9aa3ad });
      } else {
        mat = new THREE.MeshLambertMaterial({ color: color });
      }
      if (p.pattern) {
        mat.map = patternTexture(color, p.pattern, p.patternColor || '#ffffff');
        mat.color = new THREE.Color('#ffffff');
        mat.needsUpdate = true;
      }
      if (p.neon) {
        mat.emissive = new THREE.Color(color);
        if ('emissiveIntensity' in mat) mat.emissiveIntensity = 1;
      } else if (p.glow || p.partType === 'coin') {
        mat.emissive = new THREE.Color(color).multiplyScalar(0.22);
      }
      if (p.opacity !== undefined && p.opacity !== null) {
        mat.transparent = true;
        mat.opacity = Math.max(0.06, Math.min(1, Number(p.opacity) || 0));
      }
      var mesh;

      if (p.partType === 'coin') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, 0.16, 22), mat);
        mesh.rotation.x = Math.PI / 2;
      } else if (p.partType === 'ball') {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(size[0] / 2, 20, 14), mat);
      } else if (p.partType === 'person') {
        /* a blocky person; look = {shirt, trousers, skin, hair, hat, height, accessory} */
        var look = p.look || {};
        var h = Number(look.height) || 1;
        var shirtMat = new THREE.MeshLambertMaterial({ color: look.shirt || color });
        var trouserMat = new THREE.MeshLambertMaterial({ color: look.trousers || 0x2b3242 });
        var skinMat = new THREE.MeshLambertMaterial({ color: look.skin || 0xe8c39e });
        var torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), shirtMat);
        torso.position.y = 0.92 * h; torso.castShadow = true; group.add(torso);
        var head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
        head.position.y = 1.52 * h; head.castShadow = true; group.add(head);
        if (look.hat === 'cap') {
          var cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.5),
            new THREE.MeshLambertMaterial({ color: look.hair || 0x25304a }));
          cap.position.set(0, 1.76 * h, -0.04); cap.castShadow = true; group.add(cap);
        } else if (look.hat !== 'none') {
          var hair = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.44),
            new THREE.MeshLambertMaterial({ color: look.hair || 0x2a2118 }));
          hair.position.y = 1.74 * h; hair.castShadow = true; group.add(hair);
        }
        var armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), shirtMat);
        armL.position.set(-0.39, 0.94 * h, 0); armL.castShadow = true; group.add(armL);
        var armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), shirtMat);
        armR.position.set(0.39, 0.94 * h, 0); armR.castShadow = true; group.add(armR);
        var legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6 * h, 0.22), trouserMat);
        legL.position.set(-0.16, 0.3 * h, 0); legL.castShadow = true; group.add(legL);
        var legR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6 * h, 0.22), trouserMat);
        legR.position.set(0.16, 0.3 * h, 0); legR.castShadow = true; group.add(legR);
        if (look.accessory === 'backpack') {
          var bp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.22),
            new THREE.MeshLambertMaterial({ color: look.accessoryColor || 0x8b5a2b }));
          bp.position.set(0, 1.0 * h, 0.26); bp.castShadow = true; group.add(bp);
        } else if (look.accessory === 'bag') {
          var bag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.18),
            new THREE.MeshLambertMaterial({ color: look.accessoryColor || 0x6b4b2a }));
          bag.position.set(0.42, 0.7 * h, 0); bag.castShadow = true; group.add(bag);
        } else if (look.accessory === 'headphones') {
          var band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.12),
            new THREE.MeshLambertMaterial({ color: look.accessoryColor || 0x1d2430 }));
          band.position.y = 1.78 * h; band.castShadow = true; group.add(band);
          var earL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.16),
            new THREE.MeshLambertMaterial({ color: look.accessoryColor || 0x1d2430 }));
          earL.position.set(-0.26, 1.56 * h, 0); group.add(earL);
          var earR = earL.clone(); earR.position.x = 0.26; group.add(earR);
        }
        mesh = null;
      } else if (p.partType === 'ramp') {
        /* a wedge: a triangle extruded across its depth, so you can walk up it */
        var shape = new THREE.Shape();
        shape.moveTo(-size[0] / 2, -size[1] / 2);
        shape.lineTo(size[0] / 2, -size[1] / 2);
        shape.lineTo(size[0] / 2, size[1] / 2);
        shape.lineTo(-size[0] / 2, -size[1] / 2);
        var wedge = new THREE.ExtrudeGeometry(shape, { depth: size[2], bevelEnabled: false });
        wedge.translate(0, 0, -size[2] / 2);
        mesh = new THREE.Mesh(wedge, mat);
      } else if (p.partType === 'cylinder') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], 20), mat);
      } else if (p.partType === 'cone') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(size[0] / 2, size[1], 20), mat);
      } else if (p.partType === 'pillar') {
        var shaft = new THREE.Mesh(new THREE.CylinderGeometry(size[0] * 0.32, size[0] * 0.32, size[1], 16), mat);
        shaft.castShadow = true; group.add(shaft);
        var capTop = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1] * 0.1, size[2]), mat);
        capTop.position.y = size[1] * 0.45; capTop.castShadow = true; group.add(capTop);
        var capBase = capTop.clone(); capBase.position.y = -size[1] * 0.45; group.add(capBase);
        mesh = null;
      } else if (p.partType === 'ring') {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(size[0] / 2, Math.max(0.06, size[1] * 0.18), 12, 26), mat);
        mesh.rotation.x = Math.PI / 2;
      } else if (p.partType === 'stairs') {
        var steps = Math.max(2, Math.min(8, Math.round(size[1] / 0.5)));
        var stepH = size[1] / steps, stepD = size[2] / steps;
        for (var si = 0; si < steps; si++) {
          var stepMesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], stepH, stepD), mat);
          stepMesh.position.set(0, -size[1] / 2 + stepH / 2 + si * stepH, -size[2] / 2 + stepD / 2 + si * stepD);
          stepMesh.castShadow = true; stepMesh.receiveShadow = true;
          group.add(stepMesh);
        }
        mesh = null;
      } else if (p.partType === 'tree') {
        var trunk = new THREE.Mesh(new THREE.BoxGeometry(0.35, size[1] * 0.55, 0.35),
          new THREE.MeshLambertMaterial({ color: 0x6b4b2a }));
        trunk.position.y = size[1] * 0.27; trunk.castShadow = true;
        group.add(trunk);
        var leaves = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1] * 0.5, size[2]), mat);
        leaves.position.y = size[1] * 0.75; leaves.castShadow = true;
        group.add(leaves);
        mesh = null;
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
      }
      if (mesh) { mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); }

      /* a part can carry its own label, a light, or both */
      if (p.label) {
        var lab = this._textSprite(String(p.label), '#ffffff');
        lab.position.y = size[1] / 2 + 0.75;
        group.add(lab);
      }
      if (p.light) {
        var pl = new THREE.PointLight(new THREE.Color(color).getHex(), 1.5, 16, 2);
        pl.position.y = size[1] / 2 + 0.4;
        group.add(pl);
      }
      if (p.rotate) group.rotation.y = Number(p.rotate) * Math.PI / 180;

      group.position.set(p.pos[0], p.pos[1], p.pos[2]);
      group.userData.partName = p.name;
      this.world.add(group);

      var solidType = (p.partType === 'box' || p.partType === 'wall' || p.partType === 'platform' ||
                       p.partType === 'tree' || p.partType === 'ramp' || p.partType === 'cylinder' ||
                       p.partType === 'cone' || p.partType === 'pillar' || p.partType === 'stairs');
      var rec = {
        name: p.name, type: p.partType, group: group, mesh: mesh, mat: mat,
        pos: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
        size: size, spin: p.spin || (p.partType === 'coin' ? 1.8 : 0), bounce: !!p.bounce,
        baseY: p.pos[1], inside: false, rotY: (p.rotate !== undefined ? p.rotate * Math.PI / 180 : undefined),
        solid: solidType && !p.nocollide && !p.zone,
        spec: p,
        damage: p.damage !== undefined ? Number(p.damage) : (p.kill ? 1000 : 0),
        heal: p.heal !== undefined ? Number(p.heal) : 0,
        pad: p.pad !== undefined ? Number(p.pad) : 0,
        belt: p.belt !== undefined ? Number(p.belt) : 0,
        value: p.value !== undefined ? Number(p.value) : null,
        respawn: p.respawn !== undefined ? Number(p.respawn) : 0,
        speedSet: p.speed !== undefined ? Number(p.speed) : 0,
        gravitySet: p.gravity !== undefined ? Number(p.gravity) : 0,
        kill: !!p.kill,
        seat: !!p.seat,
        portal: p.portal || '',
        button: !!p.button,
        sound: p.sound || '',
        hp: p.hp !== undefined ? Number(p.hp) : undefined,
        spawner: p.spawner !== undefined ? Number(p.spawner) : 0,
        spawnMax: p.spawnMax !== undefined ? Number(p.spawnMax) : 6,
        follow: p.follow ? Number(p.follow) : 0,
        knock: p.knock !== undefined ? Number(p.knock) : 7,
        blast: p.blast !== undefined ? Number(p.blast) : 0,
        sight: p.sight !== undefined ? Number(p.sight) : 0,
        hide: !!p.hide,
        beam: !!p.beam,
        beamMesh: null,
        investigate: null,
        investigateT: 0,
        homePos: p.pos ? new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]) : null,
        weld: !!p.weld,
        checkpoint: !!p.checkpoint,
        countName: p.countName || '',
        armor: p.armor !== undefined ? Number(p.armor) : 0,
        regen: p.regen !== undefined ? Number(p.regen) : 0,
        keyFor: p.keyFor || '',
        dodge: p.dodge !== undefined ? Number(p.dodge) : 0,
        waves: p.waves !== undefined ? Number(p.waves) : 0,
        ammoGive: p.ammoGive !== undefined ? Number(p.ammoGive) : 0,
        attack: p.attack !== undefined ? Number(p.attack) : 0,
        summonName: p.summonName || '',
        summonEvery: p.summonEvery !== undefined ? Number(p.summonEvery) : 0,
        locked: !!p.locked,
        lap: !!p.lap,
        lift: p.lift || '',
        shield: p.shield !== undefined ? Number(p.shield) : 0,
        stopAt: p.stopAt !== undefined ? Number(p.stopAt) : 0,
        shoot: p.shoot !== undefined ? Number(p.shoot) : 0,
        shootSpeed: p.shootSpeed !== undefined ? Number(p.shootSpeed) : 14,
        liftSpeed: p.liftSpeed !== undefined ? Number(p.liftSpeed) : 4,
        path: (p.path && p.path.length > 1) ? p.path : null,
        pace: p.pace !== undefined ? Number(p.pace) : 4,
        walkSpeed: p.walkSpeed !== undefined ? Number(p.walkSpeed) : 7,
        pathI: 1,
        faller: !!p.faller
      };
      if (rec.beam) {
        /* a guard with a torch: the cone on the floor is exactly what he can see */
        var half = Math.PI / 5;                       /* 36 degrees each side */
        var fanGeo = new THREE.CircleGeometry(1, 22, Math.PI / 2 - half, half * 2);
        fanGeo.rotateX(Math.PI / 2);                  /* lay the fan flat, pointing along +z */
        var cone = new THREE.Mesh(
          fanGeo,
          new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
        );
        cone.renderOrder = 2;
        rec.beamMesh = cone;
        group.add(cone);
      }
      if (p.talk) {
        var bubble = makeTalkBubble(p.talk);
        bubble.position.set(0, size[1] * 0.5 + 1.1, 0);
        rec.talkBubble = bubble;
        rec.talkText = String(p.talk);
        rec.talkShown = false;
        group.add(bubble);
      }
      if (rec.hp !== undefined) {
        var bar = makeHpBar(rec.hp);
        rec.health = rec.hp;
        rec.hpBar = bar;
        bar.sprite.position.set(0, size[1] * 0.5 + 0.75, 0);
        group.add(bar.sprite);
      }
      this.parts[p.name] = rec;
      if (rec.solid) this.solids.push(rec); else this.triggers.push(rec);
      /* a key is picked up by walking into it, even when it is a solid shape */
      if (rec.keyFor) {
        this.solids = this.solids.filter(function (x) { return x !== rec; });
        if (this.triggers.indexOf(rec) < 0) this.triggers.push(rec);
        rec.solid = false;
      }

      return rec;
    },

    /* a part with `spawner N` drops a copy of itself every N seconds (Roblox-ish spawner) */
    _spawnClone: function (rec, stand, slot, total) {
      if (!rec || !rec.spec) return null;
      var live = (rec.cloneNames || []).filter(function (n) { return !!this.parts[n]; }, this);
      rec.cloneNames = live;
      var cap = Math.max(1, rec.spawnMax || 6);
      while (rec.cloneNames.length >= cap) {
        var oldest = rec.cloneNames.shift();
        this.removePart(oldest, false);
      }
      this._cloneSeq = (this._cloneSeq || 0) + 1;
      var name = rec.name + '~' + this._cloneSeq;
      var spec = {};
      for (var k in rec.spec) if (Object.prototype.hasOwnProperty.call(rec.spec, k)) spec[k] = rec.spec[k];
      spec.name = name;
      spec.spawner = undefined;
      spec.spawnMax = undefined;
      spec.waves = undefined;      /* a clone must never run its own wave generator */
      spec.keyFor = '';
      spec.faller = true;
      spec.opacity = 1;
      spec.talk = null;
      spec.respawn = undefined;
      /* spread them out so a crowd's floating health bars stay readable */
      var spread = Math.max(2.6, (rec.size[0] || 1) * 2);
      var ox, oz;
      if (stand && total > 1) {
        /* a wave fans out evenly, with every other one a step deeper */
        ox = (slot - (total - 1) / 2) * spread;
        oz = (slot % 2 ? 1.5 : -1.3);
      } else {
        ox = (Math.random() - 0.5) * spread * 2;
        oz = (Math.random() - 0.5) * spread * 1.6;
      }
      spec.pos = [rec.pos.x + ox, rec.pos.y + (stand ? 0 : Math.random() * 0.6), rec.pos.z + oz];
      try {
        this.addPart(spec);
      } catch (e) {
        return null;
      }
      var made = this.parts[name];
      if (made) {
        made.faller = !stand;                 /* a wave enemy stands on the ground, it does not drop */
        made.fallVy = 0;
        made.spawnedBy = rec.name;
        if (stand) { made.pos.y = rec.pos.y; made.group.position.copy(made.pos); }
      }
      rec.cloneNames.push(name);
      return name;
    },

    /* a part with `shoot N` throws a copy of itself at the player every N seconds */
    _shootAt: function (rec) {
      if (!rec || !rec.spec) return;
      var nm = this._spawnClone(rec);
      if (!nm) return;
      var m = this.parts[nm];
      if (!m) return;
      m.faller = false;
      /* a shot is a small copy, not a second boss: no health bar, no boss size */
      if (m.group) m.group.scale.setScalar(0.38);
      m.hp = undefined; m.health = undefined;
      if (m.hpBar && m.hpBar.sprite && m.group) { m.group.remove(m.hpBar.sprite); m.hpBar = null; }
      var px = this.player.pos.x - m.pos.x, py = (this.player.pos.y + 0.9) - m.pos.y, pz = this.player.pos.z - m.pos.z;
      var len = Math.sqrt(px * px + py * py + pz * pz) || 1;
      var sp = rec.shootSpeed || 14;
      m.shotVel = { x: (px / len) * sp, y: (py / len) * sp, z: (pz / len) * sp };
      m.shotLife = 0;
      if (this.onSound) this.onSound('whoosh');
    },

    removePart: function (name, keepForRespawn) {
      var r = this.parts[name];
      if (!r) return;
      this.world.remove(r.group);
      if (r.mesh && r.mesh.geometry) r.mesh.geometry.dispose();
      if (r.spec) { this._removed = this._removed || {}; this._removed[name] = r.spec; }
      delete this.parts[name];
      this.solids = this.solids.filter(function (x) { return x !== r; });
      this.triggers = this.triggers.filter(function (x) { return x !== r; });
      /* a coin with `respawn 4` comes back on its own after 4 seconds */
      if (keepForRespawn !== false && r.respawn > 0 && r.spec) {
        var self = this;
        setTimeout(function () {
          if (!self.parts[r.name] && self.state.running) { try { self.addPart(r.spec); } catch (e) { /* gone */ } }
        }, Math.max(200, r.respawn * 1000));
      }
    },

    /* a locked door opens for good: no more collision, and it fades out of the way */
    unlockPart: function (name) {
      var d = this.parts[name];
      if (!d || !d.locked) return false;
      d.locked = false;
      this.solids = this.solids.filter(function (x) { return x !== d; });
      if (d.group) {
        d.group.traverse(function (o) {
          if (o.material) {
            o.material.transparent = true;
            o.material.opacity = 0.12;
          }
        });
        d.group.position.y -= (d.size[1] || 2) * 0.45;
      }
      if (this.onSound) this.onSound('door');
      this.emit('unlock', { name: name });
      return true;
    },
    /* put a removed part back exactly where it was */
    restore: function (name) {
      if (this.parts[name]) return this.parts[name];
      var spec = this._removed && this._removed[name];
      if (spec) return this.addPart(spec);
      return null;
    },

    /* a whole group of parts shows or hides together, like a Roblox model */
    setVisibleGroup: function (group, v) {
      var self = this, n = 0;
      Object.keys(this.parts).forEach(function (k) {
        var r = self.parts[k];
        if (r && r.spec && r.spec.group === group) { r.group.visible = !!v; n++; }
      });
      if (n) this._reindex();
      return n;
    },

    setVisible: function (name, v) {
      var r = this.parts[name]; if (!r) return;
      r.group.visible = v;
      this._reindex();
    },

    /* hide or show the player's own blocky avatar, so a game can look straight
       at a workbench without a head in the way */
    setPlayerVisible: function (v) {
      this.state.playerVisible = !!v;
      if (this.player.mesh) this.player.mesh.visible = !!v;
      return this;
    },

    setPartColor: function (name, c) {
      var r = this.parts[name]; if (!r) return;
      r.mat.color = new THREE.Color(c);
      /* a glowing part gets its light from emissive, so recolour that too or the old
         glow keeps tinting it (a red boss would still look indigo) */
      var sp = r.spec || {};
      if (r.mat.emissive && (sp.neon || sp.glow || sp.partType === 'coin')) {
        r.mat.emissive = new THREE.Color(c).multiplyScalar(sp.neon ? 1 : 0.22);
        if ('emissiveIntensity' in r.mat && sp.neon) r.mat.emissiveIntensity = 1;
      }
    },

    /* a combo: hits in quick succession build a streak that games can score with */
    setComboWindow: function (secs) {
      this.state.comboWindow = Math.max(0, Number(secs) || 0);
      this.state.combo = 0;
      this.state.comboUntil = 0;
      this.emit('combochange', { combo: 0 });
    },
    bumpCombo: function () {
      var win = Number(this.state.comboWindow) || 0;
      if (!win) return;
      var now = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
      this.state.combo = (this.state.comboUntil && now < this.state.comboUntil) ? (this.state.combo || 0) + 1 : 1;
      this.state.comboUntil = now + win * 1000;
      if (this.state.combo > (this.state.comboBest || 0)) this.state.comboBest = this.state.combo;
      this.emit('combochange', { combo: this.state.combo });
    },

    /* an explosion: everything close by takes damage, and the player is thrown back */
    explode: function (name) {
      var r = this.parts[name];
      if (!r || r.exploding) return false;
      r.exploding = true;
      var pos = r.pos.clone();
      var rad = Math.max(1, Number(r.blast) || 5);
      var dmg = Number(r.damage) || 3;
      this.removePart(name, false);
      this._blastAt(pos, rad, dmg, name);
      return true;
    },
    _blastAt: function (pos, rad, dmg, fromName) {
      var self = this;
      var names = Object.keys(this.parts);
      for (var bi2 = 0; bi2 < names.length; bi2++) {
        var k = names[bi2], o = self.parts[k];
        if (!o || !o.group) continue;
        var dx = o.pos.x - pos.x, dy = o.pos.y - pos.y, dz = o.pos.z - pos.z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > rad) continue;
        if (!(o.hp !== undefined || o.armor > 0)) continue;
        var chain = o.blast > 0;
        self.hitPart(k, dmg, true);
        /* a barrel next to a barrel sets the next one off too */
        if (chain && self.parts[k] && !self.parts[k].exploding) self.explode(k);
      }
      var px = this.player.pos.x - pos.x, pz = this.player.pos.z - pos.z;
      if (Math.sqrt(px * px + pz * pz) < rad) {
        this.damage(Math.max(4, Math.round(dmg * 2)), { x: pos.x, z: pos.z, power: 13 });
      }
      var ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 8, 32),
                                new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(pos);
      this.world.add(ring);
      var flash = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10),
                                 new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.8 }));
      flash.position.copy(pos);
      this.world.add(flash);
      this.blasts = this.blasts || [];
      this.blasts.push({ mesh: ring, t: 0, dur: 0.9, rad: rad, flash: flash });
      if (this.shake) this.shake(1.2);
      if (this.onSound) this.onSound('boom');
      this.emit('explode', { name: fromName, radius: rad });
    },

    /* change one property of a part while the game is running (set "بوس" speed 12) */
    setPartProp: function (name, prop, value) {
      var r = this.parts[name]; if (!r) return false;
      var v = Number(value);
      switch (prop) {
        case 'speed': r.walkSpeed = Math.max(0.5, v || 7); break;
        case 'pace': r.pace = Math.max(0.5, v || 4); break;
        case 'follow': r.follow = Math.max(0, v || 0); break;
        case 'damage': r.damage = Math.max(0, v || 0); break;
        case 'knock': r.knock = Math.max(0, v || 0); break;
        case 'dodge': r.dodge = Math.max(0, v || 0); break;
        case 'shoot': r.shoot = Math.max(0, v || 0); r.shootAcc = 0; break;
        case 'shootspeed': r.shootSpeed = Math.max(1, v || 14); break;
        case 'attack': r.attack = Math.max(0, v || 0); break;
        case 'regen': r.regen = Math.max(0, v || 0); break;
        case 'armor': r.armor = Math.max(0, v || 0); break;
        case 'hp': {
          var maxHp = Math.max(1, v || 1);
          r.hp = maxHp;
          if (r.health === undefined || r.health > maxHp) r.health = maxHp;
          if (r.hpBar) r.hpBar.draw(Math.max(0, r.health), maxHp);
          break;
        }
        case 'color': this.setPartColor(name, value); break;
        default: return false;
      }
      this.emit('setprop', { name: name, prop: prop, value: value });
      return true;
    },

    movePartBy: function (name, d) {
      var r = this.parts[name]; if (!r) return;
      r.pos.x += d[0]; r.pos.y += d[1]; r.pos.z += d[2];
      r.baseY = r.pos.y;
      r.group.position.copy(r.pos);
    },

    _reindex: function () {
      var self = this;
      this.solids = []; this.triggers = []; this.playerHidden = false;
      Object.keys(this.parts).forEach(function (k) {
        var r = self.parts[k];
        r.solid = r.group.visible && (r.type === 'box' || r.type === 'wall' || r.type === 'platform' ||
                                      r.type === 'tree' || r.type === 'ramp' || r.type === 'cylinder');
        if (r.solid) self.solids.push(r); else self.triggers.push(r);
        /* a part the game listens for (`when player touches`) stays touchable even when solid */
        if (self._watched && self._watched[k] && self.triggers.indexOf(r) < 0) self.triggers.push(r);
      });
    },

    teleportPlayer: function (p) {
      this.player.pos.set(p[0], p[1], p[2]);
      this.player.vel.set(0, 0, 0);
    },

    boost: function (f) {
      this.state.boostFactor = f || 1.5;
      this.state.boostUntil = performance.now() + 4000;
    },

    /* ---------- v15: part behaviours ---------- */

    _textSprite: function (text, color) {
      var cv = document.createElement('canvas');
      cv.width = 256; cv.height = 64;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(10,16,28,.72)';
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(2, 6, 252, 52, 14); ctx.fill(); } else { ctx.fillRect(2, 6, 252, 52); }
      ctx.fillStyle = color || '#ffffff';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(text).slice(0, 18), 128, 34);
      var tex = new THREE.CanvasTexture(cv);
      var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      spr.scale.set(3.2, 0.8, 1);
      return spr;
    },

    /* a part that acts like a button dips when it is pressed */
    pressPart: function (name) {
      var r = this.parts[name]; if (!r || !r.group) return;
      var g = r.group, y0 = g.position.y;
      g.position.y = y0 - Math.min(0.25, r.size[1] * 0.18);
      setTimeout(function () { if (g) g.position.y = y0; }, 130);
    },

    /* a short white flash on a part: feedback for a hit, a score or a button */
    flashPart: function (name) {
      var r = this.parts[name]; if (!r || !r.mat) return;
      var mat = r.mat;
      var hadEmissive = mat.emissive ? mat.emissive.getHex() : null;
      if (mat.emissive) mat.emissive.setHex(0xffffff);
      mat.needsUpdate = true;
      setTimeout(function () {
        if (!mat) return;
        if (mat.emissive && hadEmissive !== null) {
          var sp = (r && r.spec) || {};
          if (sp.neon || sp.glow || sp.partType === 'coin') {
            /* the colour may have changed during the flash: rebuild the glow from it */
            mat.emissive = new THREE.Color(mat.color).multiplyScalar(sp.neon ? 1 : 0.22);
          } else {
            mat.emissive.setHex(hadEmissive);
          }
        }
        mat.needsUpdate = true;
      }, 160);
    },

    /* a part walks to a point and back, forever */
    patrol: function (name, to, secs) {
      var r = this.parts[name]; if (!r) return;
      r.patrol = {
        from: r.pos.clone(), to: new THREE.Vector3(to[0], to[1], to[2]),
        dur: Math.max(0.3, Number(secs) || 2), t: 0, back: false
      };
      r.baseY = r.pos.y;
    },

    /* a part runs at the player (a chaser) */
    chase: function (name, speed) {
      var r = this.parts[name]; if (!r) return;
      r.chase = Math.max(0.2, Number(speed) || 3);
    },

    /* a part circles its own spot */
    orbit: function (name, radius, speed) {
      var r = this.parts[name]; if (!r) return;
      r.orbit = { center: r.pos.clone(), radius: Number(radius) || 3, speed: Number(speed) || 1, a: 0 };
      r.baseY = r.pos.y;
    },

    /* a part floats up and down */
    bob: function (name, amount) {
      var r = this.parts[name]; if (!r) return;
      r.bobAmount = Math.abs(Number(amount) || 0.5);
      r.baseY = r.pos.y;
    },

    /* one line of text that stays on the screen for the whole game */
    /* on-screen GUI built by the game (text / panel / bar / button) */
    guiOp: function (cmd) {
      if (!cmd) return;
      if (cmd.op === 'add' && cmd.spec && cmd.onTap) cmd.spec.onTap = cmd.onTap;
      if (this.onGui) this.onGui(cmd);
    },

    guiClear: function () {
      if (this.onGui) this.onGui({ op: 'clear' });
    },

    hud: function (text) {
      this.state.hudText = String(text || '');
      if (this.onHud) this.onHud(this.state.hudText);
    },

    countdown: function (seconds) {
      this.state.countdownLeft = Math.max(0, Number(seconds) || 0);
      this.state.countdownTotal = this.state.countdownLeft;
      if (this.onCountdown) this.onCountdown(this.state.countdownLeft);
    },

    setFrozen: function (on) {
      this.state.frozen = !!on;
      if (this.onFrozen) this.onFrozen(this.state.frozen);
    },

    shake: function (amount) {
      this.state.shakeAmount = Math.min(3, Math.abs(Number(amount) || 1));
      this.state.shakeUntil = performance.now() + 450;
    },

    /* a small burst of sparks at a part */
    spark: function (name) {
      var r = this.parts[name];
      var at = r ? r.pos : new THREE.Vector3(0, 1, 0);
      var col = r && r.mat ? r.mat.color.getHex() : 0xf2c14e;
      this.sparks = this.sparks || [];
      for (var i = 0; i < 12; i++) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12),
          new THREE.MeshBasicMaterial({ color: col, transparent: true }));
        m.position.copy(at);
        this.world.add(m);
        this.sparks.push({
          mesh: m, life: 0.75,
          v: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 5 + 1.5, (Math.random() - 0.5) * 5)
        });
      }
    },

    /* distance from the player to a part, or a big number when the part is gone */
    distanceTo: function (name) {
      var r = this.parts[name];
      if (!r) return 9999;
      var p = this.player.pos;
      var dx = p.x - r.pos.x, dy = (p.y + 0.9) - r.pos.y, dz = p.z - r.pos.z;
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    },

    /* slide a part's opacity to a new value */
    fadePart: function (name, to, secs) {
      var r = this.parts[name];
      if (!r || !r.mat) return;
      r.mat.transparent = true;
      this.fades = this.fades || [];
      this.fades.push({ rec: r, from: r.mat.opacity === undefined ? 1 : r.mat.opacity,
                        to: Math.max(0, Math.min(1, Number(to))), t: 0,
                        dur: Math.max(0.05, Number(secs) || 0.5) });
    },

    /* replace the floating name above a part */
    setPartLabel: function (name, text) {
      var r = this.parts[name];
      if (!r) return;
      var old = null;
      r.group.children.forEach(function (ch) { if (ch.isSprite) old = ch; });
      if (old) { r.group.remove(old); if (old.material && old.material.map) old.material.map.dispose(); }
      if (!text) return;
      var spr = this._textSprite(String(text), '#ffffff');
      spr.position.y = r.size[1] / 2 + 0.75;
      r.group.add(spr);
    },

    teleportPart: function (name, pos) {
      var r = this.parts[name];
      if (!r) return;
      r.pos.set(pos[0], pos[1], pos[2]);
      r.baseY = pos[1];
      r.group.position.copy(r.pos);
    },

    /* ---------- events ---------- */

    on: function (name, fn) {
      (this.listeners[name] = this.listeners[name] || []).push(fn);
      if (name.indexOf('tick-near:') === 0) {
        this._nearWatch = this._nearWatch || {};
        this._nearWatch[name.slice(10)] = true;
      }
    },
    emit: function (name, payload) {
      var l = this.listeners[name] || [];
      for (var i = 0; i < l.length; i++) {
        try { l[i](payload); } catch (e) { if (this.onError) this.onError(e); }
      }
      if (this.onEvent) this.onEvent(name, payload);
    },
    say: function (text) { if (this.onSay) this.onSay(text); },

    /* a tiny inventory: names the player carries, shown in a strip under the game */
    giveItem: function (name, count, keep, quiet) {
      var n = String(name || '').trim();
      if (!n) return;
      var add = Math.max(1, Math.floor(Number(count) || 1));
      var items = this.state.items || (this.state.items = []);
      var counts = this.state.itemCounts || (this.state.itemCounts = {});
      if (keep) { this.state.kept = this.state.kept || {}; this.state.kept[n] = true; }
      counts[n] = (counts[n] || 0) + add;
      if (items.indexOf(n) < 0) items.push(n);
      this.persistItem(n);
      if (this.onItems) this.onItems(this.itemList());
      if (!quiet) {
        if (this.onSound) this.onSound('power');
        this.emit('itemget', { name: n, count: counts[n], amount: add });
      }
    },
    takeItem: function (name, count) {
      var n = String(name || '').trim();
      var items = this.state.items || [];
      var counts = this.state.itemCounts || (this.state.itemCounts = {});
      if (items.indexOf(n) < 0) return;
      var have = counts[n] || 1;
      var take = (count === 'all') ? have : Math.max(1, Math.floor(Number(count) || 1));
      take = Math.min(take, have);
      var left = have - take;
      if (left > 0) counts[n] = left; else delete counts[n];
      if (left === 0) items.splice(items.indexOf(n), 1);
      this.state.items = items;
      this.persistItem(n);
      if (this.onItems) this.onItems(this.itemList());
      this.emit('itemlost', { name: n, count: left, amount: take });
    },
    /* use "سيف" — only does anything when the bag actually holds it */
    useItem: function (name, target) {
      var n = String(name || '').trim();
      if (!n || !this.hasItem(n)) return false;
      var t = target ? String(target).trim() : null;
      if (this.onSound) this.onSound('power');
      this.emit('itemuse', { name: n, count: this.countItem(n), target: t });
      return true;
    },
    hasItem: function (name, count) {
      var n = String(name || '').trim();
      var counts = this.state.itemCounts || {};
      var have = counts[n] || ((this.state.items || []).indexOf(n) >= 0 ? 1 : 0);
      var need = Math.max(1, Math.floor(Number(count) || 1));
      return have >= need;
    },
    countItem: function (name) {
      var n = String(name || '').trim();
      var counts = this.state.itemCounts || {};
      if (counts[n] !== undefined) return counts[n];
      return ((this.state.items || []).indexOf(n) >= 0) ? 1 : 0;
    },
    /* what the strip draws: every carried name with how many of it */
    itemList: function () {
      var counts = this.state.itemCounts || {};
      return (this.state.items || []).map(function (n) { return { name: n, count: counts[n] || 1 }; });
    },

    setAlarm: function (max) {
      this.state.alarmMax = Math.max(0, Number(max) || 0);
      this.state.alarm = 0;
    },

    /* throw "حجر" at x y z — drop a stone there and pull every guard over to look */
    throwStone: function (name, pos) {
      var p = this.player;
      var tx, ty, tz;
      if (pos && pos.length >= 3) { tx = Number(pos[0]); ty = Number(pos[1]); tz = Number(pos[2]); }
      else { tx = p.pos.x + Math.sin(p.facing) * 8; ty = p.pos.y + 1; tz = p.pos.z + Math.cos(p.facing) * 8; }
      var stone = this._stone;
      if (!stone) {
        stone = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), new THREE.MeshStandardMaterial({ color: 0xe8edf2, emissive: 0x2a3140, roughness: 0.6 }));
        stone.castShadow = true;
        this.scene.add(stone);
        this._stone = stone;
      }
      stone.position.set(tx, ty - 0.55, tz);
      stone.visible = true;
      this._stoneT = 4;
      var heard = 0;
      for (var k in this.parts) {
        var g = this.parts[k];
        if (!g || !(g.sight > 0)) continue;
        if (g.chasing) continue;
        g.investigate = new THREE.Vector3(tx, ty, tz);
        g.investigateT = 4.5;
        heard++;
        this.emit('noise', { name: g.name, stone: name, x: tx, y: ty, z: tz });
      }
      if (this.onSound) this.onSound('pop');
      return heard;
    },

    /* turn a part to a fixed angle, in degrees */
    rotatePart: function (name, degrees) {
      var r = this.parts[name];
      if (!r) return;
      r.rotY = (Number(degrees) || 0) * Math.PI / 180;
      r.group.rotation.y = r.rotY;
    },

    /* ---------- rounds, roles, weapons (the murder-mystery pieces) ---------- */
    /* ask the transport for the room's player list, then take my role from it */
    autoRoles: function () {
      var self = this;
      if (!this.onRoleList) { this.setRole('لاعب'); return; }
      this.onRoleList(function (uids, myUid) {
        if (!root.LZ || !LZ.Roles) return;
        var mine = LZ.Roles.forMe(uids, myUid);
        var names = { murderer: 'القاتل', sheriff: 'الشريف', innocent: 'بريء' };
        self.state.roleKey = mine.role;
        self.state.isAuthority = mine.isAuthority;
        self.setRole(names[mine.role] || 'لاعب');
        if (self.onAuthority) self.onAuthority(mine.isAuthority);
      });
    },

    setRole: function (name) {
      this.state.role = String(name || '').slice(0, 20);
      if (this.onRole) this.onRole(this.state.role);
      if (this.onSay) this.onSay('دورك: ' + this.state.role);
    },
    startRound: function (seconds) {
      this.state.roundLeft = Math.max(1, Number(seconds) || 60);
      this.state.roundRunning = true;
      if (this.onRound) this.onRound(this.state.roundLeft);
    },
    giveWeapon: function (kind, damage, ammo) {
      this.state.weapon = String(kind || '');
      var dmg = Number(damage);
      this.state.weaponDamage = dmg > 0 ? dmg : (this.state.weapon === 'knife' ? 2 : 1);
      var mag = Number(ammo) > 0 ? Math.round(Number(ammo)) : 0;
      this.state.weaponMag = mag;          /* 0 = endless */
      this.state.weaponAmmo = mag;
      this.state.weaponReloadUntil = 0;
      this.state.weaponNext = 0;
      if (this.onWeapon) this.onWeapon(this.state.weapon);
      this._ammo({ left: mag, mag: mag, reloading: false });
    },
    /* one place that tells both the game and the on-screen button about bullets */
    _ammo: function (payload) {
      if (this.onAmmo) this.onAmmo(payload);
      this.emit('ammo', payload);
    },
    /* an empty gun waits for a reload; tapping the button again fills it */
    reloadWeapon: function () {
      var mag = this.state.weaponMag || 0;
      if (!mag || this.state.weaponAmmo >= mag) return false;
      var now = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
      this.state.weaponReloadUntil = now + 900;
      this.state.weaponAmmo = 0;
      if (this.onSound) this.onSound('click');
      this._ammo({ left: 0, mag: mag, reloading: true });
      return true;
    },
    /* the player actually fires: the nearest thing that can be hurt, a little biased
       toward whatever the camera is facing, so a phone tap always does something visible */
    fireWeapon: function () {
      if (!this.state.weapon || !this.state.running) return null;
      var now = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
      if (this.state.weaponNext && now < this.state.weaponNext) return null;
      /* a magazine: empty means tap the button again to reload, and the reload takes a moment */
      var mag = this.state.weaponMag || 0;
      if (mag) {
        if (this.state.weaponReloadUntil && now < this.state.weaponReloadUntil) return null;
        if (this.state.weaponReloadUntil && now >= this.state.weaponReloadUntil) {
          this.state.weaponReloadUntil = 0;
          this.state.weaponAmmo = mag;
          if (this.onSound) this.onSound('power');
          this._ammo({ left: mag, mag: mag, reloading: false });
        }
        if ((this.state.weaponAmmo || 0) <= 0) { this.reloadWeapon(); return null; }
        this.state.weaponAmmo = Math.max(0, (this.state.weaponAmmo || 0) - 1);
        this._ammo({ left: this.state.weaponAmmo, mag: mag, reloading: false });
      }
      var kind = this.state.weapon;
      this.state.weaponNext = now + (kind === 'knife' ? 520 : 360);
      var range = kind === 'knife' ? 4.4 : 24;
      var p = this.player.pos;
      var fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      var best = null, bestScore = 1e9;
      for (var nm in this.parts) {
        var r = this.parts[nm];
        if (!r || r.shotVel || r.zone) continue;
        if (!(r.hp > 0 || r.armor > 0)) continue;
        if (r.waves > 0 || r.spawner > 0) continue;   /* the generator is not the enemy */
        if (r.health !== undefined && r.health <= 0) continue;
        var dx = r.pos.x - p.x, dz = r.pos.z - p.z;
        var dy = r.pos.y - (p.y + 0.9);
        var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > range) continue;
        var flat = Math.sqrt(dx * dx + dz * dz) || 0.001;
        var align = (dx * fx + dz * fz) / flat;
        var score = d - align * 5;
        if (score < bestScore) { bestScore = score; best = r; }
      }
      if (this.onSound) this.onSound(kind === 'knife' ? 'whoosh' : 'shot');
      if (!best) { this.emit('shot', { name: '', hit: false, weapon: kind }); return null; }
      /* an enemy that dodges: it hops sideways instead of taking the hit */
      if (best.dodge > 0) {
        var nowD = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
        if (!best.dodgeNext || nowD > best.dodgeNext) {
          var side = Math.random() < 0.5 ? -1 : 1;
          var away = 0.55 + Math.random() * 0.45;
          best.dodgeNext = nowD + 900;
          best.pos.x += side * best.dodge * away;
          best.pos.z += (Math.random() - 0.5) * best.dodge * 0.4;
          best.group.position.copy(best.pos);
          if (this.onSound) this.onSound('whoosh');
          this.emit('shot', { name: '', hit: false, weapon: kind, dodged: best.name });
          this.emit('dodge', { name: best.name });
          return null;
        }
      }
      if (this.spark) this.spark(best.name);
      if (this.flashPart) this.flashPart(best.name);
      if (this.onSound) this.onSound('hit');
      /* the shot is reported first, so a game's own "it died" message is not overwritten by it */
      this.emit('shot', { name: best.name, hit: true, weapon: kind });
      this.bumpCombo();
      this.hitPart(best.name, this.state.weaponDamage || 1, true);
      return best.name;
    },
    setTeam: function (name, score, op) {
      var key = String(name || '').slice(0, 20);
      this.teams = this.teams || {};
      var next = Number(score) || 0;
      if (op === '+') next = (Number(this.teams[key]) || 0) + (next || 1);
      else if (op === '-') next = Math.max(0, (Number(this.teams[key]) || 0) - (next || 1));
      this.teams[key] = next;
      this.state.team = key;
      this.state.teamScore = next;
      if (this.onTeam) this.onTeam(key, next);
      this.emit('teamchange', { team: key, score: next, teams: this.teams });
    },
    /* hitting something: a spawned character loses health and disappears at zero */
    hitPart: function (name, damage, quiet) {
      var r = this.parts[name];
      if (!r) return;
      r.lastHitAt = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
      r.regenFull = false;
      var d = Number(damage) || 1;
      if (r.armor > 0) {
        r.armor = Math.max(0, r.armor - d);
        if (this.onSound) this.onSound('bounce');
        if (r.group) r.group.position.y += 0.12;
        this.emit('armorchange', { name: name, armor: r.armor });
        if (r.armor === 0) {
          if (this.onSay && !quiet) this.onSay('الدرع اتكسر!');
          if (this.onSound) this.onSound('boom');
          this.emit('armorbreak', { name: name });
        }
        return;
      }
      r.health = (r.health === undefined ? 3 : r.health) - d;
      if (r.hpBar) r.hpBar.draw(Math.max(0, r.health), r.hp);
      this.emit('hpchange', { name: name, health: r.health, max: r.hp });
      if (this.onSay && !quiet) this.onSay(r.health > 0 ? ('اتضرب! باقي ' + r.health) : 'خلاص');
      if (r.health <= 0) {
        var deadAt = { x: r.pos.x, y: r.pos.y, z: r.pos.z };
        if (r.blast > 0) this.explode(name); else this.removePart(name);
        /* one kill event per death, carrying where it died so a game can drop loot there */
        this.emit('kill', { name: name, x: deadAt.x, y: deadAt.y, z: deadAt.z });
      }
      else if (r.group) { r.group.position.y += 0.15; }   /* a visible flinch */
    },
    /* a quick black fade across the screen, used between stages */
    screenFade: function (ms) { if (this.onScreenFade) this.onScreenFade(Number(ms) || 420); },
    hint: function (text) { if (this.onHint) this.onHint(text); else if (this.onSay) this.onSay(text); },
    title: function (text) { if (this.onTitle) this.onTitle(text); },
    sound: function (name) { if (this.onSound) this.onSound(name); },
    showButton: function (label, fn) { if (this.onButton) this.onButton(label, fn); },

    /* a part glides to a point over N seconds */
    tweenPart: function (name, to, secs) {
      var r = this.parts[name]; if (!r) return;
      this.tweens = this.tweens || [];
      this.tweens.push({ name: name, from: r.pos.clone(), to: new THREE.Vector3(to[0], to[1], to[2]),
                         t: 0, dur: Math.max(0.05, Number(secs) || 1) });
    },
    spinPart: function (name, speed) {
      var r = this.parts[name]; if (!r) return;
      r.spin = Number(speed) || 0;
    },
    spawnNpc: function (name, pos) {
      if (this.parts[name]) return this.parts[name];
      return this.addPart({ partType: 'box', name: name, pos: pos, size: [1, 1.6, 1], color: '#c2703a' });
    },
    coins: function (delta) {
      var d = Number(delta) || 0;
      this.state.coins = Math.max(0, (this.state.coins || 0) + d);
      if (this.onCoins) this.onCoins(d);
    },
    /* a badge: earned once, kept on the device, like a Roblox badge */
    _badgePrefix: function () { return 'lz.badge.' + (this.state.worldName || 'game') + '.'; },
    awardBadge: function (name) {
      var n = String(name || '').slice(0, 40);
      if (!n) return false;
      var key = this._badgePrefix() + n;
      var had = false;
      try { had = !!root.localStorage.getItem(key); } catch (e) { had = false; }
      if (had) return false;
      try { root.localStorage.setItem(key, '1'); } catch (e) { /* private mode */ }
      this.state.badges = this.state.badges || [];
      this.state.badges.push(n);
      if (this.onBadge) this.onBadge(n); else if (this.onSay) this.onSay('شارة جديدة: ' + n);
      if (this.onSound) this.onSound('sparkle');
      this.emit('badge', { name: n });
      return true;
    },
    badgeCount: function () {
      var pre = this._badgePrefix(), n = 0;
      try {
        for (var i = 0; i < root.localStorage.length; i++) {
          var k = root.localStorage.key(i);
          if (k && k.indexOf(pre) === 0) n++;
        }
      } catch (e) { n = (this.state.badges || []).length; }
      return n;
    },

    /* a number this game keeps on the device, like a small Roblox DataStore */
    saveValue: function (key, value) {
      var k = 'lz.save.' + (this.state.worldName || 'game') + '.' + String(key);
      try { root.localStorage.setItem(k, String(Math.round(Number(value) || 0))); } catch (e) { /* private mode */ }
      this.emit('save', { key: key, value: value });
      return true;
    },
    /* a kept item lives on the device, so the bag is still full next time he plays */
    _bagKey: function (name) { return 'lz.save.' + (this.state.worldName || 'game') + '.bag.' + String(name); },
    persistItem: function (name) {
      var n = String(name || '').trim();
      if (!n || !this.state.kept || !this.state.kept[n]) return;
      var k = this._bagKey(n), c = this.countItem(n);
      try {
        if (c > 0) root.localStorage.setItem(k, String(c));
        else root.localStorage.removeItem(k);
      } catch (e) { /* private mode */ }
    },
    loadKeptItems: function () {
      var self = this, prefix = 'lz.save.' + (this.state.worldName || 'game') + '.bag.';
      this.state.kept = this.state.kept || {};
      var keys = [];
      try {
        for (var i = 0; i < root.localStorage.length; i++) {
          var k = root.localStorage.key(i);
          if (k && k.indexOf(prefix) === 0) keys.push(k);
        }
      } catch (e) { return; }
      keys.forEach(function (k) {
        var nm = k.slice(prefix.length), c = 0;
        try { c = Math.round(Number(root.localStorage.getItem(k) || 0)) || 0; } catch (e2) { c = 0; }
        if (!nm || c <= 0) return;
        self.state.kept[nm] = true;
        self.giveItem(nm, c, true, true);   /* quiet: no itemget for something he already had */
      });
    },
    savedValue: function (key) {
      var k = 'lz.save.' + (this.state.worldName || 'game') + '.' + String(key);
      try { return Math.round(Number(root.localStorage.getItem(k) || 0)) || 0; } catch (e) { return 0; }
    },
    setHealth: function (n) { this.state.health = Math.max(0, Number(n) || 0); if (this.onHealth) this.onHealth(this.state.health); },
    /* a shield part gives the player a few seconds where nothing can hurt him */
    setShield: function (secs) {
      var t = Number(secs) || 0;
      this.state.shieldUntil = performance.now() + Math.max(0.2, t) * 1000;
      this.state.shieldLeft = Math.max(0.2, t);
      if (this.onSound) this.onSound('power');
      this.emit('shield', { seconds: t });
      if (this.player.mesh && this.player.mesh.material) {
        this.player.mesh.material.emissive = new THREE.Color(0x4f46e5);
        this.player.mesh.material.emissiveIntensity = 0.7;
      }
    },
    shieldOn: function () { return !!(this.state.shieldUntil && performance.now() < this.state.shieldUntil); },
    damage: function (n, from) {
      if (this.shieldOn()) { if (this.onSound) this.onSound('bounce'); this.emit('block', {}); return; }
      if (this.state.godUntil && performance.now() < this.state.godUntil) return;
      var base = (this.state.health === undefined ? 100 : this.state.health);
      this.setHealth(base - (Number(n) || 0));
      this.state.godUntil = performance.now() + 700;   /* no instant repeated hits */
      if (Number(n) >= 10) this.shake(0.7);            /* a small jolt so the hit is felt */
      /* the hit throws the player away from what hit him (Roblox-ish knockback) */
      if (from) {
        var kx = this.player.pos.x - from.x, kz = this.player.pos.z - from.z;
        var kl = Math.sqrt(kx * kx + kz * kz);
        if (kl < 0.001) { kx = 0; kz = 1; kl = 1; }
        var power = Number(from.power) || 7;
        this.state.knock = { x: (kx / kl) * power, z: (kz / kl) * power, t: 0.3 };
        if (this.player.grounded) this.player.vel.y = Math.max(this.player.vel.y, 3.2);
      }
      if (this.onSound) this.onSound('hit');
      if (this.state.health <= 0) { this.emit('dies', {}); this.lose(); }
    },
    checkpoint: function () {
      this.state.checkpoint = [this.player.pos.x, this.player.pos.y, this.player.pos.z];
      if (this.onSay) this.onSay('نقطة حفظ');
    },
    respawn: function () {
      var sp = this.state.spawnPart ? this.parts[this.state.spawnPart] : null;
      if (sp) this.state.checkpoint = [sp.pos.x, sp.pos.y + sp.size[1] * 0.5 + 1.2, sp.pos.z];
      var p = this.state.checkpoint || this.state.startPos || [0, 2, 0];
      this.player.pos.set(p[0], p[1], p[2]);
      this.player.vel.set(0, 0, 0);
    },
    killPlayer: function () { this.respawn(); },

    _pushScore: function () { if (this.onScore) this.onScore(this.state.score, this.state.goal); },
    setScore: function (n) {
      this.state.score = n;
      this._pushScore();
      this.emit('scorechange', n);   /* `when score is N` fires for every way the score moves */
    },

    win: function () {
      if (this.state.won) return;
      this.state.won = true;
      this.emit('win', {});
    },
    lose: function () {
      if (this.state.lost) return;
      this.state.lost = true;
      this.emit('lose', {});
    },
    restart: function () { if (this.onRestart) this.onRestart(); },

    /* ---------- lifecycle ---------- */

    begin: function () {
      var self = this;
      this.guiClear();
      this.state.running = true;
      this.state.won = false;
      this.state.lost = false;
      this.state.score = 0;
      this.state.boostFactor = 1;
      this.state.boostUntil = 0;
      this.state.health = 100;
      this.state.countdownLeft = 0;
      this.state.frozen = false;
      this.state.sitting = null;
      this.state.paused = false;
      this.state.jumpsUsed = 0;
      if (!this.state.maxJumps) this.state.maxJumps = 1;
      this.state.godUntil = 0;
      this.state.hudText = '';
      this._removed = {};
      if (this.onHud) this.onHud('');
      if (this.onCountdown) this.onCountdown(0);
      if (this.onHealth) this.onHealth(100);
      if (!this.groundMesh) this.setGround(DEFAULTS.groundSize, DEFAULTS.groundColor);
      var sp = this.state.startPos || [0, 0, 0];
      this.player.pos.set(sp[0], sp[1], sp[2]);
      this.player.vel.set(0, 0, 0);
      this.player.mesh.visible = this.state.playerVisible !== false;
      this._pushScore();
      /* a new stage keeps the bag; a fresh play reloads only the kept items */
      if (this._keepBagOnce) this._keepBagOnce = false;
      else {
        this.state.items = [];
        this.state.itemCounts = {};
        this.loadKeptItems();
      }
      this.emit('start', {});
      this._renderOnce();
      this._last = performance.now();
      if (!this._loopId) {
        this._loopId = requestAnimationFrame(function (t) { self._frame(t); });
      }
    },

    stop: function () {
      this.state.running = false;
      this.player.mesh.visible = false;
      if (this._loopId) { cancelAnimationFrame(this._loopId); this._loopId = null; }
    },

    clearWorld: function () {
      var self = this;
      Object.keys(this.parts).forEach(function (k) { self.removePart(k); });
      Object.keys(this.remotes).forEach(function (k) { self.removeRemote(k); });
      this.listeners = Object.create(null);
      this.state = {
        running: this.state.running, won: false, lost: false, score: 0, goal: 0, alarm: 0, items: [], itemCounts: {},
        gravity: DEFAULTS.gravity, speed: DEFAULTS.speed, jumpPower: DEFAULTS.jump,
        cameraMode: DEFAULTS.camera, worldName: '', boostUntil: 0, boostFactor: 1
      };
      if (this.groundMesh) { this.world.remove(this.groundMesh); this.groundMesh = null; }
      this.yaw = 0;
    },

    /* ---------- per-frame ---------- */

    _frame: function (t) {
      var self = this;
      var dt = Math.min(0.05, (t - this._last) / 1000 || 0.016);
      this._last = t;
      if (this.state.running) {
        if (!this.state.paused) this._update(dt);
        this.stepRemotes(dt);
        this._renderOnce();
        this._loopId = requestAnimationFrame(function (tt) { self._frame(tt); });
      } else {
        this._loopId = null;
      }
    },

    _update: function (dt) {
      var st = this.state, p = this.player;
      this.animTime += dt;
      if (st.boostUntil && performance.now() > st.boostUntil) { st.boostFactor = 1; st.boostUntil = 0; }
      if (st.roundRunning) {
        st.roundLeft -= dt;
        if (st.roundLeft <= 0) {
          st.roundLeft = 0;
          st.roundRunning = false;
          if (this.onRound) this.onRound(0);
          this.emit('roundend', {});
        } else if (this.onRoundTick) this.onRoundTick(st.roundLeft);
      }

      if (st.countdownLeft > 0) {
        st.countdownLeft = Math.max(0, st.countdownLeft - dt);
        if (this.onCountdown) this.onCountdown(st.countdownLeft);
        if (st.countdownLeft === 0) this.emit('timerend', {});
      }

      /* part behaviours: patrol / chase / orbit / bob */
      var names = Object.keys(this.parts);
      for (var pi = 0; pi < names.length; pi++) {
        var br = this.parts[names[pi]];
        if (!br.group.visible) continue;
        if (br.patrol) {
          var pt = br.patrol;
          pt.t += dt / pt.dur;
          if (pt.t >= 1) { pt.t = 0; pt.back = !pt.back; pt.from = br.pos.clone(); }
          var a = pt.back ? pt.to : pt.from, b = pt.back ? pt.from : pt.to;
          br.pos.lerpVectors(a, b, pt.t);
          br.group.position.copy(br.pos);
        }
        if (br.chase) {
          var dx = p.pos.x - br.pos.x, dz = p.pos.z - br.pos.z;
          var len = Math.sqrt(dx * dx + dz * dz) || 1;
          if (len > (br.stopAt || 0.9)) {
            br.pos.x += (dx / len) * br.chase * dt;
            br.pos.z += (dz / len) * br.chase * dt;
            br.group.position.copy(br.pos);
            br.group.rotation.y = Math.atan2(dx, dz);
          }
        }
        if (br.orbit) {
          br.orbit.a += br.orbit.speed * dt;
          br.pos.x = br.orbit.center.x + Math.cos(br.orbit.a) * br.orbit.radius;
          br.pos.z = br.orbit.center.z + Math.sin(br.orbit.a) * br.orbit.radius;
          br.group.position.copy(br.pos);
        }
        if (br.bobAmount !== undefined) {
          br.pos.y = br.baseY + Math.sin(this.animTime * 2) * br.bobAmount;
          br.group.position.y = br.pos.y;
        }
        if (br.faller) {
          br.fallVy = (br.fallVy || 0) - 18 * dt;
          br.pos.y += br.fallVy * dt;
          br.group.position.copy(br.pos);
          if (br.pos.y < -18) { this.removePart(br.name, false); continue; }
        }
        if (br.weld) {
          if (!br.weldOff) br.weldOff = new THREE.Vector3(br.pos.x - p.pos.x, br.pos.y - p.pos.y, br.pos.z - p.pos.z);
          br.pos.set(p.pos.x + br.weldOff.x, p.pos.y + br.weldOff.y, p.pos.z + br.weldOff.z);
          br.group.position.copy(br.pos);
        }
        /* standing at a locked door: say why it will not open, once every couple of seconds */
        if (br.locked) {
          var ldx = p.pos.x - br.pos.x, ldz = p.pos.z - br.pos.z;
          if (ldx * ldx + ldz * ldz < 5.5) {
            var nowL = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
            if (!this._lockHintAt || nowL - this._lockHintAt > 2200) {
              this._lockHintAt = nowL;
              if (this.onSay) this.onSay('الباب مقفول — دوّر على المفتاح');
            }
          }
        }
        /* regen: a part heals itself, but only while nobody is hitting it */
        if (br.regen > 0 && br.health !== undefined && br.health < br.hp) {
          var sinceHit = ((root.performance && root.performance.now) ? root.performance.now() : Date.now()) - (br.lastHitAt || 0);
          if (sinceHit > 2000) {
            br.health = Math.min(br.hp, br.health + br.regen * dt);
            if (br.hpBar) br.hpBar.draw(br.health, br.hp);
            if (!br.regenFull && br.health >= br.hp) {
              br.regenFull = true;
              this.emit('healed', { name: br.name, health: br.health });
            }
          }
        }
        if (br.shoot > 0 && !br.spawnedBy) {
          br.shootAcc = (br.shootAcc || 0) + dt;
          if (br.shootAcc >= br.shoot) { br.shootAcc = 0; this._shootAt(br); }
        }
        if (br.shotVel) {
          br.shotLife = (br.shotLife || 0) + dt;
          br.pos.x += br.shotVel.x * dt; br.pos.y += br.shotVel.y * dt; br.pos.z += br.shotVel.z * dt;
          br.group.position.copy(br.pos);
          var sdx = p.pos.x - br.pos.x, sdy = (p.pos.y + 0.9) - br.pos.y, sdz = p.pos.z - br.pos.z;
          if (sdx * sdx + sdy * sdy + sdz * sdz < 2.4) {
            this.damage(br.damage || 10, { x: br.pos.x, z: br.pos.z, power: br.knock || 7 });
            this.removePart(br.name, false);
            continue;
          }
          if (br.shotLife > 5 || br.pos.y < -12) { this.removePart(br.name, false); continue; }
        }
        if (br.lift) {
          var held = !!(this.state.held && this.state.held[br.lift]);
          var ldy = (held ? 1 : -1) * (br.liftSpeed || 4) * dt;
          var homeY = br.spec && br.spec.pos ? br.spec.pos[1] : br.baseY;
          var newY = br.pos.y + ldy;
          var topY2 = homeY + 14;
          if (newY > topY2) newY = topY2;
          if (newY < homeY) newY = homeY;
          var realDy = newY - br.pos.y;
          br.pos.y = newY;
          br.baseY = br.pos.y;
          br.group.position.copy(br.pos);
          if (realDy && p.grounded) {
            var ltop = br.pos.y + br.size[1] * 0.5;
            if (Math.abs(p.pos.y - ltop) < 1.4 &&
                Math.abs(p.pos.x - br.pos.x) < br.size[0] * 0.5 + 0.5 &&
                Math.abs(p.pos.z - br.pos.z) < br.size[2] * 0.5 + 0.5) {
              p.pos.y += realDy;
            }
          }
        }
        if (br.path && !(br.sight > 0)) {
          /* glide from one waypoint to the next and carry whoever stands on it (guards walk their route below) */
          var tgt = br.path[br.pathI % br.path.length];
          var gdx = tgt[0] - br.pos.x, gdy = tgt[1] - br.pos.y, gdz = tgt[2] - br.pos.z;
          var gd = Math.sqrt(gdx * gdx + gdy * gdy + gdz * gdz);
          var gstep = (br.pace || 4) * dt;
          var mx = 0, my = 0, mz = 0;
          if (gd <= gstep || gd < 0.0001) {
            mx = gdx; my = gdy; mz = gdz;
            br.pathI = (br.pathI + 1) % br.path.length;
          } else {
            mx = (gdx / gd) * gstep; my = (gdy / gd) * gstep; mz = (gdz / gd) * gstep;
          }
          br.pos.x += mx; br.pos.y += my; br.pos.z += mz;
          br.baseY = br.pos.y;
          br.group.position.copy(br.pos);
          if (p.grounded) {
            var topY = br.pos.y + br.size[1] * 0.5;
            if (Math.abs(p.pos.y - topY) < 1.4 &&
                Math.abs(p.pos.x - br.pos.x) < br.size[0] * 0.5 + 0.5 &&
                Math.abs(p.pos.z - br.pos.z) < br.size[2] * 0.5 + 0.5) {
              p.pos.x += mx; p.pos.y += my; p.pos.z += mz;
            }
          }
        }
        if (br.follow) {
          var fdx = br.pos.x - p.pos.x, fdz = br.pos.z - p.pos.z;
          var fd = Math.sqrt(fdx * fdx + fdz * fdz) || 1;
          /* a pet with `attack` runs at a nearby enemy instead of waiting behind the player */
          var petTarget = null;
          if (br.attack > 0) {
            var ptBest = 8.5;
            for (var pk in this.parts) {
              var pe = this.parts[pk];
              if (!pe || pe === br || pe.attack > 0 || pe.waves > 0 || pe.spawner > 0) continue;
              if (!(pe.hp > 0 || pe.armor > 0)) continue;
              if (pe.health !== undefined && pe.health <= 0) continue;
              var pd = Math.sqrt(Math.pow(pe.pos.x - p.pos.x, 2) + Math.pow(pe.pos.z - p.pos.z, 2));
              if (pd < ptBest) { ptBest = pd; petTarget = pe; }
            }
          }
          if (petTarget) {
            var tdx = petTarget.pos.x - br.pos.x, tdz = petTarget.pos.z - br.pos.z;
            var td = Math.sqrt(tdx * tdx + tdz * tdz) || 1;
            if (td > 1.6) {
              var tstep = Math.min(td - 1.6, 9 * dt);
              br.pos.x += (tdx / td) * tstep;
              br.pos.z += (tdz / td) * tstep;
              br.group.position.copy(br.pos);
              br.group.rotation.y = Math.atan2(tdx, tdz);
            }
          } else if (fd > br.follow) {
            var fstep = Math.min(fd - br.follow, (br.walkSpeed || 7) * dt);
            br.pos.x -= (fdx / fd) * fstep;
            br.pos.z -= (fdz / fd) * fstep;
            br.group.position.copy(br.pos);
            br.group.rotation.y = Math.atan2(-fdx, -fdz);
          }
        }
        /* a pet that fights: it bites the nearest enemy around it once a second */
        if (br.attack > 0) {
          br.attackAcc = (br.attackAcc || 0) + dt;
          if (br.attackAcc >= 1) {
            br.attackAcc = 0;
            var biteBest = null, biteDist = 3.6;
            for (var bk in this.parts) {
              var be = this.parts[bk];
              if (!be || be === br || be.attack > 0 || be.waves > 0 || be.spawner > 0) continue;
              if (!(be.hp > 0 || be.armor > 0)) continue;
              if (be.health !== undefined && be.health <= 0) continue;
              var bd = Math.sqrt(Math.pow(be.pos.x - br.pos.x, 2) + Math.pow(be.pos.z - br.pos.z, 2));
              if (bd < biteDist) { biteDist = bd; biteBest = be; }
            }
            if (biteBest) {
              if (this.spark) this.spark(biteBest.name);
              if (this.onSound) this.onSound('hit');
              this.hitPart(biteBest.name, br.attack, true);
              this.emit('petattack', { pet: br.name, target: biteBest.name });
            }
          }
        }
        /* a guard: sees the player inside `sight` metres and runs at him, then walks back to his route (or home) */
        if (br.sight > 0) {
          var gdx2 = p.pos.x - br.pos.x, gdz2 = p.pos.z - br.pos.z;
          var gd2 = Math.sqrt(gdx2 * gdx2 + gdz2 * gdz2) || 1;
          /* the alarm makes every guard sharper: wider sight and quicker feet with each step */
          var aLvl = (this.state && this.state.alarmMax > 0) ? (this.state.alarm || 0) : 0;
          var sightNow = br.sight + aLvl * 2;
          var gspd = (br.walkSpeed || 7) + aLvl * 1.5;
          br.sightNow = sightNow;
          br.speedNow = gspd;
          var inView = gd2 <= sightNow;
          if (inView && br.beam) {
            /* a torch only lights what is in front of it: 60 degrees wide */
            var bfx = Math.sin(br.group.rotation.y), bfz = Math.cos(br.group.rotation.y);
            var bdot = (gdx2 * bfx + gdz2 * bfz) / gd2;
            inView = bdot >= 0.81;
          }
          if (br.beamMesh) {
            /* the lit fan on the floor is exactly the area he can see */
            br.beamMesh.scale.set(sightNow, 1, sightNow);
            br.beamMesh.position.set(0, -br.size[1] * 0.5 + 0.35, 0);
          }
          if (inView && !this.playerHidden) {
            if (!br.chasing) {
              br.chasing = true;
              br.investigate = null;
              if (this.onSound) this.onSound('alarm');
              this.emit('spotted', { name: br.name, distance: Math.round(gd2) });
              this.state.alarm = (this.state.alarm || 0) + 1;
              this.emit('alarmchange', { value: this.state.alarm, max: this.state.alarmMax || 0 });
              if (this.state.alarmMax > 0 && this.state.alarm >= this.state.alarmMax) {
                this.emit('alarmfull', { value: this.state.alarm });
              }
            }
            if (gd2 > 1.5) {
              var gstep2 = Math.min(gd2 - 1.5, gspd * dt);
              br.pos.x += (gdx2 / gd2) * gstep2;
              br.pos.z += (gdz2 / gd2) * gstep2;
              br.group.position.copy(br.pos);
              br.group.rotation.y = Math.atan2(gdx2, gdz2);
            }
          } else if (br.chasing) {
            /* lost him: head back to the next point of the route, or to where the part started */
            var back = null;
            if (br.path) back = br.path[br.pathI % br.path.length];
            else if (br.homePos) back = [br.homePos.x, br.homePos.y, br.homePos.z];
            if (back) {
              var bdx = back[0] - br.pos.x, bdz = back[2] - br.pos.z;
              var bd = Math.sqrt(bdx * bdx + bdz * bdz) || 1;
              if (bd < 0.4) {
                br.chasing = false;
                br.pos.set(back[0], back[1], back[2]);
                br.group.position.copy(br.pos);
              } else {
                var bstep = Math.min(bd, gspd * dt);
                br.pos.x += (bdx / bd) * bstep;
                br.pos.z += (bdz / bd) * bstep;
                br.group.position.copy(br.pos);
                br.group.rotation.y = Math.atan2(bdx, bdz);
              }
            } else {
              br.chasing = false;
            }
          }
          if (!br.chasing && br.investigate) {
            /* a noise pulled him off the route: walk over and have a look */
            var inv = br.investigate;
            var ivx = inv.x - br.pos.x, ivz = inv.z - br.pos.z;
            var ivd = Math.sqrt(ivx * ivx + ivz * ivz) || 1;
            if (ivd > 1.8) {
              var ivs = Math.min(ivd, gspd * dt);
              br.pos.x += (ivx / ivd) * ivs;
              br.pos.z += (ivz / ivd) * ivs;
              br.group.position.copy(br.pos);
              br.group.rotation.y = Math.atan2(ivx, ivz);
            }
            br.investigateT -= dt;
            if (br.investigateT <= 0) br.investigate = null;
          }
          if (!br.chasing && !br.investigate && br.path) {
            /* patrol: walk the route at `pace` until somebody shows up */
            var wpt = br.path[br.pathI % br.path.length];
            var wdx = wpt[0] - br.pos.x, wdy = wpt[1] - br.pos.y, wdz = wpt[2] - br.pos.z;
            var wd = Math.sqrt(wdx * wdx + wdy * wdy + wdz * wdz) || 1;
            var wstep = (br.pace || 4) * dt;
            if (wd <= wstep || wd < 0.0001) {
              br.pos.set(wpt[0], wpt[1], wpt[2]);
              br.pathI = (br.pathI + 1) % br.path.length;
            } else {
              br.pos.x += (wdx / wd) * wstep;
              br.pos.y += (wdy / wd) * wstep;
              br.pos.z += (wdz / wd) * wstep;
            }
            br.baseY = br.pos.y;
            br.group.position.copy(br.pos);
            br.group.rotation.y = Math.atan2(wdx, wdz);
          }
        }

        /* a boss that calls helpers: copies of a named part, or of itself when the name is unknown */
        if (br.summonEvery > 0 && !br.spawnedBy) {
          br.summonAcc = (br.summonAcc || 0) + dt;
          if (br.summonAcc >= br.summonEvery) {
            br.summonAcc = 0;
            var tpl = this.parts[br.summonName] || br;
            var liveH = (tpl.cloneNames || []).filter(function (n) { return !!this.parts[n]; }, this);
            var capH = Math.max(1, tpl.spawnMax || 3);
            if (liveH.length < capH) {
              var hname = this._spawnClone(tpl, true, 0, 1);
              var helper = hname ? this.parts[hname] : null;
              if (helper) {
                var ang = Math.random() * Math.PI * 2;
                helper.pos.set(br.pos.x + Math.cos(ang) * 2.6, br.pos.y, br.pos.z + Math.sin(ang) * 2.6);
                helper.group.position.copy(helper.pos);
              }
              if (this.onSound) this.onSound('whoosh');
              this.emit('summon', { name: br.name, helper: hname });
            }
          }
        }
        /* waves: fill the arena, and only when every clone is dead does the next wave start */
        if (br.waves > 0) {
          br.waveNo = br.waveNo || 1;
          br.waveClones = (br.waveClones || []).filter(function (n) { return !!this.parts[n]; }, this);
          if (br.waveClones.length === 0) {
            if (!br.waveStarted) {
              var wcap = Math.max(1, br.spawnMax || 3);
              for (var wi = 0; wi < wcap; wi++) {
                var wnm = this._spawnClone(br, true, wi, wcap);
                if (wnm) br.waveClones.push(wnm);
              }
              br.waveStarted = true;
              if (this.onSound) this.onSound('alarm');
              this.emit('wavestart', { name: br.name, wave: br.waveNo, waves: br.waves });
            } else if (br.waveNo >= br.waves) {
              if (!br.wavesDone) {
                br.wavesDone = true;
                this.emit('waveend', { name: br.name, waves: br.waves });
              }
            } else {
              br.waveRest = (br.waveRest || 0) + dt;
              if (br.waveRest >= 1.6) {
                br.waveRest = 0;
                br.waveNo++;
                br.waveStarted = false;
              }
            }
          }
        } else if (br.spawner > 0) {
          br.spawnAcc = (br.spawnAcc || 0) + dt;
          if (br.spawnAcc >= br.spawner) {
            br.spawnAcc = 0;
            this._spawnClone(br);
          }
        }
      }

      /* a part with `talk "..."` shows a speech bubble when the player walks up */
      var tk = Object.keys(this.parts);
      for (var ti = 0; ti < tk.length; ti++) {
        var tr2 = this.parts[tk[ti]];
        if (!tr2 || !tr2.talkBubble) continue;
        var tdx = p.pos.x - tr2.pos.x, tdz = p.pos.z - tr2.pos.z;
        var td = Math.sqrt(tdx * tdx + tdz * tdz);
        if (td < 3.6) {
          if (!tr2.talkShown) {
            tr2.talkShown = true;
            tr2.talkBubble.visible = true;
            tr2.talkUntil = this.animTime + 3.2;
          } else if (tr2.talkUntil && this.animTime > tr2.talkUntil) {
            tr2.talkBubble.visible = false;
          }
        } else if (td > 4.4) {
          tr2.talkShown = false;
          if (tr2.talkBubble) tr2.talkBubble.visible = false;
        }
      }

      /* `when player near "x" within N` handlers */
      if (this._nearWatch) {
        var pn = Object.keys(this._nearWatch);
        for (var ni = 0; ni < pn.length; ni++) {
          var nr = this.parts[pn[ni]];
          if (!nr) continue;
          var ddx = p.pos.x - nr.pos.x, ddy = (p.pos.y + 0.9) - nr.pos.y, ddz = p.pos.z - nr.pos.z;
          this.emit('tick-near:' + pn[ni], Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz));
        }
      }

      /* opacity tweens */
      if (this.fades && this.fades.length) {
        for (var fi = this.fades.length - 1; fi >= 0; fi--) {
          var fd = this.fades[fi];
          fd.t += dt;
          var kf = Math.min(1, fd.t / fd.dur);
          fd.rec.mat.opacity = fd.from + (fd.to - fd.from) * kf;
          if (kf >= 1) this.fades.splice(fi, 1);
        }
      }

      /* sparks fade out */
      if (this.sparks && this.sparks.length) {
        for (var si = this.sparks.length - 1; si >= 0; si--) {
          var sp = this.sparks[si];
          sp.life -= dt;
          sp.v.y -= 9 * dt;
          sp.mesh.position.x += sp.v.x * dt;
          sp.mesh.position.y += sp.v.y * dt;
          sp.mesh.position.z += sp.v.z * dt;
          sp.mesh.material.opacity = Math.max(0, sp.life / 0.75);
          if (sp.life <= 0) { this.world.remove(sp.mesh); this.sparks.splice(si, 1); }
        }
      }

      if (this.state.comboWindow && this.state.combo) {
        var nowCb = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
        if (this.state.comboUntil && nowCb > this.state.comboUntil) {
          this.state.combo = 0;
          this.emit('combochange', { combo: 0 });
        }
      }

      if (this.blasts && this.blasts.length) {
        for (var bli = this.blasts.length - 1; bli >= 0; bli--) {
          var BL = this.blasts[bli];
          BL.t += dt;
          var kBl = Math.min(1, BL.t / BL.dur);
          var scB = 0.4 + kBl * BL.rad;
          BL.mesh.scale.set(scB, scB, scB);
          BL.mesh.material.opacity = 0.95 * (1 - kBl);
          if (BL.flash) {
            var kFl = Math.min(1, BL.t / 0.3);
            var scF = 0.5 + kFl * BL.rad * 0.55;
            BL.flash.scale.set(scF, scF, scF);
            BL.flash.material.opacity = 0.8 * (1 - kFl);
            if (kFl >= 1) { this.world.remove(BL.flash); BL.flash = null; }
          }
          if (kBl >= 1) { this.world.remove(BL.mesh); this.blasts.splice(bli, 1); }
        }
      }

      if (this.tweens && this.tweens.length) {
        for (var twi = this.tweens.length - 1; twi >= 0; twi--) {
          var TW = this.tweens[twi], TRec = this.parts[TW.name];
          if (!TRec) { this.tweens.splice(twi, 1); continue; }
          TW.t += dt;
          var kTw = Math.min(1, TW.t / TW.dur);
          TRec.pos.x = TW.from.x + (TW.to.x - TW.from.x) * kTw;
          TRec.pos.y = TW.from.y + (TW.to.y - TW.from.y) * kTw;
          TRec.pos.z = TW.from.z + (TW.to.z - TW.from.z) * kTw;
          TRec.baseY = TRec.pos.y;
          TRec.group.position.copy(TRec.pos);
          if (kTw >= 1) this.tweens.splice(twi, 1);
        }
      }

      for (var i = 0; i < this.triggers.length; i++) {
        var tr = this.triggers[i];
        if (tr.spin) tr.group.rotation.y += tr.spin * dt;
        else if (tr.rotY !== undefined) tr.group.rotation.y = tr.rotY;
        if (tr.bounce) tr.group.position.y = tr.baseY + Math.sin(this.animTime * 2) * 0.35;
      }
      for (var c = 0; c < this.clouds.length; c++) {
        var cl = this.clouds[c];
        cl.g.position.x += cl.speed * dt;
        if (cl.g.position.x > 55) cl.g.position.x = -55;
      }

      var moving = false;
      if (!st.won && !st.lost) {
        var mv = new THREE.Vector3();
        var k = st.frozen ? {} : this.keys;
        if (k['w'] || k['arrowup']) mv.z -= 1;
        if (k['s'] || k['arrowdown']) mv.z += 1;
        // standard: A = left, D = right (arrow keys too). One setting flips it if it feels wrong.
        var goLeft = !!(k['a'] || k['arrowleft']);
        var goRight = !!(k['d'] || k['arrowright']);
        if (LZ.Settings && LZ.Settings.swapAD()) { var swap = goLeft; goLeft = goRight; goRight = swap; }
        if (goLeft) mv.x -= 1;
        if (goRight) mv.x += 1;
        /* phone joystick: already screen-relative (push right = move right), so swapAD does not apply */
        if (this.touchMove && !st.frozen) { mv.x += this.touchMove.x; mv.z += this.touchMove.z; }
        if (k['q']) this.yaw += dt * 1.6;
        if (k['e']) this.yaw -= dt * 1.6;

        if (this.state.sitting) {
          var seatRec = this.parts[this.state.sitting];
          if (seatRec) {
            p.pos.x = seatRec.pos.x;
            p.pos.z = seatRec.pos.z;
            p.pos.y = seatRec.pos.y + seatRec.size[1] * 0.5 + 0.1;
            p.vel.set(0, 0, 0);
            mv.set(0, 0, 0);
          } else { this.state.sitting = null; }
        }
        if (mv.lengthSq() > 0) {
          /* keyboard diagonals normalise; a gentle joystick push stays gentle */
          if (mv.lengthSq() > 1) mv.normalize();
          // camera-relative: screen right = (cos yaw, 0, -sin yaw), screen forward = (-sin yaw, 0, -cos yaw)
          var s = Math.sin(this.yaw), co = Math.cos(this.yaw);
          var wx = mv.x * co + mv.z * s;
          var wz = -mv.x * s + mv.z * co;
          var sp = st.speed * st.boostFactor;
          p.vel.x = wx * sp;
          p.vel.z = wz * sp;
          p.facing = Math.atan2(wx, wz);
          moving = true;
        } else {
          p.vel.x = 0; p.vel.z = 0;
        }

        p.vel.y -= st.gravity * dt;
        p.pos.x += p.vel.x * dt;
        p.pos.y += p.vel.y * dt;
        p.pos.z += p.vel.z * dt;
        if (st.knock && st.knock.t > 0) {
          st.knock.t -= dt;
          p.pos.x += st.knock.x * dt;
          p.pos.z += st.knock.z * dt;
          st.knock.x *= 0.88;
          st.knock.z *= 0.88;
        }

        p.grounded = false;
        if (p.pos.y <= 0) { p.pos.y = 0; if (p.vel.y < 0) p.vel.y = 0; p.grounded = true; }
        if (p.grounded) st.jumpsUsed = 0;

        for (var rj = 0; rj < this.solids.length; rj++) {
          var ramp = this.solids[rj];
          if (ramp.type === 'ramp') this._walkRamp(p, ramp);
        }
        for (var j = 0; j < this.solids.length; j++) {
          if (this.solids[j].type === 'ramp') continue;
          this._resolve(p, this.solids[j]);
        }

        if (p.pos.y < -30) { this.emit('fall', {}); p.pos.set(0, 2, 0); p.vel.set(0, 0, 0); }

        this._checkTouches();
        if (st.goal > 0 && st.score >= st.goal && !st.won) this.win();
      }

      if (p.mesh) {
        p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
        p.mesh.rotation.y = p.facing;
        this._animateAvatar(dt, moving && p.grounded);
      }
      this._updateWeather(dt);
      if (this._stone && this._stoneT > 0) { this._stoneT -= dt; if (this._stoneT <= 0) this._stone.visible = false; }
      this._updateCamera(dt);
      if (this.onTick) this.onTick(dt);
    },

    _animateAvatar: function (dt, walking) {
      var l = this.player.limbs;
      if (!l) return;
      if (walking) {
        var swing = Math.sin(this.animTime * 9) * 0.7;
        l.legL.rotation.x = swing;
        l.legR.rotation.x = -swing;
        l.armL.rotation.x = -swing * 0.8;
        l.armR.rotation.x = swing * 0.8;
      } else {
        var k = 1 - Math.pow(0.001, dt);
        l.legL.rotation.x += (0 - l.legL.rotation.x) * k;
        l.legR.rotation.x += (0 - l.legR.rotation.x) * k;
        l.armL.rotation.x += (0 - l.armL.rotation.x) * k;
        l.armR.rotation.x += (0 - l.armR.rotation.x) * k;
      }
      if (!this.player.grounded) {
        l.armL.rotation.x = -2.2;
        l.armR.rotation.x = -2.2;
      }
    },

    /* walking up a ramp: the floor follows the slope instead of blocking like a wall */
    _walkRamp: function (p, part) {
      var w = part.size[0], h = part.size[1], d = part.size[2];
      /* work in the ramp's own space, so `rotate 90` makes it rise the other way */
      var ang = part.group.rotation.y || 0;
      var dx = p.pos.x - part.pos.x, dz = p.pos.z - part.pos.z;
      var ca = Math.cos(-ang), sa = Math.sin(-ang);
      var lx = dx * ca - dz * sa;
      var lz = dx * sa + dz * ca;
      if (Math.abs(lx) > w / 2 + p.radius) return;
      if (Math.abs(lz) > d / 2 + p.radius) return;
      var t = Math.max(0, Math.min(1, (lx + w / 2) / w));
      var floorY = part.pos.y - h / 2 + t * h;
      if (p.pos.y <= floorY + 0.25 && p.pos.y > floorY - 1.6) {
        p.pos.y = floorY;
        if (p.vel.y < 0) p.vel.y = 0;
        p.grounded = true;
      } else if (p.pos.y <= floorY - 1.6) {
        /* too low to step onto it: the ramp is a wall from the side, not a ghost */
        this._resolve(p, part);
      }
    },

    /* a door slides up when open and back down when closed */
    setDoor: function (name, open, secs) {
      var r = this.parts[name];
      if (!r) return;
      if (!r.closedPos) r.closedPos = r.pos.clone();
      var y = open ? r.closedPos.y + r.size[1] * 1.05 : r.closedPos.y;
      if (this.onSound) this.onSound('door');
      this.tweenPart(name, [r.closedPos.x, y, r.closedPos.z], secs || 0.6);
    },

    _resolve: function (p, part) {
      var r = p.radius, h = p.height;
      var hs = [part.size[0] / 2, part.size[1] / 2, part.size[2] / 2];
      var cx = part.pos.x, cy = part.pos.y, cz = part.pos.z;
      var pminx = p.pos.x - r, pmaxx = p.pos.x + r;
      var pminy = p.pos.y, pmaxy = p.pos.y + h;
      var pminz = p.pos.z - r, pmaxz = p.pos.z + r;
      var bminx = cx - hs[0], bmaxx = cx + hs[0];
      var bminy = cy - hs[1], bmaxy = cy + hs[1];
      var bminz = cz - hs[2], bmaxz = cz + hs[2];
      if (pmaxx <= bminx || pminx >= bmaxx || pmaxy <= bminy || pminy >= bmaxy || pmaxz <= bminz || pminz >= bmaxz) return;

      if (part.damage) {
        var now = performance.now();
        if (!part._hurtAt || now - part._hurtAt > 700) {
          part._hurtAt = now;
          this.damage(part.damage, { x: part.pos.x, z: part.pos.z, power: part.knock });
        }
      }
      var ox = Math.min(pmaxx - bminx, bmaxx - pminx);
      var oy = Math.min(pmaxy - bminy, bmaxy - pminy);
      var oz = Math.min(pmaxz - bminz, bmaxz - pminz);

      if (oy <= ox && oy <= oz) {
        if (p.pos.y + h / 2 > cy) {
          p.pos.y = bmaxy;
          if (p.vel.y < 0) p.vel.y = 0;
          p.grounded = true;
          if (part.speedSet) this.setSpeed(part.speedSet);
          if (part.gravitySet) this.setGravity(part.gravitySet);
          /* a solid part can also be a jump pad or a conveyor */
          if (part.pad) { p.vel.y = Math.max(p.vel.y, part.pad); p.grounded = false; }
          /* standing on a solid part that counts or heals counts as touching it */
          if (part.countName) {
            var cnow = performance.now();
            if (!part._countAt || cnow - part._countAt > 900) {
              part._countAt = cnow;
              var sv = this.state.vars || (this.state.vars = {});
              sv[part.countName] = (sv[part.countName] || 0) + 1;
              this.state.vars = sv;
              this.emit('countchange', { name: part.countName, value: sv[part.countName] });
              if (this.onSound) this.onSound('coin');
              this.spark(part.name);
              /* a solid part you stand on still fires `when player touches` */
              this.emit('touch:' + part.name, { name: part.name });
              this.emit('touchany', { name: part.name, type: part.type });
            }
          }
          if (part.heal) {
            var hnow = performance.now();
            if (!part._healAt || hnow - part._healAt > 900) {
              part._healAt = hnow;
              var hh = (this.state.health === undefined ? 100 : this.state.health);
              this.setHealth(Math.min(100, hh + part.heal));
            }
          }
          if (part.belt) {
            var bang = part.group.rotation.y || 0;
            p.pos.x += Math.cos(bang) * part.belt * 0.02;
            p.pos.z -= Math.sin(bang) * part.belt * 0.02;
          }
        }
        else { p.pos.y = bminy - h; if (p.vel.y > 0) p.vel.y = 0; }
      } else if (ox <= oz) {
        p.pos.x += (p.pos.x < cx ? -ox : ox);
        p.vel.x = 0;
      } else {
        p.pos.z += (p.pos.z < cz ? -oz : oz);
        p.vel.z = 0;
      }
    },

    watchTouch: function (name) {
      var r = this.parts[name];
      if (!r) return false;
      this._watched = this._watched || {};
      this._watched[name] = true;
      if (this.triggers.indexOf(r) < 0) this.triggers.push(r);
      return true;
    },

    _checkTouches: function () {
      var p = this.player, c = new THREE.Vector3(p.pos.x, p.pos.y + p.height * 0.5, p.pos.z);
      /* snapshot the list: a handler can build a new stage mid-loop, and a part that
         appears in the same frame must not be checked against the old player position */
      var list = this.triggers.slice();
      for (var i = 0; i < list.length; i++) {
        var tr = list[i];
        if (!tr.group.visible) continue;
        var rad = Math.max(tr.size[0], tr.size[2]) * 0.5 + p.radius;
        var near = c.distanceTo(new THREE.Vector3(tr.pos.x, tr.pos.y, tr.pos.z)) < rad + 0.35;
        if (near && !tr.inside) {
          tr.inside = true;
          this.emit('touch:' + tr.name, { name: tr.name });
          this.emit('enter:' + tr.name, { name: tr.name });
          this.emit('touchany', { name: tr.name, type: tr.type });
          this._partEffect(tr);
        } else if (!near && tr.inside) {
          tr.inside = false;
          this.emit('leave:' + tr.name, { name: tr.name });
        }
      }
      /* is the player standing in a hiding spot? guards stop seeing him while he is */
      var wasHidden = !!this.playerHidden, nowHidden = false;
      for (var h = 0; h < list.length; h++) {
        var hr = list[h];
        if (hr.hide && hr.inside) { nowHidden = true; break; }
      }
      this.playerHidden = nowHidden;
      if (nowHidden !== wasHidden) this.emit(nowHidden ? 'hides' : 'unhides', {});
    },

    /* what a part does to the player just by being touched */
    _partEffect: function (rec) {
      if (!rec) return;
      if (rec.sound && this.onSound) this.onSound(rec.sound);
      if (rec.portal) {
        var dest = this.parts[rec.portal];
        if (dest) {
          this.player.pos.set(dest.pos.x, dest.pos.y + dest.size[1] * 0.5 + 1.2, dest.pos.z);
          this.player.vel.set(0, 0, 0);
          if (this.onSound) this.onSound('power');
          this.emit('portal', { name: rec.name, to: rec.portal });
        }
      }
      if (rec.countName) {
        var cv = this.state.vars || (this.state.vars = {});
        cv[rec.countName] = (cv[rec.countName] || 0) + 1;
        this.state.vars = cv;
        this.emit('countchange', { name: rec.countName, value: cv[rec.countName] });
        if (this.onSound) this.onSound('coin');
        this.spark(rec.name);
      }
      if (rec.shield) this.setShield(rec.shield);
      if (rec.checkpoint) {
        this.state.spawnPart = rec.name;
        this.state.checkpoint = [rec.pos.x, rec.pos.y + rec.size[1] * 0.5 + 1.2, rec.pos.z];
        if (this.onSound) this.onSound('power');
        if (this.flashPart) this.flashPart(rec.name);
        this.emit('checkpoint', { name: rec.name });
        if (this.onSay) this.onSay('نقطة حفظ');
      }
      if (rec.seat) {
        this.state.sitting = rec.name;
        if (this.onSay) this.onSay('قعدت — دوس نط تقوم');
        this.emit('seat', { name: rec.name });
      }
      if (rec.damage) this.damage(rec.damage, { x: rec.pos.x, z: rec.pos.z, power: rec.knock });
      if (rec.heal) {
        var h = (this.state.health === undefined ? 100 : this.state.health);
        this.setHealth(Math.min(100, h + rec.heal));
        if (this.onSound) this.onSound('power');
      }
      if (rec.pad) {
        this.player.vel.y = Math.max(this.player.vel.y, rec.pad);
        this.player.grounded = false;
        if (this.onSound) this.onSound('jump');
      }
      if (rec.speedSet) this.setSpeed(rec.speedSet);
      if (rec.gravitySet) this.setGravity(rec.gravitySet);
      if (rec.belt) {
        /* push along the part's own x axis */
        var ang = rec.group.rotation.y || 0;
        this.player.pos.x += Math.cos(ang) * rec.belt * 0.035;
        this.player.pos.z -= Math.sin(ang) * rec.belt * 0.035;
      }
      if (rec.lap) {
        var lv = this.state.vars || (this.state.vars = {});
        lv['لفات'] = (lv['لفات'] || 0) + 1;
        this.state.vars = lv;
        this.emit('countchange', { name: 'لفات', value: lv['لفات'] });
        this.emit('lap', { name: rec.name, laps: lv['لفات'] });
        if (this.onSound) this.onSound('power');
        if (this.spark) this.spark(rec.name);
        return;
      }
      if (rec.ammoGive) {
        /* an ammo box: it tops up the magazine, and stays put if the gun is already full */
        var magA = this.state.weaponMag || 0;
        if (!this.state.weapon || !magA) {
          if (this.onSay) this.onSay('مش محتاج رصاص دلوقتي');
          return;
        }
        if ((this.state.weaponAmmo || 0) < magA) {
          this.state.weaponAmmo = Math.min(magA, (this.state.weaponAmmo || 0) + rec.ammoGive);
          this._ammo({ left: this.state.weaponAmmo, mag: magA, reloading: false });
          if (this.onSound) this.onSound('coin');
          this.spark(rec.name);
          if (this.onSay) this.onSay('رصاص +' + rec.ammoGive);
          this.removePart(rec.name, false);
        }
        return;
      }
      if (rec.keyFor) {
        /* a key: it opens every locked door with this name, then it is used up */
        var selfKey = this, opened = 0;
        Object.keys(this.parts).forEach(function (k) {
          var d = selfKey.parts[k];
          if (d && d.locked && d.name === rec.keyFor) {
            selfKey.unlockPart(d.name); opened++;
          }
        });
        if (!opened) {
          /* the door may be listed under another name, so fall back to any locked door */
          Object.keys(this.parts).forEach(function (k) {
            var d = selfKey.parts[k];
            if (d && d.locked) { selfKey.unlockPart(d.name); opened++; }
          });
        }
        this.spark(rec.name);
        this.removePart(rec.name, false);
        return;
      }
      if (rec.value !== null && rec.value !== undefined) {
        this.setScore(this.state.score + rec.value);
        if (this.onSound) this.onSound('coin');
        this.spark(rec.name);
        this.removePart(rec.name);
      }
    },

    _updateCamera: function (dt) {
      var p = this.player.pos, mode = this.state.cameraMode;
      if (mode === 'first') {
        var fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
        this.camera.position.set(p.x + fx * 0.25, p.y + 1.62, p.z + fz * 0.25);
        this.camera.lookAt(p.x + fx * 12, p.y + 1.62, p.z + fz * 12);
        if (this.player.mesh) this.player.mesh.visible = false;
      } else if (mode === 'top') {
        this.camera.position.lerp(new THREE.Vector3(p.x, p.y + 22, p.z + 6), 0.12);
        this.camera.lookAt(p.x, p.y, p.z);
      } else if (mode === 'fixed') {
        var cp = this.state.cameraPos || [0, 14, 20];
        var cl = this.state.cameraLook || [0, 1, 0];
        this.camera.position.set(cp[0], cp[1], cp[2]);
        this.camera.lookAt(cl[0], cl[1], cl[2]);
      } else {
        var dist = mode === 'close' ? 5.6 : mode === 'far' ? 15 : 9.5;
        var height = mode === 'close' ? 3.2 : mode === 'far' ? 8 : 5.2;
        var target = new THREE.Vector3(
          p.x + Math.sin(this.yaw) * dist,
          p.y + height,
          p.z + Math.cos(this.yaw) * dist
        );
        if (this.player.mesh) this.player.mesh.visible = this.state.playerVisible !== false;
        this.camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
        if (this.state.shakeUntil && performance.now() < this.state.shakeUntil) {
          var amp = this.state.shakeAmount || 1;
          this.camera.position.x += (Math.random() - 0.5) * amp * 0.6;
          this.camera.position.y += (Math.random() - 0.5) * amp * 0.6;
        }
        this.camera.lookAt(p.x, p.y + 1.4, p.z);
      }
    },

    _renderOnce: function () {
      if (!this.renderer || !this.scene || !this.camera) return;
      this.renderer.render(this.scene, this.camera);
    },

    /* ---------- remote players ---------- */

    _buildRemoteAvatar: function (color) {
      var g = new THREE.Group();
      var skin = 0xf2c14e;
      function box(w, h, d, col) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col }));
        m.castShadow = true;
        return m;
      }
      var head = box(1.2, 1.2, 1.2, skin); head.position.y = 4.6;
      var torso = box(2, 2, 1, new THREE.Color(color).getHex()); torso.position.y = 3;
      var armL = box(1, 2, 1, new THREE.Color(color).getHex()); armL.position.set(-1.5, 3, 0);
      var armR = box(1, 2, 1, new THREE.Color(color).getHex()); armR.position.set(1.5, 3, 0);
      var legL = box(1, 2, 1, 0x24304a); legL.position.set(-0.5, 1, 0);
      var legR = box(1, 2, 1, 0x24304a); legR.position.set(0.5, 1, 0);
      g.add(head, torso, armL, armR, legL, legR);
      var s = 1.8 / 5.2;
      g.scale.set(s, s, s);
      return g;
    },

    addRemote: function (id, name, color) {
      if (this.remotes[id]) return this.remotes[id];
      var g = this._buildRemoteAvatar(color || '#2fa84f');
      if (name) {
        var cv = document.createElement('canvas');
        cv.width = 256; cv.height = 64;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(12,18,32,.7)';
        ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = '#e7ecf5';
        ctx.font = 'bold 32px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(name).slice(0, 12), 128, 34);
        var tex = new THREE.CanvasTexture(cv);
        var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        spr.scale.set(2.4, 0.6, 1);
        spr.position.y = 6.4;
        g.add(spr);
      }
      this.scene.add(g);
      var rec = { group: g, target: new THREE.Vector3(0, 0, 0) };
      this.remotes[id] = rec;
      return rec;
    },

    updateRemote: function (id, pos, ts) {
      var r = this.remotes[id];
      if (!r) { r = this.addRemote(id, '', '#2fa84f'); r.group.position.set(pos[0], pos[1], pos[2]); }
      r.target.set(pos[0], pos[1], pos[2]);
      r.lastRecvAt = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      /* a real teleport is the only thing that snaps */
      var g = r.group.position;
      var dx = r.target.x - g.x, dy = r.target.y - g.y, dz = r.target.z - g.z;
      if (dx * dx + dy * dy + dz * dz > 625) g.set(r.target.x, r.target.y, r.target.z);
    },

    removeRemote: function (id) {
      var r = this.remotes[id];
      if (!r) return;
      this.scene.remove(r.group);
      delete this.remotes[id];
    },

    stepRemotes: function (dt) {
      var step = (typeof dt === 'number' && dt > 0) ? dt : 0.016;
      var k = 1 - Math.exp(-14 * step);       /* same smoothing at any frame rate */
      for (var id in this.remotes) {
        var r = this.remotes[id];
        var g = r.group.position;
        var dx = r.target.x - g.x, dy = r.target.y - g.y, dz = r.target.z - g.z;
        if (dx * dx + dy * dy + dz * dz < 0.0004) continue;
        g.x += dx * k; g.y += dy * k; g.z += dz * k;
      }
    }
  };

  LZ.Engine = { create: function (canvas) { return new Engine(canvas); } };
})(typeof window !== 'undefined' ? window : globalThis);
