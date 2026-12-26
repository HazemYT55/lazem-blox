/* Interpreter: runs a parsed EasyLang program against the 3D engine. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  function Interp(engine) {
    this.engine = engine;
    this.score = 0;
    this.vars = { score: 0 };
    if (this.engine && this.engine.state) this.engine.state.vars = this.vars;
    this.errors = [];
    this.warnings = [];
    this.running = false;
    this.timers = [];
  }

  Interp.prototype = {
    run: function (ast) {
      var self = this;
      this.ast = ast;
      this.errors = [];
      this.warnings = (ast.warnings || []).slice();
      this.score = 0;
      this.vars = { score: 0 };
      this.timers = [];
      this.look = {};
      this.running = true;
      /* stage 1 is everything outside a `level` block, so old games run unchanged */
      this.levels = {};
      this.currentLevel = 1;
      var first = [];
      for (var q = 0; q < ast.statements.length; q++) {
        var qs = ast.statements[q];
        if (qs.type === 'level') this.levels[qs.n] = qs.body;
        else first.push(qs);
      }
      this._baseGui = first.filter(function (x) { return x.type === 'guiblock'; });
      this.levelCount = 1 + Object.keys(this.levels || {}).length;
      this.engine.state.level = 1;
      this.engine.state.levelTotal = this.levelCount;
      /* sky, ground, speed and the rest belong to the whole game, not one stage */
      this._baseSettings = first.filter(function (x) {
        return ['world', 'sky', 'ground', 'gravity', 'speed', 'jump', 'goal', 'camera'].indexOf(x.type) >= 0;
      });
      var topFirst = this._applyStatements(first);
      var selfIn = this;
      if (this.engine.on) this.engine.on('guiinput', function (p) { if (p) selfIn.vars.typed = String(p.value || ''); });
      if (this.engine.on) this.engine.on('guislider', function (p) { if (p) { selfIn.vars.slider = Number(p.value) || 0; selfIn.vars['slider:' + p.name] = Number(p.value) || 0; } });
      /* keep the `score` a game reads in sync with coins and parts that change it */
      if (this.engine.on) this.engine.on('scorechange', function (n) { selfIn.score = Number(n) || 0; });
      this.engine.begin();
      for (var m = 0; m < topFirst.length; m++) this.exec(topFirst[m]);
      this.announceLevel(1);
      return { ok: this.errors.length === 0, errors: this.errors, warnings: this.warnings };
    },

    /* the three passes that build a stage: settings, parts, then events and commands */
    _applyStatements: function (list) {
      var self = this, top = [];
      // pass 1: world settings, so the engine is ready before parts land
      for (var i = 0; i < list.length; i++) {
        var s = list[i];
        if (s.type === 'world') this.engine.setWorldName(s.name);
        else if (s.type === 'sky') this.engine.setSky(s.color);
        else if (s.type === 'ground') this.engine.setGround(s.size, s.color);
        else if (s.type === 'gravity') this.engine.setGravity(this.evalExpr(s.expr));
        else if (s.type === 'speed') this.engine.setSpeed(this.evalExpr(s.expr));
        else if (s.type === 'jump') this.engine.setJump(this.evalExpr(s.expr));
        else if (s.type === 'goal') this.engine.setGoal(s.value);
        else if (s.type === 'alarm') this.engine.setAlarm(s.value);
        else if (s.type === 'setspawn') {
          if (s.part) this.engine.setSpawnPart(s.part); else this.engine.setPlayerStart(s.pos);
        }
        else if (s.type === 'start') this.engine.setPlayerStart(s.pos);
        else if (s.type === 'camera') this.engine.setCameraMode(s.mode, s.pos, s.look);
      }
      // pass 2: parts
      for (var j = 0; j < list.length; j++) {
        var p = list[j];
        if (p.type === 'part') {
          try { this.engine.addPart(p); } catch (e) { this.errors.push('سطر ' + p.line + ': ' + e.message); }
        }
      }
      // pass 3: events + top-level commands
      for (var k = 0; k < list.length; k++) {
        var st = list[k];
        if (st.type === 'on') this.bindEvent(st);
        else if (st.type === 'every') {
          this.timers.push({ every: Math.max(0.1, st.seconds), acc: 0, body: st.body });
        } else if (st.type === 'timer') {
          this.timers.push({ every: Math.max(0.1, st.seconds), acc: 0, body: st.body, once: true });
        } else if (st.type === 'button') {
          /* capture THIS button: `st` is reused by the loop, so a closure over
             it would run whichever statement the loop ended on */
          (function (self2, btn) {
            if (self2.engine.showButton) self2.engine.showButton(btn.label, function () { self2.execBlock(btn.body); });
          })(this, st);
        } else if (['role', 'roles', 'round', 'weapon', 'hit', 'team', 'rotate'].indexOf(st.type) >= 0) {
          top.push(st);
        } else if (['say', 'hint', 'title', 'sound', 'score', 'remove', 'hide', 'show', 'move', 'setcolor', 'teleport',
                    'win', 'lose', 'restart', 'boost', 'if', 'tween', 'spin', 'respawn', 'checkpoint', 'kill',
                    'health', 'damage', 'coins', 'spares', 'dirt', 'customers', 'customersdone', 'playerVis',
                    'spawn', 'npcwalk', 'patrol', 'chase', 'orbit', 'bob', 'hud', 'countdown', 'setworld',
                    'let', 'assign', 'freeze', 'shake', 'spark', 'revive', 'fade', 'setlabel', 'teleportpart', 'unlock',
                    'ifnear', 'door', 'setspawn', 'teleportTo', 'look', 'guiblock', 'gui', 'flash', 'combo', 'explode', 'save', 'badge'].indexOf(st.type) >= 0) {
          top.push(st);
        }
      }
      return top;
    },

    /* `next level` — clear the stage and build the next one, keeping score and bag */
    goNextLevel: function () {
      var next = (this.currentLevel || 1) + 1;
      var body = this.levels && this.levels[next];
      if (!body) { this.engine.hint('مفيش مرحلة بعد كده'); return false; }
      var st0 = this.engine.state || {};
      var keepItems = (st0.items || []).slice();
      var keepCounts = JSON.parse(JSON.stringify(st0.itemCounts || {}));
      var keepKept = JSON.parse(JSON.stringify(st0.kept || {}));
      var keepScore = Number(st0.score) || 0;
      this.currentLevel = next;
      if (this.engine.screenFade) this.engine.screenFade(420);
      this.engine.clearWorld();
      var baseSet = this._baseSettings || [];
      for (var b0 = 0; b0 < baseSet.length; b0++) {
        var bs = baseSet[b0];
        if (bs.type === 'world') this.engine.setWorldName(bs.name);
        else if (bs.type === 'sky') this.engine.setSky(bs.color);
        else if (bs.type === 'ground') this.engine.setGround(bs.size, bs.color);
        else if (bs.type === 'gravity') this.engine.setGravity(this.evalExpr(bs.expr));
        else if (bs.type === 'speed') this.engine.setSpeed(this.evalExpr(bs.expr));
        else if (bs.type === 'jump') this.engine.setJump(this.evalExpr(bs.expr));
        else if (bs.type === 'goal') this.engine.setGoal(bs.value);
        else if (bs.type === 'camera') this.engine.setCameraMode(bs.mode, bs.pos, bs.look);
      }
      this.engine.state.items = keepItems;
      this.engine.state.itemCounts = keepCounts;
      this.engine.state.kept = keepKept;
      var topNext = this._applyStatements(body);
      this.engine._keepBagOnce = true;   /* begin() must not wipe the bag between stages */
      this.engine.begin();
      /* stand him back at the stage's start, or he is still inside the door he just used */
      var sp0 = this.engine.state.startPos || [0, 0, 0];
      this.engine.player.pos.set(sp0[0], sp0[1], sp0[2]);
      this.engine.player.vel.set(0, 0, 0);
      this.engine.state.level = next;
      this.engine.state.levelTotal = this.levelCount || next;

      /* begin() clears the on-screen widgets, so build the shared HUD again for this stage */
      var baseGui = this._baseGui || [];
      for (var g = 0; g < baseGui.length; g++) this.exec(baseGui[g]);
      for (var n2 = 0; n2 < topNext.length; n2++) this.exec(topNext[n2]);
      this.engine.setScore(keepScore);
      this.engine._pushScore();
      if (this.engine.onItems) this.engine.onItems(this.engine.itemList());
      this.engine.emit('start', { level: next });
      this.announceLevel(next);
      return true;
    },

    /* a big banner saying which stage he is on, only when the game has more than one */
    announceLevel: function (n) {
      var total = this.levelCount || 1;
      if (total < 2) return;
      var text = 'المرحلة ' + n + ' من ' + total;
      if (this.engine.title) this.engine.title(text);
      this.engine.emit('levelstart', { level: n, total: total });
    },

    bindEvent: function (st) {
      var self = this, ev = st.event, body = st.body;
      var handler = function (payload) { self.execBlock(body, payload); };
      if (ev.kind === 'start') this.engine.on('start', handler);
      else if (ev.kind === 'touch') {
        if (this.engine.watchTouch) this.engine.watchTouch(ev.name);
        this.engine.on('touch:' + ev.name, handler);
      }
      else if (ev.kind === 'tap') this.engine.on('tap:' + ev.name, handler);
      else if (ev.kind === 'armorbreak') {
        var abName = ev.name, abFired = false;
        this.engine.on('armorbreak', function (payload) {
          if (!payload || payload.name !== abName || abFired) return;
          abFired = true; handler(payload);
        });
      }
      else if (ev.kind === 'parthp') {
        var hpName = ev.name, hpOp = ev.op, hpVal = ev.value, hpFired = false;
        this.engine.on('hpchange', function (payload) {
          if (!payload || payload.name !== hpName || hpFired) return;
          var h = Number(payload.health);
          if ((hpOp === '<' && h < hpVal) || (hpOp === '>' && h > hpVal)) { hpFired = true; handler(payload); }
        });
      }
      else if (ev.kind === 'lap') this.engine.on('lap', handler);
      else if (ev.kind === 'typed') {
        var wantCode = String(ev.code);
        this.engine.on('guiinput', function (payload) {
          if (payload && String(payload.value == null ? '' : payload.value).trim() === wantCode) handler(payload);
        });
      }
      else if (ev.kind === 'petbite') {
        var petName = ev.name;
        this.engine.on('petattack', function (payload) { if (payload && payload.pet === petName) handler(payload); });
      }
      else if (ev.kind === 'alarmnum') {
        var aWant = ev.value;
        this.engine.on('alarmchange', function (payload) { if (payload && Number(payload.value) >= aWant) handler(payload); });
      }
      else if (ev.kind === 'alarmfull') this.engine.on('alarmfull', handler);
      else if (ev.kind === 'hears') {
        var hName = ev.name, hStone = ev.stone;
        this.engine.on('noise', function (payload) {
          if (!payload || payload.name !== hName) return;
          if (hStone && payload.stone !== hStone) return;
          handler(payload);
        });
      }
      else if (ev.kind === 'uses') {
        var useName = ev.name, useOn = ev.on;
        this.engine.on('itemuse', function (payload) {
          if (!payload || payload.name !== useName) return;
          if (useOn && payload.target !== useOn) return;
          handler(payload);
        });
      }
      else if (ev.kind === 'gets') {
        var getN = ev.name;
        this.engine.on('itemget', function (payload) { if (payload && payload.name === getN) handler(payload); });
      }
      else if (ev.kind === 'hides') this.engine.on('hides', handler);
      else if (ev.kind === 'unhides') this.engine.on('unhides', handler);
      else if (ev.kind === 'spotted') {
        var spotName = ev.name;
        this.engine.on('spotted', function (payload) { if (payload && payload.name === spotName) handler(payload); });
      }
      else if (ev.kind === 'dodge') {
        var dodName = ev.name;
        this.engine.on('dodge', function (payload) { if (payload && payload.name === dodName) handler(payload); });
      }
      else if (ev.kind === 'unlock') {
        var unName = ev.name;
        this.engine.on('unlock', function (payload) { if (payload && payload.name === unName) handler(payload); });
      }
      else if (ev.kind === 'healed') {
        var healName = ev.name;
        this.engine.on('healed', function (payload) { if (payload && payload.name === healName) handler(payload); });
      }
      else if (ev.kind === 'levelstart') this.engine.on('levelstart', handler);
      else if (ev.kind === 'partdiesany') this.engine.on('kill', handler);
      else if (ev.kind === 'partdies') {
        var wantName = ev.name;
        this.engine.on('kill', function (payload) { if (payload && payload.name === wantName) handler(payload); });
      }
      else if (ev.kind === 'hold') this.engine.on('hold:' + ev.name, handler);
      else if (ev.kind === 'release') this.engine.on('release:' + ev.name, handler);
      else if (ev.kind === 'enter') this.engine.on('enter:' + ev.name, handler);
      else if (ev.kind === 'leave') this.engine.on('leave:' + ev.name, handler);
      else if (ev.kind === 'clickname') this.engine.on('click:' + ev.name, handler);
      else if (ev.kind === 'touchtype') {
        var wantType = ev.partType;
        this.engine.on('touchany', function (payload) {
          if (payload && payload.type === wantType) handler(payload);
        });
      }
      else if (ev.kind === 'drag') this.engine.on('drag:' + ev.name, handler);
      else if (ev.kind === 'clean') this.engine.on('clean:' + ev.name, handler);
      else if (ev.kind === 'click') this.engine.on('click', handler);
      else if (ev.kind === 'jump') this.engine.on('jump', handler);
      else if (ev.kind === 'fall') this.engine.on('fall', handler);
      else if (ev.kind === 'dies') this.engine.on('dies', handler);
      else if (ev.kind === 'shootany') this.engine.on('shot', handler);
      else if (ev.kind === 'shoot') {
        var shootName = ev.name;
        this.engine.on('shot', function (payload) { if (payload && payload.name === shootName) handler(payload); });
      }
      else if (ev.kind === 'join') this.engine.on('join', handler);
      else if (ev.kind === 'timerend') this.engine.on('timerend', handler);
      else if (ev.kind === 'wavestart') this.engine.on('wavestart', handler);
      else if (ev.kind === 'waveend') this.engine.on('waveend', handler);
      else if (ev.kind === 'near') {
        /* fires once when the player walks in, and can fire again after walking out */
        var nRad = Number(ev.radius) || 4;
        var wasNear = false;
        this.engine.on('tick-near:' + ev.name, function (d) {
          if (d <= nRad) {
            if (!wasNear) { wasNear = true; handler({ name: ev.name, distance: d }); }
          } else if (wasNear) {
            wasNear = false;
          }
        });
      }
      else if (ev.kind === 'roundend') this.engine.on('roundend', handler);
      else if (ev.kind === 'score') {
        var op = ev.op, val = ev.value;
        this.engine.on('scorechange', function (score) {
          var hit = (op === '==') ? score === val : (op === '>=') ? score >= val : (op === '<=') ? score <= val : false;
          if (hit) handler({ score: score });
        });
      }
    },

    tick: function (dt) {
      for (var i = 0; i < this.timers.length; i++) {
        var t = this.timers[i];
        t.acc += dt;
        while (t.acc >= t.every) {
          t.acc -= t.every;
          this.execBlock(t.body, {});
          if (t.once) { this.timers.splice(i, 1); i--; break; }
        }
      }
    },

    evalExpr: function (e) {
      if (!e) return 0;
      if (e.type === 'num') return e.value;
      if (e.type === 'str') return String(e.value);
      if (e.type === 'saved') return (this.engine.savedValue ? this.engine.savedValue(e.key) : 0);
      if (e.type === 'var') {
        if (e.name === 'score') return this.score;
        if (e.name === 'coins') return this.coins || 0;
        if (e.name === 'health') return this.health || 0;
        if (e.name === 'spares') return this.spares || 0;
        if (e.name === 'combo') return (this.engine.state && this.engine.state.combo) || 0;
        if (e.name === 'badges') return (this.engine.badgeCount ? this.engine.badgeCount() : 0);
        if (e.name === 'hidden') return (this.engine && this.engine.playerHidden) ? 1 : 0;
        if (e.name === 'alarm') return (this.engine.state && this.engine.state.alarm) || 0;
        if (e.name === 'time') return this.engine.state && this.engine.state.countdownLeft ? Math.ceil(this.engine.state.countdownLeft) : 0;
        /* counters a game fills with `count` live on the engine, so read them first */
        var sv2 = this.engine.state && this.engine.state.vars;
        if (sv2 && sv2[e.name] !== undefined) return Number(sv2[e.name]) || 0;
        return this.vars[e.name] || 0;
      }
      if (e.type === 'has') {
        return (this.engine.hasItem && this.engine.hasItem(e.name, e.count)) ? 1 : 0;
      }
      if (e.type === 'amount') {
        return (this.engine.countItem && this.engine.countItem(e.name)) || 0;
      }
      if (e.type === 'owned') {
        if (this.owned && this.owned[e.name]) return 1;
        return (this.engine.savedValue && this.engine.savedValue('owned.' + e.name)) ? 1 : 0;
      }
      if (e.type === 'rand') {
        var lo = Math.min(e.min, e.max), hi = Math.max(e.min, e.max);
        return lo + Math.floor(Math.random() * (hi - lo + 1));
      }
      if (e.type === 'bin') {
        var a = this.evalExpr(e.left), b = this.evalExpr(e.right);
        if (e.op === '+') return a + b;
        if (e.op === '-') return a - b;
        if (e.op === '*') return a * b;
        if (e.op === '/') return b === 0 ? 0 : a / b;
        if (e.op === '%') return b === 0 ? 0 : a % b;
      }
      return 0;
    },

    setScore: function (n) {
      this.score = n;
      this.vars.score = n;
      this.engine.setScore(n);   /* the engine emits scorechange once */
    },

    testCond: function (cond) {
      if (!cond) return false;
      if (cond.op === 'and') return this.testCond(cond.left) && this.testCond(cond.right);
      if (cond.op === 'or') return this.testCond(cond.left) || this.testCond(cond.right);
      var a = this.evalExpr(cond.left), b = this.evalExpr(cond.right);
      switch (cond.op) {
        case '==': return a === b;
        case '!=': return a !== b;
        case '>': return a > b;
        case '<': return a < b;
        case '>=': return a >= b;
        case '<=': return a <= b;
        default: return false;
      }
    },

    /* the engine owns the live variable bag once a game is running; keep reading the same object */
    _syncVars: function () {
      if (this.engine && this.engine.state && this.engine.state.vars) this.vars = this.engine.state.vars;
    },
    execBlock: function (body, payload) {
      /* read the live variable bag before writing to it, or `touched` lands on a stale copy */
      this._syncVars();
      /* `touched` is the part that fired this touch event, so one block can serve every coin.
         A handler that runs inside this one (say `when player gets` inside `when player touches`)
         sets it too, so put the outer name back when the inner block is done. */
      var prevTouched = this.vars.touched, prevTapped = this.vars.tapped;
      if (payload && payload.name) this.vars.touched = payload.name;
      if (payload && payload.item) this.vars.tapped = payload.item;
      for (var i = 0; i < body.length; i++) this.exec(body[i], payload);
      this.vars.touched = prevTouched;
      this.vars.tapped = prevTapped;
    },

    exec: function (s) {
      this._syncVars();
      if (!this.running) return;
      try {
        switch (s.type) {
          case 'say': this.engine.say(s.expr ? String(this.evalExpr(s.expr)) : s.text); break;
          case 'guiblock': {
            var selfG = this;
            var spec = s.spec || {};
            if (spec.kind === 'button' && s.body && s.body.length) {
              this.engine.guiOp({ op: 'add', spec: spec, onTap: function () { selfG.execBlock(s.body); } });
            } else {
              this.engine.guiOp({ op: 'add', spec: spec });
            }
            break;
          }
          case 'button': {
            var self3 = this;
            if (this.engine.showButton) this.engine.showButton(s.label, function () { self3.execBlock(s.body); });
            break;
          }
          case 'timer':
            this.timers.push({ every: Math.max(0.1, s.seconds), acc: 0, body: s.body, once: true });
            break;
          case 'gui': {
            var gv = s.value;
            if (s.expr) { try { gv = this.evalExpr(s.value); } catch (e) { gv = 0; } }
            if (s.rowExpr && s.value && s.value.length === 2) {
              var rv = 0;
              try { rv = this.evalExpr(s.value[1]); } catch (e) { rv = 0; }
              gv = [s.value[0], rv];
            }
            if (this.engine.guiOp) this.engine.guiOp({ op: s.action, name: s.name, prop: s.prop, value: gv });
            break;
          }
          case 'hint': if (this.engine.hint) this.engine.hint(s.text); break;
          case 'title': if (this.engine.title) this.engine.title(s.text); break;
          case 'sound': if (this.engine.sound) this.engine.sound(s.name); break;
          case 'rotate': if (this.engine.rotatePart) this.engine.rotatePart(s.name, s.degrees); break;
          case 'role': if (this.engine.setRole) this.engine.setRole(s.name); break;
          case 'roles': if (this.engine.autoRoles) this.engine.autoRoles(); break;
          case 'round': if (this.engine.startRound) this.engine.startRound(s.seconds); break;
          case 'weapon': if (this.engine.giveWeapon) this.engine.giveWeapon(s.weapon, s.damage, s.ammo); break;
          case 'hit': if (this.engine.hitPart) this.engine.hitPart(s.name, s.damage); break;
          case 'team': if (this.engine.setTeam) this.engine.setTeam(s.name, s.score, s.op); break;
          case 'tween': if (this.engine.tweenPart) this.engine.tweenPart(s.name, s.pos, s.seconds); break;
          case 'spin': if (this.engine.spinPart) this.engine.spinPart(s.name, s.value); break;
          case 'respawn': if (this.engine.respawn) this.engine.respawn(); break;
          case 'checkpoint': if (this.engine.checkpoint) this.engine.checkpoint(); break;
          case 'flash': if (this.engine.flashPart) this.engine.flashPart(s.name); break;
          case 'kill': if (this.engine.killPlayer) this.engine.killPlayer(); break;
          case 'health':
            if (this.engine.setHealth) this.engine.setHealth(s.value);
            this.health = s.value;
            break;
          case 'damage':
            if (this.engine.damage) this.engine.damage(s.value);
            this.health = Math.max(0, (this.health || 100) - s.value);
            break;
          case 'coins':
            if (this.engine.coins) this.engine.coins((s.negate ? -1 : 1) * this.evalExpr(s.delta));
            break;
          case 'spares':
            this.spares = Math.max(0, (this.spares || 0) + s.delta);
            if (this.engine.setSpares) this.engine.setSpares(this.spares);
            break;
          case 'dirt':
            if (this.engine.setDirt) this.engine.setDirt(s.name, s.value);
            break;
          case 'customers':
            if (root.LZ && LZ.Customers) this.engine.__shop = LZ.Customers.start(this.engine);
            break;
          case 'customersdone':
            if (this.engine.__shop) this.engine.__shop.jobDone(true);
            break;
          case 'spawn': if (this.engine.spawnNpc) this.engine.spawnNpc(s.name, s.pos); break;
          case 'npcwalk': if (this.engine.tweenPart) this.engine.tweenPart(s.name, s.pos, 2); break;
          case 'score': {
            var v = this.evalExpr(s.expr);
            if (s.op === '+') this.setScore(this.score + v);
            else if (s.op === '-') this.setScore(this.score - v);
            else this.setScore(v);
            break;
          }
          case 'patrol': if (this.engine.patrol) this.engine.patrol(s.name, s.pos, s.seconds); break;
          case 'chase': if (this.engine.chase) this.engine.chase(s.name, s.speed); break;
          case 'orbit': if (this.engine.orbit) this.engine.orbit(s.name, s.radius, s.speed); break;
          case 'bob': if (this.engine.bob) this.engine.bob(s.name, s.amount); break;
          case 'hud': if (this.engine.hud) this.engine.hud(s.expr ? String(this.evalExpr(s.expr)) : s.text); break;
          case 'countdown': if (this.engine.countdown) this.engine.countdown(s.seconds); break;
          case 'spark': if (this.engine.spark) this.engine.spark(s.name); break;
          case 'revive': if (this.engine.restore) this.engine.restore(s.name); break;
          case 'fade': if (this.engine.fadePart) this.engine.fadePart(s.name, s.to, s.seconds); break;
          case 'door': if (this.engine.setDoor) this.engine.setDoor(s.name, s.open, s.seconds); break;
          case 'setlabel': if (this.engine.setPartLabel) this.engine.setPartLabel(s.name, s.text); break;
          case 'teleportpart': if (this.engine.teleportPart) this.engine.teleportPart(s.name, s.pos); break;
          case 'ifnear': {
            var dist = this.engine.distanceTo ? this.engine.distanceTo(s.name) : 999;
            this.execBlock(dist <= s.radius ? s.then : (s.else || []));
            break;
          }
          case 'shake': if (this.engine.shake) this.engine.shake(s.value); break;
          case 'throwstone': if (this.engine.throwStone) this.engine.throwStone(s.name, s.pos); break;
          case 'nextlevel': this.goNextLevel(); break;
          case 'useitem': {
            /* using an item he does not carry says so instead of doing nothing */
            var usedOk = this.engine.useItem ? this.engine.useItem(s.name, s.target) : false;
            if (!usedOk && this.engine.hint) this.engine.hint('معاكش ' + s.name + ' — لازم تجيبه الأول');
            break;
          }
          case 'give': if (this.engine.giveItem) this.engine.giveItem(s.name, s.count, s.keep); break;
          case 'drop': if (this.engine.takeItem) this.engine.takeItem(s.name, s.count); break;
          case 'speed': if (this.engine.setSpeed) this.engine.setSpeed(this.evalExpr(s.expr)); break;
          case 'jump': if (this.engine.setJump) this.engine.setJump(this.evalExpr(s.expr)); break;
          case 'gravity': if (this.engine.setGravity) this.engine.setGravity(this.evalExpr(s.expr)); break;
          case 'freeze': if (this.engine.setFrozen) this.engine.setFrozen(s.on); break;
          case 'let': this.vars[s.name] = this.evalExpr(s.expr); break;
          case 'assign': this.vars[s.name] = this.evalExpr(s.expr); break;
          case 'setworld':
            if (s.what === 'speed' && this.engine.setSpeed) this.engine.setSpeed(s.value);
            else if (s.what === 'jump' && this.engine.setJump) this.engine.setJump(s.value);
            else if (s.what === 'gravity' && this.engine.setGravity) this.engine.setGravity(s.value);
            else if (s.what === 'jumps' && this.engine.setMaxJumps) this.engine.setMaxJumps(s.value);
            break;
          case 'remove': this.engine.removePart(s.nameVar ? this.vars[s.nameVar] : s.name); break;
          case 'hide': this.engine.setVisible(s.name, false); break;
          case 'show': this.engine.setVisible(s.name, true); break;
          case 'visgroup': if (this.engine.setVisibleGroup) this.engine.setVisibleGroup(s.group, s.on); break;
          case 'playerVis': if (this.engine.setPlayerVisible) this.engine.setPlayerVisible(s.on); break;
          case 'move': this.engine.movePartBy(s.name, s.delta); break;
          case 'setcolor': this.engine.setPartColor(s.name, s.color); break;
          case 'sky': this.engine.setSky(s.color); break;
          case 'weather': this.engine.setWeather(s.kind); break;
          case 'unlock': this.engine.unlockPart(s.name); break;
          case 'setprop': if (this.engine.setPartProp) this.engine.setPartProp(s.name, s.prop, s.value); break;
          case 'explode': if (this.engine.explode) this.engine.explode(s.name); break;
          case 'combo': if (this.engine.setComboWindow) this.engine.setComboWindow(s.seconds); break;
          case 'save': if (this.engine.saveValue) this.engine.saveValue(s.key, this.evalExpr(s.expr)); break;
          case 'badge': if (this.engine.awardBadge) this.engine.awardBadge(s.name); break;
          case 'buy': {
            this.owned = this.owned || {};
            var bName = s.name, bCost = Math.max(0, Number(s.cost) || 0);
            /* paying with something from the bag instead of coins */
            if (s.pay) {
              var payNeed = Math.max(1, Math.floor(Number(s.count) || 1));
              var payHave = this.engine.countItem ? this.engine.countItem(s.pay) : 0;
              if (payHave < payNeed) {
                this.engine.hint('محتاج ' + payNeed + ' ' + s.pay + ' — معاك ' + payHave);
                break;
              }
              if (this.engine.takeItem) this.engine.takeItem(s.pay, payNeed);
              if (this.engine.giveItem) this.engine.giveItem(bName, 1, true);
              if (this.engine.onSound) this.engine.onSound('coin');
              this.engine.emit('bought', { name: bName, paid: s.pay, count: payNeed });
              this.engine.hint('اشتريت ' + bName);
              break;
            }
            if (this.owned[bName]) { if (this.engine.onSay) this.engine.onSay('انت شاري "' + bName + '" خلاص'); break; }
            if ((this.coins || 0) < bCost) {
              if (this.engine.onSay) this.engine.onSay('مش معاك كفاية — "' + bName + '" ب' + bCost + ' كوينز');
              break;
            }
            if (bCost > 0 && this.engine.coins) this.engine.coins(-bCost);
            this.owned[bName] = true;
            /* what the player bought stays bought, even after a reload */
            if (this.engine.saveValue) this.engine.saveValue('owned.' + bName, 1);
            if (this.engine.onSound) this.engine.onSound('coin');
            this.engine.emit('bought', { name: bName, cost: bCost });
            if (this.engine.onSay) this.engine.onSay('اشتريت "' + bName + '"');
            break;
          }
          case 'teleport': this.engine.teleportPlayer(s.pos); break;
          case 'teleportTo': {
            var tpRec = this.engine.parts[s.name];
            if (tpRec) this.engine.teleportPlayer([tpRec.pos.x, tpRec.pos.y + 1, tpRec.pos.z]);
            break;
          }
          case 'count': {
            var cvs = (this.engine.state && this.engine.state.vars) || this.vars || {};
            var cur = Number(cvs[s.name]) || 0;
            var val = (s.op === '+') ? cur + (s.value || 1) : (s.op === '-') ? cur - (s.value || 1) : (s.value || 0);
            cvs[s.name] = val;
            if (this.engine.state) this.engine.state.vars = cvs;
            this.engine.emit('countchange', { name: s.name, value: val });
            break;
          }
          case 'setspawn': if (s.part) this.engine.setSpawnPart(s.part); else if (this.engine.setPlayerStart) this.engine.setPlayerStart(s.pos); break;
          case 'look': {
            this.look = this.look || {};
            if (s.color) {
              if (s.what === 'shirt') this.look.shirt = s.color;
              else if (s.what === 'pants') this.look.pants = s.color;
              else if (s.what === 'skin') this.look.body = s.color;
            } else if (s.what === 'hair') {
              this.look.hair = (s.value === 'none' ? null : s.value);
            } else if (s.what === 'hat') {
              this.look.hat = (s.value === 'none' ? null : s.value);
            }
            if (this.engine.avatarLook) this.engine.avatarLook(this.look);
            break;
          }
          case 'win': this.engine.win(); break;
          case 'lose': this.engine.lose(); break;
          case 'restart': this.engine.restart(); break;
          case 'boost': this.engine.boost(s.value); break;
          case 'if': {
            this.execBlock(this.testCond(s.cond) ? s.then : (s.else || []));
            break;
          }
        }
      } catch (e) {
        this.errors.push('سطر ' + (s.line || '?') + ': ' + e.message);
      }
    }
  };

  LZ.Interp = {
    create: function (engine) { return new Interp(engine); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
