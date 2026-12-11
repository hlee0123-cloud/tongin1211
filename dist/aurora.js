/* ==========================================================
   첫 화면 오로라 배경 (붙여 주신 React 'Aurora' 컴포넌트를 일반 자바스크립트로 옮긴 것)
   - 그림 코드(WebGL 셰이더)와 움직임 계산은 원본 그대로입니다.
   - 아래 AURORA_OPTIONS 값만 바꾸면 색·높이·밝기를 조절할 수 있어요.
   - WebGL2를 지원하지 않는 브라우저에서는 아무것도 하지 않고, 기존 배경이 그대로 보입니다.
   ========================================================== */
(function () {
  'use strict';

  /* ---- 여기만 바꾸면 됩니다 ---- */
  var AURORA_OPTIONS = {
    colorStops: ['#ff9a62', '#d4450f', '#ffb88f'], // 밝은 주황 → 로고 주황 → 연한 주황 (회사 색)
    amplitude: 0.9,       // 물결 높낮이
    blend: 0.6,           // 가장자리 부드러움
    speed: 0.6,           // 움직이는 속도 (원본 1 → 차분하게 0.6)
    height: 0.34,         // 위에서부터 내려오는 깊이 (0~1)
    scale: 1,
    glow: 0.5,
    brightness: 1,
    layers: 2,            // 겹 수 (1~3)
    direction: 'top',     // 'top' 위에서 / 'bottom' 아래에서
    mouseInteraction: true,
    intro: true,          // 처음에 천천히 펼쳐지기
    opacity: 0.55,        // 전체 진하기 (글자가 잘 읽히도록 낮춤)
    lightMode: true,      // 밝은 바탕용
    paused: false
  };
  /* ------------------------------ */

  var MAX_STOPS = 5;
  var MAX_LAYERS = 3;
  var INTRO_SECONDS = 2.4;

  var VERTEX = '#version 300 es\n' +
    'in vec2 aPosition;\n' +
    'void main() {\n' +
    '  gl_Position = vec4(aPosition, 0.0, 1.0);\n' +
    '}';

  var FRAGMENT = '#version 300 es\n' +
    'precision highp float;\n' +
    'precision highp int;\n' +
    'uniform vec2 uResolution;\n' +
    'uniform float uTime;\n' +
    'uniform vec3 uStops[' + MAX_STOPS + '];\n' +
    'uniform int uStopCount;\n' +
    'uniform float uAmplitude;\n' +
    'uniform float uBlend;\n' +
    'uniform float uHeight;\n' +
    'uniform float uScale;\n' +
    'uniform float uGlow;\n' +
    'uniform float uBrightness;\n' +
    'uniform int uLayers;\n' +
    'uniform float uFlip;\n' +
    'uniform vec3 uPointer;\n' +
    'uniform float uReveal;\n' +
    'uniform float uOpacity;\n' +
    'uniform float uLightMode;\n' +
    'out vec4 outColor;\n' +
    'vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }\n' +
    'float snoise(vec2 v) {\n' +
    '  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);\n' +
    '  vec2 i = floor(v + dot(v, C.yy));\n' +
    '  vec2 x0 = v - i + dot(i, C.xx);\n' +
    '  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);\n' +
    '  vec4 x12 = x0.xyxy + C.xxzz;\n' +
    '  x12.xy -= i1;\n' +
    '  i = mod(i, 289.0);\n' +
    '  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));\n' +
    '  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);\n' +
    '  m = m * m;\n' +
    '  m = m * m;\n' +
    '  vec3 x = 2.0 * fract(p * C.www) - 1.0;\n' +
    '  vec3 h = abs(x) - 0.5;\n' +
    '  vec3 ox = floor(x + 0.5);\n' +
    '  vec3 a0 = x - ox;\n' +
    '  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);\n' +
    '  vec3 g;\n' +
    '  g.x = a0.x * x0.x + h.x * x0.y;\n' +
    '  g.yz = a0.yz * x12.xz + h.yz * x12.yw;\n' +
    '  return 130.0 * dot(m, g);\n' +
    '}\n' +
    'float smootherstep(float edge0, float edge1, float x) {\n' +
    '  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);\n' +
    '  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);\n' +
    '}\n' +
    'vec3 oklabToLinear(vec3 c) {\n' +
    '  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;\n' +
    '  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;\n' +
    '  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;\n' +
    '  l = l * l * l;\n' +
    '  m = m * m * m;\n' +
    '  s = s * s * s;\n' +
    '  return vec3(\n' +
    '    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,\n' +
    '    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,\n' +
    '    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s\n' +
    '  );\n' +
    '}\n' +
    'vec3 toSrgb(vec3 c) {\n' +
    '  c = clamp(c, 0.0, 1.0);\n' +
    '  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));\n' +
    '}\n' +
    'vec3 ramp(float t) {\n' +
    '  float x = clamp(t, 0.0, 1.0) * float(uStopCount - 1);\n' +
    '  int i = int(min(floor(x), float(uStopCount - 2)));\n' +
    '  float f = x - float(i);\n' +
    '  f = f * f * (3.0 - 2.0 * f);\n' +
    '  vec3 lch = mix(uStops[i], uStops[i + 1], f);\n' +
    '  lch.x = mix(lch.x, min(lch.x, 0.7), uLightMode);\n' +
    '  return toSrgb(oklabToLinear(vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z))));\n' +
    '}\n' +
    'float hash(vec2 p) {\n' +
    '  p = fract(p * vec2(123.34, 456.21));\n' +
    '  p += dot(p, p + 45.32);\n' +
    '  return fract(p.x * p.y);\n' +
    '}\n' +
    'void main() {\n' +
    '  vec2 frag = gl_FragCoord.xy;\n' +
    '  float y = 1.0 - frag.y / uResolution.y;\n' +
    '  y = mix(y, 1.0 - y, uFlip);\n' +
    '  float u = frag.x / uResolution.x;\n' +
    '  float X = (frag.x - uResolution.x * 0.5) / uResolution.y;\n' +
    '  float t = uTime;\n' +
    '  float reach = uPointer.z * exp(-pow((X - uPointer.x) / 0.38, 2.0));\n' +
    '  vec3 glow = vec3(0.0);\n' +
    '  float cover = 0.0;\n' +
    '  for (int k = 0; k < ' + MAX_LAYERS + '; k++) {\n' +
    '    if (k >= uLayers) break;\n' +
    '    float layer = float(k);\n' +
    '    float seed = layer * 13.7;\n' +
    '    float pace = t * (1.0 - layer * 0.18);\n' +
    '    float warp = snoise(vec2(X * 0.45 * uScale + pace * 0.02 + seed, pace * 0.05 + seed));\n' +
    '    float wave = snoise(vec2(X * 0.75 * uScale + warp * 0.35 - pace * 0.03 + seed, pace * 0.07 - seed)) * 0.72\n' +
    '      + snoise(vec2(X * 1.6 * uScale + warp * 0.5 + pace * 0.04 - seed, pace * 0.1 + seed * 0.5)) * 0.28;\n' +
    '    float hem = uHeight + layer * 0.07 + wave * 0.15 * uAmplitude;\n' +
    '    hem += reach * 0.08 * (layer < 0.5 ? 1.0 : 0.4);\n' +
    '    hem = mix(-0.25, hem, uReveal);\n' +
    '    float soft = (0.04 + uBlend * 0.16) * (1.0 + layer * 0.9);\n' +
    '    float rise = hem - y;\n' +
    '    float low = -soft - uGlow * 0.14;\n' +
    '    float high = 0.26 + soft * 0.6;\n' +
    '    float body = pow(smootherstep(low, high, rise), 1.5 + uGlow * 0.6);\n' +
    '    float lobes = 0.86 + 0.14 * snoise(vec2(X * 0.9 * uScale - pace * 0.025 + seed, y * 0.3 + pace * 0.04));\n' +
    '    float alpha = body * lobes * (layer < 0.5 ? 1.0 : 0.32 / layer);\n' +
    '    alpha = clamp(alpha * (1.0 + reach * 0.25 * smootherstep(0.9, 0.0, abs(y - hem))), 0.0, 1.0);\n' +
    '    vec3 tint = ramp(u + 0.05 * sin(pace * 0.08 + layer * 2.3) + layer * 0.1 + max(rise, 0.0) * 0.05);\n' +
    '    glow = 1.0 - (1.0 - glow) * (1.0 - tint * alpha);\n' +
    '    cover = 1.0 - (1.0 - cover) * (1.0 - alpha);\n' +
    '  }\n' +
    '  float fade = smootherstep(0.0, 0.7, uReveal) * uOpacity;\n' +
    '  float strength = clamp(uBrightness, 0.0, 2.0);\n' +
    '  glow *= fade * min(strength, 1.0);\n' +
    '  cover *= fade * min(strength, 1.0);\n' +
    '  glow = 1.0 - pow(1.0 - glow, vec3(max(strength, 1.0)));\n' +
    '  float dither = (hash(frag) - 0.5) / 255.0;\n' +
    '  if (uLightMode > 0.5) {\n' +
    '    vec3 tint = cover > 0.0001 ? glow / cover : vec3(0.0);\n' +
    '    cover *= smootherstep(0.0, 0.25, cover);\n' +
    '    float alpha = cover * 0.7;\n' +
    '    outColor = vec4(tint * alpha + dither, clamp(alpha + dither, 0.0, 1.0));\n' +
    '    return;\n' +
    '  }\n' +
    '  outColor = vec4(glow + dither, clamp(cover + dither, 0.0, 1.0));\n' +
    '}';

  function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

  function toOklch(rgb) {
    var lin = rgb.map(function (c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    var r = lin[0], g = lin[1], b = lin[2];
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var lab = [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
    return [lab[0], Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1])];
  }

  function unwrapHues(stops) {
    var known = stops.findIndex(function (stop) { return stop[1] > 0.02; });
    var anchor = known === -1 ? 0 : stops[known][2];
    var previous = anchor;
    return stops.map(function (stop) {
      var hue = stop[1] > 0.02 ? stop[2] : previous;
      while (hue - previous > Math.PI) hue -= Math.PI * 2;
      while (hue - previous < -Math.PI) hue += Math.PI * 2;
      previous = hue;
      return [stop[0], stop[1], hue];
    });
  }

  function compile(gl, type, source) {
    var shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  }

  function link(gl) {
    var vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    var fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    var program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    var uniforms = {};
    var count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) {
      var info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name.replace('[0]', '')] = gl.getUniformLocation(program, info.name);
    }
    return { program: program, uniforms: uniforms };
  }

  function normalize(o) {
    var stops = (Array.isArray(o.colorStops) ? o.colorStops : []).filter(Boolean).map(String).slice(0, MAX_STOPS);
    return {
      stops: stops.length >= 2 ? stops : stops.length === 1 ? [stops[0], stops[0]] : ['#5227FF', '#7cff67'],
      amplitude: Math.max(0, o.amplitude == null ? 1 : o.amplitude),
      blend: clamp(o.blend == null ? 0.5 : o.blend, 0, 1),
      speed: o.speed == null ? 1 : o.speed,
      time: o.time,
      height: clamp(o.height == null ? 0.45 : o.height, 0, 1),
      scale: Math.max(0.1, o.scale == null ? 1 : o.scale),
      glow: Math.max(0, o.glow == null ? 0.6 : o.glow),
      brightness: Math.max(0, o.brightness == null ? 1 : o.brightness),
      layers: clamp(Math.round(o.layers == null ? 1 : o.layers), 1, MAX_LAYERS),
      flip: o.direction === 'bottom' ? 1 : 0,
      mouseInteraction: o.mouseInteraction !== false,
      intro: o.intro !== false,
      opacity: clamp(o.opacity == null ? 1 : o.opacity, 0, 1),
      lightMode: !!o.lightMode,
      paused: !!o.paused,
      dpr: o.dpr
    };
  }

  function mountAurora(container, options) {
    var s = normalize(options || {});
    var canvas = document.createElement('canvas');
    canvas.className = 'aurora-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    var gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) { canvas.remove(); return false; }
    var program = link(gl);
    if (!program) { canvas.remove(); return false; }
    var u = program.uniforms;

    var buffer = gl.createBuffer();
    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    var probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    var cache = new Map();
    function parse(value) {
      if (cache.has(value)) return cache.get(value);
      var rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#ffffff';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        var d = probe.getImageData(0, 0, 1, 1).data;
        rgb = [d[0] / 255, d[1] / 255, d[2] / 255];
      }
      cache.set(value, rgb);
      return rgb;
    }
    var palette = new Float32Array(MAX_STOPS * 3);
    unwrapHues(s.stops.map(function (v) { return toOklch(parse(v)); })).forEach(function (stop, index) { palette.set(stop, index * 3); });

    var view = { width: 1, height: 1 };
    var pointer = { x: 0, y: 0, inside: false };
    var state = { clock: 0, px: 0, py: 0.5, reach: 0, reveal: s.intro && !reduce ? 0 : 1 };
    var raf = 0;
    var last = 0;
    var visible = true;

    function render() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program.program);
      gl.bindVertexArray(vao);
      gl.uniform2f(u.uResolution, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, s.time !== undefined ? s.time * s.speed * 0.1 : state.clock);
      gl.uniform3fv(u.uStops, palette);
      gl.uniform1i(u.uStopCount, s.stops.length);
      gl.uniform1f(u.uAmplitude, s.amplitude);
      gl.uniform1f(u.uBlend, s.blend);
      gl.uniform1f(u.uHeight, s.height);
      gl.uniform1f(u.uScale, s.scale);
      gl.uniform1f(u.uGlow, s.glow);
      gl.uniform1f(u.uBrightness, s.brightness);
      gl.uniform1i(u.uLayers, s.layers);
      gl.uniform1f(u.uFlip, s.flip);
      gl.uniform3f(u.uPointer, state.px, state.py, state.reach);
      gl.uniform1f(u.uReveal, 1 - Math.pow(1 - state.reveal, 3));
      gl.uniform1f(u.uOpacity, s.opacity);
      gl.uniform1f(u.uLightMode, s.lightMode ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      var dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
      last = now;
      if (s.paused) { state.reveal = 1; render(); last = 0; return; }
      var motion = reduce ? 0 : 1;
      state.clock += dt * s.speed * motion;
      var engaged = s.mouseInteraction && pointer.inside && !reduce;
      var follow = 1 - Math.exp(-dt / 0.6);
      if (engaged) {
        var tx = (pointer.x - view.width / 2) / view.height;
        var ty = s.flip ? 1 - pointer.y / view.height : pointer.y / view.height;
        state.px += (tx - state.px) * follow;
        state.py += (ty - state.py) * follow;
      }
      state.reach += ((engaged ? 1 : 0) - state.reach) * (1 - Math.exp(-dt / (engaged ? 0.9 : 1.4)));
      if (!s.intro || reduce) state.reveal = 1;
      else if (state.reveal < 1) state.reveal = Math.min(1, state.reveal + dt / INTRO_SECONDS);
      render();
      // 움직임 줄이기 설정이면 한 장만 그리고 멈춤
      if (reduce && state.reveal >= 1) return;
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }

    function resize() {
      var width = Math.max(1, container.clientWidth);
      var height = Math.max(1, container.clientHeight);
      var ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      view.width = width;
      view.height = height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      render();
      wake();
    }

    function onPointerMove(event) {
      var rect = container.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      var wasInside = pointer.inside;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      if (pointer.inside && !wasInside) {
        state.px = (pointer.x - rect.width / 2) / Math.max(1, rect.height);
        state.py = s.flip ? 1 - pointer.y / Math.max(1, rect.height) : pointer.y / Math.max(1, rect.height);
      }
      if (!s.paused) wake();
    }
    function onPointerUp(event) { if (event.pointerType !== 'mouse') pointer.inside = false; }
    function onPointerLeave() { pointer.inside = false; }
    function onVisibility() { last = 0; wake(); }

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(container);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries.some(function (entry) { return entry.isIntersecting; });
        if (visible) { last = 0; wake(); }
      }).observe(container);
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    resize();
    return true;
  }

  var container = document.getElementById('hero-aurora');
  if (container && mountAurora(container, AURORA_OPTIONS)) {
    var hero = document.getElementById('hero');
    if (hero) hero.classList.add('hero--aurora');
  }
})();
