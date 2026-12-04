/**
 * The Focus-mode dim: one full-screen WebGL2 fragment shader. It darkens everything except
 * the "keep" regions (matches, and every person), with soft edges, and can sweep the dim in
 * from the screen center outward. It draws only darkness with alpha over the live picture,
 * so the camera frame is never uploaded or read.
 */
import type { Rect } from './geometry';

export const MAX_KEEP = 16;

const VERTEX = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform vec2 uRes;
uniform float uDim;
uniform float uSweep;
uniform float uFeather;
uniform float uRadius;
uniform int uCount;
uniform vec4 uRects[${MAX_KEEP}];
out vec4 color;

float roundedBox(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float keep = 0.0;
  for (int i = 0; i < ${MAX_KEEP}; i++) {
    if (i >= uCount) break;
    vec4 r = uRects[i];
    float d = roundedBox(p - (r.xy + r.zw * 0.5), r.zw * 0.5, uRadius);
    keep = max(keep, 1.0 - smoothstep(0.0, uFeather, d));
  }
  // 0 at the center, 1 at the corners. The dim has reached everything inside uSweep.
  float fromCenter = length(p - uRes * 0.5) / (length(uRes) * 0.5);
  float reached = 1.0 - smoothstep(uSweep - 0.3, uSweep, fromCenter);
  color = vec4(0.0, 0.0, 0.0, uDim * (1.0 - keep) * reached);
}`;

export interface DimRenderer {
  draw(view: { w: number; h: number }, keep: readonly Rect[], dim: number, sweep: number): void;
  dispose(): void;
}

export function createDimRenderer(canvas: HTMLCanvasElement): DimRenderer | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    res: uniform('uRes'),
    dim: uniform('uDim'),
    sweep: uniform('uSweep'),
    feather: uniform('uFeather'),
    radius: uniform('uRadius'),
    count: uniform('uCount'),
    rects: uniform('uRects'),
  };
  const rects = new Float32Array(MAX_KEEP * 4);
  let cleared = true;

  return {
    draw(view, keep, dim, sweep) {
      if (gl.isContextLost()) return;
      if (dim <= 0.001) {
        // Nothing to draw: clear once and leave the canvas empty, so idle costs nothing.
        if (!cleared) {
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          cleared = true;
        }
        return;
      }
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(view.w * ratio);
      const height = Math.round(view.h * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      const count = Math.min(keep.length, MAX_KEEP);
      for (let i = 0; i < count; i++) {
        const r = keep[i]!;
        rects.set([r.x * ratio, r.y * ratio, r.w * ratio, r.h * ratio], i * 4);
      }
      gl.uniform2f(u.res, width, height);
      gl.uniform1f(u.dim, dim);
      gl.uniform1f(u.sweep, sweep);
      gl.uniform1f(u.feather, 28 * ratio);
      gl.uniform1f(u.radius, 16 * ratio);
      gl.uniform1i(u.count, count);
      gl.uniform4fv(u.rects, rects);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cleared = false;
    },
    dispose() {
      // Free our objects but keep the context: the same canvas may be given a new renderer.
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
