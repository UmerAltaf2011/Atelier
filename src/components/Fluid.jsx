import { useEffect, useRef } from 'react';
import { film } from '../lib/filmState.js';

// Full-screen liquid shader behind the film. Domain-warped noise in the site palette, bent by the
// pointer and re-coloured per chapter as you scroll. No geometry: just light.
const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uScroll;
uniform vec3 uB; uniform vec3 uC; uniform vec3 uD;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.02 + 7.3; a *= 0.5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float asp = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(asp, 1.0);
  vec2 m = (uMouse - 0.5) * vec2(asp, 1.0);
  float d = length(p - m);
  p += (p - m) * exp(-d * 4.5) * 0.22 * sin(uTime * 1.6 - d * 12.0);
  float t = uTime * 0.06;
  vec2 q = vec2(fbm(p * 1.5 + t), fbm(p * 1.5 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p * 1.7 + 4.0 * q + vec2(1.7, 9.2) + t * 1.3), fbm(p * 1.7 + 4.0 * q + vec2(8.3, 2.8) - t));
  float f = fbm(p * 1.3 + 4.0 * r + uScroll * 2.5);
  vec3 col = vec3(0.018, 0.022, 0.085);
  col = mix(col, uB, smoothstep(0.28, 0.86, f) * 0.92);
  col = mix(col, uC, smoothstep(0.5, 1.05, length(q)) * 0.55);
  col = mix(col, uD, smoothstep(0.55, 1.0, r.x) * 0.45);
  col *= 0.28 + 0.72 * smoothstep(1.25, 0.1, length(uv - 0.5) * 1.55);
  col += (h(gl_FragCoord.xy + uTime) - 0.5) * 0.025;
  gl_FragColor = vec4(col, 1.0);
}`;
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
// one [B, C, D] triple per chapter
const PAL = [
  ['#2a3cff', '#7b5cff', '#ff6a2b'], ['#ff6a2b', '#ff8fc7', '#2a3cff'], ['#1f9bff', '#2a3cff', '#ff8fc7'],
  ['#ff8fc7', '#7b5cff', '#ff6a2b'], ['#2a3cff', '#14c9a6', '#7b5cff'], ['#ff6a2b', '#ff8fc7', '#2a3cff'],
].map(t => t.map(hex));

export default function Fluid() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { cv.style.background = 'linear-gradient(135deg,#05061a,#1b2599 55%,#ff6a2b)'; return undefined; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(['uRes', 'uTime', 'uMouse', 'uScroll', 'uB', 'uC', 'uD'].map(k => [k, gl.getUniformLocation(prog, k)]));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = () => { const s = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6; cv.width = Math.round(innerWidth * s); cv.height = Math.round(innerHeight * s); gl.viewport(0, 0, cv.width, cv.height); };
    size(); addEventListener('resize', size);
    let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, time = 0, last = performance.now(), prevP = 0, raf = 0;
    const move = e => { tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; };
    addEventListener('pointermove', move, { passive: true });
    const frame = now => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const p = film.p, vel = Math.abs(p - prevP) / Math.max(dt, 0.001); prevP = p;
      time += dt * (reduce ? 0.2 : 1 + Math.min(3, vel * 18));
      mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
      const f = Math.min(PAL.length - 1.0001, Math.max(0, p * PAL.length - 0.5)), i = Math.floor(f), k = f - i, e = k * k * (3 - 2 * k);
      const mix = c => [0, 1, 2].map(j => PAL[i][c][j] + (PAL[i + 1][c][j] - PAL[i][c][j]) * e);
      gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uTime, time); gl.uniform2f(U.uMouse, mx, my); gl.uniform1f(U.uScroll, p);
      gl.uniform3fv(U.uB, mix(0)); gl.uniform3fv(U.uC, mix(1)); gl.uniform3fv(U.uD, mix(2));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={ref} className="fluid" aria-hidden="true" />;
}
