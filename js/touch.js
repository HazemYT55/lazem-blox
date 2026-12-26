/* Lazem-blox — on-screen controls for phones: a joystick on the left, a jump button on the right.
   They feed the same screen-relative movement the keyboard uses (engine.setTouchMove), so every
   game and every camera mode behaves the same. Hidden on desktop unless ?touch=1 is in the URL. */
(function (root) {
  'use strict';
  var LZ = root.LZ = root.LZ || {};
  var MAX = 46; /* how far the knob can travel from the centre, in px */

  function wanted() {
    var q = (root.location && root.location.search) || '';
    if (/[?&]touch=1\b/.test(q)) return true;
    if (/[?&]touch=0\b/.test(q)) return false;
    /* a coarse pointer is a phone or tablet. A touch laptop reports fine pointers, so it only
       gets the pad when the window is phone-sized (and it can always be forced with ?touch=1). */
    if (root.matchMedia && root.matchMedia('(pointer: coarse)').matches) return true;
    var touch = (root.navigator && root.navigator.maxTouchPoints > 0) || ('ontouchstart' in root);
    return !!touch && root.innerWidth <= 820;
  }

  function mount(container, getEngine) {
    if (!container) return null;
    var wrap = document.createElement('div');
    wrap.className = 'touch-pad';
    wrap.setAttribute('aria-hidden', 'false');
    wrap.innerHTML =
      '<div class="stick" id="stickBase"><div class="stick-knob" id="stickKnob"></div></div>' +
      '<button type="button" class="tbtn jump" id="touchJump">نط</button>' +
      '<button type="button" class="tbtn fire" id="touchFire">اضرب</button>';
    container.appendChild(wrap);

    var base = wrap.querySelector('#stickBase');
    var knob = wrap.querySelector('#stickKnob');
    var jumpBtn = wrap.querySelector('#touchJump');
    var activeId = null, cx = 0, cy = 0;

    function engine() { return getEngine ? getEngine() : null; }

    function knobAt(dx, dy) {
      knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
    }

    function push(dx, dy) {
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > MAX) { dx = dx / len * MAX; dy = dy / len * MAX; }
      var e = engine();
      if (e && e.setTouchMove) e.setTouchMove(dx / MAX, dy / MAX);
      knobAt(dx, dy);
    }

    function release() {
      activeId = null;
      knobAt(0, 0);
      var e = engine();
      if (e && e.clearTouchMove) e.clearTouchMove();
    }

    base.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      activeId = ev.pointerId;
      var r = base.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      try { base.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
      push(ev.clientX - cx, ev.clientY - cy);
    });

    base.addEventListener('pointermove', function (ev) {
      if (ev.pointerId !== activeId) return;
      ev.preventDefault();
      push(ev.clientX - cx, ev.clientY - cy);
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
      base.addEventListener(t, function (ev) {
        if (activeId !== null && ev.pointerId !== undefined && ev.pointerId !== activeId) return;
        release();
      });
    });

    jumpBtn.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      var e = engine();
      if (e && e.touchJump) e.touchJump();
    });

    /* the weapon button: only there when the game gave the player a gun or a knife */
    var fireBtn = wrap.querySelector('#touchFire');
    fireBtn.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      var e = engine();
      if (e && e.fireWeapon) e.fireWeapon();
    });
    /* no 300ms click fallback: the button must not also fire on click */

    var api = {
      el: wrap,
      show: function (on) {
        wrap.classList.toggle('off', !on);
        document.body.classList.toggle('has-touch', !!on);
      },
      isVisible: function () { return !wrap.classList.contains('off'); }
    };

    api.show(wanted());
    return api;
  }

  LZ.TouchControls = { mount: mount, wanted: wanted };
})(typeof window !== 'undefined' ? window : globalThis);
