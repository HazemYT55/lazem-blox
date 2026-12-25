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
      running: false, won: false, lost: false, score: 0, goal: 0,
      gravity: DEFAULTS.gravity, speed: DEFAULTS.speed, jumpPower: DEFAULTS.jump,
      cameraMode: DEFAULTS.camera, worldName: '', boostUntil: 0, boostFactor: 1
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
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.75));
      this.renderer.shadowMap.enabled = true;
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
      });
      root.addEventListener('keyup', function (e) { self.keys[self._keyName(e)] = false; });

      var dragId = null, lastX = 0;
      this.canvas.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        dragId = e.pointerId; lastX = e.clientX;
      });
      this.canvas.addEventListener('pointermove', function (e) {
        if (dragId !== e.pointerId) return;
        self.yaw -= (e.clientX - lastX) * 0.006;
        lastX = e.clientX;
      });
      root.addEventListener('pointerup', function (e) { if (dragId === e.pointerId) dragId = null; });
      root.addEventListener('pointercancel', function () { dragId = null; });

      this.canvas.addEventListener('mousedown', function (e) {
        if (e.button === 0) { self.dragging = true; self.dragMoved = 0; }
      });
      root.addEventListener('mouseup', function (e) {
        if (!self.dragging) return;
        self.dragging = false;
        if (self.dragMoved < 6 && self.state.running) {
          /* a click that landed on a shape also fires click:<name> */
          var hit = self._pickAt(e.clientX, e.clientY);
          if (hit) self.emit('click:' + hit, { name: hit });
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

    _tryJump: function () {
      if (this.state.won || this.state.lost) return;
      if (!this.player.grounded) return;
      this.player.vel.y = this.state.jumpPower;
      this.player.grounded = false;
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
    setPlayerStart: function (p) { this.state.startPos = p; },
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
        default: return [1, 1, 1];
      }
    },

    addPart: function (p) {
      if (this.parts[p.name]) throw new Error('فيه جزء بنفس الاسم "' + p.name + '"');
      var size = this._partSize(p.partType, p.size);
      var color = p.color || (p.partType === 'coin' ? '#f2c14e' : p.partType === 'tree' ? '#2f7d43' : '#8f9bb3');
      var group = new THREE.Group();
      var mat = new THREE.MeshLambertMaterial({ color: color });
      if (p.glow || p.partType === 'coin') mat.emissive = new THREE.Color(color).multiplyScalar(0.22);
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

      group.position.set(p.pos[0], p.pos[1], p.pos[2]);
      group.userData.partName = p.name;
      this.world.add(group);

      var rec = {
        name: p.name, type: p.partType, group: group, mesh: mesh, mat: mat,
        pos: new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
        size: size, spin: p.spin || (p.partType === 'coin' ? 1.8 : 0), bounce: !!p.bounce,
        baseY: p.pos[1], inside: false, rotY: (p.rotate !== undefined ? p.rotate * Math.PI / 180 : undefined),
        solid: (p.partType === 'box' || p.partType === 'wall' || p.partType === 'platform' || p.partType === 'tree')
      };
      this.parts[p.name] = rec;
      if (rec.solid) this.solids.push(rec); else this.triggers.push(rec);
      return rec;
    },

    removePart: function (name) {
      var r = this.parts[name];
      if (!r) return;
      this.world.remove(r.group);
      if (r.mesh && r.mesh.geometry) r.mesh.geometry.dispose();
      delete this.parts[name];
      this.solids = this.solids.filter(function (x) { return x !== r; });
      this.triggers = this.triggers.filter(function (x) { return x !== r; });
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
    },

    movePartBy: function (name, d) {
      var r = this.parts[name]; if (!r) return;
      r.pos.x += d[0]; r.pos.y += d[1]; r.pos.z += d[2];
      r.baseY = r.pos.y;
      r.group.position.copy(r.pos);
    },

    _reindex: function () {
      var self = this;
      this.solids = []; this.triggers = [];
      Object.keys(this.parts).forEach(function (k) {
        var r = self.parts[k];
        r.solid = r.group.visible && (r.type === 'box' || r.type === 'wall' || r.type === 'platform' || r.type === 'tree');
        if (r.solid) self.solids.push(r); else self.triggers.push(r);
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

    /* ---------- events ---------- */

    on: function (name, fn) { (this.listeners[name] = this.listeners[name] || []).push(fn); },
    emit: function (name, payload) {
      var l = this.listeners[name] || [];
      for (var i = 0; i < l.length; i++) {
        try { l[i](payload); } catch (e) { if (this.onError) this.onError(e); }
      }
      if (this.onEvent) this.onEvent(name, payload);
    },
    say: function (text) { if (this.onSay) this.onSay(text); },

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
    giveWeapon: function (kind) {
      this.state.weapon = String(kind || '');
      if (this.onWeapon) this.onWeapon(this.state.weapon);
    },
    setTeam: function (name, score) {
      this.state.team = String(name || '').slice(0, 20);
      this.state.teamScore = Number(score) || 0;
      if (this.onTeam) this.onTeam(this.state.team, this.state.teamScore);
    },
    /* hitting something: a spawned character loses health and disappears at zero */
    hitPart: function (name, damage) {
      var r = this.parts[name];
      if (!r) return;
      var d = Number(damage) || 1;
      r.health = (r.health === undefined ? 3 : r.health) - d;
      if (this.onSay) this.onSay(r.health > 0 ? ('اتضرب! باقي ' + r.health) : 'خلاص');
      if (r.health <= 0) { this.removePart(name); this.emit('kill', { name: name }); }
      else if (r.group) { r.group.position.y += 0.15; }   /* a visible flinch */
    },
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
    coins: function (delta) { if (this.onCoins) this.onCoins(Number(delta) || 0); },
    setHealth: function (n) { this.state.health = Math.max(0, Number(n) || 0); if (this.onHealth) this.onHealth(this.state.health); },
    damage: function (n) {
      var base = (this.state.health === undefined ? 100 : this.state.health);
      this.setHealth(base - (Number(n) || 0));
      if (this.state.health <= 0) this.lose();
    },
    checkpoint: function () {
      this.state.checkpoint = [this.player.pos.x, this.player.pos.y, this.player.pos.z];
      if (this.onSay) this.onSay('نقطة حفظ');
    },
    respawn: function () {
      var p = this.state.checkpoint || this.state.start || [0, 2, 0];
      this.player.pos.set(p[0], p[1], p[2]);
      this.player.vel.set(0, 0, 0);
    },
    killPlayer: function () { this.respawn(); },

    _pushScore: function () { if (this.onScore) this.onScore(this.state.score, this.state.goal); },
    setScore: function (n) { this.state.score = n; this._pushScore(); },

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
      this.state.running = true;
      this.state.won = false;
      this.state.lost = false;
      this.state.score = 0;
      this.state.boostFactor = 1;
      this.state.boostUntil = 0;
      if (!this.groundMesh) this.setGround(DEFAULTS.groundSize, DEFAULTS.groundColor);
      var sp = this.state.startPos || [0, 0, 0];
      this.player.pos.set(sp[0], sp[1], sp[2]);
      this.player.vel.set(0, 0, 0);
      this.player.mesh.visible = this.state.playerVisible !== false;
      this._pushScore();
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
        running: this.state.running, won: false, lost: false, score: 0, goal: 0,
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
        this._update(dt);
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
        var k = this.keys;
        if (k['w'] || k['arrowup']) mv.z -= 1;
        if (k['s'] || k['arrowdown']) mv.z += 1;
        // standard: A = left, D = right (arrow keys too). One setting flips it if it feels wrong.
        var goLeft = !!(k['a'] || k['arrowleft']);
        var goRight = !!(k['d'] || k['arrowright']);
        if (LZ.Settings && LZ.Settings.swapAD()) { var swap = goLeft; goLeft = goRight; goRight = swap; }
        if (goLeft) mv.x -= 1;
        if (goRight) mv.x += 1;
        /* phone joystick: already screen-relative (push right = move right), so swapAD does not apply */
        if (this.touchMove) { mv.x += this.touchMove.x; mv.z += this.touchMove.z; }
        if (k['q']) this.yaw += dt * 1.6;
        if (k['e']) this.yaw -= dt * 1.6;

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

        p.grounded = false;
        if (p.pos.y <= 0) { p.pos.y = 0; if (p.vel.y < 0) p.vel.y = 0; p.grounded = true; }

        for (var j = 0; j < this.solids.length; j++) this._resolve(p, this.solids[j]);

        if (p.pos.y < -30) { this.emit('fall', {}); p.pos.set(0, 2, 0); p.vel.set(0, 0, 0); }

        this._checkTouches();
        if (st.goal > 0 && st.score >= st.goal && !st.won) this.win();
      }

      if (p.mesh) {
        p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
        p.mesh.rotation.y = p.facing;
        this._animateAvatar(dt, moving && p.grounded);
      }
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

      var ox = Math.min(pmaxx - bminx, bmaxx - pminx);
      var oy = Math.min(pmaxy - bminy, bmaxy - pminy);
      var oz = Math.min(pmaxz - bminz, bmaxz - pminz);

      if (oy <= ox && oy <= oz) {
        if (p.pos.y + h / 2 > cy) { p.pos.y = bmaxy; if (p.vel.y < 0) p.vel.y = 0; p.grounded = true; }
        else { p.pos.y = bminy - h; if (p.vel.y > 0) p.vel.y = 0; }
      } else if (ox <= oz) {
        p.pos.x += (p.pos.x < cx ? -ox : ox);
        p.vel.x = 0;
      } else {
        p.pos.z += (p.pos.z < cz ? -oz : oz);
        p.vel.z = 0;
      }
    },

    _checkTouches: function () {
      var p = this.player, c = new THREE.Vector3(p.pos.x, p.pos.y + p.height * 0.5, p.pos.z);
      for (var i = 0; i < this.triggers.length; i++) {
        var tr = this.triggers[i];
        if (!tr.group.visible) continue;
        var rad = Math.max(tr.size[0], tr.size[2]) * 0.5 + p.radius;
        var near = c.distanceTo(new THREE.Vector3(tr.pos.x, tr.pos.y, tr.pos.z)) < rad + 0.35;
        if (near && !tr.inside) { tr.inside = true; this.emit('touch:' + tr.name, { name: tr.name }); }
        else if (!near && tr.inside) { tr.inside = false; }
      }
    },

    _updateCamera: function (dt) {
      var p = this.player.pos, mode = this.state.cameraMode;
      if (mode === 'top') {
        this.camera.position.lerp(new THREE.Vector3(p.x, p.y + 22, p.z + 6), 0.12);
        this.camera.lookAt(p.x, p.y, p.z);
      } else if (mode === 'fixed') {
        var cp = this.state.cameraPos || [0, 14, 20];
        var cl = this.state.cameraLook || [0, 1, 0];
        this.camera.position.set(cp[0], cp[1], cp[2]);
        this.camera.lookAt(cl[0], cl[1], cl[2]);
      } else {
        var dist = 9.5, height = 5.2;
        var target = new THREE.Vector3(
          p.x + Math.sin(this.yaw) * dist,
          p.y + height,
          p.z + Math.cos(this.yaw) * dist
        );
        this.camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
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
