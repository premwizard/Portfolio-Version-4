import { me } from './content.js';

// One drop of ink, filmed in four shots. Everything is rendered live: the ink is a 3D density
// field, ray-marched through water with a shaft of light falling through it. The drop lands
// where the name will be; the ink spreads out from there, and the letters condense in its wake.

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

// ── The name, as a soft mask the ink condenses into ──
function nameMask() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 210px Fraunces, Georgia, serif'; x.letterSpacing = '14px';
  x.filter = 'blur(3px)';
  x.fillText(me.name.toUpperCase(), 512, 136);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

const VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1.); gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler3D;
out vec4 o;
uniform vec2 uRes; uniform float uTime, uFov, uDropOn, uSpread, uClear, uRelease, uExposure;
uniform vec3 uCam, uTgt, uDrop;
uniform sampler3D uNoise; uniform sampler2D uName;

const vec3 LDIR = normalize(vec3(.15, 1., -.55));     // the light comes from above and behind
const vec3 LCOL = vec3(.8, .88, 1.);                   // cool moonlight from above
const vec3 VIOLET = vec3(.62, .36, 1.);                // the glow of the deep
const vec3 LDIR2 = normalize(vec3(-.35, -.45, .8));    // a violet light from below and in front
const vec3 B0 = vec3(.25, 4.2, -.9);                  // where the shaft of light starts
const vec3 BD = normalize(vec3(-.06, -1., .16));

vec4 N(vec3 p){ return texture(uNoise, p * .125); }
float fbm(vec3 p){ return N(p).r * .5 + N(p * 2.07).g * .3 + N(p * 4.3).b * .2; }

float beam(vec3 p){
  vec3 v = p - B0; float a = dot(v, BD);
  float r = length(v - BD * a), w = .16 + .055 * a;
  float shafts = .65 + .35 * N(vec3(p.x * 2.2, p.y * .25 - uTime * .05, p.z * 2.2)).a;
  return exp(-r * r / (w * w)) * smoothstep(0., 1.2, a) * shafts;
}

// the ink: higher is denser; at or below zero is clear water
float ink(vec3 p){
  float t = uTime, f = -1.;

  // the falling drop, with a short tail
  if (uDropOn > .001) {
    vec3 q = p - uDrop; if (q.y > 0.) q.y *= .32;
    f = max(f, (1. - length(q) / .06) * 4. * uDropOn - (1. - uDropOn));
  }
  if (uSpread < .001) return f;

  // where it landed, the ink spreads outward: big rolling eddies, then curling tendrils on top
  vec3 w1 = N(p * .45 + vec3(0., t * .035, t * .02)).rgb - .5;
  vec3 w2 = N(p * 1.4 - vec3(t * .05, 0., t * .03)).gbr - .5;
  float front = uSpread * 2.35;
  float detail = fbm((p + w1 * .9 + w2 * .3) * 3.3) + N(p * 9. + w2 * 2.).a * .22;

  // behind the front the ink calms and draws together into the letters; ahead of it, clear water
  float rL = length(vec2(p.x, p.y * 2.4));
  float k = smoothstep(front - .05, front - .95, rL) * (1. - uRelease);
  vec3 q = p + w1 * mix(.95, .025, k) + w2 * mix(.35, .015, k);
  q.y += uRelease * uRelease * .6;
  vec2 uv = (q.xy - vec2(-1.75, -.44)) / vec2(3.5, .875);
  float m = (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) ? texture(uName, uv).r : 0.;
  m = smoothstep(.18, .95, m + (detail - .55) * .55);           // ragged, wispy edges, like ink in water
  float slab = smoothstep(.16, .0, abs(q.z) + (detail - .55) * .3);
  float name = (m * slab * (.7 + .6 * detail) - .38) * 1.9;
  name = mix(name, -1., smoothstep(.35, 1., uRelease));

  // the cloud: thickest at the rolling front, a thin haze behind it that clears as the name settles
  vec3 c = p + w1 * .95 + w2 * .35;
  float rc = length(vec3(c.x, c.y * 2.4, c.z * 1.7));
  float band = exp(-pow((rc - front) / (.16 + .18 * uSpread), 2.));
  float haze = smoothstep(front + .1, front - .4, rc) * (1. - uClear);
  float body = band + haze * .35;                                 // the cloud only exists where the ink has reached
  float cloud = body * (.55 + (detail - .5) * 3.) * (1. - uClear * .92) - .18;
  cloud = max(cloud, (m * slab * (.6 + (detail - .5) * 3.) - .2) * uRelease * (1. - smoothstep(.5, 1., uRelease)));          // released, the name turns back into cloud

  return max(f, max(mix(-1., name, k), cloud));
}

vec2 box(vec3 ro, vec3 rd){
  vec3 inv = 1. / rd, t0 = (vec3(-3., -1.8, -2.) - ro) * inv, t1 = (vec3(3., 4.2, 2.) - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  return vec2(max(max(tn.x, tn.y), tn.z), min(min(tf.x, tf.y), tf.z));
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (12.566 * pow(1. + g2 - 2. * g * c, 1.5)); }

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 f = normalize(uTgt - uCam), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
  vec3 rd = normalize(f * uFov + uv.x * r + uv.y * u);

  // deep water: near black, a little teal, lighter toward the surface
  vec3 bg = mix(vec3(.004, .005, .018), vec3(.025, .03, .085), smoothstep(-.3, .9, rd.y));
  bg += VIOLET * (.03 * pow(max(dot(rd, normalize(vec3(-.8, -.25, -.55))), 0.), 6.) + .02 * pow(max(dot(rd, normalize(vec3(.9, .1, -.4))), 0.), 9.));
  vec3 col = vec3(0.); float T = 1.;
  float phase = hg(dot(rd, LDIR), .6) * 2.5;                          // light glows through ink seen against it
  vec2 tb = box(uCam, rd);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));   // smooth, steady dither
  float t = max(tb.x, 0.) + ign * .03;
  for (int i = 0; i < 190; i++) {
    if (t > tb.y || T < .01) break;
    vec3 p = uCam + rd * t;
    float d = ink(p), bl = beam(p);
    float dt = d < -.45 ? .09 : .026;
    col += T * LCOL * bl * .13 * dt;                                // light scattered by the water itself
    if (d > 0.) {
      float dens = d * 7.;
      float toward = max(ink(p + LDIR * .07), 0.) * 7.;             // how much ink lies between here and the light
      float sun = exp(-toward * .35) * (1. - exp(-dens * .9));       // with a little extra glow where ink is thin
      float under = exp(-max(ink(p + LDIR2 * .07), 0.) * 7. * .35) * (1. - exp(-dens * .9));
      vec3 lit = LCOL * sun * (.1 + bl * (2.2 + phase)) + VIOLET * under * .28 + vec3(.006, .008, .02);
      lit += VIOLET * exp(-dens * .5) * .05;                       // thin ink glows faintly, like something alive
      float a = 1. - exp(-dens * dt);
      col += T * a * lit * vec3(.34, .33, .36);
      T *= 1. - a;
    }
    t += dt;
  }
  col += T * bg;

  col = aces(col * uExposure);
  col = pow(col, vec3(.4545));
  vec2 q = gl_FragCoord.xy / uRes;
  col *= .8 + .2 * pow(16. * q.x * q.y * (1. - q.x) * (1. - q.y), .25);   // a gentle lens falloff
  o = vec4(col, 1.);
}`;

function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const U = {}; for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(prog, i).name; U[n] = gl.getUniformLocation(prog, n); }

await document.fonts.load('800 100px Fraunces').catch(() => {});
gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, noiseVolume()); gl.uniform1i(U.uNoise, 0);
gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nameMask()); gl.uniform1i(U.uName, 1);

// Render at screen size (one pixel per CSS pixel); only very large screens are scaled down a little
function resize() {
  const s = Math.min(1, Math.sqrt(1500000 / (innerWidth * innerHeight)));
  canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s);
  gl.viewport(0, 0, canvas.width, canvas.height);
}
addEventListener('resize', resize); resize();

// ── The shot list ──
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const span = (t, a, b) => clamp01((t - a) / (b - a));
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function shot(t, rel) {
  const s = { dropOn: 0, drop: [0, 0, 0], spread: 0, clear: 0, cam: [0, 0, 4], tgt: [0, 0, 0], fov: 1.8, exposure: 1 };
  // SHOT 1 · a single drop sinks through the light, in slow motion; the camera follows it down to where it lands
  const fall = span(t, 0.6, 4.2);
  const y = 2.6 - 2.55 * (fall * 0.5 + ease(fall) * 0.5);
  s.drop = [0, y, 0];
  s.dropOn = 1 - span(t, 4.1, 4.7);
  // it lands and spreads; the name condenses behind the spreading edge; then the leftover haze clears
  s.spread = easeOut(span(t, 4.1, 12.5));
  s.clear = ease(span(t, 10.5, 15));
  if (t < 4.6) {
    s.cam = [0.5 - 0.12 * fall, y + 0.3, 1.45]; s.tgt = [0, y - 0.05, 0]; s.fov = 2.5;
    s.exposure = ease(span(t, 0.2, 2.2));
  }
  // SHOT 2 · the bloom: the camera eases back as the ink rolls outward
  else if (t < 8.4) {
    const k = ease(span(t, 4.6, 8.4));
    s.cam = mix3([0.15, 0.32, 1.9], [0.05, 0.22, 3.5], k); s.tgt = [0, 0.02, 0]; s.fov = 1.9;
  }
  // SHOT 3 · cut: low and close, drifting sideways along the letters as they draw together
  else if (t < 12.6) {
    const k = ease(span(t, 8.4, 12.6));
    s.cam = mix3([-1.9, -0.25, 1.6], [0.8, -0.05, 2.1], k); s.tgt = mix3([-0.7, 0, 0], [0.2, 0, 0], k); s.fov = 1.7;
  }
  // SHOT 4 · pull back: the name hangs in the light
  else {
    const k = ease(span(t, 12.6, 17));
    s.cam = mix3([0.5, 0.05, 2.4], [0, 0.04, 4.3], k); s.tgt = [0, 0, 0]; s.fov = 1.7 + 0.35 * k;
    s.cam[0] += Math.sin(t * 0.21) * 0.08; s.cam[1] += Math.sin(t * 0.17) * 0.04;
  }
  // released: the camera eases in as the name comes apart
  if (rel > 0) s.cam = mix3(s.cam, [0, 0.1, 3.0], ease(rel / 4));
  return s;
}

// ── Playback ──
const credit = document.getElementById('credit'), role = document.getElementById('role'), hint = document.getElementById('hint');
let T0 = 0, releasedAt = 0;
const FREEZE = new URLSearchParams(location.search).get('t');   // for testing: ?t=7 holds the film at 7 s
function start() {
  T0 = performance.now(); releasedAt = 0;
  document.body.classList.remove('open'); void document.body.offsetWidth;
  for (const el of [credit, role, hint]) el.classList.remove('on');
}
function release() { if (!releasedAt && (performance.now() - T0) / 1000 > 12) { releasedAt = performance.now(); role.classList.remove('on'); hint.classList.remove('on'); } }
addEventListener('wheel', (e) => e.deltaY > 0 && release(), { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'r' || e.key === 'R') start(); if (e.key === 'ArrowDown' || e.key === ' ') release(); });
let ty = null;
addEventListener('touchstart', (e) => (ty = e.touches[0].clientY), { passive: true });
addEventListener('touchmove', (e) => { if (ty !== null && ty - e.touches[0].clientY > 60) release(); }, { passive: true });
// the camera answers the mouse a little, like a hand-held lens
const look = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', (e) => { look.x = e.clientX / innerWidth - 0.5; look.y = e.clientY / innerHeight - 0.5; });

function frame(now) {
  const t = FREEZE !== null ? +FREEZE : (now - T0) / 1000, rel = releasedAt ? (now - releasedAt) / 1000 : 0;
  if (rel > 7) start();
  // titles
  if (t > 0.3) document.body.classList.add('open');
  credit.classList.toggle('on', t > 1.0 && t < 3.4);
  if (t > 14 && !releasedAt) role.classList.add('on');
  if (t > 16 && !releasedAt) hint.classList.add('on');

  const s = shot(t, rel);
  look.sx += (look.x - look.sx) * 0.04; look.sy += (look.y - look.sy) * 0.04;
  const tgt = [s.tgt[0] + look.sx * 0.18, s.tgt[1] - look.sy * 0.1, s.tgt[2]];
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniform1f(U.uTime, now / 1000);
  gl.uniform3fv(U.uCam, s.cam); gl.uniform3fv(U.uTgt, tgt); gl.uniform1f(U.uFov, s.fov);
  gl.uniform3fv(U.uDrop, s.drop); gl.uniform1f(U.uDropOn, s.dropOn);
  gl.uniform1f(U.uSpread, s.spread); gl.uniform1f(U.uClear, s.clear);
  gl.uniform1f(U.uRelease, clamp01(rel / 4.5)); gl.uniform1f(U.uExposure, s.exposure * 1.15);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
