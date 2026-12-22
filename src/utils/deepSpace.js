import fragmentSource from "./deepSpace.glsl?raw";

const VERTEX_SOURCE =
  "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const UNIFORMS = ["uRes", "uTime", "uScroll", "uDim", "uPtr"];

const SLOW_FRAME_MS = 36;
const SLOW_FRAMES = 30;
const MIN_QUALITY = 0.5;

/** The objects along the way, evenly spaced over the length of the page. */
export const STOPS = [
  {
    name: "Pulsar",
    fact: "The core of a dead star, spinning many times a second. Slowed down here.",
  },
  {
    name: "Planetary nebula",
    fact: "Gas shed by a star like the Sun. Teal is oxygen, red is hydrogen and nitrogen.",
  },
  {
    name: "Spiral galaxy",
    fact: "Young blue stars in the arms, old amber ones in the core, pink where stars are born.",
  },
  {
    name: "Black hole",
    fact: "Its gravity bends light, so the far side of the disc shows above and below it.",
  },
];

const LAST_STOP = STOPS.length - 1;

/** How far down the page the reader is, from 0 to 1. */
export function scrollProgress(scrollY, pageHeight, viewportHeight) {
  const p = scrollY / Math.max(1, pageHeight - viewportHeight);
  return Math.min(1, Math.max(0, p));
}

export const nearestStop = (progress) => Math.round(progress * LAST_STOP);

/** With reduced motion the camera does not travel; it stands at one object. */
export const snapToStop = (progress) => nearestStop(progress) / LAST_STOP;

/** Lowers the resolution when frames keep coming late, never the frame rate. */
export function createQuality() {
  let value = 1;
  let late = 0;
  return (elapsed) => {
    late = elapsed > SLOW_FRAME_MS ? late + 1 : Math.max(0, late - 0.5);
    if (late > SLOW_FRAMES) {
      value = Math.max(MIN_QUALITY, value - 0.17);
      late = 0;
    }
    return value;
  };
}

/** Returns a draw function, or null where WebGL is missing. */
export function createDeepSpace(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SOURCE],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  );

  return ({ width, height, time, progress, brightness, pointer }) => {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uScroll, progress);
    gl.uniform1f(u.uDim, brightness);
    gl.uniform2f(u.uPtr, pointer.x, pointer.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
