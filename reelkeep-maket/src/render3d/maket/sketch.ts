// The paper-model look for the played game. Same idea as the saga trailer (src/dev/saga/sketch.ts):
//   1. solid things are drawn twice over, as colour (paper, watercolour wash, pen hatching) and as data
//      (normal, object id, depth); 2. pen contours are found from the data; 3. smoke, sparks and rings go
//      on top; 4. a last pass adds the shallow focus of a photographed model.
// Day is brown ink on parchment, night is chalk on black paper, and the change is a stain that spreads.
//
// The game keeps building ordinary three.js materials; `inkify` turns them into paper in place, so
// everything world.ts does to them (swap a map, darken a door, fade rubble) still works.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  /** line jitter seed, changes eight times a second like a hand-drawn film */
  uBoil: { value: 0 },
  /** world units covered by one pixel at distance 1 */
  uPix: { value: 0.001 },
  /** night: a stain of black ink spreading from a point */
  uInvC: { value: new THREE.Vector3() },
  uInvR: { value: 0 },
  /** 1 = inside the circle is day and everything outside is night */
  uInvF: { value: 0 },
  uFar: { value: 2200 },
  uPaper: { value: new THREE.Vector3(0.925, 0.855, 0.7) },
  uDark: { value: new THREE.Vector3(0.05, 0.045, 0.075) },
};

const NOISE = /* glsl */ `
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+17.7; a*=.5; } return s; }
`;

/** How night a world point is (0 day … 1 night), and how close it is to the wet edge of the stain. */
const STAIN = /* glsl */ `
uniform vec3 uInvC; uniform float uInvR, uInvF;
vec2 stain(vec3 p){
  if (uInvR <= 0.) return vec2(uInvF, 0.);
  float nd = distance(p, uInvC) + (fbm(p.xz * .02) - .5) * 130. + (fbm(p.xz * .13 + 9.) - .5) * 22.;
  float i = smoothstep(-5., 5., uInvR - nd);
  return vec2(mix(i, 1. - i, uInvF), smoothstep(14., 0., abs(uInvR - nd)));
}
`;

const SKETCH = /* glsl */ `
uniform float uTime, uBoil, uPix, uFar, uHatch, uLift, uInkMap, uGlowing, uEven;
uniform vec3 uPaper, uDark;
varying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying float vDist; varying float vScale; flat varying float vId;
layout(location = 1) out highp vec4 gData;
${NOISE}${STAIN}
float strokes(vec2 uv, float ang, float f, float th){
  float c = cos(ang), s = sin(ang);
  vec2 p = vec2(c*uv.x + s*uv.y, -s*uv.x + c*uv.y) * f;
  p.y += (vn(p * vec2(.10, .35) + ang * 7.) - .5) * 1.1;
  float row = floor(p.y);
  float len = vn(vec2(p.x * .16 + row * 5.3, row * 1.7 + ang));
  float w = th * smoothstep(.12, .42, len) * (.75 + .5 * vn(vec2(p.x * .7, row)));
  float d = abs(fract(p.y) - .5);
  float aa = max(fwidth(p.y), .001);
  return (1. - smoothstep(w * .5 - aa * .6, w * .5 + aa * .9, d)) * smoothstep(0., .05, w) * (1. - smoothstep(.45, .9, aa));
}
float hatch(vec2 uv, float t, float lod){
  float l0 = floor(lod), fr = smoothstep(.25, .75, fract(lod));
  float a = 0.;
  for (int i = 0; i < 2; i++){
    float f = exp2(-(l0 + float(i)));
    float k = i == 0 ? 1. - fr : fr;
    if (k < .01) continue;
    float s = strokes(uv, .82, f, .5 * smoothstep(.26, .7, t));
    s = max(s, strokes(uv, -.62, f * 1.08, .46 * smoothstep(.5, .85, t)));
    s = max(s, strokes(uv, .12, f * 1.3, .5 * smoothstep(.72, 1., t)));
    a += s * k;
  }
  return a;
}
`;

export interface InkOpt {
  /** pen shading strength */
  hatch?: number;
  /** 0 keeps the game's colour, 1 thins it to bare paper */
  lift?: number;
  /** the map is a drawing: its dark marks are pen lines, not dark paint */
  inkMap?: boolean;
  /** 0…1: ignore the lamps and stay evenly lit, for things hung in front of the light */
  even?: number;
}
type Kind = 'solid' | 'soft';
type Tagged = THREE.Material['onBeforeCompile'] & { mk?: Kind };

/** Turn a game material into paper, in place. */
export function paper(m: THREE.Material, o: InkOpt = {}): void {
  const lit = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
  const glowing = !lit && m.toneMapped === false;
  const un: Record<string, THREE.IUniform> = { ...U, uHatch: { value: o.hatch ?? 1 }, uLift: { value: o.lift ?? 0.3 }, uInkMap: { value: o.inkMap ? 1 : 0 }, uGlowing: { value: glowing ? 1 : 0 }, uEven: { value: o.even ?? 0 } };
  const f: Tagged = (s) => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying float vDist; varying float vScale; flat varying float vId;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vOP = position; vON = normal; mat4 mm_ = modelMatrix;
        #ifdef USE_INSTANCING
          mm_ = modelMatrix * instanceMatrix;
        #endif
        vWP = (mm_ * vec4(position, 1.)).xyz; vDist = -mvPosition.z; vScale = length(mm_[0].xyz);
        vId = fract(sin(dot(mm_[3].xyz + mm_[0].xyz, vec3(12.9898, 78.233, 37.719))) * 437.5453) * .9 + .05;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKETCH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wash = pow(clamp(diffuseColor.rgb, 0., 1.), vec3(.4545)); float cover = diffuseColor.a; diffuseColor = vec4(1.);
        if (cover < .5 && cover < h21(floor(gl_FragCoord.xy * .5)) + .02) discard;`)
      .replace('#include <opaque_fragment>', `
        float L = ${lit ? 'dot(outgoingLight, vec3(.3333))' : '.8'}; L = mix(L, .84, uEven);
        vec3 an = abs(vON); vec2 huv = an.y > .62 ? vOP.xz : (an.x > an.z ? vOP.zy : vOP.xy);
        float upp = vDist * uPix / max(vScale, 1e-4);
        float lod = log2(max(upp * 6.5, 1e-5));
        vec2 st_ = stain(vWP); float inv = st_.x;
        float inkA = 0.;
        if (uInkMap > .5) { inkA = smoothstep(.55, .25, dot(wash, vec3(.3333))); wash = mix(wash, vec3(1.), inkA); }
        wash = mix(pow(wash, vec3(.62)), vec3(1.), uLift);
        float t = clamp(1. - L * 1.3, 0., 1.);
        float mott = fbm(vWP.xz * .06 + vWP.y * .05 + 4.) - .5;
        vec3 day = uPaper * mix(vec3(1.), wash * 1.05, .86 + mott * .3) * (1. - .28 * smoothstep(.15, .95, t)) * (1. + mott * .12);
        float hd = hatch(huv, t * uHatch, lod);
        day = mix(day, vec3(.115, .075, .06), clamp(max(hd * .72, inkA * .85), 0., 1.));
        vec3 dark = uDark * (1. + mott * .5);
        vec3 night = dark + wash * wash * (.13 + .5 * min(L, 1.4) * L);
        float hn = hatch(huv, clamp(L * 1.5, 0., 1.) * uHatch, lod);
        vec3 chalk = mix(vec3(.93, .88, .76), wash * 1.25 + .1, .5);
        night = mix(night, chalk, clamp(max(hn * .5 * smoothstep(.12, .7, L), inkA * .42), 0., 1.));
        vec3 col = mix(day, night, inv);
        if (uGlowing > .5) { col = mix(mix(uPaper, wash, .75), wash * 1.1, inv); }
        col *= 1. - .85 * st_.y;
        gl_FragColor = vec4(col, inv);
        vec3 vn_ = ${lit ? 'normalize(vNormal) * (gl_FrontFacing ? 1. : -1.)' : 'vec3(0.)'};
        gData = vec4(vn_.xy, vId, clamp(vDist / uFar, 0., .999));`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', '').replace('#include <premultiplied_alpha_fragment>', '').replace('#include <dithering_fragment>', '');
  };
  f.mk = 'solid';
  m.onBeforeCompile = f;
  m.customProgramCacheKey = () => `paper${lit}`;
  m.blending = THREE.NoBlending; // the alpha channel carries "how night", never see-through
  m.needsUpdate = true;
}

/** Smoke, sparks, rings: drawn over the pen lines, straight in display colours. */
function soften(m: THREE.Material): void {
  const add = m.blending === THREE.AdditiveBlending;
  const f: Tagged = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', `gl_FragColor.rgb = pow(clamp(gl_FragColor.rgb, 0., 1.), vec3(.4545));${add ? ' gl_FragColor.rgb *= .6;' : ''}`).replace('#include <tonemapping_fragment>', '');
  };
  f.mk = 'soft';
  m.onBeforeCompile = f;
  m.customProgramCacheKey = () => `soft${add}`;
  m.needsUpdate = true;
}

const SOLID = 1, SOFT = 2, GONE = 0;
/** Sort everything in the scene into the two drawing layers, converting materials seen for the first time. */
export function inkify(scene: THREE.Object3D): void {
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m) { if ((o as THREE.Light).isLight) o.layers.mask = 3; return; }
    if (Array.isArray(m)) { for (const x of m as THREE.Material[]) if (!(x.onBeforeCompile as Tagged).mk) paper(x); o.layers.mask = SOLID; return; }
    let mk = (m.onBeforeCompile as Tagged).mk;
    if (!mk) {
      if (m.userData.gone || m.side === THREE.BackSide) { o.layers.mask = GONE; return; } // old ink shells, painted sky
      if ((m as THREE.ShaderMaterial).isShaderMaterial && m.userData.paper) { o.layers.mask = SOLID; return; }
      if (m.transparent || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints) soften(m); else paper(m, m.userData.ink as InkOpt | undefined);
      mk = (m.onBeforeCompile as Tagged).mk;
    }
    o.layers.mask = mk === 'soft' ? SOFT : SOLID;
  });
}

// ---------------------------------------------------------------- cut-out puppets
export const PUPPET_FRAG = /* glsl */ `
  uniform sampler2D map; uniform vec3 tint; uniform float flash, opacity, pid, uFar, uTime;
  uniform vec3 uDark;
  varying vec2 vUv; varying vec3 vWP; varying float vDist;
  layout(location = 1) out highp vec4 gData;
  ${NOISE}${STAIN}
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a < .5) discard;
    if (opacity < .99 && opacity < h21(floor(gl_FragCoord.xy * .5))) discard;
    vec3 col = pow(c.rgb, vec3(.4545));
    vec2 st = stain(vWP);
    float grain = vn(gl_FragCoord.xy * .7) * .06 + (fbm(vWP.xy * .5) - .5) * .12;
    vec3 day = col * vec3(1.02, .98, .90) * (1. + grain);
    vec3 night = col * vec3(.94, .91, .95) * (1. + grain) + uDark * .5;
    col = mix(day, night, st.x) * mix(vec3(1.), tint, mix(.75, .4, st.x));
    col = mix(col, vec3(1., .95, .82), flash);
    col *= 1. - .6 * st.y;
    gl_FragColor = vec4(col, st.x);
    gData = vec4(0., 0., pid, clamp(vDist / uFar, 0., .999));
  }
`;
export const puppetUniforms = () => ({ pid: { value: 0.5 }, uFar: U.uFar, uTime: U.uTime, uDark: U.uDark, uInvC: U.uInvC, uInvR: U.uInvR, uInvF: U.uInvF });

const halos = new Map<HTMLCanvasElement, { c: HTMLCanvasElement; pad: number }>();
/** The white card left around a cut-out: the part's silhouette, grown and filled with paper. `pad` is in part pixels. */
export function haloOf(src: HTMLCanvasElement, grow: number): { c: HTMLCanvasElement; pad: number } {
  const hit = halos.get(src);
  if (hit) return hit;
  const pad = Math.ceil(grow) + 2, w = src.width + pad * 2, h = src.height + pad * 2;
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const s = mk(), sx = s.getContext('2d')!;
  sx.drawImage(src, pad, pad); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fdf6e6'; sx.fillRect(0, 0, w, h);
  const c = mk(), x = c.getContext('2d')!;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; x.drawImage(s, Math.cos(a) * grow, Math.sin(a) * grow); }
  x.drawImage(s, 0, 0);
  const r = { c, pad };
  halos.set(src, r);
  return r;
}

// ---------------------------------------------------------------- the passes
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export class SketchPipeline {
  private g!: THREE.WebGLRenderTarget;
  private c!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private frame = 0;
  readonly line: THREE.ShaderMaterial;
  readonly fin: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer) {
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are authored as they appear
    this.quad.frustumCulled = false;
    this.qs.add(this.quad);
    this.line = new THREE.ShaderMaterial({
      uniforms: { ...U, tC: { value: null }, tD: { value: null }, res: { value: new THREE.Vector2(1, 1) }, ss: { value: 1 }, sky: { value: 0 }, fog: { value: new THREE.Vector2(420, 1300) }, horizon: { value: 0.7 } },
      vertexShader: VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: /* glsl */ `
        uniform sampler2D tC, tD; uniform vec2 res, fog; uniform float ss, uBoil, uTime, uFar, sky; uniform vec3 uPaper, uDark; varying vec2 vUv;
        ${NOISE}
        float contour(vec2 uv, float w){
          vec2 px = w / res;
          vec4 c = texture2D(tD, uv);
          vec4 a[4]; a[0] = texture2D(tD, uv + vec2(px.x, 0.)); a[1] = texture2D(tD, uv - vec2(px.x, 0.)); a[2] = texture2D(tD, uv + vec2(0., px.y)); a[3] = texture2D(tD, uv - vec2(0., px.y));
          float id = 0., nr = 0., mn = c.a;
          for (int i = 0; i < 4; i++){ id = max(id, step(.0015, abs(a[i].b - c.b))); nr = max(nr, distance(a[i].rg, c.rg)); mn = min(mn, a[i].a); }
          float dz = abs(a[0].a + a[1].a - 2. * c.a) + abs(a[2].a + a[3].a - 2. * c.a);
          return max(max(id * .95, smoothstep(.012, .05, dz / max(mn, 1e-4))), smoothstep(.45, 1., nr) * .6);
        }
        void main(){
          vec2 q = vUv * res / ss;
          vec4 d0 = texture2D(tD, vUv);
          float dist = d0.a * uFar;
          vec2 j = vec2(vn(q * .035 + uBoil * 13.1), vn(q * .035 + 50. + uBoil * 7.7)) - .5;
          float near = clamp(300. / max(dist, 1.), .5, 1.6);
          float w = ss * (.55 + .5 * near) * (.7 + .6 * vn(q * .045 + 7.));
          float e = contour(vUv + j * 2.2 * ss / res, w) * (.7 + .4 * vn(q * .3));
          vec4 col = texture2D(tC, vUv);
          float inv = col.a;
          vec2 p = (vUv - .5) * vec2(res.x / res.y, 1.);
          float fib = vn(q * vec2(.9, .9)) * .5 + vn(q * vec2(.05, .8)) * .25 + vn(q * vec2(.8, .05)) * .25;
          bool air0 = d0.a <= 0.;
          if (air0) {
            inv = sky; dist = 1e5;
            vec3 dayS = uPaper * vec3(.97, .96, .935) * (1. + (fbm(p * 2.2 + 3.) - .5) * .22);
            float ln = abs(fract(q.y / 8. + (vn(vec2(q.x * .006, q.y * .02)) - .5) * 1.4) - .5);
            float kk = smoothstep(.3, .9, vUv.y) * smoothstep(.42, .75, vn(vec2(q.x * .004 + uTime * .02, floor(q.y / 8.) * .7)));
            dayS = mix(dayS, vec3(.35, .24, .17), (1. - smoothstep(.06, .16, ln)) * kk * .34);
            vec2 sp = p - vec2(0., -.6); vec2 cell = floor(sp * 30.); float hs = h21(cell); vec2 f = fract(sp * 30.) - .5 - (vec2(h21(cell + 5.), h21(cell + 9.)) - .5) * .7;
            float star = step(.94, hs) * max(1. - smoothstep(.03, .09, length(f)), (1. - smoothstep(0., .035, min(abs(f.x), abs(f.y)))) * (1. - smoothstep(.05, .3, length(f))) * step(.98, hs));
            vec3 nightS = uDark + vec3(.05, .045, .08) * fbm(sp * 3.) + vec3(1., .95, .82) * star * (.8 + .5 * sin(uTime * 3. + hs * 90.));
            col.rgb = mix(dayS, nightS, inv);
          }
          vec3 lineC = mix(vec3(.10, .062, .05), vec3(.95, .9, .78), inv);
          float fg = smoothstep(fog.x, fog.y, dist) * (air0 ? 0. : 1.);
          vec3 outc = mix(col.rgb, mix(uPaper * vec3(.97, .96, .935), uDark, inv), fg * .9);
          outc = mix(outc, lineC, clamp(e, 0., 1.) * mix(.9, .72, inv) * (1. - fg * .85));
          outc *= .955 + .09 * fib;
          gl_FragColor = vec4(outc, 1.);
        }`,
    });
    this.fin = new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, tD: { value: null }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: 300 }, apert: { value: 1 }, uFar: U.uFar, frame: { value: 0 }, mood: { value: 0 }, dip: { value: 0 }, bars: { value: 0 }, chroma: { value: 0 }, px: { value: 1 } },
      vertexShader: VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: /* glsl */ `
        uniform sampler2D tC, tD; uniform vec2 res; uniform float focus, apert, uFar, frame, mood, dip, bars, chroma, px; varying vec2 vUv;
        ${NOISE}
        float coc(vec2 uv){ float a = texture2D(tD, uv).a; float d = a <= 0. ? uFar : a * uFar; return clamp((abs(d - focus) / max(d, 1.) - .16) * apert, 0., 1.); }
        void main(){
          vec3 c = texture2D(tC, vUv).rgb;
          float r0 = coc(vUv);
          if (r0 > .02) {
            vec3 s = c; float n = 1.; float rot = h21(vUv * res) * 6.283;
            for (int i = 0; i < 12; i++){
              float fi = float(i) + .5; float a = fi * 2.39996 + rot;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * sqrt(fi / 12.) * r0 * 9. * px / res;
              float k = coc(uv) >= r0 * .5 ? 1. : .1;
              s += texture2D(tC, uv).rgb * k; n += k;
            }
            c = s / n;
          }
          if (chroma > .01) { vec2 o = (vUv - .5) * chroma * .012; c.r = texture2D(tC, vUv + o).r; c.b = texture2D(tC, vUv - o).b; }
          vec2 p = vUv - .5;
          c *= 1. - smoothstep(.40, .95, length(p * vec2(1.02, 1.05))) * .5;
          c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.62, .58, .56), mood * .85);
          c *= 1. - .92 * dip;
          c += (h21(vUv * res + frame * 7.13) - .5) * .03;
          gl_FragColor = vec4(c * step(bars, vUv.y) * step(vUv.y, 1. - bars), 1.);
        }`,
    });
  }

  /** `ss`: samples per canvas pixel along each side; `tall`: canvas height over the game scene's own height. */
  setSize(w: number, h: number, ss: number, tall: number) {
    this.g?.dispose(); this.c?.dispose();
    const W = Math.max(2, Math.round(w * ss)), H = Math.max(2, Math.round(h * ss));
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter } as const;
    this.g = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.HalfFloatType, ...near, depthTexture: depth });
    // the same depth again, so smoke drawn after the lines still goes behind walls
    this.c = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthTexture: depth });
    const l = this.line.uniforms, f = this.fin.uniforms;
    l.tC!.value = this.g.textures[0]; l.tD!.value = f.tD!.value = this.g.textures[1]; f.tC!.value = this.c.texture;
    l.res!.value.set(W, H); l.ss!.value = Math.max(0.75, H / (480 * tall)); f.res!.value.set(w, h); f.px!.value = Math.max(0.75, h / (480 * tall));
  }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, tall: number) {
    const r = this.r;
    U.uPix.value = 2 / (cam.projectionMatrix.elements[5]! * 480 * tall);
    this.fin.uniforms.frame!.value = ++this.frame % 997;
    cam.layers.mask = SOLID;
    r.setRenderTarget(this.g); r.setClearColor(0x000000, 0); r.clear();
    r.render(scene, cam);
    this.quad.material = this.line; r.setRenderTarget(this.c); r.render(this.qs, this.qc);
    cam.layers.mask = SOFT;
    r.render(scene, cam);
    cam.layers.mask = SOLID;
    this.quad.material = this.fin; r.setRenderTarget(null); r.render(this.qs, this.qc);
  }
}
