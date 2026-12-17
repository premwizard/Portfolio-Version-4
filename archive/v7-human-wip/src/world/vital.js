import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ── Shared terrain: the same formula on the CPU (mesh) and the GPU (digits) ──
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
}
`;

const SKY_TOP = new THREE.Color('#7fa7f2'), SKY_HORIZON = new THREE.Color('#dbe8ff'), FOG = new THREE.Color('#b2cbfb');
const dot = (s) => `uniform float uPixel; ${s}`;

function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const FIG_SCALE = 0.91;          // the avatar is 1.75 m; this keeps the framing the scene was composed for
const PARTICLE_DENSITY = 52000;  // particles per square metre of skin and cloth

// The avatar's own textures, plus the scene's dissolve, scan-line reveal and a soft glass rim
function humanMaterial(src, U, skin) {
  const m = new THREE.MeshPhysicalMaterial({
    map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap,
    color: src.color, roughness: skin ? 0.55 : src.roughness, metalness: src.metalness,
    alphaTest: src.alphaTest, transparent: src.transparent, side: src.side,
    sheen: skin ? 0.25 : 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(skin ? '#ffd8c4' : '#dfe9ff'),
    clearcoat: skin ? 0.06 : 0, clearcoatRoughness: 0.5,
  });
  if (src.normalScale) m.normalScale.copy(src.normalScale);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWPos;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWPos;\nuniform float uDissolve, uReveal, uTime;\n' + NOISE3 + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vWPos.y > uReveal) discard;
        float dn = vnoise(vWPos * 7. + vec3(0., -uTime * .35, 0.)) * .65 + vnoise(vWPos * 19.) * .35;
        float thr = uDissolve * 1.2 - .1;
        if (dn < thr) discard;
        float edge = (1. - smoothstep(0., .07, dn - thr)) * step(.01, uDissolve);
        edge = max(edge, (1. - smoothstep(0., .09, uReveal - vWPos.y)) * step(uReveal, 2.6) * 1.6);`)
      .replace('#include <dithering_fragment>', `
        float fres = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        float lines = smoothstep(.9, 1., sin(vWPos.y * 160. - uTime * 3.)) * .03;
        gl_FragColor.rgb += vec3(.72, .86, 1.) * (fres * ${skin ? '.22' : '.32'} + lines) + vec3(.85, .95, 1.) * edge * 2.2;
        ${skin ? 'gl_FragColor.rgb += vec3(.55, .16, .1) * fres * .12;  // light through the skin at the edges' : ''}
        #include <dithering_fragment>`);
  };
  return m;
}

// Moves the avatar by code: breathing, a slow shift of weight, a wandering gaze and glancing eyes,
// and the arms opening out wide. Every turn is given in the figure's own space, so it works for any rig.
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
class Rig {
  constructor(root) {
    this.root = root;
    this.b = {};
    root.traverse((o) => { if (o.isBone) this.b[o.name.replace(/^mixamorig:?/, '')] = o; });
    this.rest = new Map();
    Object.values(this.b).forEach((o) => this.rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() }));
    this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0 };
  }

  // rotate a bone by an angle about an axis in figure space
  turn(bone, axis, angle) {
    if (!bone || !angle) return;
    const P = bone.parent.getWorldQuaternion(_q1), F = this.root.getWorldQuaternion(_q2);
    const local = _v1.copy(axis).applyQuaternion(F).applyQuaternion(P.invert());
    bone.quaternion.premultiply(_q3.setFromAxisAngle(local, angle));
  }

  // swing a bone so that it points along dir (figure space)
  aim(bone, child, dir) {
    if (!bone || !child) return;
    const from = child.getWorldPosition(_v2).sub(bone.getWorldPosition(_v1)).normalize();
    const to = _v3.copy(dir).normalize().applyQuaternion(this.root.getWorldQuaternion(_q1));
    const R = _q2.setFromUnitVectors(from, to);
    const P = bone.parent.getWorldQuaternion(_q3);
    bone.quaternion.premultiply(P).premultiply(R).premultiply(P.invert());
  }

  pose(t, dt, open) {
    const b = this.b, up = 1 - open, sin = Math.sin;
    this.rest.forEach((r, o) => { o.quaternion.copy(r.q); o.position.copy(r.p); });
    const lerp3 = (a, c, k) => _v4.set(a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k);

    // breathing, and the weight drifting from one foot to the other
    const br = sin(t * 1.35), sway = sin(t * 0.42);
    b.Hips.position.x += sway * 0.012 * up;
    b.Hips.position.y -= Math.abs(sway) * 0.004 * up;
    this.turn(b.Hips, Z, sway * 0.03 * up);
    this.turn(b.Spine, Z, -sway * 0.034 * up);
    this.turn(b.Spine1, X, -br * 0.012);
    this.turn(b.Spine2, X, -br * 0.018 + 0.03 * up);
    this.turn(b.LeftShoulder, Z, br * 0.018);
    this.turn(b.RightShoulder, Z, -br * 0.018);

    // legs: planted, a little apart; wider when the arms open
    for (const [L, sx] of [['Left', 1], ['Right', -1]]) {
      const lean = sway * 0.03 * sx * up;
      this.aim(b[L + 'UpLeg'], b[L + 'Leg'], lerp3([0.06 * sx - lean, -1, 0.01], [0.34 * sx, -1, 0], open));
      this.aim(b[L + 'Leg'], b[L + 'Foot'], lerp3([0.06 * sx - lean, -1, -0.03], [0.34 * sx, -1, 0], open));
    }

    // arms: hanging loose with a soft bend at the elbow, or held out wide
    for (const [L, sx] of [['Left', 1], ['Right', -1]]) {
      const swing = sin(t * 0.42 + (sx > 0 ? 0 : 1.2)) * 0.03 * up;
      this.aim(b[L + 'Arm'], b[L + 'ForeArm'], lerp3([0.14 * sx, -1, 0.02 + swing], [sx, 0.06 + br * 0.01, -0.02], open));
      this.aim(b[L + 'ForeArm'], b[L + 'Hand'], lerp3([0.08 * sx, -1, 0.2 + swing], [sx, 0.1, 0.02], open));
      this.aim(b[L + 'Hand'], b[L + 'HandMiddle1'], lerp3([0.02 * sx, -1, 0.14], [sx, 0.06, 0.04], open));
      // fingers curl gently toward the palm while the arms hang
      const curl = 0.22 * up;
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
        for (let k = 1; k <= 3; k++) this.turn(b[`${L}Hand${f}${k}`], Z, -curl * sx * (k === 1 ? 0.6 : 1));
      }
    }

    // head: a little bowed at rest, looking slowly around; lifted when the arms open
    this.turn(b.Neck, X, 0.06 * up);
    this.turn(b.Head, Y, (sin(t * 0.31) * 0.14 + sin(t * 0.13) * 0.06) * up);
    this.turn(b.Head, X, 0.07 * up + sin(t * 0.5) * 0.015 - 0.04 * open);

    // the eyes glance about in quick jumps, as eyes do
    const g = this.gaze;
    if (t > g.next) { g.tx = (Math.random() - 0.5) * 0.5; g.ty = (Math.random() - 0.5) * 0.18; g.next = t + 0.8 + Math.random() * 2.6; }
    const k = 1 - Math.exp(-dt * 22);
    g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k;
    for (const e of [b.LeftEye, b.RightEye]) { this.turn(e, Y, g.x); this.turn(e, X, g.y); }
  }
}

export class World {
  constructor(renderer, content) {
    this.renderer = renderer;
    this.content = content;
    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.Fog(FOG, 22, 120);
    this.uniforms = { uTime: { value: 0 } };
    this.bodies = [];

    this.buildSky();
    this.buildLights();
    this.buildDunes();
    this.buildDigits();
    this.buildSculptures();
    this.buildRing();
    this.buildHalo();
    this.buildBeam();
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
    // the sky doubles as the reflection environment, so every glossy surface picks up its blues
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
    // a warm key light from the front left: it models the face and casts the figure's shadow on the dunes
    const key = new THREE.DirectionalLight('#fff1e4', 1.25);
    key.position.set(-3, 7, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -1.5, near: 1, far: 20 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    this.scene.add(back, front, key);
  }

  // Satin dunes with a pool of light under the figure, slow energy rings, and a shockwave when the body forms
  buildDunes() {
    const geo = new THREE.PlaneGeometry(240, 170, 320, 220);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -55);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, duneH(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    this.duneU = { uTime: this.uniforms.uTime, uWave: { value: -1 }, uPulse: { value: 0 }, uPool: { value: 0 } };
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#4469dc', roughness: 0.5, metalness: 0,
      sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color('#dbe6ff'),
      clearcoat: 0.12, clearcoatRoughness: 0.4,
    });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.duneU);
      s.vertexShader = 'varying vec3 vDW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = 'varying vec3 vDW;\nuniform float uTime, uWave, uPulse, uPool;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dd = length(vDW.xz * vec2(1., 1.15));
        float pool = exp(-dd * dd * .45) * uPool;
        float ringLine = 1. - smoothstep(0., .018, abs(fract(dd * .16 - uTime * .09) - .5));
        float rings = ringLine * exp(-dd * .07) * smoothstep(1.2, 3., dd) * uPulse;
        float sw = uWave < 0. ? 0. : exp(-pow((dd - uWave * 11.) * .9, 2.)) * exp(-uWave * .35);
        float sw2 = uWave < 0. ? 0. : exp(-pow((dd - uWave * 7.) * 1.6, 2.)) * exp(-uWave * .5) * .6;
        totalEmissiveRadiance += vec3(.72, .86, 1.) * (pool * .22 + rings * .45 + (sw + sw2) * 1.4);`);
    };
    this.dunes = new THREE.Mesh(geo, mat);
    this.dunes.receiveShadow = true;
    this.scene.add(this.dunes);
  }

  // Binary data streaming over the dunes into the figure
  buildDigits() {
    const atlas = document.createElement('canvas');
    atlas.width = 128; atlas.height = 64;
    const c = atlas.getContext('2d');
    c.fillStyle = '#fff'; c.font = '500 52px Outfit, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('0', 32, 34); c.fillText('1', 96, 34);
    const tex = new THREE.CanvasTexture(atlas);

    const A = [], B = [], glyph = [], lane = [], seed = [];
    const LANES = 40, PER = 52;
    for (let l = 0; l < LANES; l++) {
      const a = (l / (LANES - 1) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.04;
      for (let k = 0; k < PER; k++) {
        A.push(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9);
        B.push(Math.sin(a) * 28, 0, Math.cos(a) * 28);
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
    this.digitU = { uTime: this.uniforms.uTime, uAmount: { value: 0 }, uSpeed: { value: 0.045 }, uPixel: { value: 1 }, uAtlas: { value: tex } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.digitU, transparent: true, depthWrite: false,
      vertexShader: DUNE_GLSL + /* glsl */ `
        attribute vec3 aB; attribute float aGlyph, aLane, aSeed;
        uniform float uTime, uAmount, uPixel, uSpeed;
        varying float vA, vG;
        void main(){
          vec3 p = position; float fade;
          if (aLane > .5) {
            float u = fract(aSeed + uTime * uSpeed);
            p = mix(aB, position, u * u);                       // stream inward, accelerating into the figure
            fade = smoothstep(0., .1, u) * smoothstep(1., .9, u);
          } else { fade = .3 + .3 * sin(uTime * 1.3 + aSeed * 60.); }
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

  // Abstract glossy forms on the far dunes
  buildSculptures() {
    const glossy = new THREE.MeshPhysicalMaterial({ color: '#3f63d6', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.6, sheenColor: new THREE.Color('#cfe0ff') });
    const cluster = new THREE.Group();
    [[0, 2.1, 0.55], [0.75, 1.5, 0.45], [-0.6, 1.2, 0.42], [0.25, 0.9, 0.35]].forEach(([x, h, r], i) => {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 8, 24), glossy);
      m.position.set(x, h / 2 + r * 0.4, (i % 2) * 0.4);
      m.rotation.z = (i - 1.5) * 0.12;
      cluster.add(m);
    });
    cluster.position.set(8, duneH(8, -34), -34);
    cluster.rotation.y = 0.5;
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.9, 0.3, 180, 28, 2, 3), glossy);
    knot.position.set(-7, duneH(-7, -30) + 1.3, -30);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 24, 90, Math.PI), glossy);
    arch.position.set(-22, duneH(-22, -42) - 0.2, -42);
    arch.rotation.y = 0.5;
    this.knot = knot;
    this.scene.add(cluster, knot, arch);
  }

  // The glass ring: a hot core, soft halos, and thousands of motes orbiting along it
  buildRing() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 12, 240), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.8, 3.2), toneMapped: false, transparent: true, opacity: 0.95, fog: false }));
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 16, 240), new THREE.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 16, 240), new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: 0.08, depthWrite: false, fog: false }));
    g.add(core, halo, halo2);

    const N = 6000, pos = new Float32Array(N * 3), rnd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      pos.set([Math.random() * Math.PI * 2, gauss() * 0.07, gauss() * 0.07], i * 3);
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 4));
    this.orbitU = { uTime: this.uniforms.uTime, uPixel: { value: 1 }, uAmount: { value: 0 }, uSpin: { value: 0 } };
    const orbit = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.orbitU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: dot(/* glsl */ `
        attribute vec4 aR; uniform float uTime, uAmount, uSpin; varying float vA;
        void main(){
          float th = position.x + uSpin * (.5 + aR.x * .9) * (aR.y > .2 ? 1. : -1.);
          float R = 1. + position.y * (1. + aR.z * 2.);
          vec3 p = vec3(cos(th) * R, sin(th) * R, position.z * (1. + aR.w * 2.));
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPixel * (.6 + aR.w * 1.6) / -mv.z;
          vA = uAmount * (.4 + .6 * sin(uTime * 4. + aR.x * 60.) * .5 + .3);
        }`),
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(.92, .97, 1., smoothstep(.5, .0, d) * vA); }',
    }));
    orbit.frustumCulled = false;
    g.add(orbit);
    this.ring = g;
    this.scene.add(g);
  }

  // A soft aura behind the figure
  buildHalo() {
    const mat = new THREE.SpriteMaterial({
      map: glowTexture([[0, 'rgba(255,255,255,0.3)'], [0.3, 'rgba(220,235,255,0.12)'], [0.65, 'rgba(170,205,255,0.03)'], [1, 'rgba(160,200,255,0)']]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0,
    });
    this.halo = new THREE.Sprite(mat);
    this.halo.scale.set(5.5, 6.5, 1);
    this.scene.add(this.halo);
  }

  // A column of light that falls on the figure while it forms
  buildBeam() {
    this.beamU = { uTime: this.uniforms.uTime, uAmount: { value: 0 } };
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 40, 64, 1, true), new THREE.ShaderMaterial({
      uniforms: this.beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y; gl_Position = projectionMatrix * mv; }',
      fragmentShader: /* glsl */ `
        uniform float uTime, uAmount; varying vec3 vN, vV; varying float vY;
        void main(){
          float f = pow(abs(dot(vN, vV)), 6.);
          float streak = .65 + .35 * sin(vY * 2.3 + uTime * 9.) * sin(vY * .7 - uTime * 3.);
          float vert = smoothstep(20., -16., vY) * smoothstep(-20.5, -19., vY);
          gl_FragColor = vec4(vec3(.85, .93, 1.), f * streak * vert * uAmount * .3);
        }`,
    }));
    beam.position.set(0, 19.5, 0);
    this.beam = beam;
    this.scene.add(beam);
  }

  buildMotes() {
    const N = 600, pos = new Float32Array(N * 3), rnd = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.4 + Math.pow(Math.random(), 0.6) * 3.2;
      pos.set([Math.cos(a) * r, Math.random() * 3, Math.sin(a) * r * 0.7], i * 3);
      rnd[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    this.moteU = { uTime: this.uniforms.uTime, uPixel: { value: 1 }, uAmount: { value: 1 } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.moteU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: dot(/* glsl */ `
        attribute float aR; uniform float uTime; varying float vA;
        void main(){
          vec3 p = position;
          p.y += mod(uTime * (.05 + aR * .1) + aR * 3., 3.2) - .2;
          p.x += sin(uTime * .5 + aR * 20.) * .1;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uPixel * (1.2 + aR * 2.2) * 3. / -mv.z;
          vA = (.35 + .65 * (sin(uTime * 2. + aR * 30.) * .5 + .5)) * smoothstep(3.2, 2.2, p.y);
        }`),
      fragmentShader: 'uniform float uAmount; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., 1., 1., smoothstep(.5, .0, d) * vA * uAmount); }',
    }));
    pts.frustumCulled = false;
    this.motes = pts;
    this.scene.add(pts);
  }

  // Huge spaced letters behind the figure; each rises out of the dunes in turn
  buildWordmark() {
    if (this.word) { this.scene.remove(this.word); this.word.children.forEach((m) => { m.material.map.dispose(); m.material.dispose(); }); }
    const letters = [...this.content.me.wordmark.replace(/ /g, '')];
    const group = new THREE.Group();
    const W = 10.6, gap = W / letters.length;
    letters.forEach((ch, i) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 320;
      const ctx = c.getContext('2d');
      ctx.font = '600 280px Outfit, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.fillText(ch, 128, 170);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.33), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      m.userData.x = -W / 2 + gap * (i + 0.5);
      m.position.x = m.userData.x;
      group.add(m);
    });
    group.position.set(0, 2.0, -4.5);
    this.word = group;
    this.scene.add(group);
  }

  // ── The figure: a real human, in its own skin and clothes, under a thin glass sheen ──
  async loadFigure(url, onProgress) {
    const gltf = await new GLTFLoader().loadAsync(url, (e) => e.total && onProgress?.(e.loaded / e.total));
    const fig = gltf.scene;
    fig.scale.setScalar(FIG_SCALE);
    const U = (this.figU = { uDissolve: { value: 1 }, uReveal: { value: -1 }, uTime: this.uniforms.uTime });
    const meshes = [];
    fig.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.material = humanMaterial(o.material, U, /Head|Body/.test(o.name));
      o.frustumCulled = false;
      meshes.push(o);
    });
    this.figure = fig;
    this.figMeshes = meshes;
    this.scene.add(fig);
    this.rig = new Rig(fig);

    fig.updateMatrixWorld(true);
    // particles on every surface, as many as its area needs; the eyes and teeth are too small for any
    meshes.filter((m) => !/Eye|Teeth/.test(m.name)).forEach((m) => this.buildBody(m, PARTICLE_DENSITY));
  }

  // Particles that live on the skin, skinned on the GPU, so they follow every move of the body.
  // They fly in from the dunes to form the body, and blow away again when it dissolves.
  buildBody(mesh, density) {
    const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
    const index = g.index ? g.index.array : null;
    const tri = index ? index.length / 3 : P.count / 3;
    const vi = (t, k) => (index ? index[t * 3 + k] : t * 3 + k);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
    const cum = new Float32Array(tri);
    let total = 0;
    for (let t = 0; t < tri; t++) {
      a.fromBufferAttribute(P, vi(t, 0)); b.fromBufferAttribute(P, vi(t, 1)); c.fromBufferAttribute(P, vi(t, 2));
      total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * 0.5;
      cum[t] = total;
    }
    const count = Math.max(1200, Math.round(total * density));
    const pos = new Float32Array(count * 3), si = new Float32Array(count * 4), sw = new Float32Array(count * 4);
    const rnd = new Float32Array(count * 4), org = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = Math.random() * total;
      let lo = 0, hi = tri - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
      let u = Math.random(), v = Math.random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = [1 - u - v, u, v];
      const ids = [vi(lo, 0), vi(lo, 1), vi(lo, 2)];
      a.fromBufferAttribute(P, ids[0]).multiplyScalar(w[0])
        .addScaledVector(b.fromBufferAttribute(P, ids[1]), w[1])
        .addScaledVector(c.fromBufferAttribute(P, ids[2]), w[2]);
      pos.set([a.x, a.y, a.z], i * 3);
      const dom = ids[w.indexOf(Math.max(...w))];
      si.set([SI.getX(dom), SI.getY(dom), SI.getZ(dom), SI.getW(dom)], i * 4);
      sw.set([SW.getX(dom), SW.getY(dom), SW.getZ(dom), SW.getW(dom)], i * 4);
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      // where each particle starts: mostly lifted off the dunes around the figure, some falling from the sky
      if (Math.random() < 0.8) {
        const ang = Math.random() * Math.PI * 2, rad = 1.6 + Math.pow(Math.random(), 1.3) * 9;
        const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad * 0.8 - 2;
        org.set([x, duneH(x, z) + 0.04, z], i * 3);
      } else {
        org.set([(Math.random() - 0.5) * 3, 6 + Math.random() * 10, (Math.random() - 0.5) * 3], i * 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSkinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('aSkinWeight', new THREE.BufferAttribute(sw, 4));
    geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
    geo.setAttribute('aOrigin', new THREE.BufferAttribute(org, 3));

    if (!mesh.skeleton.boneTexture) mesh.skeleton.computeBoneTexture();
    const U = this.bodyU || (this.bodyU = {
      uTime: this.uniforms.uTime, uPixel: { value: (this.px || 1) * 19 }, uForm: { value: 0 }, uScatter: { value: 0 }, uBurst: { value: 0 },
      uBright: { value: 0.3 }, uMouse: { value: new THREE.Vector3(0, -99, 0) }, uMouseOn: { value: 0 },
    });
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uBones: { value: mesh.skeleton.boneTexture }, uBind: { value: mesh.bindMatrix }, uBindInv: { value: mesh.bindMatrixInverse }, uWorld: { value: mesh.matrixWorld } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aSkinIndex, aSkinWeight, aRnd; attribute vec3 aOrigin;
        uniform highp sampler2D uBones; uniform mat4 uBind, uBindInv, uWorld;
        uniform float uTime, uForm, uScatter, uBurst, uPixel, uBright, uMouseOn; uniform vec3 uMouse;
        varying float vA; varying vec3 vCol;
        mat4 boneM(float i){
          int size = textureSize(uBones, 0).x; int j = int(i) * 4; int x = j % size; int y = j / size;
          return mat4(texelFetch(uBones, ivec2(x, y), 0), texelFetch(uBones, ivec2(x + 1, y), 0), texelFetch(uBones, ivec2(x + 2, y), 0), texelFetch(uBones, ivec2(x + 3, y), 0));
        }
        void main(){
          vec4 sv = uBind * vec4(position, 1.);
          vec4 sk = boneM(aSkinIndex.x) * sv * aSkinWeight.x + boneM(aSkinIndex.y) * sv * aSkinWeight.y
                  + boneM(aSkinIndex.z) * sv * aSkinWeight.z + boneM(aSkinIndex.w) * sv * aSkinWeight.w;
          vec3 target = (uWorld * vec4((uBindInv * sk).xyz, 1.)).xyz;

          // formation: feet first, then upward, each particle on its own spiral
          float delay = clamp(target.y / 2.1, 0., 1.) * .5 + aRnd.x * .3;
          float f = clamp(uForm * 1.8 - delay, 0., 1.);
          f = f * f * (3. - 2. * f);
          vec3 p = mix(aOrigin, target, f);
          float fly = 1. - f;
          float ang = fly * fly * (4. + aRnd.y * 5.) * (aRnd.z > .5 ? 1. : -1.);
          float ca = cos(ang), sa = sin(ang);
          p.xz = vec2(ca * p.x - sa * p.z, sa * p.x + ca * p.z);
          p.y += sin(f * 3.14159) * (.5 + aRnd.w * 1.6);

          // dissolve: drift off like ash in a warm wind
          vec3 dir = normalize(aRnd.xyz - .5 + vec3(0., .3, -.2));
          float sc = uScatter * (.25 + aRnd.w * 2.4);
          p += dir * sc + vec3(sin(uTime * .6 + aRnd.x * 30.), cos(uTime * .5 + aRnd.y * 30.) * .7, sin(uTime * .4 + aRnd.z * 30.)) * .14 * uScatter;
          p += dir * uBurst * (.12 + aRnd.w * .55);

          // the cursor parts the particles
          vec3 d = p - uMouse; float L = length(d.xy);
          p.xy += normalize(d.xy + 1e-4) * max(0., .5 - L) * 1.2 * uMouseOn;

          vec4 mv = viewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(uPixel * .42, uPixel * (.6 + aRnd.w * 1.4) * (.8 + fly * 1.8 + uScatter * .5 + uBright * .4) / -mv.z);
          float tw = .55 + .45 * sin(uTime * 3. + aRnd.y * 50.);
          vA = min(1.3, uBright + fly * .85 + uBurst * .5) * tw * smoothstep(0., .03, uForm) * smoothstep(1.5, 4., -mv.z);
          vCol = mix(vec3(1.), vec3(.55, .78, 1.), aRnd.z * .8) * (1. + fly * .6);
        }`,
      fragmentShader: 'varying float vA; varying vec3 vCol; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .12, d) * .75 + smoothstep(.2, 0., d) * .25; gl_FragColor = vec4(vCol, a * vA); }',
    });
    // keep the per-body uniforms (bones, matrices) but share the animated ones
    Object.keys(U).forEach((k) => (mat.uniforms[k] = U[k]));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.bodies.push({ mesh, pts });
  }

  setPixel(px) {
    this.px = px;
    this.digitU.uPixel.value = px * 22;
    this.moteU.uPixel.value = px * 8;
    this.orbitU.uPixel.value = px * 10;
    if (this.bodyU) this.bodyU.uPixel.value = px * 19;
  }

  // s: pose, dissolve, reveal, form, scatter, burst, ring, digits, word, halo, beam, wave, pulse, mouse, mouseOn
  update(t, dt, s) {
    this.uniforms.uTime.value = t;
    this.digitU.uAmount.value = s.digits;
    this.digitU.uSpeed.value = 0.045;
    this.duneU.uWave.value = s.wave;
    this.duneU.uPulse.value = s.pulse;
    this.duneU.uPool.value = s.pool;
    this.beamU.uAmount.value = s.beam;
    this.knot.rotation.y = t * 0.15; this.knot.rotation.x = Math.sin(t * 0.2) * 0.3;

    this.word.children.forEach((m, i) => {
      const k = THREE.MathUtils.clamp(s.word * 1.8 - i * 0.22, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      m.material.opacity = 0.8 * e;
      m.position.y = (1 - e) * -0.9;
      m.position.x = m.userData.x;
      m.visible = k > 0.001;
    });

    if (!this.figure) return;
    // pose: 0 = standing at ease (arms down), 1 = arms open wide, like the Vitruvian figure
    const up = 1 - s.pose;
    const fy = 0.32 + Math.sin(t * 0.8) * 0.05;
    this.figure.position.set(0, fy, 0);
    this.figure.rotation.y = Math.sin(t * 0.25) * 0.12 * up + s.spin;
    this.rig.pose(t, dt, s.pose);
    this.figU.uDissolve.value = s.dissolve;
    this.figU.uReveal.value = s.reveal;
    // a shadow only once the body is whole, so it never shows through the dissolve
    const solid = s.dissolve < 0.05 && s.reveal > 2.4;
    this.figMeshes.forEach((m) => (m.castShadow = solid));
    this.figure.updateMatrixWorld(true);
    this.bodies.forEach(({ mesh }) => mesh.skeleton.update());

    const U = this.bodyU;
    U.uForm.value = s.form;
    U.uScatter.value = s.scatter;
    U.uBurst.value = s.burst;
    U.uBright.value = 0.06 + s.dissolve * 0.5 + (s.reveal < 2.4 ? 0.4 : 0);
    U.uMouse.value.copy(s.mouse);
    U.uMouseOn.value = s.mouseOn;

    // the ring: a tilted halo at the waist that swings up into a circle around the whole body
    const r = s.ring;
    this.ring.visible = s.ringOn > 0.01;
    this.ring.position.set(0, fy + THREE.MathUtils.lerp(0.95, 0.88, r), 0);
    this.ring.rotation.set(THREE.MathUtils.lerp(Math.PI / 2 - 0.2, 0, r), 0, THREE.MathUtils.lerp(0.08, 0, r));
    this.ring.scale.setScalar(THREE.MathUtils.lerp(0.95, 1.08, r) * (0.2 + 0.8 * s.ringOn) * (1 + Math.sin(t * 1.2) * 0.01 + s.burst * 0.08));
    this.ring.children.slice(0, 3).forEach((m, i) => (m.material.opacity = [0.95, 0.22, 0.08][i] * s.ringOn));
    this.ring.children[0].rotation.z = t * 0.3;
    this.orbitU.uAmount.value = s.ringOn * (0.8 + s.burst);
    this.orbitU.uSpin.value += dt * (0.9 + s.burst * 6);

    this.halo.position.set(0, fy + 1.05, -0.7);
    this.halo.material.opacity = s.halo * (0.85 + Math.sin(t * 1.4) * 0.15);
    this.motes.position.y = fy - 0.3;
  }
}
