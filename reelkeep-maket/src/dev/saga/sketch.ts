// The pen-and-ink look for the saga trailer. Two render targets per frame:
//   colour (paper + watercolour wash + hatching, alpha = how "night" the pixel is)
//   data   (normal.xy, object id, linear depth) → ink contours are found from these in post.
// Day is brown ink on parchment; night and the underworld flip to chalk on black paper.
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
  /** 1 = the circle keeps its daylight and everything outside is night */
  uInvF: { value: 0 },
  uFar: { value: 900 },
};

export const NOISE = /* glsl */ `
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.7; a*=.5; } return s; }
`;

const SKETCH = /* glsl */ `
uniform float uFlat, uTime, uBoil, uPix, uInvR, uInvF, uFar, uPat, uPolar, uGlow, uHatch, uSat;
uniform vec3 uInvC, uGlowC;
varying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying float vDist; varying float vScale; flat varying float vId;
layout(location = 1) out highp vec4 gData;
${NOISE}
float strokes(vec2 uv, float ang, float f, float th){
  float c = cos(ang), s = sin(ang);
  vec2 p = vec2(c*uv.x + s*uv.y, -s*uv.x + c*uv.y) * f;
  p.y += (vn(p * vec2(.10, .35) + ang * 7.) - .5) * 1.1;
  float row = floor(p.y);
  float len = vn(vec2(p.x * .16 + row * 5.3, row * 1.7 + ang));     // strokes lift off the page
  float w = th * smoothstep(.12, .42, len) * (.75 + .5 * vn(vec2(p.x * .7, row)));
  float d = abs(fract(p.y) - .5);
  float aa = max(fwidth(p.y), .001);
  return (1. - smoothstep(w * .5 - aa * .6, w * .5 + aa * .9, d)) * smoothstep(0., .05, w) * (1. - smoothstep(.45, .9, aa));
}
float hatch(vec2 uv, float t, float lod){
  // t: darkness 0..1. three crossing layers
  float l0 = floor(lod), fr = smoothstep(.25, .75, fract(lod));
  float a = 0.;
  for (int i = 0; i < 2; i++){
    float f = exp2(-(l0 + float(i)));
    float k = i == 0 ? 1. - fr : fr;
    float s = strokes(uv, .82, f, .5 * smoothstep(.26, .7, t));
    s = max(s, strokes(uv, -.62, f * 1.08, .46 * smoothstep(.5, .85, t)));
    s = max(s, strokes(uv, .12, f * 1.3, .5 * smoothstep(.72, 1., t)));
    a += s * k;
  }
  return a;
}
float pattern(vec2 uv, float px){
  float g = 0.;
  if (uPat > .5 && uPat < 1.5) {            // loose masonry: only some stones are drawn
    vec2 b = uv * vec2(.95, 1.9); float r = floor(b.y); b.x += mod(r, 2.) * .5 + h11(r) * .3;
    vec2 id = floor(b), f = fract(b); f += (vn(uv * 5.) - .5) * .12;
    vec2 e = min(f, 1. - f) / vec2(.95, 1.9);
    float w = max(.035, px * .8);
    g = (1. - smoothstep(w * .5, w * 1.2, min(e.x, e.y))) * step(.52, h21(id + 3.7)) * .8;
  } else if (uPat > 1.5 && uPat < 2.5) {                  // planks
    float x = uv.x * 2.1; float f = fract(x) + (vn(uv * vec2(3., 1.)) - .5) * .12;
    float w = max(.05, px * 1.7);
    g = (1. - smoothstep(w * .5, w * 1.2, min(f, 1. - f))) * .75;
    g = max(g, (1. - smoothstep(0., .5, abs(vn(vec2(x * 3., uv.y * .8)) - .5) / .06)) * .22);
  } else if (uPat > 2.5) {                  // shingles
    vec2 b = uv * vec2(1.9, 1.7); float r = floor(b.y); b.x += mod(r, 2.) * .5; vec2 f = fract(b);
    float arc = abs(length(vec2(f.x - .5, (f.y - .55) * .9)) - .5);
    float w = max(.06, px * 1.6);
    g = (1. - smoothstep(w * .5, w * 1.2, arc)) * step(f.y, .55) * .8;
  }
  return g * (1. - smoothstep(.05, .16, px));
}
`;

export interface MatOpt { pat?: 0 | 1 | 2 | 3; polar?: number; glow?: number; glowC?: string; map?: THREE.Texture; hatch?: number; side?: THREE.Side; cut?: boolean; sat?: number; flat?: number; extra?: { uniforms: Record<string, THREE.IUniform>; head: string; body: string } }
const cache = new Map<string, THREE.MeshLambertMaterial>();

/** `col` is the watercolour wash laid over the paper; white leaves the paper bare. */
export function ink(col: string, o: MatOpt = {}): THREE.MeshLambertMaterial {
  const key = o.map || o.extra ? '' : JSON.stringify([col, o]);
  if (key && cache.has(key)) return cache.get(key)!;
  const m = new THREE.MeshLambertMaterial({ color: col, map: o.map ?? null, side: o.side ?? THREE.FrontSide, alphaTest: o.cut ? 0.5 : 0 });
  const un: Record<string, THREE.IUniform> = {
    ...U, uPat: { value: o.pat ?? 0 }, uPolar: { value: o.polar ?? 0 }, uGlow: { value: o.glow ?? 0 }, uGlowC: { value: new THREE.Color(o.glowC ?? '#ffb040') },
    uHatch: { value: o.hatch ?? 1 }, uSat: { value: o.sat ?? 1 }, uFlat: { value: o.flat ?? 0 }, ...(o.extra?.uniforms ?? {}),
  };
  m.userData.u = un;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying float vDist; varying float vScale; flat varying float vId;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vOP = position; vON = normal; vec4 wp_ = modelMatrix * vec4(transformed, 1.); mat4 mm_ = modelMatrix;
        #ifdef USE_INSTANCING
          mm_ = modelMatrix * instanceMatrix; wp_ = mm_ * vec4(transformed, 1.);
        #endif
        vWP = wp_.xyz; vDist = -mvPosition.z; vScale = length(mm_[0].xyz);
        vId = fract(sin(dot(mm_[3].xyz + mm_[0].xyz, vec3(12.9898, 78.233, 37.719))) * 4375.5453) * .9 + .05;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKETCH}\n${o.extra?.head ?? ''}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 wash = diffuseColor.rgb; diffuseColor.rgb = vec3(1.);')
      .replace('#include <opaque_fragment>', `
        float L = dot(outgoingLight, vec3(.3333));
        vec3 an = abs(vON); vec2 huv = an.y > .62 ? vOP.xz : (an.x > an.z ? vOP.zy : vOP.xy);
        if (uPolar > 0. && an.y < .85) huv = vec2(atan(vOP.z, vOP.x) * uPolar, vOP.y);
        float upp = vDist * uPix / max(vScale, 1e-4);           // object units under one pixel
        float lod = log2(max(upp * 7.5, 1e-5));
        float inkA = 0.; vec3 extraC = vec3(0.); float extraK = 0.;
        ${o.extra?.body ?? ''}
        // the night stain eats the paper from uInvC outwards, with a feathered, blotchy edge
        float nd = distance(vWP, uInvC) + (fbm(vWP.xz * .09) - .5) * 26. + (fbm(vWP.xz * .5 + 9.) - .5) * 5.;
        nd = mix(nd, max(abs(vWP.x) + (fbm(vWP.yz * .06) - .5) * 5., distance(vWP.yz, uInvC.yz) - 78.), uInvF);
        float inv = smoothstep(-1.2, 1.2, uInvR - nd); inv = mix(inv, 1. - inv, uInvF);
        float pat = pattern(huv, upp);
        // --- day: brown ink on parchment
        float t = clamp(1. - L, 0., 1.);
        vec3 paper = vec3(.925, .855, .70);
        float mott = fbm(huv * 1.3 + 4.) - .5;
        float gl = dot(wash, vec3(.3, .59, .11));
        vec3 w = mix(vec3(gl), wash, uSat);
        vec3 day = paper * mix(vec3(1.), w * 1.06, .78 + mott * .3) * (1. - .30 * smoothstep(.15, .95, t)) * (1. + mott * .12);
        float hd = hatch(huv, t * uHatch, lod);
        vec3 inkC = vec3(.115, .075, .06);
        day = mix(day, inkC, clamp(max(max(hd * .82, pat * .8), inkA), 0., 1.));
        day = mix(day, extraC, extraK);
        // --- night: chalk on black paper; light is what gets drawn
        vec3 dark = vec3(.050, .045, .075) * (1. + mott * .5);
        vec3 night = dark + w * w * (.045 + .30 * L * L);
        float hn = hatch(huv, clamp(L * 1.05, 0., 1.) * uHatch, lod);
        vec3 chalk = mix(vec3(.93, .88, .76), w * 1.25 + .1, .45);
        night = mix(night, chalk, clamp(max(max(hn * .62 * smoothstep(.05, .5, L), pat * (.12 + .5 * L)), inkA * .8), 0., 1.));
        night = mix(night, w * (.30 + .62 * L) + dark * .5, uFlat);
        night = mix(night, extraC * 1.1, extraK);
        vec3 col = mix(day, night, inv);
        col *= 1. - .85 * smoothstep(3., 0., abs(uInvR - nd)) * step(.5, uInvR) * (1. - uInvF);  // wet edge of the stain
        col = mix(col, uGlowC, uGlow);
        gl_FragColor = vec4(col, inv);
        vec3 vn_ = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.);
        gData = vec4(vn_.xy, vId, clamp(vDist / uFar, 0., .999));`)
      .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', '').replace('#include <premultiplied_alpha_fragment>', '').replace('#include <dithering_fragment>', '');
  };
  m.customProgramCacheKey = () => 'ink' + (o.extra ? o.extra.body.length + o.extra.head.length : 0);
  if (key) cache.set(key, m);
  return m;
}

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export class SketchRenderer {
  readonly r: THREE.WebGLRenderer;
  private g: THREE.WebGLRenderTarget;
  private c: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly line: THREE.ShaderMaterial;
  readonly fin: THREE.ShaderMaterial;
  /** camera motion blur: how far the shutter smears each point of the page between two frames */
  private mb: THREE.ShaderMaterial;
  private m: THREE.WebGLRenderTarget;
  /** view-projection of the frame before; null after a cut */
  prev: THREE.Matrix4 | null = null;
  constructor(canvas: HTMLCanvasElement, readonly w: number, readonly h: number, readonly ss: number, overlay: THREE.Texture) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    this.r.setSize(w, h, false);
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;   // colours are authored as they appear
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    const W = Math.round(w * ss), H = Math.round(h * ss);
    this.g = new THREE.WebGLRenderTarget(W, H, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.c = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
    this.m = this.c.clone();
    this.mb = new THREE.ShaderMaterial({
      uniforms: { tC: { value: this.c.texture }, M: { value: new THREE.Matrix4() }, k: { value: new THREE.Vector2() }, uFar: U.uFar, on: { value: 0 } }, vertexShader: VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      fragmentShader: /* glsl */ `
        uniform sampler2D tC; uniform mat4 M; uniform vec2 k; uniform float uFar, on; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(tC, vUv); gl_FragColor = c; if (on < .5) return;
          float d = c.a >= .9995 ? 4000. : max(c.a * uFar, 1.);
          vec4 q = M * vec4((vUv * 2. - 1.) * k * d, -d, 1.); if (q.w <= .01) return;
          vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * .55; float l = length(v); if (l < .0006) return; v *= min(1., .09 / l);
          vec3 s = vec3(0.); float j = h(gl_FragCoord.xy) - .5;
          for (int i = 0; i < 16; i++) s += texture2D(tC, vUv + v * ((float(i) + .5 + j) / 16. - .5)).rgb;
          gl_FragColor = vec4(s / 16., c.a);
        }` });
    this.quad.frustumCulled = false; this.qs.add(this.quad);
    this.line = new THREE.ShaderMaterial({
      uniforms: { ...U, tC: { value: this.g.textures[0] }, tD: { value: this.g.textures[1] }, res: { value: new THREE.Vector2(W, H) }, ss: { value: ss }, sky: { value: 0 }, skyRot: { value: 0 }, fog: { value: new THREE.Vector2(60, 260) }, wob: { value: 1 } },
      vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `
        uniform sampler2D tC, tD; uniform vec2 res, fog; uniform float ss, uBoil, uTime, uFar, sky, skyRot, wob; varying vec2 vUv;
        ${NOISE}
        float contour(vec2 uv, float w){
          vec2 px = w / res;
          vec4 c = texture2D(tD, uv);
          vec4 a[4]; a[0] = texture2D(tD, uv + vec2(px.x, 0.)); a[1] = texture2D(tD, uv - vec2(px.x, 0.)); a[2] = texture2D(tD, uv + vec2(0., px.y)); a[3] = texture2D(tD, uv - vec2(0., px.y));
          float id = 0., nr = 0., mn = c.a, mx = c.a;
          for (int i = 0; i < 4; i++){ id = max(id, step(.0008, abs(a[i].b - c.b))); nr = max(nr, distance(a[i].rg, c.rg)); mn = min(mn, a[i].a); mx = max(mx, a[i].a); }
          float dz = abs(a[0].a + a[1].a - 2. * c.a) + abs(a[2].a + a[3].a - 2. * c.a);
          float dep = smoothstep(.012, .05, dz / max(mn, 1e-4));
          return max(max(id * .95, dep), smoothstep(.42, .95, nr) * .75);
        }
        void main(){
          vec2 q = vUv * res / ss;
          vec4 d0 = texture2D(tD, vUv);
          float dist = d0.a * uFar;
          // hand tremor: the contour is looked up slightly beside where it really is
          vec2 j = vec2(vn(q * .035 + uBoil * 13.1), vn(q * .035 + 50. + uBoil * 7.7)) - .5;
          vec2 j2 = vec2(vn(q * .02 + 90. + uBoil * 3.1), vn(q * .02 + 150. + uBoil * 5.3)) - .5;
          float near = clamp(38. / max(dist, 1.), .55, 1.9);
          float w = ss * (.85 + .55 * near) * (.7 + .7 * vn(q * .045 + 7.));
          float e = contour(vUv + j * 3.2 * wob * ss / res, w);
          float e2 = contour(vUv + (j2 * 9. * wob + vec2(1.2, -.8)) * ss / res, ss * .7) * smoothstep(.35, .7, vn(q * .012 + 3.));
          e = max(e * (.72 + .4 * vn(q * .3)), e2 * .42);
          vec4 col = texture2D(tC, vUv);
          float inv = col.a;
          vec2 p = (vUv - .5) * vec2(res.x / res.y, 1.);
          float fib = vn(q * vec2(.9, .9)) * .5 + vn(q * vec2(.05, .8)) * .25 + vn(q * vec2(.8, .05)) * .25;
          if (d0.a <= 0. || d0.a > .9995) {
            inv = sky; dist = 1e5;
            float st = fbm(p * 2.2 + 3.) - .5;
            vec3 dayS = vec3(.90, .82, .655) * (1. + st * .22);
            // engraver's sky: long horizontal strokes gathering towards the top
            float ln = abs(fract(q.y / 9. + (vn(vec2(q.x * .006, q.y * .02)) - .5) * 1.4) - .5);
            float kk = smoothstep(.05, .62, vUv.y) * smoothstep(.42, .75, vn(vec2(q.x * .004 + uTime * .02, floor(q.y / 9.) * .7)));
            dayS = mix(dayS, vec3(.35, .24, .17), (1. - smoothstep(.06, .16, ln)) * kk * .34);
            float cr = cos(skyRot), sr = sin(skyRot); vec2 sp = mat2(cr, -sr, sr, cr) * (p - vec2(0., -.6));
            vec2 cell = floor(sp * 34.); float hs = h21(cell); vec2 f = fract(sp * 34.) - .5 - (vec2(h21(cell + 5.), h21(cell + 9.)) - .5) * .7;
            float tw = .6 + .4 * sin(uTime * 3. + hs * 90.);
            float star = step(.955, hs) * max(1. - smoothstep(.02, .07, length(f)), (1. - smoothstep(.0, .025, min(abs(f.x), abs(f.y)))) * (1. - smoothstep(.05, .28, length(f))) * step(.985, hs));
            vec3 nightS = vec3(.045, .042, .07) + vec3(.05, .045, .08) * fbm(sp * 3.) + vec3(1., .95, .82) * star * tw * 1.5;
            float ring = abs(fract(length(sp) * 9.) - .5); nightS += vec3(.5, .46, .4) * (1. - smoothstep(.0, .012, ring)) * .26 * step(.45, vn(vec2(atan(sp.y, sp.x) * 9., floor(length(sp) * 9.))));
            col.rgb = mix(dayS, nightS, inv);
          }
          vec3 lineC = mix(vec3(.10, .062, .05), vec3(.95, .9, .78), inv);
          float fg = smoothstep(fog.x, fog.y, dist) * step(dist, 9e4);
          vec3 air = mix(vec3(.90, .82, .655), vec3(.05, .046, .075), inv);
          float keep = 1. - fg;
          vec3 outc = mix(col.rgb, air, fg * .93);
          outc = mix(outc, lineC, clamp(e, 0., 1.) * mix(.93, .85, inv) * (dist > 9e4 ? 1. : max(keep, .0)));
          outc *= .955 + .09 * fib;
          gl_FragColor = vec4(outc, d0.a > .9995 || d0.a <= 0. ? 1. : d0.a);
        }`,
    });
    this.fin = new THREE.ShaderMaterial({
      uniforms: { tC: { value: this.m.texture }, tO: { value: overlay }, res: { value: new THREE.Vector2(w, h) }, focus: { value: 40 }, apert: { value: 1 }, uFar: U.uFar, fade: { value: 0 }, over: { value: 1 }, frame: { value: 0 }, asp: { value: w / h }, bars: { value: 0 }, blurY: { value: 0 } },
      vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `
        uniform sampler2D tC, tO; uniform vec2 res; uniform float focus, apert, uFar, fade, over, frame, asp, bars, blurY; varying vec2 vUv;
        ${NOISE}
        float coc(float a){ float d = a * uFar; return clamp(abs(d - focus) / max(d, 1.) * apert, 0., 1.); }
        void main(){
          vec4 c0 = texture2D(tC, vUv);
          float r0 = coc(c0.a);
          vec3 s = vec3(0.); float n = 0.;
          float rot = h21(vUv * res) * 6.283;
          for (int i = 0; i < 20; i++){
            float fi = float(i) + .5; float rr = sqrt(fi / 20.); float a = fi * 2.39996 + rot;
            vec2 o = vec2(cos(a), sin(a)) * rr;
            vec4 c = texture2D(tC, vUv + o * max(r0, .10) * 13. / res + vec2(0., o.y * blurY));
            float k = coc(c.a) >= r0 * .55 - .02 || c.a >= c0.a ? 1. : .08;
            s += c.rgb * k; n += k;
          }
          vec3 c = mix(c0.rgb, s / n, max(smoothstep(.06, .16, r0), step(.0001, blurY)));
          vec2 p = vUv - .5;
          float v = smoothstep(.36, .92, length(p * vec2(1.02, 1.12)));
          c *= 1. - v * .62;
          c = mix(c, c * vec3(1.05, 1., .93), .6);
          c = mix(c, vec3(.028, .022, .024), fade);
          vec4 o = texture2D(tO, vUv);
          c = mix(c, o.rgb / max(o.a, 1e-4), o.a * over);
          c += (h21(vUv * res + frame * 7.13) - .5) * .035;
          float b = step(bars, vUv.y) * step(vUv.y, 1. - bars);
          gl_FragColor = vec4(c * b, 1.);
        }`,
    });
  }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    U.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.h;
    this.r.setRenderTarget(this.g); this.r.setClearColor(0x000000, 0); this.r.clear();
    this.r.render(scene, cam);
    this.quad.material = this.line; this.r.setRenderTarget(this.c); this.r.render(this.qs, this.qc);
    const u = this.mb.uniforms, th = Math.tan((cam.fov * Math.PI) / 360); u.on!.value = this.prev ? 1 : 0; if (this.prev) u.M!.value.multiplyMatrices(this.prev, cam.matrixWorld); u.k!.value.set(th * cam.aspect, th);
    this.quad.material = this.mb; this.r.setRenderTarget(this.m); this.r.render(this.qs, this.qc);
    this.quad.material = this.fin; this.r.setRenderTarget(null); this.r.render(this.qs, this.qc);
  }
}
