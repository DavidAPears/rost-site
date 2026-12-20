/*!
 * The voice orb.
 *
 * The WebGL renderer from beUI (https://beui.dev), MIT licensed. Transpiled
 * from their TypeScript with esbuild and wrapped as a global, because this
 * site has no build step and nothing to import with. The shader is theirs,
 * with one change of ours: the silhouette. beUI's orb grows by under 3% at
 * full voice, which is a shimmer. Ours rests at the same size and swells
 * and throbs to about 1.35 times it, because this is the play button on a
 * page whose only job is a voice — it has to look like it is speaking from
 * across the room. The search terms are u_activity and `throb`.
 *
 * MIT License, Copyright (c) beUI. Permission is hereby granted, free of
 * charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy, modify,
 * merge, publish, distribute, sublicense and sell copies of it, subject to
 * the above copyright notice and this permission notice being included in
 * all copies or substantial portions of the Software.
 *
 * Worth knowing why this was ported rather than rewritten: it already pauses
 * when the tab is hidden or the canvas scrolls out of view, caps the backing
 * store at 2x, and survives a lost WebGL context. Those are the three things
 * that had to be retrofitted into assets/ribbon.js by hand after a canvas
 * cooked a laptop.
 */
(function () {
  const VERTEX = `
  attribute vec2 a_position;
  void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
  `;
  const FRAGMENT = `
  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_activity;
  uniform vec3 u_base;
  uniform vec3 u_light;
  uniform vec3 u_dark;

  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    return noise(p) * 0.57 + noise(p * 2.03 + 7.2) * 0.28 + noise(p * 4.07 + 3.1) * 0.15;
  }
  void main() {
    vec2 p = (gl_FragCoord.xy * 2.0 - u_resolution) / min(u_resolution.x, u_resolution.y);
    float t = u_time * 0.38;
    float angle = atan(p.y, p.x);
    float breath = sin(u_time * 1.4) * 0.008;
    float ripple = sin(angle * 3.0 + t * 2.1) * 0.55
                 + sin(angle * 5.0 - t * 1.7) * 0.30
                 + sin(angle * 2.0 + t) * 0.15;
    /* A throb on top of the swell, squared so it belongs to loud passages
       and leaves quiet ones alone. Without it a voice only ever inflates
       the orb and holds it there, which reads as a bigger ball rather than
       as something breathing. */
    float throb = (sin(u_time * 6.0) * 0.5 + 0.5) * u_activity * u_activity;
    /* Resting size is 0.65 of a canvas that overflows its button by the same
       margin, so the orb looks exactly as it did at rest and has somewhere
       to go. Everything below sums to 0.968 at full voice, and 1.0 is the
       edge of the canvas. */
    p /= 0.65 + breath + u_activity * 0.190 + throb * 0.055
         + ripple * (0.003 + u_activity * 0.065);
    float r2 = dot(p, p);
    float aa = 3.0 / min(u_resolution.x, u_resolution.y);
    float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r2);
    if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec3 normal = vec3(p, sqrt(max(0.0, 1.0 - r2)));
    vec3 flow = vec3(normal.xy * 1.65, normal.z * 1.4);
    flow.xy += vec2(sin(normal.y * 2.6 + t), cos(normal.x * 2.3 - t * 0.8))
               * (0.25 + u_activity * 0.52);
    vec3 warp = vec3(noise(flow + vec3(0.0, t, t * 0.3)),
                     noise(flow + vec3(4.7, -t * 0.7, t)),
                     noise(flow + vec3(t * 0.5, 9.2, -t))) - 0.5;
    float pigment = fbm(flow + warp * 1.4 + vec3(t * 0.3, -t * 0.2, t * 0.4));
    float fold = normal.x * 0.50 + normal.y * 0.32
               + sin(normal.y * 2.6 - t) * 0.30 + (pigment - 0.5) * 0.65;
    float shadow = smoothstep(-0.30, 0.42, fold);
    vec3 color = mix(u_dark, u_base, shadow);
    color = mix(color, u_light, smoothstep(0.40, 0.82, pigment) * 0.34);
    float diffuse = max(0.0, dot(normal, normalize(vec3(-0.4, 0.65, 1.0))));
    color *= 0.64 + 0.46 * diffuse;
    float shine = exp(-pow((fold + 0.06) * 8.0, 2.0)) * pow(normal.z, 0.65);
    float innerLight = exp(-pow((fold - 0.28) * 4.0, 2.0)) * normal.z;
    color = mix(color, u_light, innerLight * (0.18 + u_activity * 0.16));
    color = mix(color, mix(u_light, vec3(1.0), 0.55), shine * 0.78);
    float gleam = pow(max(0.0, dot(normal, normalize(vec3(-0.45, 0.55, 1.0)))), 24.0);
    color += gleam * 0.16;
    float rim = pow(1.0 - normal.z, 3.0);
    color = mix(color, u_light, rim * (0.36 + 0.25 * max(0.0, -normal.x)));
    float grain = hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5;
    color += grain * 0.032;
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), alpha);
  }
  `;
  function rgb(hex) {
    const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(hex);
    const normalized = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : hex;
    if (!/^#[\da-f]{6}$/i.test(normalized))
      throw new Error("VoiceOrb colors must be #RGB or #RRGGBB hex colors.");
    const value = Number.parseInt(normalized.slice(1), 16);
    return [
      (value >> 16 & 255) / 255,
      (value >> 8 & 255) / 255,
      (value & 255) / 255
    ];
  }
  function createOrbRenderer(canvas, read, onError) {
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: "low-power"
    });
    if (!gl) throw new Error("WebGL is unavailable in this browser.");
    let disposed = false;
    let frame = 0;
    let elapsed = 0;
    let previous = 0;
    let visible = true;
    let lost = false;
    let failed = false;
    let program = null;
    let buffer = null;
    let shaders = [];
    let uniforms = {};
    let palette = null;
    let size = { width: canvas.clientWidth, height: canvas.clientHeight };
    const destroy = () => {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      for (const shader of shaders) gl.deleteShader(shader);
      buffer = null;
      program = null;
      shaders = [];
    };
    const initialize = () => {
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        if (!shader) throw new Error("Could not allocate an orb shader.");
        shaders.push(shader);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw new Error(
            gl.getShaderInfoLog(shader) || "Could not compile the orb shader."
          );
        return shader;
      };
      const vertex = compile(gl.VERTEX_SHADER, VERTEX);
      const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      program = gl.createProgram();
      if (!program) throw new Error("Could not allocate the orb program.");
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(
          gl.getProgramInfoLog(program) || "Could not link the orb program."
        );
      gl.useProgram(program);
      buffer = gl.createBuffer();
      if (!buffer) throw new Error("Could not allocate the orb buffer.");
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const attribute = gl.getAttribLocation(program, "a_position");
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
      uniforms = Object.fromEntries(
        [
          "u_resolution",
          "u_time",
          "u_activity",
          "u_base",
          "u_light",
          "u_dark"
        ].map((name) => [
          name,
          gl.getUniformLocation(program, name)
        ])
      );
      palette = null;
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    const draw = (now) => {
      var _a, _b, _c, _d, _e, _f;
      frame = 0;
      if (disposed || lost || !visible || document.hidden) {
        previous = 0;
        return;
      }
      try {
        const state = read();
        if (state.animated && previous)
          elapsed += Math.min(0.05, (now - previous) / 1e3) * state.speed * (1 + state.activity * 1.1);
        previous = state.animated ? now : 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(size.width * dpr));
        const height = Math.max(1, Math.round(size.height * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.uniform2f((_a = uniforms.u_resolution) != null ? _a : null, width, height);
        gl.uniform1f((_b = uniforms.u_time) != null ? _b : null, elapsed);
        gl.uniform1f((_c = uniforms.u_activity) != null ? _c : null, state.activity);
        if (!palette || palette.some((color, index) => color !== state.colors[index])) {
          const colors = state.colors.map(rgb);
          gl.uniform3fv((_d = uniforms.u_base) != null ? _d : null, colors[0]);
          gl.uniform3fv((_e = uniforms.u_light) != null ? _e : null, colors[1]);
          gl.uniform3fv((_f = uniforms.u_dark) != null ? _f : null, colors[2]);
          palette = state.colors;
        }
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        if (state.animated) frame = requestAnimationFrame(draw);
      } catch (error) {
        failed = true;
        pause();
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    };
    const requestDraw = () => {
      if (!disposed && !lost && !failed && visible && !document.hidden && !frame)
        frame = requestAnimationFrame(draw);
    };
    const visibility = () => {
      if (document.hidden) pause();
      else requestDraw();
    };
    const contextLost = (event) => {
      event.preventDefault();
      lost = true;
      pause();
    };
    const contextRestored = () => {
      try {
        destroy();
        initialize();
        lost = false;
        requestDraw();
      } catch (error) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    };
    try {
      initialize();
    } catch (error) {
      destroy();
      throw error;
    }
    const resize = new ResizeObserver(([entry]) => {
      if (entry)
        size = {
          width: entry.contentRect.width,
          height: entry.contentRect.height
        };
      requestDraw();
    });
    resize.observe(canvas);
    const intersection = new IntersectionObserver(([entry]) => {
      var _a;
      visible = (_a = entry == null ? void 0 : entry.isIntersecting) != null ? _a : true;
      if (visible) requestDraw();
      else pause();
    });
    intersection.observe(canvas);
    canvas.addEventListener("webglcontextlost", contextLost);
    canvas.addEventListener("webglcontextrestored", contextRestored);
    document.addEventListener("visibilitychange", visibility);
    requestDraw();
    return {
      requestDraw,
      dispose: () => {
        disposed = true;
        pause();
        resize.disconnect();
        intersection.disconnect();
        canvas.removeEventListener("webglcontextlost", contextLost);
        canvas.removeEventListener("webglcontextrestored", contextRestored);
        document.removeEventListener("visibilitychange", visibility);
        destroy();
      }
    };
  }

  window.createOrbRenderer = createOrbRenderer;
})();
