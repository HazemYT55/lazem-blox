/* Interpreter: runs a parsed EasyLang program against the 3D engine. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};

  function Interp(engine) {
    this.engine = engine;
    this.score = 0;
    this.vars = { score: 0 };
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
      this.running = true;
      var top = [];
      var parts = [];

      // pass 1: world settings, so the engine is ready before parts land
      for (var i = 0; i < ast.statements.length; i++) {
        var s = ast.statements[i];
        if (s.type === 'world') this.engine.setWorldName(s.name);
        else if (s.type === 'sky') this.engine.setSky(s.color);
        else if (s.type === 'ground') this.engine.setGround(s.size, s.color);
        else if (s.type === 'gravity') this.engine.setGravity(s.value);
        else if (s.type === 'speed') this.engine.setSpeed(s.value);
        else if (s.type === 'jump') this.engine.setJump(s.value);
        else if (s.type === 'goal') this.engine.setGoal(s.value);
        else if (s.type === 'start') this.engine.setPlayerStart(s.pos);
        else if (s.type === 'camera') this.engine.setCameraMode(s.mode, s.pos, s.look);
      }
      // pass 2: parts
      for (var j = 0; j < ast.statements.length; j++) {
        var p = ast.statements[j];
        if (p.type === 'part') {
          try { this.engine.addPart(p); } catch (e) { this.errors.push('سطر ' + p.line + ': ' + e.message); }
        }
      }
      // pass 3: events + top-level commands
      for (var k = 0; k < ast.statements.length; k++) {
        var st = ast.statements[k];
        if (st.type === 'on') this.bindEvent(st);
        else if (st.type === 'every') {
          var body = st.body;
          this.timers.push({ every: Math.max(0.1, st.seconds), acc: 0, body: body });
        } else if (st.type === 'timer') {
          this.timers.push({ every: Math.max(0.1, st.seconds), acc: 0, body: st.body, once: true });
        } else if (st.type === 'button') {
          /* capture THIS button: `st` is reused by the loop, so a closure over it
             would run whichever statement the loop ended on */
          (function (self2, btn) {
            if (self2.engine.showButton) self2.engine.showButton(btn.label, function () { self2.execBlock(btn.body); });
          })(this, st);
        } else if (['role', 'roles', 'round', 'weapon', 'hit', 'team', 'rotate'].indexOf(st.type) >= 0) {
          top.push(st);
        } else if (['say', 'hint', 'title', 'sound', 'score', 'remove', 'hide', 'show', 'move', 'setcolor', 'teleport',
                    'win', 'lose', 'restart', 'boost', 'if', 'tween', 'spin', 'respawn', 'checkpoint', 'kill',
                    'health', 'damage', 'coins', 'spares', 'dirt', 'customers', 'customersdone', 'playerVis',
                    'spawn', 'npcwalk'].indexOf(st.type) >= 0) {
          top.push(st);
        }
      }
      this.engine.begin();
      for (var m = 0; m < top.length; m++) this.exec(top[m]);
      return { ok: this.errors.length === 0, errors: this.errors, warnings: this.warnings };
    },

    bindEvent: function (st) {
      var self = this, ev = st.event, body = st.body;
      var handler = function (payload) { self.execBlock(body, payload); };
      if (ev.kind === 'start') this.engine.on('start', handler);
      else if (ev.kind === 'touch') this.engine.on('touch:' + ev.name, handler);
      else if (ev.kind === 'clickname') this.engine.on('click:' + ev.name, handler);
      else if (ev.kind === 'drag') this.engine.on('drag:' + ev.name, handler);
      else if (ev.kind === 'clean') this.engine.on('clean:' + ev.name, handler);
      else if (ev.kind === 'click') this.engine.on('click', handler);
      else if (ev.kind === 'jump') this.engine.on('jump', handler);
      else if (ev.kind === 'fall') this.engine.on('fall', handler);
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
      if (e.type === 'var') {
        if (e.name === 'score') return this.score;
        if (e.name === 'coins') return this.coins || 0;
        if (e.name === 'health') return this.health || 0;
        if (e.name === 'spares') return this.spares || 0;
        return this.vars[e.name] || 0;
      }
      if (e.type === 'bin') {
        var a = this.evalExpr(e.left), b = this.evalExpr(e.right);
        if (e.op === '+') return a + b;
        if (e.op === '-') return a - b;
        if (e.op === '*') return a * b;
        if (e.op === '/') return b === 0 ? 0 : a / b;
      }
      return 0;
    },

    setScore: function (n) {
      this.score = n;
      this.vars.score = n;
      this.engine.setScore(n);
      this.engine.emit('scorechange', n);
    },

    execBlock: function (body, payload) {
      for (var i = 0; i < body.length; i++) this.exec(body[i], payload);
    },

    exec: function (s) {
      if (!this.running) return;
      try {
        switch (s.type) {
          case 'say': this.engine.say(s.text); break;
          case 'button': {
            var self3 = this;
            if (this.engine.showButton) this.engine.showButton(s.label, function () { self3.execBlock(s.body); });
            break;
          }
          case 'timer':
            this.timers.push({ every: Math.max(0.1, s.seconds), acc: 0, body: s.body, once: true });
            break;
          case 'hint': if (this.engine.hint) this.engine.hint(s.text); break;
          case 'title': if (this.engine.title) this.engine.title(s.text); break;
          case 'sound': if (this.engine.sound) this.engine.sound(s.name); break;
          case 'rotate': if (this.engine.rotatePart) this.engine.rotatePart(s.name, s.degrees); break;
          case 'role': if (this.engine.setRole) this.engine.setRole(s.name); break;
          case 'roles': if (this.engine.autoRoles) this.engine.autoRoles(); break;
          case 'round': if (this.engine.startRound) this.engine.startRound(s.seconds); break;
          case 'weapon': if (this.engine.giveWeapon) this.engine.giveWeapon(s.weapon); break;
          case 'hit': if (this.engine.hitPart) this.engine.hitPart(s.name, s.damage); break;
          case 'team': if (this.engine.setTeam) this.engine.setTeam(s.name, s.score); break;
          case 'tween': if (this.engine.tweenPart) this.engine.tweenPart(s.name, s.pos, s.seconds); break;
          case 'spin': if (this.engine.spinPart) this.engine.spinPart(s.name, s.value); break;
          case 'respawn': if (this.engine.respawn) this.engine.respawn(); break;
          case 'checkpoint': if (this.engine.checkpoint) this.engine.checkpoint(); break;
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
            if (this.engine.coins) this.engine.coins(s.delta);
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
          case 'remove': this.engine.removePart(s.name); break;
          case 'hide': this.engine.setVisible(s.name, false); break;
          case 'show': this.engine.setVisible(s.name, true); break;
          case 'playerVis': if (this.engine.setPlayerVisible) this.engine.setPlayerVisible(s.on); break;
          case 'move': this.engine.movePartBy(s.name, s.delta); break;
          case 'setcolor': this.engine.setPartColor(s.name, s.color); break;
          case 'teleport': this.engine.teleportPlayer(s.pos); break;
          case 'win': this.engine.win(); break;
          case 'lose': this.engine.lose(); break;
          case 'restart': this.engine.restart(); break;
          case 'boost': this.engine.boost(s.value); break;
          case 'if': {
            var a = this.evalExpr(s.cond.left), b = this.evalExpr(s.cond.right), ok;
            switch (s.cond.op) {
              case '==': ok = a === b; break;
              case '!=': ok = a !== b; break;
              case '>': ok = a > b; break;
              case '<': ok = a < b; break;
              case '>=': ok = a >= b; break;
              case '<=': ok = a <= b; break;
              default: ok = false;
            }
            this.execBlock(ok ? s.then : (s.else || []));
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
