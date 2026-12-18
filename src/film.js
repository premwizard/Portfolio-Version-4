import { me } from './content.js';

// A title reveal through a thunderstorm. Everything is rendered live in one shader:
// volumetric storm clouds lit by the moon and by lightning inside them, and the name as solid
// dark glass, traced from a distance field. The camera pushes through the clouds as they part.

document.getElementById('role').textContent = me.roles.slice(0, 2).join(' · ');
document.title = `${me.name}: ${me.roles.slice(0, 2).join(' & ')}`;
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
  const tw = x.measureText(me.title.toUpperCase()).width;
  if (tw > W * 0.92) { size *= (W * 0.92) / tw; x.font = `700 ${size}px Cinzel, Georgia, serif`; x.letterSpacing = `${size * 0.08}px`; }
  x.fillText(me.title.toUpperCase(), W / 2, H * 0.53);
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
uniform vec2 uRes, uName; uniform float uTime, uFov, uReveal, uFlash, uGlint, uExposure, uRain, uBoltN, uBoltI, uNameOn;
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
  float billow = 1. - abs(N(q * 4.2 + w * 2.).a * 2. - 1.);              // rounded, cauliflower lumps
  float d = fbm(q + w * 1.3) + billow * .28 + N(q * 8.3 + w * 3.).b * .13 - .5;
  // until the clouds part, a dense bank hides the name
  d += (1. - uReveal) * .9 * smoothstep(2.6, .2, length(p.xy * vec2(.42, 1.))) * smoothstep(-1.4, .3, p.z) * smoothstep(3.4, 1.2, p.z);
  d -= smoothstep(2.6, 4.2, p.y) * .4 + smoothstep(-2.2, -3.6, p.y) * .4;  // a ceiling and a floor
  // the clouds part around the name and along the camera's path
  float r = length(vec2(p.x * .4, (p.y - .05) * 1.05));
  float open = uReveal * smoothstep(-1.6, -.4, p.z) * (1. - smoothstep(.55 + .6 * uReveal, 1.9 + .9 * uReveal, r + (N(p * .7).a - .5) * .9));
  return (d - open * .9) * 4.5;   // firmer edges: clouds with shape, not fog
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

// one layer of rain. Fewer drops, each one drawn with care: a hair-thin bright core with a faint
// glow of scattered light round it, a rounder, brighter bead at the falling head, a tail that thins
// and fades, light rippling along its length, and every column falling at its own speed.
// w: width in pixels, lk: streak length, dens: share of cells with a drop, blur: defocus in pixels (near drops)
float rain(vec2 uv, float sc, float v, float w, float lk, float dens, float blur){
  float slant = .2 + .06 * sin(uTime * .21) + .03 * sin(uTime * 1.3 + uv.y);
  uv.x += uv.y * slant;
  float cy = 1. / (sc * .08);                                      // cell height, in screen units
  float col = floor(uv.x * sc), hc = fract(sin(col * 78.233) * 43758.5);
  vec2 g = vec2(uv.x * sc, (uv.y + uTime * v * (.85 + .3 * hc)) / cy);   // each column at its own speed
  g.y += hc * 7.;                                                  // and its own phase: no rows
  vec2 id = floor(g), f = fract(g);
  float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(h * 91.7), h3 = fract(h * 53.3);
  if (h < 1. - dens) return 0.;
  float len = (.3 + .5 * h2) * lk, y0 = h3 * (1. - len), x = .2 + .6 * fract(h * 17.3);
  float px = abs(f.x - x) / sc * uRes.y;                           // distance from the drop's axis, in pixels
  float a = (f.y - y0) / len;                                      // 0 at the head (falling down), 1 at the tail
  if (a < -.08 || a > 1.) return 0.;
  float tail = 1. - clamp(a, 0., 1.);
  float wid = w * (.45 + .55 * tail) + blur;                       // thinner toward the tail, wider when out of focus
  float core = smoothstep(wid, wid * .2, px);
  float glow = exp(-px / (wid * 2.2 + 1.)) * .22;                  // light scattered round the drop
  float body = smoothstep(-.02, .06, a) * pow(tail, 1.5);
  float bead = exp(-pow(a * len * 9., 2.) - px * px / (wid * wid * 1.6)) * .9;   // the drop itself, at the head
  float ripple = .78 + .22 * sin(a * 34. + h * 60. + uTime * 24.);  // light catching its moving surface
  return ((core + glow) * body * ripple + bead) * (.4 + .6 * h2) / (1. + blur * .45);
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

// the storm along a ray: colour gathered, and how much light still gets through (a).
// cheap: one shadow sample fewer, for rays seen through the glass
vec4 storm(vec3 ro, vec3 rd, float s, float end, int steps, bool cheap){
  vec3 col = vec3(0.); float T = 1.;
  for (int i = 0; i < steps; i++) {
    if (s > end || T < .015) break;
    vec3 p = ro + rd * s;
    float d = clouds(p);
    float dt = (d < -.4 ? .3 : .12) * (cheap ? 2. : 1.);
    if (d > 0.) {
      // how much cloud lies between here and the moon: two samples along the way
      float shadow = cheap ? exp(-max(clouds(p + MOON * .4), 0.) * 1.4)
                           : exp(-(max(clouds(p + MOON * .22), 0.) * .6 + max(clouds(p + MOON * .65), 0.) * 1.1));
      float powder = 1. - exp(-d * 1.8);                                        // dense cores stay dark; edges glow
      float sky = mix(.35, 1., smoothstep(-2., 3., p.y));                       // undersides darker than tops
      float fd = length(p - uFlashPos);
      vec3 c = vec3(.006, .007, .011) * sky
             + vec3(.46, .51, .62) * pow(shadow, 1.4) * powder * sky * 1.25                                   // moonlit tops and edges
             + vec3(.5, .55, .66) * pow(shadow, 3.) * (1. - powder) * sky * .14                    // silver where thin edges catch the moon
             + vec3(.82, .86, 1.) * uFlash * (3.3 / (1. + fd * fd * 1.3) + .04) * (.3 + .7 * shadow) * powder;   // lightning glowing inside it
      float a = (1. - exp(-d * dt * 2.6)) * smoothstep(.4, 2.2, length(p - uCam));   // no fog right in front of the lens
      col += T * a * c;
      T *= 1. - a;
    }
    s += dt;
  }
  return vec4(col, T);
}
vec3 skyFar(vec3 rd){ return mix(vec3(.008, .009, .013), vec3(.045, .05, .065), smoothstep(-.4, .8, rd.y)) + vec3(.6, .65, .8) * uFlash * .02; }

// rain on the glass: drops sliding down the front of the letters, each leaving a thin wet trail,
// and small beads that stay put. Returns how the surface bends (xy) and where water is (z).
float hsh(float x){ return fract(sin(x * 91.345) * 47453.53); }
vec3 glassRain(vec2 q){
  vec2 bend = vec2(0.); float wet = 0.;
  for (int k = 0; k < 2; k++) {                                     // two staggered sets of columns
    float cols = 15. + float(k) * 7., cx = floor(q.x * cols + float(k) * .5);
    float h = hsh(cx + float(k) * 13.1), h2 = hsh(cx * 1.7 + 3.3 + float(k));
    if (h < .35) continue;                                          // not every column has a drop
    float x0 = (cx + .25 + .5 * h2 - float(k) * .5) / cols;
    float yd = .6 - fract(uTime * (.035 + .06 * h) + h * 7.) * 1.25;   // slides down, then a new one starts above
    x0 += sin(q.y * 9. + h * 20.) * .004;                           // drops wander as they run
    float r = .016 + .012 * h2;
    vec2 d = vec2(q.x - x0, (q.y - yd) * .8);
    float m = smoothstep(r, r * .55, length(d));
    bend += d / r * m * 1.1;
    wet = max(wet, m);
    float tr = smoothstep(.0035, .0, abs(q.x - x0)) * step(yd, q.y) * exp(-(q.y - yd) * 5.);   // the trail it leaves
    bend.x += sign(q.x - x0) * tr * .25; wet = max(wet, tr * .6);
  }
  vec2 g = q * 38., id = floor(g), f = fract(g) - .5;               // small beads
  float hb = fract(sin(dot(id, vec2(41.3, 289.1))) * 43758.5);
  if (hb > .78) {
    vec2 c = f - (vec2(fract(hb * 13.), fract(hb * 29.)) - .5) * .5;
    float rb = .12 + .14 * fract(hb * 7.), mb = smoothstep(rb, rb * .5, length(c));
    bend += c / rb * mb * .7; wet = max(wet, mb);
  }
  return vec3(bend, wet);
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 f = normalize(uTgt - uCam), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
  vec3 rd = normalize(f * uFov + uv.x * r + uv.y * u);

  // 1. find the name, if this ray meets it
  float th = 1e9, t = 0., md = 1e9;   // md: how close the ray came to the letters, for their glow
  for (int i = 0; i < 110; i++) {
    if (uNameOn < .5) break;   // past the hero: no name to find
    float d = sdName(uCam + rd * t);
    md = min(md, d);
    if (d < .0008) { th = t; break; }
    t += d * .9;
    if (t > 14.) break;
  }

  // 2. march the storm up to it
  vec4 st = storm(uCam, rd, .05 + ign * .15, min(th, 16.), 140, false);
  vec3 col = st.rgb; float T = st.a;

  if (T < .02) T = 0.;   // fully clouded: nothing behind (bright highlights on the glass must not bleed through)

  // 3. what lies beyond: the glass name, or the dark sky
  vec3 far;
  if (th < 1e8) {
    vec3 p = uCam + rd * th, n = nameNormal(p), v = -rd;
    float face = smoothstep(.55, .95, n.z);
    vec3 wet = glassRain(p.xy);
    n = normalize(n + vec3(wet.xy * .9, 0.) * face);                         // water on the face bends the light
    float F = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);                   // glass: a mirror only at grazing angles
    // what it reflects: the storm, dark with a pale band above, and the lightning
    vec3 rf = reflect(rd, n);
    vec3 env = mix(vec3(.015, .017, .024), vec3(.5, .54, .62), smoothstep(-.1, .7, rf.y));
    env += vec3(.85, .9, 1.) * uFlash * 1.6 * pow(max(dot(rf, normalize(uFlashPos - p)), 0.), 3.);
    vec3 key = normalize(vec3(-.5, .7, .9));
    vec3 refl = env + vec3(.9, .94, 1.) * pow(max(dot(rf, key), 0.), 90.) * 3.;
    vec3 lp = vec3(mix(-5., 5., uGlint), 1.6, 3.), hv = normalize(normalize(lp - p) + v);   // the glint that sweeps across
    refl += vec3(1., .97, .92) * (pow(max(dot(n, hv), 0.), 120.) * 9. + pow(max(dot(n, hv), 0.), 18.) * .3) * smoothstep(0., .15, uGlint) * smoothstep(1., .85, uGlint);
    // what it lets through: into the letter, out of its flat back, and on into the storm behind
    vec3 r1 = refract(rd, n, 1. / 1.5);
    float thick = .15 / max(abs(r1.z), .22);                                   // longer paths through the bevels
    vec3 r2 = refract(r1, vec3(0., 0., 1.), 1.5);
    bool tir = dot(r2, r2) < .5;                                               // trapped inside: total internal reflection
    if (tir) r2 = reflect(r1, vec3(0., 0., 1.));
    vec3 pe = p + r1 * thick;
    vec4 bg = storm(pe, r2, .02, 10., 44, true);
    vec3 behind = bg.rgb + bg.a * skyFar(r2);
    vec3 smoke = exp(-thick * vec3(6.8, 5.9, 5.));                             // smoked glass, a little cooler in the thick parts
    vec3 trans = behind * smoke * (tir ? .4 : 1.9);
    far = mix(trans, refl, F);
    // the edges hold light: a thin bright line along the bevels, and the flash caught inside them
    float rim = pow(1. - face, 3.) * (1. - F);
    far += vec3(.32, .36, .44) * rim * .18 + vec3(.75, .82, 1.) * uFlash * rim * .9;
    // water on the face: a dark rim and a bright point where each drop catches the light
    far += vec3(.85, .9, 1.) * wet.z * face * pow(max(dot(n, key), 0.), 24.) * .6;
  } else {
    far = skyFar(rd);
  }
  col += T * far;

  // the letters glow: a soft halo that follows their shapes, dimmed where cloud hangs in front,
  // brighter for a moment when the lightning flashes
  if (md < 1.) {
    float halo = exp(-md * 48.) * 1.1 + exp(-md * 12.) * .4;           // a tight bright edge, and a wide soft bloom
    col += vec3(.5, .68, 1.) * halo * uReveal * (.25 + .75 * T) * (.3 + uFlash * 1.2) * (th < 1e8 ? .06 : 1.);   // around the letters, not on their faces
  }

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
    col += uBoltI * (vec3(.92, .95, 1.) * (smoothstep(.0022, 0., bd) * 3.4 + smoothstep(.0012, 0., bb) * 1.6)   // white-hot core
                   + vec3(.62, .7, 1.) * (.004 / (bd + .006) + .0014 / (bb + .005))                                 // the air glowing round it
                   + vec3(.5, .5, .9) * (.02 / (bd + .05) + .006 / (bb + .05)) * .35);                              // wide violet halo
  }
  // rain, in three depths, catching the light when it flashes
  // four depths, far to near; the nearest falls past out of focus. Far fewer drops than before.
  float drops = rain(uv, 230., .72, .8, 1., .09, 0.) * .06 + rain(uv + .31, 120., 1.0, 1.1, .85, .07, 0.) * .085
              + rain(uv + .67, 60., 1.45, 1.6, .6, .05, 0.) * .1 + rain(uv + .13, 24., 2.3, 2.6, .35, .03, 5.) * .12;
  float back = dot(col, vec3(.3, .5, .2));                       // drops show up where the sky behind them is lit
  col += vec3(.62, .67, .78) * drops * (.4 + min(back, .15) * 2. + uFlash * 3.) * uRain;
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
// a real strike: a faint leader steps down for ~70 ms, then the return stroke flashes and flickers unevenly
function lightning(t) {
  let best = 0, pos = [0, 0, -3], sheet = false, first = 0;
  const all = STRIKES.concat(extra);
  for (const [at, x, y, z, k, noBolt] of all) {
    if (t < at || t > at + 1.2) continue;
    const a = t - at;
    const v = k * Math.exp(-a * 8) * (0.7 + 0.18 * Math.sin(a * 97) + 0.12 * Math.sin(a * 211 + x));
    if (v > best) { best = v; pos = [x, y, z]; sheet = !!noBolt; }
  }
  // when did this bolt's first stroke start? the leader grows from then
  for (const [at, x, y, z] of all) if (x === pos[0] && y === pos[1] && z === pos[2] && at <= t && t - at < 1.5) { first = at; break; }
  const lead = Math.min(1, (t - first) / 0.07);
  if (lead < 1) best *= 0.12;
  return { flash: best, pos, key: pos.join(','), sheet, lead };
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
    if (rel > 1.3) {
      // the name is gone: the clouds part again into a lit canyon, and the camera drifts through it with the page
      const far = rel - 1.3;
      s.reveal = 0.95 * ease(far / 0.7);
      s.cam = mix3(s.cam, [Math.sin(far * 0.5) * 0.5, 0.1 + Math.sin(far * 0.37) * 0.15, 4.4], ease(far / 0.7));
      s.tgt = [Math.sin(far * 0.5 + 0.6) * 0.8, 0.15 + Math.sin(far * 0.3) * 0.25, 0];
    }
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
addEventListener('replay', () => { scrollTo({ top: 0, behavior: 'instant' }); start(); });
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
    const y = 1.5 + Math.random();
    if (Math.random() < 0.55) extra = [[at, x, y, -3.5, 0.3 + Math.random() * 0.25], [at + 0.11, x, y, -3.5, 0.2], [at + 0.27, x, y, -3.5, 0.24]];
    else { const sx = (Math.random() - 0.5) * 8, sy = 1 + Math.random() * 1.8;   // sheet lightning: the cloud lights from inside, no bolt
      extra = [[at, sx, sy, -4, 0.35, 1], [at + 0.08, sx + 0.6, sy, -4, 0.25, 1], [at + 0.2, sx - 0.4, sy + 0.3, -4, 0.3, 1], [at + 0.45, sx, sy, -4, 0.15, 1]]; }
  }
  // titles
  if (t > 0.3) document.body.classList.add('open');
  credit.classList.toggle('on', t > 1.2 && t < 3.8);
  role.classList.toggle('on', t > 14 && rel < 0.04);
  hint.classList.toggle('on', t > 16 && rel < 0.04);

  if (rel > 1.2) { requestAnimationFrame(frame); return; }   // storm hidden behind the black sections: don't draw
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
  let pts = L.flash > 0.004 && !L.sheet ? boltFor(L.key, L.pos).map((P) => project(P, s.cam, tgt, s.fov)) : [];
  if (pts.length && L.lead < 1) pts = pts.slice(0, Math.max(2, Math.ceil(pts.length * L.lead)));   // the leader still stepping down
  const ok = pts.length && pts.every(Boolean);
  gl.uniform1f(U.uBoltI, ok ? (L.lead < 1 ? 0.35 : Math.min(1, L.flash * 1.6)) : 0);
  if (ok) {
    gl.uniform2fv(U['uBolt[0]'], new Float32Array(pts.flat())); gl.uniform1f(U.uBoltN, pts.length);
    const br = L.lead < 1 ? [null] : boltFor(L.key, L.pos).branch.map((P) => project(P, s.cam, tgt, s.fov));
    if (br.every(Boolean)) { gl.uniform2fv(U['uBranch[0]'], new Float32Array(br.flat())); gl.uniform1f(U.uBranchN, br.length); } else gl.uniform1f(U.uBranchN, 0);
  }
  gl.uniform1f(U.uNameOn, rel < 1.3 ? 1 : 0);
  gl.uniform1f(U.uRain, ease(span(t, 0.5, 3)));
  gl.uniform1f(U.uExposure, s.exposure * 1.05);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
start();
requestAnimationFrame(frame);
