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
        else if (s.type === 'camera') this.engine.setCameraMode(s.mode);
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
        } else if (['say', 'score', 'remove', 'hide', 'show', 'move', 'setcolor', 'teleport', 'win', 'lose', 'restart', 'boost', 'if'].indexOf(st.type) >= 0) {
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
      else if (ev.kind === 'click') this.engine.on('click', handler);
      else if (ev.kind === 'jump') this.engine.on('jump', handler);
      else if (ev.kind === 'fall') this.engine.on('fall', handler);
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
        }
      }
    },

    evalExpr: function (e) {
      if (!e) return 0;
      if (e.type === 'num') return e.value;
      if (e.type === 'var') return e.name === 'score' ? this.score : (this.vars[e.name] || 0);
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
