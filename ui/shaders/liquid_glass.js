// =============================================================================
//  Apple Vision Pro / macOS Style Crystal-Clear Liquid Glass WebGL Shader
//  Direct hardware-accelerated port of liquid_glass.frag
// =============================================================================

class LiquidGlassRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
    if (!this.gl) {
      console.warn('WebGL not supported, falling back to CSS-only blur.');
      return;
    }

    this.startTime = performance.now();
    this.mouse = { x: -1000, y: -1000 };
    this.lastMouse = { x: -1000, y: -1000 };
    this.velocity = { x: 0, y: 0 };
    this.intensity = 0.55;

    this.initShaders();
    this.initBuffers();
    this.setupListeners();
    this.resize();
    this.render();
  }

  initShaders() {
    const vsSource = `
      attribute vec2 a_position;
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision mediump float;
      uniform vec2 u_resolution;
      uniform float u_time;
      uniform vec2 u_touch;
      uniform vec2 u_velocity;
      uniform float u_intensity;

      float sampleLiquidHeight(vec2 p, vec2 res, float time, vec2 touch, vec2 vel) {
        vec2 uv = p / res;
        float wave1 = sin(uv.x * 3.5 + time * 0.7) * cos(uv.y * 2.8 - time * 0.5);
        float wave2 = sin((uv.x + uv.y) * 3.0 - time * 0.4) * 0.5;
        float ambientFluid = (wave1 + wave2) * 0.04;

        vec2 toTouch = p - touch;
        float r = length(toTouch);
        float speed = length(vel);

        float ripple = sin(r * 0.05 - time * 6.5) * exp(-r * 0.012) * 0.35;
        float touchIndent = -exp(-r * r / 2000.0) * 0.35;
        float splashRing = exp(-pow(r - 40.0, 2.0) / 160.0) * 0.25;

        float interactiveWave = (ripple + touchIndent + splashRing) * smoothstep(450.0, 0.0, r);
        return ambientFluid + interactiveWave;
      }

      void main() {
        vec2 fragCoord = gl_FragCoord.xy;
        fragCoord.y = u_resolution.y - fragCoord.y; // Match screen space

        float time = u_time;
        vec2 res = u_resolution;
        float eps = 2.0;

        float hL = sampleLiquidHeight(fragCoord - vec2(eps, 0.0), res, time, u_touch, u_velocity);
        float hR = sampleLiquidHeight(fragCoord + vec2(eps, 0.0), res, time, u_touch, u_velocity);
        float hD = sampleLiquidHeight(fragCoord - vec2(0.0, eps), res, time, u_touch, u_velocity);
        float hU = sampleLiquidHeight(fragCoord + vec2(0.0, eps), res, time, u_touch, u_velocity);
        vec2 rippleSlope = vec2(hR - hL, hU - hD) / (2.0 * eps);

        vec3 normal = normalize(vec3(rippleSlope * 2.5, 1.0));
        vec3 lightDir = normalize(vec3(-0.35, -0.65, 0.65));
        vec3 viewDir = vec3(0.0, 0.0, 1.0);
        vec3 halfVec = normalize(lightDir + viewDir);

        float spec = pow(max(0.0, dot(normal, halfVec)), 32.0);
        float fresnel = pow(1.0 - max(0.0, dot(normal, viewDir)), 3.0);

        vec2 toTouch = fragCoord - u_touch;
        float rTouch = length(toTouch);
        float touchGlow = exp(-rTouch * rTouch / 3000.0) * 0.5;

        vec3 color = vec3(0.0, 0.48, 1.0) * touchGlow * 0.4;
        color += vec3(1.0, 1.0, 1.0) * spec * 0.45;
        color += vec3(0.35, 0.65, 1.0) * fresnel * 0.3;

        float alpha = clamp((spec * 0.5 + fresnel * 0.25 + touchGlow * 0.25) * u_intensity, 0.0, 0.7);
        gl_FragColor = vec4(color, alpha);
      }
    `;

    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSource);

    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);

    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(this.program));
      return;
    }

    this.locations = {
      pos: gl.getAttribLocation(this.program, 'a_position'),
      res: gl.getUniformLocation(this.program, 'u_resolution'),
      time: gl.getUniformLocation(this.program, 'u_time'),
      touch: gl.getUniformLocation(this.program, 'u_touch'),
      vel: gl.getUniformLocation(this.program, 'u_velocity'),
      intensity: gl.getUniformLocation(this.program, 'u_intensity'),
    };
  }

  compileShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  initBuffers() {
    const gl = this.gl;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
  }

  setupListeners() {
    window.addEventListener('resize', () => this.resize());

    const handlePointer = (x, y) => {
      this.velocity.x = (x - this.lastMouse.x) * 0.5;
      this.velocity.y = (y - this.lastMouse.y) * 0.5;
      this.lastMouse.x = x;
      this.lastMouse.y = y;
      this.mouse.x = x;
      this.mouse.y = y;
    };

    window.addEventListener('pointermove', (e) => {
      handlePointer(e.clientX, e.clientY);
    });

    window.addEventListener('pointerdown', (e) => {
      handlePointer(e.clientX, e.clientY);
      this.intensity = 0.85;
    });

    window.addEventListener('pointerup', () => {
      this.intensity = 0.55;
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    if (this.gl) {
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  render() {
    if (!this.gl || !this.program) return;
    const gl = this.gl;

    gl.useProgram(this.program);
    gl.enableVertexAttribArray(this.locations.pos);
    gl.vertexAttribPointer(this.locations.pos, 2, gl.FLOAT, false, 0, 0);

    const time = (performance.now() - this.startTime) * 0.001;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    gl.uniform2f(this.locations.res, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.locations.time, time);
    gl.uniform2f(this.locations.touch, this.mouse.x * dpr, this.mouse.y * dpr);
    gl.uniform2f(this.locations.vel, this.velocity.x * dpr, this.velocity.y * dpr);
    gl.uniform1f(this.locations.intensity, this.intensity);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Decay velocity
    this.velocity.x *= 0.92;
    this.velocity.y *= 0.92;

    requestAnimationFrame(() => this.render());
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.liquidGlass = new LiquidGlassRenderer('liquid-canvas');
});
