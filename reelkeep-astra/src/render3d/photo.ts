// Astra edition: the "photogenic" layer on top of the diorama.
// Everything here is look only — it reads the world's palette and time, never the game.
//
//   skyMaterial()  → painted sky: gradient, horizon glow, drifting clouds, twinkling stars
//   Mist           → low ground fog banks that drift and thicken at night
//   Fireflies      → wandering glow motes over the grass (night), gilt dust (day)
//   GradeEffect    → filmic grade: lift/gamma/gain, split toning, soft S-curve
//   tiltShift()    → the miniature-diorama blur at the top and bottom of the view

import * as THREE from 'three';
import { Effect, KernelSize, TiltShiftEffect } from 'postprocessing';

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

/** The painted sky card. Uniforms `top` and `bottom` keep the world's old names. */
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color('#4b3a78') },
      bottom: { value: new THREE.Color('#e9a27a') },
      glow: { value: new THREE.Color('#ffd8a0') },
      glowAt: { value: new THREE.Vector2(0.4, 0.55) },
      night: { value: 0 },
      time: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 top; uniform vec3 bottom; uniform vec3 glow; uniform vec2 glowAt;
      uniform float night; uniform float time;
      varying vec2 vUv;
      ${NOISE}
      void main(){
        float t = smoothstep(0.25, 0.95, vUv.y);
        vec3 col = mix(bottom, top, t);
        // a warm band just above the horizon, strongest at dusk
        float band = exp(-pow((vUv.y - 0.34) * 7.0, 2.0));
        col += glow * band * (0.32 - 0.2 * night);
        // halo around the sun / moon (the card is 3200×900, so x is squashed)
        vec2 d = (vUv - glowAt) * vec2(3.55, 1.0);
        float r = length(d);
        col += glow * (exp(-r * 9.0) * 0.55 + exp(-r * 2.6) * 0.22) * (1.0 - 0.35 * night);
        // two layers of drifting cloud, lit from the glow side underneath
        vec2 cp = vec2(vUv.x * 9.0, vUv.y * 2.6);
        float c1 = fbm(cp + vec2(time * 0.012, 0.0));
        float c2 = fbm(cp * 1.9 + vec2(time * 0.02, 3.0));
        float cloud = smoothstep(0.5, 0.78, c1 * 0.65 + c2 * 0.45) * smoothstep(0.28, 0.5, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        vec3 cloudCol = mix(mix(bottom, top, 0.55) * 0.72, glow, 0.25 + 0.35 * exp(-r * 1.6));
        cloudCol = mix(cloudCol, top * 0.6 + vec3(0.03, 0.03, 0.06), night * 0.55);
        float rim = smoothstep(0.62, 0.5, c1) * cloud;
        col = mix(col, cloudCol, cloud * 0.85);
        col += glow * rim * 0.18 * exp(-r * 1.2);
        // stars: hashed cells, twinkling, hidden behind clouds
        vec2 sc = vUv * vec2(420.0, 120.0);
        vec2 cell = floor(sc);
        float s = h21(cell);
        vec2 sp = fract(sc) - 0.5 - (vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5) * 0.6;
        float star = step(0.965, s) * smoothstep(0.12, 0.0, length(sp)) * (0.6 + 0.4 * sin(time * (1.5 + s * 4.0) + s * 40.0));
        col += vec3(1.0, 0.96, 0.86) * star * night * smoothstep(0.38, 0.7, vUv.y) * (1.0 - cloud);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  });
}

const MIST_FRAG = /* glsl */ `
  uniform vec3 color; uniform float time; uniform float amount; uniform float seed;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    vec2 p = vec2(vUv.x * 5.0 + time * 0.035 + seed, vUv.y * 1.4);
    float n = fbm(p) * 0.7 + fbm(p * 2.3 - vec2(time * 0.05, 0.0)) * 0.4;
    float edge = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y)) * smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
    float a = smoothstep(0.35, 0.85, n) * edge * amount;
    gl_FragColor = vec4(color, a);
    #include <colorspace_fragment>
  }`;

/** Low fog banks lying across the field, in front of and behind the castle. */
export class Mist {
  private mats: THREE.ShaderMaterial[] = [];
  readonly group = new THREE.Group();
  constructor(cx: number, ground: number) {
    // depth, height above ground, width, height, strength
    const banks: [number, number, number, number, number][] = [
      [-180, 10, 1500, 70, 0.55],
      [-70, 4, 1100, 46, 0.42],
      [26, 0, 900, 30, 0.26],
    ];
    banks.forEach(([z, y, w, h, k], i) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color('#9a8ab0') }, time: { value: 0 }, amount: { value: k }, seed: { value: i * 7.3 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: MIST_FRAG,
        transparent: true,
        depthWrite: false,
      });
      m.userData.base = k;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      mesh.position.set(cx, ground + y + h * 0.3, z);
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.mats.push(m);
    });
  }
  update(dt: number, fog: THREE.Color, night: number) {
    for (const m of this.mats) {
      m.uniforms.time!.value += dt;
      (m.uniforms.color!.value as THREE.Color).copy(fog).lerp(new THREE.Color('#ffffff'), 0.18 + 0.1 * (1 - night));
      m.uniforms.amount!.value = m.userData.base * (0.55 + 0.6 * night);
    }
  }
}

/** Glow motes that wander over the field: fireflies at night, floating gilt dust by day. */
export class Fireflies {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(cx: number, ground: number, n = 70) {
    const pos: number[] = [], seed: number[] = [];
    let r = 7;
    const rand = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < n; i++) {
      pos.push(cx + (rand() - 0.5) * 620, ground + 4 + rand() * 46, -150 + rand() * 175);
      seed.push(rand() * 100);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, night: { value: 0 }, scale: { value: 1 }, day: { value: new THREE.Color('#ffd98a') }, nite: { value: new THREE.Color('#c8ff8a') } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float time; uniform float scale; varying float vA;
        void main(){
          vec3 p = position;
          p.x += sin(time * 0.31 + seed) * 14.0 + sin(time * 0.9 + seed * 2.0) * 4.0;
          p.y += sin(time * 0.53 + seed * 1.7) * 7.0;
          p.z += cos(time * 0.27 + seed) * 8.0;
          vA = pow(0.5 + 0.5 * sin(time * (1.2 + fract(seed) * 1.5) + seed * 6.0), 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = scale * (2.0 + 3.0 * vA) * (300.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        uniform float night; uniform vec3 day; uniform vec3 nite; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 c = mix(day, nite, night) * (1.0 + 2.2 * night * vA);
          gl_FragColor = vec4(c, a * (0.25 + 0.75 * vA) * (0.35 + 0.65 * night));
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }
  update(dt: number, night: number, scale: number) {
    this.mat.uniforms.time!.value += dt;
    this.mat.uniforms.night!.value = night;
    this.mat.uniforms.scale!.value = scale;
  }
}

const GRADE_FRAG = /* glsl */ `
  uniform float night; uniform float amount;
  vec3 lgg(vec3 c, vec3 lift, vec3 gamma, vec3 gain){ c = c * gain + lift * (1.0 - c); return pow(max(c, 0.0), 1.0 / gamma); }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
    vec3 c = inputColor.rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // dusk: warm highlights, plum shadows · night: teal-blue shadows, moon-silver highlights
    vec3 liftD = vec3(0.025, 0.012, 0.03),  gainD = vec3(1.1, 1.03, 0.94),  gamD = vec3(1.06, 1.03, 1.0);
    vec3 liftN = vec3(0.0, 0.018, 0.04),    gainN = vec3(1.06, 1.1, 1.2),   gamN = vec3(1.08, 1.1, 1.14);
    vec3 g = lgg(c, mix(liftD, liftN, night), mix(gamD, gamN, night), mix(gainD, gainN, night));
    // split tone by luminance
    vec3 shadowT = mix(vec3(0.42, 0.3, 0.55), vec3(0.2, 0.36, 0.5), night);
    vec3 hiT = mix(vec3(1.0, 0.82, 0.6), vec3(0.85, 0.92, 1.0), night);
    g = mix(g, g * shadowT * 2.0, (1.0 - smoothstep(0.0, 0.45, l)) * 0.16);
    g = mix(g, g * hiT * 1.25, smoothstep(0.55, 1.0, l) * 0.22);
    // soft S-curve for contrast without crushing the inks
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.22);
    outputColor = vec4(mix(c, g, amount), inputColor.a);
  }`;

export class GradeEffect extends Effect {
  constructor() {
    super('AstraGrade', GRADE_FRAG, { uniforms: new Map<string, THREE.Uniform>([['night', new THREE.Uniform(0)], ['amount', new THREE.Uniform(1)]]) });
  }
  set night(v: number) { this.uniforms.get('night')!.value = v; }
}

/** Miniature look: a sharp band through the castle, soft blur above (sky) and below (foreground). */
export function tiltShift(): TiltShiftEffect {
  return new TiltShiftEffect({ offset: -0.06, focusArea: 0.5, feather: 0.32, kernelSize: KernelSize.SMALL, resolutionScale: 0.5 });
}
