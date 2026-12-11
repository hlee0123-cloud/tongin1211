/* ==========================================================
   곡선 위를 흐르는 글자 띠 (붙여 주신 React 'CurvedLoop' 컴포넌트를 일반 자바스크립트로 옮긴 것)
   - 흐르는 속도·방향, 마우스/손가락으로 끌어 넘기기(던지면 관성), 스크롤하면 잠깐 빨라지기,
     양 끝 흐리게, 화면 밖이면 멈춤, '움직임 줄이기' 설정 시 멈춤 — 원본 동작을 그대로 옮겼습니다.
   - 사용법: <div data-curved-loop data-items="문구1|문구2" ...></div>
     data-items       흐를 문구 ( | 로 구분)
     data-separator   문구 사이 표시 (기본 ·)
     data-shape       arc(활 모양) / wave(물결) / line(직선)
     data-curve       휘는 정도 (기본 400)
     data-speed       속도 (기본 2)
     data-direction   left / right
     data-font-size   글자 크기 (기본 96)
     data-font-weight 글자 굵기 (기본 700)
     data-edge-fade   양 끝 흐림 0~1
     data-scroll-boost 스크롤할 때 빨라지는 정도 (0이면 끔)
     data-pause-on-hover 마우스를 올리면 멈춤 (true/false)
   - 원본의 원형(circle)·외곽선(outline) 모양은 이 페이지에서 쓰지 않아 옮기지 않았어요.
   ========================================================== */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VIEW_WIDTH = 1440;
  var VIEW_HEIGHT = 120;
  var MAX_FLING = 4000;
  var WAVE_LENGTH = 960;
  var TAU = Math.PI * 2;
  var NBSP = ' ';
  var uid = 0;

  function wrapOffset(value, length) {
    return length > 0 ? (((value % length) + length) % length) - length : value;
  }

  function edgeMask(amount, span) {
    var size = Math.min(Math.max(amount, 0), 1) * 50 * span;
    if (size <= 0) return '';
    var start = 50 - span * 50;
    var steps = 10, left = [], right = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var alpha = (t * t * t * (t * (t * 6 - 15) + 10)).toFixed(3);
      left.push('rgba(0, 0, 0, ' + alpha + ') ' + (start + t * size).toFixed(2) + '%');
      right.unshift('rgba(0, 0, 0, ' + alpha + ') ' + (100 - start - t * size).toFixed(2) + '%');
    }
    return 'linear-gradient(to right, ' + left.concat(right).join(', ') + ')';
  }

  function wavePath(amplitude, baseline) {
    var from = -100, to = VIEW_WIDTH + 100, k = TAU / WAVE_LENGTH;
    function y(x) { return baseline + amplitude * Math.cos(k * (x - VIEW_WIDTH / 2)); }
    function slope(x) { return -amplitude * k * Math.sin(k * (x - VIEW_WIDTH / 2)); }
    var count = Math.ceil((to - from) / (WAVE_LENGTH / 8));
    var step = (to - from) / count;
    function f(n) { return n.toFixed(2); }
    var d = 'M' + f(from) + ',' + f(y(from));
    for (var i = 0; i < count; i++) {
      var x0 = from + i * step, x1 = x0 + step;
      d += ' C' + f(x0 + step / 3) + ',' + f(y(x0) + (slope(x0) * step) / 3) + ' ' +
        f(x1 - step / 3) + ',' + f(y(x1) - (slope(x1) * step) / 3) + ' ' + f(x1) + ',' + f(y(x1));
    }
    return d;
  }

  function getPath(shape, curveAmount, fontSize) {
    var baseline = VIEW_HEIGHT / 2 + fontSize * 0.36;
    if (shape === 'line') return 'M-100,' + baseline + ' L' + (VIEW_WIDTH + 100) + ',' + baseline;
    if (shape === 'wave') return wavePath(curveAmount * 0.25, baseline);
    return 'M-100,40 Q500,' + (40 + curveAmount) + ' 1540,40';
  }

  function el(name, attrs) {
    var n = document.createElementNS(SVG_NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function num(v, d) { var n = parseFloat(v); return isNaN(n) ? d : n; }

  function mount(jacket) {
    var ds = jacket.dataset;
    var items = (ds.items || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!items.length) return;
    var mark = (ds.separator || '·').trim();
    var o = {
      speed: num(ds.speed, 2),
      curve: num(ds.curve, 400),
      shape: ds.shape || 'arc',
      direction: ds.direction === 'right' ? 'right' : 'left',
      fontSize: num(ds.fontSize, 96),
      fontWeight: ds.fontWeight || '700',
      edgeFade: num(ds.edgeFade, 0),
      scrollBoost: num(ds.scrollBoost, 0),
      pauseOnHover: ds.pauseOnHover === 'true',
      interactive: ds.interactive !== 'false'
    };
    var label = items.join(', ');
    var unitText = items.join(NBSP + mark + NBSP) + NBSP + mark + NBSP;

    var pathId = 'curve-' + (++uid);
    var svg = el('svg', { 'class': 'curved-loop-svg', viewBox: '0 0 ' + VIEW_WIDTH + ' ' + VIEW_HEIGHT, role: 'img', 'aria-label': label });
    svg.style.fontSize = o.fontSize + 'px';
    svg.style.fontWeight = o.fontWeight;
    var measure = el('text', { 'xml:space': 'preserve', 'class': 'curved-loop-text' });
    measure.style.visibility = 'hidden';
    measure.textContent = unitText;
    var defs = el('defs', {});
    var path = el('path', { id: pathId, d: getPath(o.shape, o.curve, o.fontSize), fill: 'none', stroke: 'transparent' });
    defs.appendChild(path);
    var text = el('text', { 'xml:space': 'preserve', 'class': 'curved-loop-text', 'aria-hidden': 'true' });
    var textPath = el('textPath', { href: '#' + pathId, 'xml:space': 'preserve' });
    textPath.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#' + pathId); // 오래된 브라우저용
    text.appendChild(textPath);
    svg.appendChild(measure);
    svg.appendChild(defs);
    svg.appendChild(text);
    jacket.classList.add('curved-loop-jacket');
    jacket.appendChild(svg);

    var mask = edgeMask(o.edgeFade, 1);
    if (mask) { jacket.style.maskImage = mask; jacket.style.webkitMaskImage = mask; }
    if (o.interactive) { jacket.style.cursor = 'grab'; jacket.style.touchAction = 'pan-y'; }

    var spacing = 0, copies = 0;
    var offset = 0, velocity = 0, direction = o.direction, hover = false;
    var scroll = { distance: 0, level: 0 };
    var drag = { active: false, x: 0, time: 0, scale: 1, velocity: 0 };

    function fill() {
      spacing = measure.getComputedTextLength();
      if (!spacing) return;
      var length = path.getTotalLength() || 1800;
      var need = Math.ceil(length / spacing) + 2;
      if (need === copies) return;
      copies = need;
      while (textPath.firstChild) textPath.removeChild(textPath.firstChild);
      for (var c = 0; c < copies; c++) {
        items.forEach(function (item) {
          textPath.appendChild(document.createTextNode(item + NBSP));
          var t = el('tspan', { 'class': 'curved-loop-mark' });
          t.textContent = mark;
          textPath.appendChild(t);
          textPath.appendChild(document.createTextNode(NBSP));
        });
      }
      offset = wrapOffset(offset, spacing);
      apply();
      jacket.classList.add('is-ready');
    }
    function apply() { textPath.setAttribute('startOffset', offset + 'px'); }

    fill();
    if (document.fonts) {
      document.fonts.ready.then(function () { copies = 0; fill(); });
    }

    if (o.scrollBoost) {
      var lastY = window.scrollY;
      window.addEventListener('scroll', function () {
        scroll.distance += Math.abs(window.scrollY - lastY);
        lastY = window.scrollY;
      }, { passive: true });
    }

    var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    var frame = 0, last = 0, visible = true;

    function tick(now) {
      frame = 0;
      if (!visible) return;
      var dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      var rate = dt > 0 ? scroll.distance / dt : 0;
      scroll.distance = 0;
      scroll.level += (rate - scroll.level) * (1 - Math.exp(-dt * (rate > scroll.level ? 10 : 2.4)));
      if (!drag.active && spacing) {
        var sign = direction === 'right' ? 1 : -1;
        var halted = reduceMotion || (o.pauseOnHover && hover);
        var target = halted ? 0 : sign * o.speed * 60;
        var extra = halted ? 0 : sign * scroll.level * o.scrollBoost * 0.3;
        velocity += (target - velocity) * (1 - Math.exp(-dt * 3));
        var step = (velocity + extra) * dt;
        if (Math.abs(step) > 0.0001) {
          offset = wrapOffset(offset + step, spacing);
          apply();
        }
      }
      frame = requestAnimationFrame(tick);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !frame) { last = 0; scroll.level = 0; frame = requestAnimationFrame(tick); }
      }).observe(jacket);
    }
    frame = requestAnimationFrame(tick);

    if (!o.interactive) return;
    function endDrag() {
      if (!drag.active) return;
      drag.active = false;
      jacket.style.cursor = 'grab';
      var fling = performance.now() - drag.time > 100 ? 0 : Math.max(-MAX_FLING, Math.min(MAX_FLING, drag.velocity));
      velocity = fling;
      if (Math.abs(fling) > 60) direction = fling > 0 ? 'right' : 'left';
    }
    jacket.addEventListener('pointerdown', function (e) {
      if (!spacing) return;
      var rect = svg.getBoundingClientRect();
      drag = { active: true, x: e.clientX, time: performance.now(), scale: VIEW_WIDTH / (rect.width || VIEW_WIDTH), velocity: 0 };
      velocity = 0;
      jacket.style.cursor = 'grabbing';
      if (jacket.setPointerCapture) jacket.setPointerCapture(e.pointerId);
    });
    jacket.addEventListener('pointermove', function (e) {
      if (!drag.active) return;
      var now = performance.now();
      var delta = (e.clientX - drag.x) * drag.scale;
      var dt = Math.max(now - drag.time, 1) / 1000;
      drag.x = e.clientX;
      drag.time = now;
      drag.velocity = drag.velocity * 0.5 + (delta / dt) * 0.5;
      offset = wrapOffset(offset + delta, spacing);
      apply();
    });
    jacket.addEventListener('pointerup', endDrag);
    jacket.addEventListener('pointercancel', endDrag);
    jacket.addEventListener('lostpointercapture', endDrag);
    jacket.addEventListener('pointerenter', function () { hover = true; });
    jacket.addEventListener('pointerleave', function () { hover = false; endDrag(); });
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-curved-loop]')).forEach(mount);
})();
