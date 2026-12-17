import { me } from './content.js';

// A title reveal through a thunderstorm. Everything is rendered live in one shader:
// volumetric storm clouds lit by the moon and by lightning inside them, and the name as solid
// brushed steel, traced from a distance field. The camera pushes through the clouds as they part.

document.getElementById('role').textContent = me.role;
document.title = `${me.name}: ${me.role}`;
const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
if (!gl) { document.body.innerHTML = '<p style="color:#ccc;font:16px system-ui;padding:40px">This needs a browser with WebGL2.</p>'; throw new Error('no WebGL2'); }

// ── Noise volume: four independent smooth noises, tiled, so the shader can sample instead of compute ──
function noiseVolume(N = 64) {
  const lat = (P) => Float32Array.from({ length: P * P * P }, Math.random);
  const chans = [0, 1, 2, 3].map(() => [lat(8), lat(16)]);
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (g, P, x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi);
    const at = (a, b, c) => g[((a % P) + P) % P + (((b % P) + P) % P) * P + (((c % P) + P) % P) * P * P];
    const l = (a, b, k) => a + (b - a) * k;
    return l(l(l(at(xi, yi, zi), at(xi + 1, yi, zi), fx), l(at(xi, yi + 1, zi), at(xi + 1, yi + 1, zi), fx), fy),
             l(l(at(xi, yi, zi + 1), at(xi + 1, yi, zi + 1), fx), l(at(xi, yi + 1, zi + 1), at(xi + 1, yi + 1, zi + 1), fx), fy), fz);
  };
  const data = new Uint8Array(N * N * N * 4);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    for (let c = 0; c < 4; c++) {
      const [a, b] = chans[c];
      data[i + c] = (vn(a, 8, x / N * 8, y / N * 8, z / N * 8) * 0.65 + vn(b, 16, x / N * 16, y / N * 16, z / N * 16) * 0.35) * 255;
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

// ── The name as a signed distance field, so the shader can trace it as a solid with bevelled edges ──
const NAME_W = 3.6, NAME_H = 0.9;   // its size in the scene
function nameField(W = 2048, H = 512) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = 392;
  x.font = `700 ${size}px Cinzel, Georgia, serif`; x.letterSpacing = `${size * 0.08}px`;
  const tw = x.measureText(me.name.toUpperCase()).width;
  if (tw > W * 0.92) { size *= (W * 0.92) / tw; x.font = `700 ${size}px Cinzel, Georgia, serif`; x.letterSpacing = `${size * 0.08}px`; }
  x.fillText(me.name.toUpperCase(), W / 2, H * 0.53);
  const img = x.getImageData(0, 0, W, H).data;

  // exact Euclidean distance transform (Felzenszwalb & Huttenlocher), once for each side of the edge
  const BIG = 1e20, n = Math.max(W, H);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  function pass1d(len) {
    let k = 0; v[0] = 0; z[0] = -BIG; z[1] = BIG;
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = BIG;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function edt(inside) {
    const g = new Float64Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = (img[i * 4 + 3] > 127) === inside ? 0 : BIG;
    for (let xx = 0; xx < W; xx++) { for (let y = 0; y < H; y++) f[y] = g[y * W + xx]; pass1d(H); for (let y = 0; y < H; y++) g[y * W + xx] = d[y]; }
    for (let y = 0; y < H; y++) { for (let xx = 0; xx < W; xx++) f[xx] = g[y * W + xx]; pass1d(W); for (let xx = 0; xx < W; xx++) g[y * W + xx] = d[xx]; }
    return g;
  }
  const toInside = edt(true), toOutside = edt(false), unit = NAME_W / W;
  const sdf = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
    const i = y * W + xx;   // flip rows, so the texture's v runs upward like the scene's y
    sdf[(H - 1 - y) * W + xx] = (Math.sqrt(toInside[i]) - Math.sqrt(toOutside[i])) * unit;
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, sdf);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

const VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1.); gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler3D;
out vec4 o;
uniform vec2 uRes, uName, uHit; uniform float uTime, uFov, uReveal, uFlash, uGlint, uExposure, uCharge, uWave, uIdle, uRain, uBoltN, uBoltI, uNameOn;
uniform vec3 uCam, uTgt, uFlashPos;
uniform vec2 uBolt[24], uBranch[12]; uniform float uBranchN;
uniform sampler3D uNoise; uniform sampler2D uSdf;

const vec3 MOON = normalize(vec3(.25, 1., .35));
vec4 N(vec3 p){ return texture(uNoise, p * .125); }
float fbm(vec3 p){ return N(p).r * .5 + N(p * 2.07).g * .3 + N(p * 4.3).b * .2; }

// ── the storm ──
float clouds(vec3 p){
  vec3 q = p * .34 + vec3(uTime * .03, uTime * .006, -uTime * .02);     // rolling slowly
  vec3 w = N(q * .6).rgb - .5;
  float billow = 1. - abs(N(q * 3.3 + w * 2.).a * 2. - 1.);              // rounded, cauliflower lumps
  float d = fbm(q + w * 1.3) + billow * .2 + N(q * 7.1 + w * 3.).b * .08 - .43;
  // until the clouds part, a dense bank hides the name
  d += (1. - uReveal) * .65 * smoothstep(2.6, .2, length(p.xy * vec2(.42, 1.))) * smoothstep(-1.4, .3, p.z) * smoothstep(3.4, 1.2, p.z);
  d -= smoothstep(2.6, 4.2, p.y) * .4 + smoothstep(-2.2, -3.6, p.y) * .4;  // a ceiling and a floor
  // the clouds part around the name and along the camera's path
  float r = length(vec2(p.x * .4, (p.y - .05) * 1.05));
  float open = uReveal * smoothstep(-1.6, -.4, p.z) * (1. - smoothstep(.55 + .6 * uReveal, 1.9 + .9 * uReveal, r + (N(p * .7).a - .5) * .9));
  return (d - open * .9) * 3.;
}

// ── the name: the distance field, extruded and bevelled ──
float sdName(vec3 p){
  vec2 uv = (p.xy + uName * .5) / uName;
  vec2 outside = max(abs(p.xy) - uName * .5, 0.);
  float d2 = texture(uSdf, clamp(uv, 0., 1.)).r + length(outside);
  vec2 w = vec2(d2 + .022, abs(p.z) - .075);
  return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .022;
}
vec3 nameNormal(vec3 p){
  vec2 e = vec2(.005, 0.);
  return normalize(vec3(sdName(p + e.xyy) - sdName(p - e.xyy), sdName(p + e.yxy) - sdName(p - e.yxy), sdName(p + e.yyx) - sdName(p - e.yyx)));
}

// one layer of rain: each drop its own length, brightness and place; blur softens the near ones
float rain(vec2 uv, float sc, float sp, float blur){
  uv = mat2(.99, .14, -.14, .99) * uv;
  vec2 g = uv * vec2(sc, sc * .1) + vec2(0., uTime * sp), id = floor(g), f = fract(g);
  float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(h * 91.7);
  float len = .25 + h2 * .6, y0 = fract(h * 37.1) * (1. - len), x = .15 + .7 * fract(h * 17.3);
  float streak = smoothstep(blur, 0., abs(f.x - x)) * smoothstep(y0, y0 + len * .35, f.y) * smoothstep(y0 + len, y0 + len * .55, f.y);
  return step(.78, h) * streak * (.4 + .6 * h2);
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 f = normalize(uTgt - uCam), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
  vec3 rd = normalize(f * uFov + uv.x * r + uv.y * u);

  // 1. find the name, if this ray meets it
  float th = 1e9, t = 0.;
  for (int i = 0; i < 110; i++) {
    if (uNameOn < .5) break;   // past the hero: no name to find
    float d = sdName(uCam + rd * t);
    if (d < .0008) { th = t; break; }
    t += d * .9;
    if (t > 14.) break;
  }

  // 2. march the storm up to it
  vec3 col = vec3(0.); float T = 1.;
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  float s = .05 + ign * .15, end = min(th, 16.);
  for (int i = 0; i < 140; i++) {
    if (s > end || T < .015) break;
    vec3 p = uCam + rd * s;
    float d = clouds(p);
    float dt = d < -.4 ? .3 : .12;
    if (d > 0.) {
      // how much cloud lies between here and the moon: two samples along the way
      float shadow = exp(-(max(clouds(p + MOON * .22), 0.) * .6 + max(clouds(p + MOON * .65), 0.) * 1.1));
      float powder = 1. - exp(-d * 1.8);                                        // dense cores stay dark; edges glow
      float sky = mix(.35, 1., smoothstep(-2., 3., p.y));                       // undersides darker than tops
      float fd = length(p - uFlashPos);
      vec3 c = vec3(.006, .007, .011) * sky
             + vec3(.42, .47, .58) * shadow * powder * sky * .42                                  // moonlit tops and edges
             + vec3(.82, .88, 1.) * uFlash * (3.2 / (1. + fd * fd * 1.6)) * (.3 + .7 * shadow) * powder;   // lightning glowing inside it
      float a = 1. - exp(-d * dt * 2.6);
      col += T * a * c;
      T *= 1. - a;
    }
    s += dt;
  }

  // 3. what lies beyond: the steel name, or the dark sky
  vec3 far;
  if (th < 1e8) {
    vec3 p = uCam + rd * th, n = nameNormal(p), v = -rd, rf = reflect(rd, n);
    // the storm reflected in steel: dark, with a pale band above, and the lightning
    vec3 env = mix(vec3(.02, .022, .03), vec3(.55, .58, .66), smoothstep(-.1, .7, rf.y));
    env += vec3(.85, .9, 1.) * uFlash * 1.4 * pow(max(dot(rf, normalize(uFlashPos - p)), 0.), 3.);
    float brush = .86 + .14 * N(vec3(p.x * 1.2, p.y * 60., p.z * 60.)).r;       // fine brushing along the letters
    vec3 steel = vec3(.66, .68, .72) * brush;
    float fres = .55 + .45 * pow(1. - max(dot(n, v), 0.), 5.);
    far = steel * env * fres * 1.9;
    vec3 key = normalize(vec3(-.5, .7, .9));                                    // a cold key light from the upper left
    far += vec3(.8, .85, .95) * pow(max(dot(n, normalize(key + v)), 0.), 40.) * 1.2;
    // a glint that sweeps across, left to right
    vec3 lp = vec3(mix(-5., 5., uGlint), 1.6, 3.), l = normalize(lp - p), h = normalize(l + v);
    far += vec3(1., .96, .9) * (pow(max(dot(n, h), 0.), 70.) * 4. + pow(max(dot(n, h), 0.), 12.) * .25) * smoothstep(0., .15, uGlint) * smoothstep(1., .85, uGlint);
    far += steel * max(dot(n, MOON), 0.) * .07 + steel * .015;
    // where the lightning struck, current runs through veins in the steel, like circuits, like neurons
    float face = smoothstep(.55, .95, n.z);
    float v1 = abs(fract(N(vec3(p.xy * 2.6, 1.3)).r * 9.) - .5), v2 = abs(fract(N(vec3(p.xy * 5.3, 7.7)).g * 7.) - .5);
    float vein = smoothstep(.045, .0, v1) + smoothstep(.035, .0, v2) * .6;
    float dist = length(p.xy - uHit);
    float surge = exp(-pow((dist - uWave) * 3.2, 2.));
    float energy = uCharge * (smoothstep(uWave + .1, uWave - .4, dist) * .45 + surge * 1.6)
                 + uIdle * (.35 + .65 * pow(.5 + .5 * sin(uTime * 1.7 - dist * 3.), 3.));
    far += vec3(.45, .75, 1.) * vein * face * energy * 2.2;
  } else {
    far = mix(vec3(.006, .007, .01), vec3(.03, .034, .045), smoothstep(-.4, .8, rd.y)) + vec3(.6, .65, .8) * uFlash * .02;
  }
  col += T * far;

  // the lightning itself: a forked bolt, while it lasts
  if (uBoltI > .01) {
    float bd = 1e3;
    for (int i = 0; i < 23; i++) {
      if (float(i) >= uBoltN - 1.) break;
      vec2 a = uBolt[i], b = uBolt[i + 1], pa = uv - a, ba = b - a;
      bd = min(bd, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)));
    }
    float bb = 1e3;
    for (int i = 0; i < 11; i++) {
      if (float(i) >= uBranchN - 1.) break;
      vec2 a = uBranch[i], b = uBranch[i + 1], pa = uv - a, ba = b - a;
      bb = min(bb, length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)));
    }
    col += vec3(.78, .86, 1.) * uBoltI * (smoothstep(.0024, 0., bd) * 3. + .004 / (bd + .007)
                                         + (smoothstep(.0014, 0., bb) * 1.6 + .0016 / (bb + .006)) * .8);
  }
  // rain, in three depths, catching the light when it flashes
  float drops = rain(uv, 150., 4.2, .06) * .05 + rain(uv + .31, 85., 3.4, .07) * .07 + rain(uv + .67, 44., 2.6, .1) * .08 + rain(uv + .13, 19., 1.7, .26) * .05;
  col += vec3(.55, .6, .7) * drops * (.55 + uFlash * 7.) * uRain;
  col += vec3(.012, .014, .02) * smoothstep(.15, -.6, uv.y) * uRain;      // mist where the rain hangs low

  col = aces(col * uExposure);
  col = pow(col, vec3(.4545));
  vec2 q = gl_FragCoord.xy / uRes;
  col *= .72 + .28 * pow(16. * q.x * q.y * (1. - q.x) * (1. - q.y), .25);   // lens falloff
  o = vec4(col, 1.);
}`;

function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {}; for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(prog, i).name; U[n] = gl.getUniformLocation(prog, n); }

await document.fonts.load('700 100px Cinzel').catch(() => {});
gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, noiseVolume()); gl.uniform1i(U.uNoise, 0);
gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nameField()); gl.uniform1i(U.uSdf, 1);
gl.uniform2f(U.uName, NAME_W, NAME_H);

// Render at screen size (one pixel per CSS pixel); only very large screens are scaled down a little
function resize() {
  const s = Math.min(1, Math.sqrt(1300000 / (innerWidth * innerHeight)));
  canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s);
  gl.viewport(0, 0, canvas.width, canvas.height);
}
addEventListener('resize', resize); resize();

// ── Timing ──
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const span = (t, a, b) => clamp01((t - a) / (b - a));
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// Lightning: each strike flickers two or three times and fades. [time, x, y, z, strength]
const STRIKES = [
  [1.5, -5, 2.0, -4, 0.35], [1.68, -5, 2.0, -4, 0.25],
  [4.3, 3.5, 1.2, -2, 0.5],
  [6.6, -0.6, 0.9, -2.2, 1.0], [6.74, -0.6, 0.9, -2.2, 0.7], [6.95, -0.6, 0.9, -2.2, 0.85],   // the one that shows the name inside the storm
  [9.4, 4.5, 2.2, -3.5, 0.4],
  [10.0, 0.05, 0.32, 0.05, 0.85], [10.12, 0.05, 0.32, 0.05, 0.55], [10.3, 0.05, 0.32, 0.05, 0.7],   // the strike that hits the name
  [15.5, -4.5, 2.4, -3, 0.45], [15.65, -4.5, 2.4, -3, 0.3],
];
let extra = [];   // after the opening, the storm keeps flickering now and then

// Each strike gets a jagged bolt: midpoint displacement from the sky down into the cloud (or onto the name)
const bolts = new Map();
function boltFor(key, [x, y, z]) {
  if (bolts.has(key)) return bolts.get(key);
  const hit = Math.abs(x - 0.05) < 1e-6 && Math.abs(y - 0.32) < 1e-6;
  let pts = hit ? [[-0.5, 3.8, -0.6], [x, y, z]] : [[x + (Math.random() - 0.5), y + 2.2, z], [x + (Math.random() - 0.5) * 1.5, y - 1.4, z]];
  for (let lv = 0; lv < 4; lv++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      out.push([(a[0] + b[0]) / 2 + (Math.random() - 0.5) * len * 0.42, (a[1] + b[1]) / 2 + (Math.random() - 0.5) * len * 0.1, (a[2] + b[2]) / 2 + (Math.random() - 0.5) * len * 0.25], b);
    }
    pts = out;
  }
  // a branch splits off part-way down and forks away
  const at = pts[5 + Math.floor(Math.random() * 4)], dir = Math.random() < 0.5 ? -1 : 1;
  const branch = [at];
  for (let i = 1; i < 10; i++) {
    const p = branch[i - 1];
    branch.push([p[0] + dir * (0.08 + Math.random() * 0.12), p[1] - 0.1 - Math.random() * 0.12, p[2] + (Math.random() - 0.5) * 0.05]);
  }
  pts.branch = branch;
  bolts.set(key, pts);
  return pts;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
function project(P, cam, tgt, fov) {
  const f = norm(sub(tgt, cam)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(P, cam), z = dot(d, f);
  return z < 0.1 ? null : [dot(d, r) * fov / z, dot(d, u) * fov / z];
}
function lightning(t) {
  let best = 0, pos = [0, 0, -3];
  for (const [at, x, y, z, k] of STRIKES.concat(extra)) {
    if (t < at || t > at + 1.2) continue;
    const v = k * Math.exp(-(t - at) * 9) * (0.85 + 0.15 * Math.sin((t - at) * 90));
    if (v > best) { best = v; pos = [x, y, z]; }
  }
  return { flash: best, pos, key: pos.join(',') };
}

function shot(t, rel) {
  // the camera pushes forward through the storm and settles in front of the name
  const k = ease(span(t, 0.3, 12.5));
  const cam = mix3([0.9, 0.55, 11], [0, 0.06, 4.1], k);
  const hold = span(t, 12.5, 40);
  cam[2] -= hold * 0.6;
  cam[0] += Math.sin(t * 0.13) * 0.12; cam[1] += Math.sin(t * 0.11) * 0.05;
  const s = {
    cam, tgt: [0, 0.02, 0], fov: 1.75 + 0.25 * k,
    reveal: ease(span(t, 7.4, 12.8)),
    glint: span(t, 11.2, 14.2),
    exposure: ease(span(t, 0.3, 2.5)),
  };
  if (rel > 0) {   // scrolled: the clouds roll back over the name and the camera flies on into the storm
    s.reveal *= 1 - ease(Math.min(1, rel / 0.9));
    s.cam = mix3(s.cam, [0, 0.05, 2.2], ease(Math.min(1, rel / 1.2)));
    const far = Math.max(0, rel - 1);
    s.cam[2] -= far * 0.9; s.cam[1] += far * 0.12; s.cam[0] += Math.sin(far * 0.7) * 0.4;
    s.tgt = [s.cam[0] * 0.5, s.cam[1] - 0.05, s.cam[2] - 4];
    s.exposure *= 1 - 0.35 * ease(Math.min(1, rel));
  }
  return s;
}

// ── Playback ──
const credit = document.getElementById('credit'), role = document.getElementById('role'), hint = document.getElementById('hint');
const FREEZE = new URLSearchParams(location.search).get('t');   // for testing: ?t=7 holds the film at 7 s
let T0 = 0;
function start() {
  T0 = performance.now(); extra = []; bolts.clear();
  document.body.classList.remove('open'); void document.body.offsetWidth;
  for (const el of [credit, role, hint]) el.classList.remove('on');
}
// how far down the page we are, in screen heights (0 = the title shot)
const progress = () => scrollY / innerHeight;
addEventListener('keydown', (e) => { if ((e.key === 'r' || e.key === 'R') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { scrollTo(0, 0); start(); } });
// the camera answers the mouse a little, like a hand-held lens
const look = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { look.x = e.clientX / innerWidth - 0.5; look.y = e.clientY / innerHeight - 0.5; });

function frame(now) {
  const t = FREEZE !== null ? +FREEZE : (now - T0) / 1000, rel = progress();
  document.body.classList.toggle('scrolled', rel > 0.04);
  // distant strikes now and then, once the name is out
  if (t > 17 && !extra.some((e) => e[0] > t - 6)) {
    const at = t + 1 + Math.random() * 4, x = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2);
    extra = [[at, x, 1.5 + Math.random(), -3.5, 0.25 + Math.random() * 0.25], [at + 0.15, x, 2, -3.5, 0.2]];
  }
  // titles
  if (t > 0.3) document.body.classList.add('open');
  credit.classList.toggle('on', t > 1.2 && t < 3.8);
  role.classList.toggle('on', t > 14 && rel < 0.04);
  hint.classList.toggle('on', t > 16 && rel < 0.04);

  const s = shot(t, rel), L = lightning(t);
  const jolt = t > 10 ? Math.exp(-(t - 10) * 5) * 0.035 : 0;   // the camera jolts as the strike hits
  s.cam = s.cam.map((v, i) => v + Math.sin(t * (53 + i * 17)) * jolt);
  look.sx += (look.x - look.sx) * 0.04; look.sy += (look.y - look.sy) * 0.04;
  const tgt = [s.tgt[0] + look.sx * 0.2, s.tgt[1] - look.sy * 0.1, s.tgt[2]];
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniform1f(U.uTime, now / 1000);
  gl.uniform3fv(U.uCam, s.cam); gl.uniform3fv(U.uTgt, tgt); gl.uniform1f(U.uFov, s.fov);
  gl.uniform1f(U.uReveal, s.reveal); gl.uniform1f(U.uGlint, s.glint);
  const calm = 1 - 0.6 * ease(Math.min(1, rel));   // softer lightning behind the reading sections
  L.flash *= calm;
  gl.uniform1f(U.uFlash, L.flash); gl.uniform3fv(U.uFlashPos, L.pos);
  // the bolt, projected through the same lens as the shader
  const pts = L.flash > 0.04 ? boltFor(L.key, L.pos).map((P) => project(P, s.cam, tgt, s.fov)) : [];
  const ok = pts.length && pts.every(Boolean);
  gl.uniform1f(U.uBoltI, ok ? Math.min(1, L.flash * 1.6) : 0);
  if (ok) {
    gl.uniform2fv(U['uBolt[0]'], new Float32Array(pts.flat())); gl.uniform1f(U.uBoltN, pts.length);
    const br = boltFor(L.key, L.pos).branch.map((P) => project(P, s.cam, tgt, s.fov));
    if (br.every(Boolean)) { gl.uniform2fv(U['uBranch[0]'], new Float32Array(br.flat())); gl.uniform1f(U.uBranchN, br.length); } else gl.uniform1f(U.uBranchN, 0);
  }
  // the charge in the steel after the strike, and its slow pulse afterwards
  const since = t - 10.0;
  gl.uniform1f(U.uCharge, since > 0 ? Math.exp(-since * 0.8) * 1.4 : 0);
  gl.uniform1f(U.uWave, since > 0 ? since * 2.4 : -1);
  gl.uniform1f(U.uIdle, 0.22 * ease(span(t, 11.5, 14)) * (rel > 0 ? 1 - ease(Math.min(1, rel / 0.8)) : 1));
  gl.uniform1f(U.uNameOn, rel < 1.3 ? 1 : 0);
  gl.uniform2f(U.uHit, 0.05, 0.3);
  gl.uniform1f(U.uRain, ease(span(t, 0.5, 3)));
  gl.uniform1f(U.uExposure, s.exposure * 1.05);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
