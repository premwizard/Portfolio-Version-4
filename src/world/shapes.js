import * as THREE from 'three';

// Seeded random so the twin is the same on every visit.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ── Stage 2: embedding space, one cluster per skill group ──
export function embedding(N, groups) {
  const K = groups.length;
  const centers = [];
  for (let k = 0; k < K; k++) {
    const a = (k / K) * Math.PI * 2 + 0.4;
    centers.push(new THREE.Vector3(Math.cos(a) * 3.4, (k % 2 ? 1 : -1) * 0.9 + Math.sin(a * 1.7) * 0.5, Math.sin(a) * 2.4));
  }
  const pos = new Float32Array(N * 3), cluster = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let p;
    if (rnd() < 0.12) { // unlabelled points drifting between clusters
      p = new THREE.Vector3(gauss() * 3, gauss() * 1.6, gauss() * 2.4); cluster[i] = -1;
    } else {
      const k = i % K; cluster[i] = k;
      const s = 0.45 + rnd() * 0.35;
      p = centers[k].clone().add(new THREE.Vector3(gauss() * s * 1.3, gauss() * s * 0.8, gauss() * s));
    }
    pos.set([p.x, p.y, p.z], i * 3);
  }
  return { pos, cluster, centers };
}

// ── Stage 3: a feed-forward network; nodes are dense balls, edges are dotted lines ──
export function network(N, layers = [5, 9, 12, 9, 4]) {
  const nodes = [];
  layers.forEach((n, l) => {
    for (let j = 0; j < n; j++) {
      const x = (l / (layers.length - 1) - 0.5) * 8.4;
      const y = (j - (n - 1) / 2) * 0.62;
      const z = Math.sin(j * 1.3 + l) * 0.35;
      nodes.push({ l, p: new THREE.Vector3(x, y, z) });
    }
  });
  const edges = [];
  for (const a of nodes) for (const b of nodes) if (b.l === a.l + 1) edges.push([a.p, b.p]);
  const pos = new Float32Array(N * 3), edge = new Float32Array(N * 2);
  const nodeShare = 0.28;
  for (let i = 0; i < N; i++) {
    if (i < N * nodeShare) {
      const nd = nodes[i % nodes.length];
      const d = new THREE.Vector3(gauss(), gauss(), gauss()).normalize().multiplyScalar(0.07 + rnd() * 0.06);
      const p = nd.p.clone().add(d);
      pos.set([p.x, p.y, p.z], i * 3);
      edge.set([-1, 0], i * 2);
    } else {
      const e = Math.floor(rnd() * edges.length), t = rnd();
      const p = edges[e][0].clone().lerp(edges[e][1], t);
      pos.set([p.x + gauss() * 0.008, p.y + gauss() * 0.008, p.z + gauss() * 0.008], i * 3);
      edge.set([e, t], i * 2);
    }
  }
  return { pos, edge, nodes, edgeCount: edges.length, layers };
}

// ── Stage 4: a loss surface with a real gradient-descent path across it ──
export const loss = (x, z) => 1.7 * (1 - Math.exp(-(x * x + z * z) / 13)) + 0.32 * Math.sin(x * 1.25) * Math.cos(z * 1.05) + 0.18 * Math.sin(x * 0.55 + z * 0.8) - 1.4;
export function landscape(N, nCheckpoints) {
  // descend from a far corner
  let x = 3.5, z = -3.1;
  const path = [];
  const h = 0.001;
  for (let k = 0; k < 900; k++) {
    path.push(new THREE.Vector3(x, loss(x, z), z));
    const gx = (loss(x + h, z) - loss(x - h, z)) / (2 * h), gz = (loss(x, z + h) - loss(x, z - h)) / (2 * h);
    const lr = 0.09;
    x -= lr * gx + Math.sin(k * 0.21) * 0.012; z -= lr * gz + Math.cos(k * 0.17) * 0.012; // a little SGD noise
    if (Math.hypot(gx, gz) < 0.003 && k > 200) break;
  }
  const pos = new Float32Array(N * 3), trail = new Float32Array(N);
  const trailN = Math.floor(N * 0.05);
  for (let i = 0; i < N; i++) {
    if (i < trailN) {
      const f = (i / trailN) * (path.length - 1);
      const a = path[Math.floor(f)], b = path[Math.min(path.length - 1, Math.floor(f) + 1)];
      const p = a.clone().lerp(b, f % 1);
      pos.set([p.x + gauss() * 0.02, p.y + 0.03 + Math.abs(gauss()) * 0.02, p.z + gauss() * 0.02], i * 3);
      trail[i] = i / trailN;
    } else {
      const px = (rnd() * 2 - 1) * 4.3, pz = (rnd() * 2 - 1) * 4.3;
      pos.set([px, loss(px, pz), pz], i * 3);
      trail[i] = -1;
    }
  }
  const checkpoints = [];
  // evenly spaced along the path's length, not its steps (descent slows near the minimum)
  const cum = [0];
  for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + path[k].distanceTo(path[k - 1]));
  const total = cum[cum.length - 1];
  for (let c = 0; c < nCheckpoints; c++) {
    const target = total * (0.1 + 0.9 * (nCheckpoints === 1 ? 1 : c / (nCheckpoints - 1)));
    let k = 0; while (k < cum.length - 1 && cum[k] < target) k++;
    checkpoints.push(path[k].clone());
  }
  return { pos, trail, path, checkpoints };
}

// ── Stage 5: a human bust from a signed distance field ──
const v = new THREE.Vector3();
function ell(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx, y = (py - cy) / ry, z = (pz - cz) / rz;
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const x2 = x / rx, y2 = y / ry, z2 = z / rz;
  const k1 = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2) || 1e-6;
  return (k0 * (k0 - 1)) / k1;
}
function cap(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
const sph = (px, py, pz, cx, cy, cz, r) => Math.hypot(px - cx, py - cy, pz - cz) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

export function bustSDF(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 0.28, -0.06, 0.76, 0.88, 0.86);           // cranium
  d = smin(d, ell(x, y, z, 0, -0.12, 0.2, 0.6, 0.76, 0.6), 0.2);     // face mass
  d = smin(d, ell(x, y, z, 0, -0.6, 0.18, 0.47, 0.32, 0.5), 0.22);   // jaw
  d = smin(d, ell(x, y, z, 0, -0.83, 0.44, 0.19, 0.15, 0.17), 0.12); // chin
  d = smin(d, ell(ax, y, z, 0.36, -0.22, 0.5, 0.22, 0.2, 0.2), 0.14); // cheekbones
  d = smin(d, cap(x, y, z, -0.34, 0.23, 0.66, 0.34, 0.23, 0.66, 0.085), 0.1); // brow
  d = smin(d, cap(x, y, z, 0, 0.08, 0.76, 0, -0.24, 0.93, 0.075), 0.08);      // nose bridge
  d = smin(d, sph(x, y, z, 0, -0.27, 0.9, 0.1), 0.06);                        // nose tip
  d = smin(d, sph(ax, y, z, 0.09, -0.31, 0.84, 0.065), 0.05);                 // nostrils
  d = smax(d, -sph(ax, y, z, 0.27, 0.06, 0.8, 0.15), 0.08);                   // eye sockets
  d = smin(d, sph(ax, y, z, 0.265, 0.055, 0.66, 0.125), 0.02);                // eyes
  d = smin(d, ell(x, y, z, 0, -0.49, 0.72, 0.22, 0.055, 0.1), 0.06);          // upper lip
  d = smin(d, ell(x, y, z, 0, -0.585, 0.7, 0.2, 0.06, 0.1), 0.06);            // lower lip
  d = smin(d, ell(ax, y, z, 0.76, -0.04, -0.06, 0.09, 0.25, 0.16), 0.06);     // ears
  d = smin(d, cap(x, y, z, 0, -0.7, -0.08, 0, -1.55, -0.06, 0.34), 0.25);     // neck
  d = smin(d, cap(x, y, z, -1.25, -1.72, -0.1, 1.25, -1.72, -0.1, 0.33), 0.4); // shoulders
  d = smin(d, ell(x, y, z, 0, -2.15, 0.02, 1.3, 0.62, 0.56), 0.3);            // chest
  d = smax(d, -(y + 2.35), 0.05);                                             // flat base
  return d;
}

export function bust(N) {
  const pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3);
  const g = (x, y, z) => {
    const e = 0.003;
    v.set(bustSDF(x + e, y, z) - bustSDF(x - e, y, z), bustSDF(x, y + e, z) - bustSDF(x, y - e, z), bustSDF(x, y, z + e) - bustSDF(x, y, z - e));
    return v.normalize();
  };
  let i = 0, guard = 0;
  while (i < N && guard++ < N * 400) {
    let x = (rnd() * 2 - 1) * 1.7, y = -2.4 + rnd() * 3.6, z = -1.05 + rnd() * 2.2;
    const d = bustSDF(x, y, z);
    if (Math.abs(d) > 0.05) continue;
    // keep more detail where it matters: the face
    const face = z > 0.15 && y > -1.0 && y < 0.6;
    if (!face && rnd() > (y < -1.2 ? 0.35 : 0.6)) continue;
    for (let k = 0; k < 2; k++) { const dd = bustSDF(x, y, z); const n = g(x, y, z); x -= n.x * dd; y -= n.y * dd; z -= n.z * dd; }
    pos.set([x, y, z], i * 3);
    const n = g(x, y, z); nrm.set([n.x, n.y, n.z], i * 3);
    i++;
  }
  for (; i < N; i++) pos.set([0, 0, 0], i * 3); // never reached in practice
  return { pos, nrm };
}
