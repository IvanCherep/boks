import type { GestureFrame } from "@/components/boks/poetry/gesture-layer";
import type { coverTransform, OverAmbience } from "@/lib/boks/poetry/gesture";
import { cameraAt, lidAt, maxMotions, throughCamera, type LivingAmbience, type LivingMotion } from "@/lib/boks/poetry/living";

/**
 * The renderer of a living picture (`lib/boks/poetry/living.ts`).
 *
 * One WebGL context for the whole poem, never one per scene: a piece may have
 * twenty living pictures, and a phone hands out about a dozen contexts before
 * it starts taking the first ones back. The picture is drawn there and copied
 * onto the scene's own 2D canvas, where the snow or the petals go over it.
 *
 * Without WebGL, or under reduced motion, nothing is drawn: the `<img>`
 * beneath the canvas is the scene, whole and still.
 */

type Cover = ReturnType<typeof coverTransform>;

const vertexSource = `
attribute vec2 a_position;
varying vec2 v_screen;
void main() {
  v_screen = vec2(a_position.x * 0.5 + 0.5, 0.5 - a_position.y * 0.5);
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

/*
 * Every patch adds its own displacement to where the picture is read from.
 *
 * `flow` cannot simply keep displacing: the paint would stretch without end.
 * The picture is read twice, half a run apart, each reading sliding on and
 * starting over exactly while the other one is the visible one - so smoke
 * goes on for ever and nobody sees it begin again.
 */
const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_screen;
uniform sampler2D u_image;
uniform vec4 u_view;
uniform float u_aspect;
uniform float u_flow;
uniform vec4 u_place[${maxMotions}];
uniform vec4 u_move[${maxMotions}];
uniform vec4 u_turn[${maxMotions}];

void main() {
  vec2 uv = u_view.zw + v_screen * u_view.xy;
  vec2 shift = vec2(0.0);
  vec2 run = vec2(0.0);
  float light = 0.0;
  for (int i = 0; i < ${maxMotions}; i++) {
    float kind = u_move[i].x;
    if (kind < 0.5) continue;
    // Into the patch's own frame, square in image widths, turned by its angle.
    vec2 d = (uv - u_place[i].xy) * vec2(1.0, u_aspect);
    vec2 local = vec2(d.x * u_turn[i].x + d.y * u_turn[i].y, d.y * u_turn[i].x - d.x * u_turn[i].y);
    vec2 q = local / (u_place[i].zw * vec2(1.0, u_aspect));
    if (kind > 5.5) {
      // The lid: its edge comes down across the eye, a shallow arc, and the
      // skin above follows it - from well above, so the paint is not drawn out.
      float inside = 1.0 - q.x * q.x;
      if (inside > 0.0 && q.y > -2.2 && q.y < 1.0) {
        float closed = u_move[i].y;
        float top = -0.5 * inside;
        float edge = mix(top, 0.5 * inside, closed);
        if (q.y < edge) {
          float from = -2.2 + (q.y + 2.2) * (top + 2.2) / (edge + 2.2);
          float dy = (from - q.y) * u_place[i].w * u_aspect;
          shift += vec2(-dy * u_turn[i].y, dy * u_turn[i].x / u_aspect);
          light -= 0.4 * closed * smoothstep(edge - 0.16, edge, q.y);
        }
      }
      continue;
    }
    float mask = 1.0 - smoothstep(0.35, 1.0, length(q));
    if (mask <= 0.0) continue;
    float phase = u_turn[i].z;
    if (kind < 1.5) {
      float wave = u_turn[i].w;
      float s = sin(phase + (uv.y * 1.7 + uv.x) * wave) + 0.45 * sin(phase * 1.73 + (uv.x * 1.3 - uv.y) * wave * 1.9 + 1.7);
      shift += u_move[i].yz * s * 0.69 * mask;
    } else if (kind < 2.5) {
      float curl = sin(uv.x * 23.0 + phase) * cos(uv.y * 19.0 - phase * 0.8);
      run += (u_move[i].yz + vec2(-u_move[i].z, u_move[i].y) * curl * 0.35) * mask;
    } else if (kind < 3.5) {
      float rows = uv.y * u_aspect;
      shift.x += u_move[i].y * mask * (sin(rows * 74.0 - phase) + 0.6 * sin(rows * 131.0 + phase * 1.4 + uv.x * 9.0));
      shift.y += u_move[i].y * 0.35 * mask * sin(uv.x * 41.0 + phase * 0.9);
    } else if (kind < 4.5) {
      shift += (uv - u_place[i].xy) * u_move[i].y * sin(phase) * mask;
    } else {
      light += u_move[i].y * mask * (0.6 * sin(phase) + 0.25 * sin(phase * 2.7 + 1.1) + 0.15 * sin(phase * 5.3));
    }
  }
  vec3 colour;
  if (dot(run, run) > 0.0) {
    float one = fract(u_flow);
    float two = fract(u_flow + 0.5);
    vec3 a = texture2D(u_image, uv + shift - run * (one - 0.5)).rgb;
    vec3 b = texture2D(u_image, uv + shift - run * (two - 0.5)).rgb;
    colour = mix(a, b, abs(one * 2.0 - 1.0));
  } else {
    colour = texture2D(u_image, uv + shift).rgb;
  }
  float bright = dot(colour, vec3(0.299, 0.587, 0.114));
  colour *= 1.0 + (light > 0.0 ? light * smoothstep(0.22, 0.7, bright) : light * smoothstep(0.02, 0.4, bright));
  gl_FragColor = vec4(colour, 1.0);
}`;

type Shared = {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniform: (name: string) => WebGLUniformLocation | null;
  textures: Map<HTMLImageElement, WebGLTexture>;
};

/** The pictures of a scene, its neighbour and the one after: more is memory for nothing. */
const keptTextures = 4;
let shared: Shared | null = null;
let refused = false;
const alive = new Set<{ paintedAt: number; canvas: HTMLCanvasElement }>();

function open(): Shared | null {
  if (shared && !shared.gl.isContextLost()) return shared;
  if (refused) return null;
  shared = null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  const program = gl?.createProgram();
  const compiled = gl
    ? ([
        [gl.VERTEX_SHADER, vertexSource],
        [gl.FRAGMENT_SHADER, fragmentSource],
      ] as const).map(([type, source]) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
      })
    : [];
  if (!gl || !program || !compiled[0] || !compiled[1]) {
    refused = true;
    return null;
  }
  compiled.forEach((shader) => gl.attachShader(program, shader!));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    refused = true;
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const found = new Map<string, WebGLUniformLocation | null>();
  shared = {
    canvas,
    gl,
    uniform: (name) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
      return found.get(name) ?? null;
    },
    textures: new Map(),
  };
  return shared;
}

/** The picture on the GPU; the one longest unused gives up its place. */
function textureOf({ gl, textures }: Shared, image: HTMLImageElement) {
  let texture = textures.get(image);
  if (texture) {
    textures.delete(image);
    textures.set(image, texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    return;
  }
  if (textures.size >= keptTextures) {
    const [oldest, gone] = textures.entries().next().value!;
    gl.deleteTexture(gone);
    textures.delete(oldest);
  }
  texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  textures.set(image, texture);
}

const kinds: Record<LivingMotion["kind"], number> = { sway: 1, flow: 2, ripple: 3, breathe: 4, glow: 5, eyelid: 6 };

/** How long before its scene a waiting picture starts to move: the longest dissolve, and a little. */
const wakeMs = 1500;

export function createLivingPicture(canvas: HTMLCanvasElement, image: HTMLImageElement, living: LivingAmbience<OverAmbience>, startMs: number) {
  const motions = (living.motions ?? []).slice(0, maxMotions);
  const place = new Float32Array(maxMotions * 4);
  const move = new Float32Array(maxMotions * 4);
  const turn = new Float32Array(maxMotions * 4);
  motions.forEach((motion, i) => {
    const angle = ((motion.angle ?? 0) * Math.PI) / 180;
    place.set([motion.at.x, motion.at.y, motion.radius.x, motion.radius.y], i * 4);
    turn.set([Math.cos(angle), Math.sin(angle), 0, motion.kind === "sway" ? (motion.wave ?? 9) : 0], i * 4);
    const by = "by" in motion ? [motion.by.x, motion.by.y] : ["amount" in motion ? motion.amount : 0, 0];
    move.set([kinds[motion.kind], by[0], by[1], 0], i * 4);
  });
  const self = { paintedAt: 0, canvas };
  alive.add(self);
  const into = (frame: GestureFrame) => Math.max(0, (frame.ms ?? 0) - startMs);

  return {
    waiting: (frame: GestureFrame) =>
      self.paintedAt > 0 && canvas.width > 0 && frame.ms !== undefined && frame.ms < startMs - wakeMs,

    /** The crop on screen now, for everything drawn over the picture. */
    view: (cover: Cover, frame: GestureFrame): Cover =>
      frame.still ? cover : throughCamera(cover, cameraAt(living.camera, into(frame))),

    paint(ctx: CanvasRenderingContext2D, width: number, height: number, view: Cover, frame: GestureFrame) {
      self.paintedAt = frame.now;
      // Scenes long gone give their canvas back.
      for (const other of alive) if (other !== self && other.paintedAt && frame.now - other.paintedAt > 4000 && other.canvas.width) {
        other.canvas.width = 0;
        other.paintedAt = 0;
      }
      if (frame.still) return;
      const context = open();
      if (!context) return;
      const { gl, uniform } = context;
      if (context.canvas.width !== canvas.width || context.canvas.height !== canvas.height) {
        context.canvas.width = canvas.width;
        context.canvas.height = canvas.height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      textureOf(context, image);
      const ms = frame.time * 1000;
      motions.forEach((motion, i) => {
        if (motion.kind === "eyelid") move[i * 4 + 1] = lidAt(motion.keys, into(frame));
        const period = "periodMs" in motion ? motion.periodMs : 9000;
        // Kept small: a phone's shader loses the fraction of a large number.
        turn[i * 4 + 2] = ((ms / period) % 1000) * Math.PI * 2 + i * 1.3;
      });
      gl.uniform4f(uniform("u_view"), view.scaleX, view.scaleY, view.offsetX, view.offsetY);
      gl.uniform1f(uniform("u_aspect"), image.naturalHeight / Math.max(1, image.naturalWidth));
      gl.uniform1f(uniform("u_flow"), (ms / (living.flowMs ?? 7000)) % 1);
      gl.uniform4fv(uniform("u_place[0]"), place);
      gl.uniform4fv(uniform("u_move[0]"), move);
      gl.uniform4fv(uniform("u_turn[0]"), turn);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(context.canvas, 0, 0, width, height);
    },

    dispose() {
      alive.delete(self);
      const texture = shared?.textures.get(image);
      if (shared && texture) {
        shared.gl.deleteTexture(texture);
        shared.textures.delete(image);
      }
      if (alive.size === 0 && shared) {
        shared.gl.getExtension("WEBGL_lose_context")?.loseContext();
        shared = null;
      }
    },
  };
}
