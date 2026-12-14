import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ── Shared terrain: same formula on CPU (mesh) and GPU (data digits) ──
const DUNE_GLSL = /* glsl */ `
float duneH(vec2 p){
  float x = p.x, z = p.y;
  float h = .9*sin(x*.09 + z*.04) + .7*sin(x*.17 - z*.09 + 1.3) + .35*sin(x*.33 + z*.21 + .4) + .25*sin(z*.12 + 2.);
  float side = min(1., abs(x) / 14.);
  h = h * (.35 + .65 * side) + side * side * 3.2 - .6;
  h += max(0., -z - 25.) * .04;
  return h;
}`;
export function duneH(x, z) {
  let h = 0.9 * Math.sin(x * 0.09 + z * 0.04) + 0.7 * Math.sin(x * 0.17 - z * 0.09 + 1.3) + 0.35 * Math.sin(x * 0.33 + z * 0.21 + 0.4) + 0.25 * Math.sin(z * 0.12 + 2);
  const side = Math.min(1, Math.abs(x) / 14);
  h = h * (0.35 + 0.65 * side) + side * side * 3.2 - 0.6;
  h += Math.max(0, -z - 25) * 0.04;
  return h;
}

const NOISE3 = /* glsl */ `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const SKY_TOP = new THREE.Color('#7fa7f2'), SKY_HORIZON = new THREE.Color('#dbe8ff'), FOG = new THREE.Color('#b2cbfb');

export class World {
  constructor(renderer, content) {
    this.renderer = renderer;
    this.content = content;
    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(FOG, 22, 120);
    this.uniforms = { uTime: { value: 0 } };
    this.state = { pose: 0.35, dissolve: 0, ring: 0, digits: 0, word: 1, float: 1 };

    this.buildSky();
    this.buildLights();
    this.buildDunes();
    this.buildDigits();
    this.buildSculptures();
    this.buildRing();
    this.buildMotes();
    this.buildWordmark();
  }

  buildSky() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: SKY_TOP }, uHor: { value: SKY_HORIZON } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uTop, uHor; varying vec3 vP; void main(){ float t = smoothstep(-.05, .55, vP.y); gl_FragColor = vec4(mix(uHor, uTop, t), 1.); }',
    }));
    this.scene.add(sky);
    // Use the sky itself as the reflection environment: everything glossy picks up its blues.
    const envScene = new THREE.Scene();
    envScene.add(sky.clone());
    const sun = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    sun.position.set(0, 70, -120); envScene.add(sun);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(envScene, 0.03).texture;
    this.scene.environmentIntensity = 0.7;
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight('#e2ecff', '#2d48a8', 1.05));
    const back = new THREE.DirectionalLight('#ffffff', 1.6);
    back.position.set(0, 9, -14);
    const front = new THREE.DirectionalLight('#dfe9ff', 0.7);
    front.position.set(3, 5, 9);
    this.scene.add(back, front);
  }

  buildDunes() {
    const geo = new THREE.PlaneGeometry(240, 170, 320, 220);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -55);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, duneH(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#4469dc', roughness: 0.5, metalness: 0,
      sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color('#dbe6ff'),
      clearcoat: 0.12, clearcoatRoughness: 0.4,
    });
    this.dunes = new THREE.Mesh(geo, mat);
    this.scene.add(this.dunes);
  }

  // Binary data flowing over the dunes, toward the viewer.
  buildDigits() {
    const atlas = document.createElement('canvas');
    atlas.width = 128; atlas.height = 64;
    const c = atlas.getContext('2d');
    c.fillStyle = '#fff'; c.font = '500 52px Outfit, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('0', 32, 34); c.fillText('1', 96, 34);
    const tex = new THREE.CanvasTexture(atlas);

    const A = [], B = [], glyph = [], lane = [], seed = [];
    const LANES = 34, PER = 46;
    for (let l = 0; l < LANES; l++) {
      const a = (l / (LANES - 1) - 0.5) * 1.9;
      for (let k = 0; k < PER; k++) {
        A.push(Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2);
        B.push(Math.sin(a) * 26, 0, Math.cos(a) * 26);
        glyph.push(Math.random() < 0.5 ? 0 : 1); lane.push(1); seed.push(k / PER + Math.random() * 0.01);
      }
    }
    for (let z = -45; z < 8; z += 0.85) for (let x = -34; x <= 34; x += 0.85) {
      if (Math.abs(x) < 3.5 && z > -12) continue;
      if (Math.random() < 0.35) continue;
      A.push(x + (Math.random() - 0.5) * 0.2, 0, z); B.push(0, 0, 0);
      glyph.push(Math.random() < 0.5 ? 0 : 1); lane.push(0); seed.push(Math.random());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A, 3));
    geo.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
    geo.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyph, 1));
    geo.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    this.digitU = { uTime: this.uniforms.uTime, uAmount: { value: 0 }, uPixel: { value: 1 }, uAtlas: { value: tex } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.digitU, transparent: true, depthWrite: false,
      vertexShader: DUNE_GLSL + /* glsl */ `
        attribute vec3 aB; attribute float aGlyph, aLane, aSeed;
        uniform float uTime, uAmount, uPixel;
        varying float vA, vG;
        void main(){
          vec3 p = position; float fade;
          if (aLane > .5) { float u = fract(aSeed + uTime * .035); p = mix(position, aB, u); fade = smoothstep(0., .08, u) * smoothstep(1., .75, u); }
          else { fade = .35 + .35 * sin(uTime * 1.3 + aSeed * 60.); }
          p.y = duneH(p.xz) + .05;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPixel * 6. / -mv.z;
          vA = fade * uAmount * smoothstep(70., 6., -mv.z);
          vG = aGlyph;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; varying float vA, vG;
        void main(){
          vec2 uv = vec2(gl_PointCoord.x * .5 + vG * .5, 1. - gl_PointCoord.y);
          float a = texture2D(uAtlas, uv).a;
          gl_FragColor = vec4(vec3(.93, .96, 1.), a * vA);
        }`,
    }));
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  // Abstract glossy forms on the dunes: a server-like monolith cluster and a twisted knot.
  buildSculptures() {
    const glossy = new THREE.MeshPhysicalMaterial({ color: '#3f63d6', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.6, sheenColor: new THREE.Color('#cfe0ff') });
    const left = new THREE.Group();
    [[0, 2.1, 0.55], [0.75, 1.5, 0.45], [-0.6, 1.2, 0.42], [0.25, 0.9, 0.35]].forEach(([x, h, r], i) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 8, 24), glossy);
      m.position.set(x, h / 2 + r * 0.4, (i % 2) * 0.4);
      m.rotation.z = (i - 1.5) * 0.12;
      left.add(m);
    });
    left.position.set(8, duneH(8, -34), -34);
    left.rotation.y = 0.5;
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.9, 0.3, 180, 28, 2, 3), glossy);
    knot.position.set(-7, duneH(-7, -30) + 1.3, -30);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 24, 90, Math.PI), glossy);
    arch.position.set(-22, duneH(-22, -42) - 0.2, -42);
    arch.rotation.y = 0.5;
    this.knot = knot;
    this.scene.add(left, knot, arch);
  }

  buildRing() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 12, 240), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.8, 3.2), toneMapped: false, transparent: true, opacity: 0.95, fog: false }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 16, 240), new THREE.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 16, 240), new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: 0.08, depthWrite: false, fog: false }));
    g.add(core, halo, halo2);
    this.ring = g;
    this.scene.add(g);
  }

  buildMotes() {
    const N = 420, pos = new Float32Array(N * 3), rnd = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.pow(Math.random(), 0.6) * 2.6;
      pos.set([Math.cos(a) * r, Math.random() * 2.8, Math.sin(a) * r * 0.7], i * 3);
      rnd[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    this.moteU = { uTime: this.uniforms.uTime, uPixel: { value: 1 }, uAmount: { value: 1 } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.moteU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aR; uniform float uTime, uPixel; varying float vA;
        void main(){
          vec3 p = position;
          p.y += mod(uTime * (.04 + aR * .08) + aR * 3., 3.) - .2;
          p.x += sin(uTime * .5 + aR * 20.) * .08;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPixel * (1.2 + aR * 2.2) * 3. / -mv.z;
          vA = (.35 + .65 * sin(uTime * 2. + aR * 30.) * .5 + .5) * smoothstep(3., 2., p.y);
        }`,
      fragmentShader: 'uniform float uAmount; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., 1., 1., smoothstep(.5, .0, d) * vA * uAmount); }',
    }));
    pts.frustumCulled = false;
    this.motes = pts;
    this.scene.add(pts);
  }

  buildWordmark() {
    if (this.word) { this.scene.remove(this.word); this.word.material.map.dispose(); this.word.material.dispose(); }
    const text = this.content.me.wordmark;
    const c = document.createElement('canvas');
    c.width = 4096; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.font = '600 300px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    const letters = [...text.replace(/ /g, '')];
    const gap = c.width / (letters.length + 0.6);
    letters.forEach((ch, i) => ctx.fillText(ch, gap * (i + 0.8), 270));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.word = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 1.33), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
    this.word.position.set(0, 2.0, -4.5);
    this.scene.add(this.word);
  }

  // ── The figure ──
  async loadFigure(url, onProgress) {
    const gltf = await new GLTFLoader().loadAsync(url, (e) => e.total && onProgress?.(e.loaded / e.total));
    const fig = gltf.scene;
    const U = (this.figU = { uDissolve: { value: 0 }, uTime: this.uniforms.uTime });
    const make = (color) => {
      const m = new THREE.MeshPhysicalMaterial({
        color, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.18,
        sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color('#d9e8ff'),
        transparent: true,
      });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, U);
        s.vertexShader = 'varying vec3 vWPos;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = 'varying vec3 vWPos;\nuniform float uDissolve, uTime;\n' + NOISE3 + '\n' + s.fragmentShader
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            float dn = vnoise(vWPos * 7. + vec3(0., -uTime * .35, 0.)) * .65 + vnoise(vWPos * 19.) * .35;
            float thr = uDissolve * 1.2 - .1;
            if (dn < thr) discard;
            float edge = (1. - smoothstep(0., .07, dn - thr)) * step(.01, uDissolve);`)
          .replace('#include <dithering_fragment>', `
            float fres = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.3);
            gl_FragColor.rgb += vec3(.72, .86, 1.) * fres * .85 + vec3(.85, .95, 1.) * edge * 2.2;
            gl_FragColor.a = mix(.86, 1., fres);
            #include <dithering_fragment>`);
      };
      return m;
    };
    let body = null;
    fig.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.material = make(o.geometry.attributes.position.count > 10000 ? '#4c72e6' : '#6d8ff0');
        o.frustumCulled = false;
        if (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count) body = o;
      }
    });
    this.figure = fig;
    this.scene.add(fig);

    this.mixer = new THREE.AnimationMixer(fig);
    const idle = gltf.animations.find((a) => a.name === 'idle');
    this.idle = this.mixer.clipAction(idle);
    this.idle.play();
    const bone = (part) => { let b = null; fig.traverse((o) => { if (o.isBone && o.name.replace(/[^A-Za-z]/g, '').endsWith(part) && !b) b = o; }); return b; };
    this.bones = { head: bone('Head'), neck: bone('Neck'), lUpLeg: bone('LeftUpLeg'), rUpLeg: bone('RightUpLeg'), lLeg: bone('LeftLeg'), spine: bone('Spine2') };

    // Particles that live on the body's skin and drift off as it dissolves
    this.body = body;
    const count = Math.min(9000, body.geometry.attributes.position.count);
    const idx = new Uint32Array(count);
    for (let i = 0; i < count; i++) idx[i] = Math.floor(Math.random() * body.geometry.attributes.position.count);
    this.sampleIdx = idx;
    const pos = new Float32Array(count * 3), rnd = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));
    this.dustU = { uTime: this.uniforms.uTime, uAmount: { value: 0 }, uPixel: { value: 1 } };
    this.dust = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.dustU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aR; uniform float uTime, uAmount, uPixel; varying float vA;
        void main(){
          vec3 dir = normalize(aR.xyz - .5);
          float drift = uAmount * uAmount * (.04 + aR.w * .22);
          vec3 p = position + dir * drift + vec3(0., drift * .8 + sin(uTime * .7 + aR.w * 20.) * .02 * uAmount, 0.);
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPixel * (1. + aR.x * 1.6) * 4.5 / -mv.z;
          float tw = .55 + .45 * sin(uTime * 3. + aR.y * 40.);
          vA = clamp(uAmount * 1.8, .08, 1.) * tw;
        }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(.9, .96, 1., smoothstep(.5, .0, d) * vA); }',
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
    this.tmpV = new THREE.Vector3();
  }

  setPixel(px) {
    this.digitU.uPixel.value = px * 22;
    this.moteU.uPixel.value = px * 8;
    if (this.dustU) this.dustU.uPixel.value = px * 6;
  }

  update(t, dt, s) {
    this.uniforms.uTime.value = t;
    this.digitU.uAmount.value = s.digits;
    this.word.material.opacity = 0.8 * s.word;
    this.word.visible = s.word > 0.01;
    this.knot.rotation.y = t * 0.15; this.knot.rotation.x = Math.sin(t * 0.2) * 0.3;

    if (!this.figure) return;
    // pose: 0 = idle (arms down), 1 = rest pose (arms out, like the Vitruvian figure)
    this.idle.setEffectiveWeight(1 - s.pose);
    this.mixer.update(dt);
    const b = this.bones;
    const up = 1 - s.pose;
    if (b.head) b.head.rotation.x -= 0.32 * up;
    if (b.neck) b.neck.rotation.x -= 0.12 * up;
    if (b.spine) b.spine.rotation.x -= 0.06 * up;
    // in the open pose, step the legs apart a little
    if (b.lUpLeg) b.lUpLeg.rotation.z -= 0.16 * s.pose;
    if (b.rUpLeg) b.rUpLeg.rotation.z += 0.16 * s.pose;
    if (b.lLeg) b.lLeg.rotation.x += 0.25 * up;

    const fy = 0.32 + Math.sin(t * 0.8) * 0.05 * s.float;
    this.figure.position.set(0, fy, 0);
    this.figure.rotation.y = Math.sin(t * 0.25) * 0.12 * up;
    this.figU.uDissolve.value = s.dissolve;

    // the ring: a tilted halo at the waist, swinging up into a circle around the whole body
    const r = s.ring;
    this.ring.position.set(0, fy + THREE.MathUtils.lerp(0.95, 0.88, r), 0);
    this.ring.rotation.set(THREE.MathUtils.lerp(Math.PI / 2 - 0.2, 0, r), 0, THREE.MathUtils.lerp(0.08, 0, r));
    this.ring.scale.setScalar(THREE.MathUtils.lerp(0.95, 1.08, r) * (1 + Math.sin(t * 1.2) * 0.01));
    this.ring.children[0].rotation.z = t * 0.3;

    this.motes.position.y = fy - 0.3;

    // move skin particles with the animated body
    this.figure.updateMatrixWorld(true);
    const pos = this.dust.geometry.attributes.position;
    const v = this.tmpV;
    for (let i = 0; i < this.sampleIdx.length; i++) {
      this.body.getVertexPosition(this.sampleIdx[i], v);
      v.applyMatrix4(this.body.matrixWorld);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    this.dustU.uAmount.value = s.dissolve;
  }
}
