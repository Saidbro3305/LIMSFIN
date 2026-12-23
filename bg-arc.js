(() => {
  "use strict";

  const canvas = document.getElementById("pixel-arc-bg");
  if (!canvas) return;

  const MAX_DPR = 2;

  const VERT_SRC = `
attribute vec2 a_pos;
void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

  const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2  uRes;
uniform float uTime, uDpr, uCell, uFill, uHover, uReach;
uniform vec2  uPtr;   // CSS px, y from the top
uniform float uCenter, uDrop, uThick, uFall;
uniform vec3  uBg, uBase, uAccent, uHigh;

void main(){
  float cs = max(uCell, 2.0);
  vec2 ci = floor(gl_FragCoord.xy / cs);
  vec2 cc = (ci + 0.5) * cs;

  float x = cc.x / uDpr;
  float y = (uRes.y - cc.y) / uDpr;        // canvas y runs down
  float w = uRes.x / uDpr;
  float h = uRes.y / uDpr;

  float nx = (x / w) * 2.0 - 1.0;
  float curveY = h * uCenter + pow(abs(nx), 1.8) * (h * uDrop);
  float i = max(0.0, 1.0 - abs(y - curveY) / max(h * uThick, 1.0));

  // A PROBE, not a moved curve: cells near the cursor read out hotter, so the
  // mosaic behaves like a readout being interrogated. (Its sibling PredictiveArc
  // moves the curve instead — one gesture each, not the same one twice.)
  float probe = (1.0 - smoothstep(0.0, 1.0, distance(vec2(x, y), uPtr) / max(uReach, 1.0))) * uHover;
  i = clamp(i + probe * 0.45, 0.0, 1.2);

  vec3 col = uBg;
  if (i > 0.01) {
    // ADDED, not multiplied: the wave can lift a cell above the band envelope
    float wave1 = sin(nx * 4.0 - uTime * 1.5) * 0.1;
    float wave2 = cos(y * 0.01 + uTime) * 0.1;
    i = clamp(i + wave1 + wave2, 0.0, 1.0);
    i *= max(0.0, 1.0 - pow(abs(nx), uFall));

    if (i > 0.02) {
      // fixed-size square with a gutter; intensity rides the OPACITY
      float side = cs * uFill;
      vec2 d = abs(gl_FragCoord.xy - cc);
      float cov = 1.0 - smoothstep(side * 0.5 - 1.0, side * 0.5 + 1.0, max(d.x, d.y));

      float core = i * i * i;
      float mid = pow(i, 1.5);
      vec3 ink = uBase * i * 0.35 + uAccent * mid * 0.95 + uHigh * core * 0.35;
      col = mix(uBg, clamp(ink, 0.0, 1.0), cov * i);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("DataPixelArc shader:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function parseColor(input, fb) {
    if (!input) return fb;
    const str = String(input).trim();
    if (str.charAt(0) === "#") {
      let hex = str.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      if (hex.length >= 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
          return [r / 255, g / 255, b / 255];
        }
      }
      return fb;
    }
    const m = str.match(/[\d.]+/g);
    if (m && m.length >= 3) {
      return [
        Math.min(255, parseFloat(m[0])) / 255,
        Math.min(255, parseFloat(m[1])) / 255,
        Math.min(255, parseFloat(m[2])) / 255,
      ];
    }
    return fb;
  }

  function clampN(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Combined defaults + __originkitPresetProps
  const cfg = {
    background: "#000000",
    baseColor: "#22FF00",
    accentColor: "#00FF7D",
    highlight: "#EAFFF0",
    density: 155,
    dotSize: 82 / 100,
    speed: 71 / 50,
    hover: 81 / 100,
    center: 80 / 100,
    drop: 0 / 100,
    thickness: 44 / 100,
    falloff: 600 / 100,
  };

  let gl = null;
  try {
    gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  } catch (err) {
    console.warn("DataPixelArc: WebGL unavailable", err);
    return;
  }
  if (!gl) {
    console.warn("DataPixelArc: WebGL unavailable");
    return;
  }

  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return;

  const prog = gl.createProgram();
  if (!prog) return;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("DataPixelArc link:", gl.getProgramInfoLog(prog));
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const locs = {};
  const u = (name) => {
    if (!(name in locs)) locs[name] = gl.getUniformLocation(prog, name);
    return locs[name];
  };

  const cg = parseColor(cfg.background, [0, 0, 0]);
  const cb = parseColor(cfg.baseColor, [0.118, 0.392, 0.22]);
  const ca = parseColor(cfg.accentColor, [0.133, 0.863, 0.314]);
  const chh = parseColor(cfg.highlight, [0.918, 1.0, 0.941]);

  const ptr = { tx: -1, ty: -1, x: -1, y: -1 };
  const PTR_RATE = 9.0; // 1/s, how fast the probe follows

  let raf = 0;
  let last = performance.now();
  let clock = 0;

  function isActive() {
    return !document.hidden && !document.documentElement.classList.contains("paused");
  }

  function drawFrame(now, advance) {
    const dt = advance ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
    last = now;

    if (advance) {
      clock = (clock + dt * 1.2 * cfg.speed) % 6283;
      const k = 1 - Math.exp(-dt * PTR_RATE);
      ptr.x += (ptr.tx - ptr.x) * k;
      ptr.y += (ptr.ty - ptr.y) * k;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const cw = canvas.clientWidth || window.innerWidth || 1200;
    const ch = canvas.clientHeight || window.innerHeight || 800;
    const bw = Math.max(1, Math.round(cw * dpr));
    const bh = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    gl.viewport(0, 0, bw, bh);

    const pitchCss = Math.min(bw, bh) / dpr / cfg.density;

    gl.uniform2f(u("uRes"), bw, bh);
    gl.uniform1f(u("uTime"), clock);
    gl.uniform1f(u("uDpr"), dpr);
    gl.uniform1f(u("uCell"), Math.max(2, pitchCss * dpr));
    gl.uniform1f(u("uFill"), cfg.dotSize);
    gl.uniform1f(u("uCenter"), cfg.center);
    gl.uniform1f(u("uDrop"), cfg.drop);
    gl.uniform1f(u("uThick"), cfg.thickness);
    gl.uniform1f(u("uFall"), cfg.falloff);
    gl.uniform1f(u("uHover"), cfg.hover);
    gl.uniform1f(u("uReach"), (Math.min(bw, bh) / dpr) * 0.28);
    gl.uniform2f(u("uPtr"), ptr.x * (bw / dpr), ptr.y * (bh / dpr));
    gl.uniform3f(u("uBg"), cg[0], cg[1], cg[2]);
    gl.uniform3f(u("uBase"), cb[0], cb[1], cb[2]);
    gl.uniform3f(u("uAccent"), ca[0], ca[1], ca[2]);
    gl.uniform3f(u("uHigh"), chh[0], chh[1], chh[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    raf = 0;
    if (!isActive()) return;
    drawFrame(now, true);
    raf = requestAnimationFrame(loop);
  }

  function syncState() {
    if (isActive()) {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function track(e) {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    ptr.tx = clampN((e.clientX - r.left) / r.width, 0, 1);
    ptr.ty = clampN((e.clientY - r.top) / r.height, 0, 1);
  }

  function onLeave() {
    ptr.tx = -1;
    ptr.ty = -1;
  }

  window.addEventListener("pointermove", track, { passive: true });
  window.addEventListener("pointerenter", track, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);

  window.addEventListener("resize", () => {
    drawFrame(performance.now(), false);
  });

  const observer = new MutationObserver(syncState);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  document.addEventListener("visibilitychange", syncState);

  // Always draw at least one resting frame on init.
  drawFrame(performance.now(), false);
  syncState();
})();
