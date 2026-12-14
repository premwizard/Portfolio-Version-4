import * as THREE from 'three';
import { embedding, network, landscape, bust } from './shapes.js';

// Every particle has a home in each stage. The vertex shader blends between
// the two stages either side of uStage, each particle a little early or late,
// so shapes dissolve and re-form rather than cross-fade.
const vert = /* glsl */ `
  attribute vec3 aEmbed, aNet, aLoss, aTwin, aTwinN;
  attribute vec4 aRand;    // x,y,z: random, w: arrival delay
  attribute vec4 aInfo;    // x: cluster, y: edge id (-1 = node), z: edge t, w: trail position (-1 = none)
  uniform float uTime, uStage, uPixel, uProject, uEdges, uDark, uHold, uActiveCluster;
  uniform vec3 uMouse; uniform float uMouseOn;
  uniform mat4 uTwinMatrix;
  varying float vAlpha, vAccent, vBright, vShade;

  float h11(float n){ return fract(sin(n) * 43758.5453); }

  vec3 noiseCloud(){
    vec3 r = aRand.xyz * 2. - 1.;
    vec3 p = normalize(r + 1e-4) * pow(length(r) / 1.732, .5) * 7.;
    p += vec3(sin(uTime * .3 + aRand.y * 20.), cos(uTime * .25 + aRand.z * 20.), sin(uTime * .2 + aRand.x * 20.)) * .25;
    return p * (1. - uHold * .35);
  }
  vec3 dataStream(){
    float k = floor(aRand.x * 9.);
    float a = k / 9. * 6.2831 + 1.;
    vec3 dir = normalize(vec3(cos(a), sin(k * 2.1) * .6, sin(a)));
    float u = fract(aRand.y + uTime * (.05 + .03 * h11(k)));
    float r = mix(9., .25, pow(u, .75));
    vec3 up = vec3(0., 1., 0.);
    vec3 side = normalize(cross(dir, up));
    float tw = u * 7. + k;
    vec3 p = dir * r + (side * cos(tw) + up * sin(tw)) * (1. - u) * 1.1;
    p += (aRand.xyz - .5) * .14 * (1. + (1. - u) * 2.);
    return p;
  }
  vec3 stagePos(int s){
    if (s <= 0) return noiseCloud();
    if (s == 1) return dataStream();
    if (s == 2) return aEmbed + vec3(sin(uTime * .4 + aRand.x * 30.), cos(uTime * .35 + aRand.y * 30.), 0.) * .03;
    if (s == 3) return aNet;
    if (s == 4) return aLoss;
    return (uTwinMatrix * vec4(aTwin, 1.)).xyz;
  }

  void main(){
    float st = clamp(uStage + (aRand.w - .5) * .5, 0., 6.);
    int a = int(floor(st));
    float f = smoothstep(.15, .85, fract(st));
    if (a >= 6) { a = 5; f = 1.; }
    vec3 p = mix(stagePos(a), stagePos(a + 1), f);

    // accents: trail, active project's edges, active cluster
    float near3 = 1. - clamp(abs(uStage - 3.), 0., 1.);
    float near4 = 1. - clamp(abs(uStage - 4.), 0., 1.);
    float near2 = 1. - clamp(abs(uStage - 2.), 0., 1.);
    float acc = 0.;
    if (aInfo.y >= 0.) {
      float onPath = step(h11(aInfo.y * 13.7 + uProject * 91.3), .2);
      float pulse = smoothstep(.12, 0., abs(fract(aInfo.z - uTime * .55 + h11(aInfo.y)) - .5) - .38);
      acc = max(acc, onPath * (.45 + .55 * pulse) * near3);
    }
    if (aInfo.w >= 0.) acc = max(acc, near4);
    if (aInfo.x == uActiveCluster) acc = max(acc, near2 * .9);
    vAccent = acc;
    // sculpt the twin: light each particle by its surface normal
    vec3 n = normalize(mat3(uTwinMatrix) * aTwinN);
    float lit = .18 + .82 * pow(max(dot(n, normalize(vec3(-.45, .55, .7))), 0.), 1.4) + .25 * pow(max(dot(n, vec3(.8, .1, -.4)), 0.), 3.);
    float twinW = smoothstep(4.4, 5., uStage);
    vShade = mix(1., lit, twinW);

    vec4 world = modelMatrix * vec4(p, 1.);
    // the cursor parts the particles
    vec3 dm = world.xyz - uMouse;
    float md = length(dm);
    world.xyz += normalize(dm + 1e-4) * smoothstep(1.4, 0., md) * .45 * uMouseOn;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    float size = mix(1., 1.8, acc) * (.7 + aRand.z * .7) * (1. + .5 * near4);
    gl_PointSize = size * uPixel * (5.5 / -mv.z);
    float depth = smoothstep(26., 4., -mv.z);
    vAlpha = mix(.18, .85, depth) * (.55 + aRand.x * .45);
    vBright = aRand.y;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uInk, uGlow, uAccent; uniform float uDark;
  varying float vAlpha, vAccent, vBright, vShade;
  void main(){
    vec2 c = gl_PointCoord - .5;
    float d = length(c);
    if (d > .5) discard;
    float soft = smoothstep(.5, .1, d);
    vec3 base = mix(uInk, uGlow * (.55 + vBright * .5) * vShade, uDark);
    vec3 col = mix(base, uAccent * (1. + uDark * .8), vAccent);
    gl_FragColor = vec4(col, soft * mix(vAlpha, 1., vAccent * .7));
  }
`;

export class Particles {
  constructor(content, N) {
    this.N = N;
    const groups = content.features.groups.slice(0, 6);
    const E = embedding(N, groups);
    const NET = network(N);
    const L = landscape(N, content.training.checkpoints.length);
    const B = bust(N);
    this.clusters = E.centers;
    this.net = NET;
    this.checkpoints = L.checkpoints;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aEmbed', new THREE.BufferAttribute(E.pos, 3));
    geo.setAttribute('aNet', new THREE.BufferAttribute(NET.pos, 3));
    geo.setAttribute('aLoss', new THREE.BufferAttribute(L.pos, 3));
    geo.setAttribute('aTwin', new THREE.BufferAttribute(B.pos, 3));
    geo.setAttribute('aTwinN', new THREE.BufferAttribute(B.nrm, 3));
    const rand = new Float32Array(N * 4), info = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      rand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      info.set([E.cluster[i], NET.edge[i * 2], NET.edge[i * 2 + 1], L.trail[i]], i * 4);
    }
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);

    this.uniforms = {
      uTime: { value: 0 }, uStage: { value: 0 }, uPixel: { value: 1 }, uProject: { value: 0 }, uEdges: { value: NET.edgeCount },
      uDark: { value: 1 }, uHold: { value: 0 }, uActiveCluster: { value: -5 },
      uMouse: { value: new THREE.Vector3(99, 99, 99) }, uMouseOn: { value: 0 },
      uTwinMatrix: { value: new THREE.Matrix4() },
      uInk: { value: new THREE.Color('#15171c') }, uGlow: { value: new THREE.Color('#e9e4d8') }, uAccent: { value: new THREE.Color('#ff4a1c') },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }
}
