import * as THREE from 'three';

type Finish = 'stone' | 'wood' | 'roof' | 'metal';
const maps = new Map<Finish, THREE.Texture>();

function relief(kind: Finish) {
  const cached = maps.get(kind);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  let seed = 997;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = '#555'; c.fillRect(0,0,128,128);
  const w = kind === 'wood' ? 16 : 32, h = kind === 'wood' ? 128 : 16;
  for (let y=0; y<128; y+=h) {
    for (let x=-(y/h%2)*w/2; x<128; x+=w) {
      c.fillStyle = 'hsl(0,0%,' + (68+random()*24) + '%)';
      c.fillRect(x+1,y+1,w-1,h-1);
      c.fillStyle = '#fafafa';
      c.fillRect(x+1,y+1,kind === 'wood' ? 1 : w-1,kind === 'wood' ? h : 1);
      c.fillStyle = 'rgba(30,20,10,.13)';
      for (let i=0;i<12;i++) c.fillRect(x+random()*w,y+random()*h,2,kind === 'wood' ? random()*40 : 2);
      if (kind === 'roof') c.fillRect(x,y+h-4,w,4);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  maps.set(kind,map);
  return map;
}

// Local coordinates keep masonry fixed when a fort falls, even without UVs.
export function finish(mat: THREE.MeshToonMaterial, kind: Finish, span = 26) {
  const map = relief(kind);
  mat.customProgramCacheKey = () => kind + span;
  mat.onBeforeCompile = shader => {
    shader.uniforms.reliefMap = { value: map };
    shader.vertexShader = 'varying vec3 localPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocalPoint = position;');
    shader.fragmentShader = 'varying vec3 localPoint; uniform sampler2D reliefMap;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 course = vec2(localPoint.x+localPoint.z,localPoint.y+.15*localPoint.z)/${span.toFixed(3)};
        float wear = texture2D(reliefMap,course).r;
        diffuseColor.rgb *= .54 + .62*wear;
        ${kind === 'stone' ? 'diffuseColor.rgb *= mix(vec3(.69,.83,.61),vec3(1.),smoothstep(0.,.22,course.y));' : ''}
      `).replace('#include <opaque_fragment>', `
        ${kind === 'metal' ? 'outgoingLight = outgoingLight*vec3(.91,.97,1.) + vec3(.21,.26,.34)*pow(1.-abs(normal.z),3.);' : ''}
        #include <opaque_fragment>`);
  };
  return mat;
}
