import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Lens + film: vignette, slight chromatic fringing at the edges, fine grain.
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uFade: { value: 0 }, uVig: { value: .75 }, uGrain: { value: .035 }, uAb: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uFade, uVig, uGrain, uAb; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5;
      float r2 = dot(c, c);
      vec2 off = c * (r2 * .012 + uAb);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      col *= mix(1., smoothstep(.85, .15, r2 * 1.6), uVig);
      col += (rnd(vUv * 1000.) - .5) * uGrain;
      gl_FragColor = vec4(col * uFade, 1.);
    }`,
};

export function createPost(renderer, scene, camera, opts = {}) {
  const [bs, br, bt] = opts.bloom || [0.7, 0.6, 0.62];
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), bs, br, bt);
  composer.addPass(bloom);
  const output = new OutputPass();
  composer.addPass(output);
  const film = new ShaderPass(FilmShader);
  if (opts.vignette != null) film.uniforms.uVig.value = opts.vignette;
  if (opts.grain != null) film.uniforms.uGrain.value = opts.grain;
  composer.addPass(film);
  return {
    composer, film, bloom,
    setSize(w, h) { composer.setSize(w, h); bloom.setSize(w, h); },
  };
}
