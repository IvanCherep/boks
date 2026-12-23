import { breathe, velvetRelief } from "./velvet-light";
import { Pace } from "./pace";
import { ribbonPose } from "./tieback";
import { authorTie, velvetBounds } from "./curtain-shape";
import { softwareCurtain } from "./curtain-2d";
import { H, W, stride, hang, type Drape } from "./drape";

/**
 * The author stage's cloth: a hanging mesh (`drape.ts`) lit by a WebGL shader.
 * Loaded after first paint and drawn only when asked; without WebGL, or with a
 * software driver, `curtain-2d.ts` draws the same folds.
 */
export const velvetUrl = "/share/curtain/stage/velvet.webp";
/** Every picture of the stage, for a page that reads it ahead: the ribbon is drawn. */
export const stageArt = [velvetUrl];
const vertexSource = `
  attribute vec3 pos;
  attribute vec3 du;
  attribute vec3 dv;
  attribute vec2 coord;
  uniform float aspect, layer;
  varying vec3 P,U,V;
  varying vec2 uv;
  void main(){
    uv=coord; P=pos; U=du; V=dv;
    vec2 xy=vec2(pos.x/aspect,pos.y);
    xy.x+=max(0.,layer)*.062/aspect;
    gl_Position=vec4(2.*xy.x-1.,1.-xy.y*2.,0.,1.);
  }`;
const fragmentSource = `
  precision highp float;
  varying vec3 P,U,V;
  varying vec2 uv;
  uniform sampler2D cloth,relief,depthSheet;
  uniform float aspect,layer,opening,tie;
  uniform vec4 plate;
  uniform vec3 tape;
  float bell(float t){ return exp(-t*t); }
  float sat(float v){ return clamp(v,0.,1.); }
  float grain(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    p3+=dot(p3,p3.yzx+19.19);
    return fract((p3.x+p3.y)*p3.z);
  }

  // Z is measured in stage heights. Pack a continuous height into two
  // channels of an ordinary RGBA8 buffer; linear filtering is preserved.
  float heightAt(vec2 at) {
    vec2 z=texture2D(depthSheet,at).rg;
    return (z.x+z.y/255.)*.32-.16;
  }
  // A light high on the left. Find the highest obstruction on the way
  // toward it. An extended source turns that horizon into a penumbra.
  float visibility(vec2 xy, float scale) {
    vec2 sun=vec2(-1./aspect,.58)*scale;
    float z0=heightAt(xy)+.00065;
    float top=0.;
    for(int i=0; i<10; i++) {
      float k=float(i);
      float d=.0038+.004*k+.00105*k*k;
      vec2 sampleAt=xy+sun*d;
      float z=heightAt(sampleAt);
      z=mix(z0,z,smoothstep(-.009,0.,min(sampleAt.x,1.-sampleAt.y)));
      top=max(top,(z-z0)/d);
    }
    return 1.-smoothstep(.13*scale,.98*scale,top);
  }
  void main(){
    float x=P.x/aspect, y=P.y, u=uv.x;
    float hem=(1.-u)*length(U.xy);
    if(layer>.5) {
      float width=.062;
      float contact=max(0.,width-hem);
      float a=.61*opening*(.49*exp(-contact*145.)+.51*bell(contact/.029));
      gl_FragColor=vec4(0.,0.,0.,a);
      return;
    }
    vec2 st=plate.xy+uv*plate.zw;
    vec3 fold=texture2D(relief,st).rgb;
    float wing=clamp(aspect,.50,1.);
    float density=length(U.xy)/plate.z;
    float stack=1.-smoothstep(.27,1.53,density);
    float belt=abs(y-tie)-.50*tape.y;
    float pinch=bell(max(0.,belt)/.057)*tape.z;
    float lip=bell((belt-.039)/.034)*tape.z;
    float edge=bell((hem-.009)/.007)*opening;
    float well=bell((hem-.023)/.011)*opening;
    float amplitude=clamp(.018+.018*density,.019,.052)*mix(wing,1.,.52)*(1.-.53*pinch+.22*lip);
    float z=P.z*.68+(fold.r-.48)*amplitude+.0035*edge-.0028*well;
    if(layer<-.5) {
      float h=sat(.5+z/.32)*255.;
      gl_FragColor=vec4(floor(h)/255.,fract(h),0.,1.);
      return;
    }

    vec2 xy=vec2(x,1.-y);
    float visible=visibility(xy,mix(.65,1.,wing));
    vec2 slope=(fold.gb*255.-128.)*.5*plate.zw*amplitude;
    vec3 A=U,B=V;
    A.z=.68*A.z+slope.x;
    B.z=.68*B.z+slope.y;
    vec3 N=normalize(cross(A,B));
    vec3 L=normalize(vec3(-1.,-.58,.51));
    vec3 H=normalize(L+vec3(0.,0.,1.));
    float nl=dot(N,L);
    float nv=abs(N.z);
    float nh=dot(N,H);
    // A broad, grazing lobe for the velvet pile. The warm reflected red
    // at the bottom of a fold is softer than the cool nap at its crest.
    float sheen=pow(max(0.,1.-nh*nh),2.15);
    float edgeLight=pow(1.-sat(nv),1.4);
    float direct=(.1+.90*sat(nl*1.1+.14))*visible;
    float wellDepth=1.-smoothstep(.08,.68,fold.r);
    float occlusion=1.-(.28+.17*stack)*wellDepth;
    vec3 nap=texture2D(cloth,st).rgb;
    float fibre=clamp(nap.r-fold.r,-.19,.21);
    float napLight=max(.0,nap.r+.15*fibre);

    // Fixed broad pools of light across the stage. They do not travel
    // with the opening command. A moving fold sweeps through the light.
    // Light from the high left grazes a diagonal swath of the drop.
    float key=.16+.96*bell((x-.43+y*.53)/.28)*bell((y-.20)/.34)
        +.57*bell((x-.94+y*.28)/.19)*bell((y-.31)/.40)
        +.31*bell((x-.135)/.23)*bell((y-.77)/.18);
    // A low, warm return on the right-hand lip separates it from the portrait.
    float back=bell((hem-.035)/.073)*opening*bell((y-.30)/.49);
    float lit=(.234+key*(.08+.69*direct)+.19*back)*occlusion;
    float value=(.77*napLight+.25*sqrt(napLight))*lit;
    float bounce=(1.-direct)*(.058+.069*stack)*napLight;
    vec3 velvet=vec3(.038,.004,.018)
      + vec3(.97,.032,.082)*value
      + vec3(.0,.56*nap.g,.56*nap.b)*lit
      + vec3(.83,.015,.087)*bounce;
    // The diffuse part is warm. Short fibres catch a softer, less
    // saturated reflection where the folds turn away from the viewer.
    float glint=(.37*sheen+.36*edgeLight)*(.12+.88*visible)*(.17+.83*sat(nl+.26));
    float rake=smoothstep(.24,.84,-N.x)*visible;
    velvet+=vec3(1.,.60,.57)*glint*sqrt(napLight)*key;
    velvet+=vec3(1.,.44,.35)*(.34*rake+.05*sat(nl))*napLight*key;
    velvet+=vec3(.18,.026,.011)*back*sat(N.x+.09);
    float rim=(.135*edge+.063*bell(hem/.002))*opening;
    velvet+=vec3(1.,.21,.16)*rim*(.52+.48*nap.r)*(.68+back*.77);
    // A small soft knee keeps the brightest ridges red.
    velvet.r=min(velvet.r,.84)+.16*(1.-exp(-max(0.,velvet.r-.84)*6.25));

    float dy=y-tie;
    float recess=.32+.68*(1.-fold.r);
    // Distance to the actual rounded end. The tight seat disappears
    // quickly on a crest, but the key casts further into a recessed fold.
    vec2 d=vec2(P.x-tape.x,dy)/tape.y;
    float gap=max(0.,length(vec2(max(d.x,0.),d.y))-.50);
    vec2 ray=d-vec2(.086,.104)*(.66+.87*recess);
    float castGap=max(0.,length(vec2(max(ray.x,0.),ray.y))-.50);
    float seat=(.32+.16*tape.z)*exp(-gap/(.046+.071*recess));
    float penumbra=(.19+.24*recess)*bell(castGap/(.116+.36*recess));
    float crush=(1.-pinch*(.08+.18*wellDepth))*(1.-.22*well);
    float shadow=(1.-seat)*(1.-penumbra);
    float crest=bell((gap-.35)/.28);
    float catchLight=crest*tape.z*sat(nl+.28)*napLight;
    velvet+=vec3(.33,.041,.012)*catchLight;
    velvet*=shadow*crush;
    velvet+=(grain(floor(st*vec2(2300.,1750.)))-.5)*.029*(.14+.78*value);
    float falloff=1.-smoothstep(.49,.782,y)*.91;
    velvet*=mix(1.,falloff,(1.-smoothstep(.92,1.095,aspect))*opening);
    gl_FragColor=vec4(velvet,1.);
  }
`;
function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, source);
  gl.compileShader(s);
  // The result is read once, after linking: asking here would wait for the driver.
  return s;
}
const floats = 11;
// The belt sits on a mesh knot. Resolve the turn on either side at
// sub-row precision without adding inertia or constraints to the solver.
// Limit each tangent to preserve order through hard manual reversals.
const divisions = 4,
  rows = H * divisions;
function slope(a: number, b: number) {
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}
function refine(p: Float32Array, dense: Float32Array) {
  const step = stride * 3;
  for (let j = 0; j < H; j++) {
    const k0 = j * step;
    for (let i = 0; i < step; i++) {
      const k = k0 + i,
        a = p[k],
        b = p[k + step],
        ab = b - a;
      const m0 = j === 0 ? ab : slope(a - p[k - step], ab);
      const m1 = j === H - 1 ? ab : slope(ab, p[k + step * 2] - b);
      const v = k0 * divisions + i;
      dense[v] = a;
      for (let l = 1; l < divisions; l++) {
        const t = l / divisions,
          s = 1 - t;
        dense[v + step * l] =
          a + t * t * (3 - 2 * t) * ab + t * s * (s * m0 - t * m1);
      }
    }
  }
  dense.set(p.subarray(H * step), rows * step);
}
/**
 * Everything slow happens here, off the frame: the driver compiles while the
 * page goes on (0.3 s on a phone, in the middle of the opening, before
 * 2026-12-23), and the relief is worked out in slices.
 */
async function makeScene(gl: WebGLRenderingContext, velvet: HTMLImageElement, live: () => boolean) {
  const program = gl.createProgram()!;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const shaders: WebGLShader[] = [];
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const s = compile(gl, type, source);
    gl.attachShader(program, s);
    shaders.push(s);
  }
  gl.linkProgram(program);
  const map = await velvetRelief(velvet);
  while (parallel && live() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
    await new Promise((resolve) => setTimeout(resolve, 8));
  if (!live()) return null;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(
      gl.getProgramInfoLog(program) || shaders.map((s) => gl.getShaderInfoLog(s)).join("") || "Program link",
    );
  for (const s of shaders) gl.deleteShader(s);
  await breathe();
  if (!live()) return null;
  gl.useProgram(program);
  const indices = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < W; i++) {
      const v = i + j * stride;
      indices.push(v, v + 1, v + stride, v + 1, v + 1 + stride, v + stride);
    }
  const el = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, el);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(indices),
    gl.STATIC_DRAW,
  );
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  const attrs = ["pos", "du", "dv", "coord"];
  attrs.forEach((a, i) => {
    const k = gl.getAttribLocation(program, a);
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(
      k,
      i === 3 ? 2 : 3,
      gl.FLOAT,
      false,
      4 * floats,
      4 * i * 3,
    );
  });
  function sampler(slot: number, key: string) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, key), slot);
    return tex;
  }
  sampler(0, "cloth");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, velvet);
  const reliefTex = sampler(1, "relief");
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    map.w,
    map.h,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    map.bytes,
  );
  const depth = sampler(2, "depthSheet"),
    fbo = gl.createFramebuffer()!;
  let sw = 0,
    sh = 0;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DITHER);
  const u = Object.fromEntries(
    ["aspect", "layer", "opening", "tie", "tape", "plate"].map((key) => [
      key,
      gl.getUniformLocation(program, key),
    ]),
  );
  const drawLayer = (layer: number) => {
    gl.uniform1f(u.layer, layer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };
  const vs = new Float32Array(stride * (rows + 1) * floats);
  const a = new Float32Array(stride * (rows + 1) * 3);
  const ys = new Float32Array(rows + 1);
  return (s: Drape, open: number) => {
    const { width: w, height: h } = s;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const bounds = velvetBounds(w, h);
    const restTie = authorTie(w, h, 0);
    gl.uniform4f(u.plate, bounds.left, bounds.top, bounds.span, bounds.drop);
    gl.uniform1f(u.aspect, w / h);
    const pin = s.panels[0].binding();
    const band = ribbonPose(w, h, open, pin.x, pin.y);
    // Derive compression from the actual fan, including during a drag.
    const y = pin.y / h;
    const spread =
      (s.edge(y - 0.14) + s.edge(y + 0.14) - 2 * pin.x) / Math.min(w, h);
    const cinch = Math.max(0, Math.min(1, 0.56 * open + spread * 2.65));
    gl.uniform3f(u.tape, band.x / h, band.h / h, cinch);
    gl.uniform1f(u.tie, pin.y / h);
    gl.uniform1f(u.opening, open);
    const ratio = Math.min(1.1, 1040 / Math.max(w, h));
    const rw = Math.max(1, Math.ceil(w * ratio)),
      rh = Math.max(1, Math.ceil(h * ratio));
    gl.activeTexture(gl.TEXTURE2);
    if (sw !== rw || sh !== rh) {
      sw = rw;
      sh = rh;
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        sw,
        sh,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        depth,
        0,
      );
    }
    for (const panel of s.panels) {
      refine(panel.p, a);
      for (let j = 0; j <= rows; j++) ys[j] = hang(j / divisions, restTie);
      for (let j = 0; j <= rows; j++) {
        const restY = ys[j];
        // Rows bunch up near the ribbon. Both tangents must be derivatives
        // per material coordinate, just like the two slopes in the relief.
        const dv = ys[Math.min(rows, j + 1)] - ys[Math.max(0, j - 1)];
        for (let i = 0; i <= W; i++) {
          const k = j * stride + i,
            d = floats * k;
          const l = (i > 0 ? k - 1 : k) * 3,
            r = (i < W ? k + 1 : k) * 3,
            t = (j > 0 ? k - stride : k) * 3,
            b = (j < rows ? k + stride : k) * 3;
          for (let c = 0; c < 3; c++) {
            vs[d + c] = a[3 * k + c];
            vs[d + 3 + c] = ((a[r + c] - a[l + c]) * 3 * W) / (r - l);
            vs[d + 6 + c] = (a[b + c] - a[t + c]) / dv;
          }
          vs[d + 9] = i / W;
          vs[d + 10] = restY;
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, vs, gl.DYNAMIC_DRAW);

      // Do not sample from the current render target. The first pass builds
      // a view-space height field of the moving cloth for the second pass.
      gl.bindTexture(gl.TEXTURE_2D, reliefTex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, sw, sh);
      gl.clear(gl.COLOR_BUFFER_BIT);
      drawLayer(-1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.enable(gl.BLEND);
      if (open > 0) drawLayer(1);
      drawLayer(0);
    }
  };
}
export type Curtain = {
  render: (s: Drape, opening: number) => void;
  destroy: () => void;
  /** The cloth can be drawn, or never will be (then `render` does nothing). Draws nothing itself. */
  ready: Promise<void>;
};
const pace = new Pace();
export function createCurtain(canvas: HTMLCanvasElement): Curtain | null {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    antialias: true,
    powerPreference: "low-power",
    // Avoid running the multi-pass lighting shader in a software GL driver.
    // Canvas 2D already follows the same folds on machines without acceleration.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return softwareCurtain(canvas, velvetUrl);
  let draw: NonNullable<Awaited<ReturnType<typeof makeScene>>>,
    ready = false,
    attempt = 0,
    disposed = false;
  let rig: Drape,
    opening = 1;
  function render(s: Drape, open: number) {
    rig = s;
    opening = open;
    if (!ready || gl!.isContextLost() || disposed) return;
    const { width, height } = s;
    // During a pull, trade oversampling for response time. The still frame
    // is resolved at display density as soon as the last folds settle.
    // A phone that cannot keep up draws the moving cloth with fewer pixels.
    const budget = pace.budget(s.moving, performance.now());
    const ratio = Math.min(
      devicePixelRatio || 1,
      2.25,
      Math.sqrt(budget / (width * height)),
    );
    const w = Math.ceil(width * ratio),
      h = Math.ceil(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl!.viewport(0, 0, w, h);
    }
    draw(s, open);
    if (!canvas.hasAttribute("data-rendered")) canvas.setAttribute("data-rendered", "");
  }
  const velvet = new Image();
  let settled = () => {};
  const first = new Promise<void>((resolve) => { settled = resolve; });
  const load = async () => {
    if (disposed) return;
    const turn = ++attempt;
    const live = () => !disposed && turn === attempt && !gl.isContextLost();
    try {
      await velvet.decode().catch(() => {});
      if (!live()) return;
      const scene = await makeScene(gl, velvet, live);
      if (!scene || !live()) return;
      draw = scene;
    } catch (err) {
      // Keep the CSS silhouette and working ribbon if the driver rejects
      // a shader or the host forbids texture access.
      console.warn("Curtain lighting unavailable", err);
      settled();
      return;
    }
    ready = true;
    settled();
    // After a lost context: the last pose again.
    if (rig) render(rig, opening);
  };
  const lost = (e: Event) => {
    e.preventDefault();
    ready = false;
    attempt++;
    canvas.removeAttribute("data-rendered");
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", load);
  velvet.onload = load;
  velvet.onerror = () => settled();
  velvet.src = velvetUrl;
  return {
    render,
    ready: first,
    destroy() {
      disposed = true;
      settled();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", load);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
