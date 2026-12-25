/** Maths and geometry shared by every exhibit. Everything is a pure function of its inputs, so an
 *  animation can be scrubbed to any point, forwards or backwards. */
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE, mergeGeometries };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A point measured on the straightened photo (0..1000 across the panel) in panel units (10 x 10). */
export const P = (x, y, z = 0) => V((x - 500) / 100, (500 - y) / 100, z);
export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => { const c = 1.5; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  lin: (t) => t,
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};
/** Progress of one step that runs from a to b on the exhibit's 0..1 timeline. */
export const seg = (t, a, b, e = ease.io) => e(clamp((t - a) / (b - a)));

/** Deterministic random, so every visit looks the same. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export const quat = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const _q = new THREE.Quaternion();
/** Puts an object between two poses {p, q, s}. `lift` arcs the path towards the viewer, `up` upwards, `side` to the right. */
export function pose(o, a, b, k, lift = 0, up = 0, side = 0) {
  o.position.lerpVectors(a.p, b.p, k);
  const h = 4 * k * (1 - k);
  o.position.z += lift * h; o.position.y += up * h; o.position.x += side * h;
  o.quaternion.copy(a.q ?? _q.identity()).slerp(b.q ?? _q.identity(), k);
  const sa = a.s ?? 1, sb = b.s ?? 1;
  o.scale.setScalar(lerp(sa, sb, k));
}

/* ---------- noise (CPU) ---------- */
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = lerp;
  return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
    l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}
export const fbm = (x, y = 0, z = 0, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };

/* ---------- solids described by "how far out is the surface in this direction" ---------- */
const icoCache = new Map();
function ico(detail) {
  if (!icoCache.has(detail)) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    icoCache.set(detail, mergeVertices(g, 1e-5));
  }
  return icoCache.get(detail);
}
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** Distance along d (from c) at which the implicit shape f stops being inside (f < 0). */
export function cast(f, c, d, max = 4) {
  let lo = 0, hi = max;
  for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (f(c.x + d.x * m, c.y + d.y * m, c.z + d.z * m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** The shape g (standing at `at`) with a seat cut into it for each neighbour {g, at}, so finished parts meet instead of overlapping. */
export const without = (g, at, others, gap = 0.015) => (x, y, z) => { let m = g(x, y, z); for (const o of others) m = smax(m, gap - o.g(x + at.x - o.at.x, y + at.y - o.at.y, z + at.z - o.at.z), 0.03); return m; };

/**
 * A solid that can turn into another. `f` is the piece as it sits inside the whole fruit and `g` the
 * part it becomes; both are implicit functions (negative inside) seen from a centre.
 * `rest` keeps each point's place in the whole fruit, so peel stays peel and flesh stays flesh.
 *   skin(x,y,z): implicit surface of the uncut fruit. turn: rotation from piece to finished part.
 *   keep(dir): how much cut flesh still shows on that side of the finished part, 0..1.
 */
export function morphSolid({ f, c = V(), g, gc = V(), turn, skin, keep, detail = 28 }) {
  const base = ico(detail), src = base.attributes.position, n = src.count;
  const A = new Float32Array(n * 3), rest = new Float32Array(n * 4), B = g ? new Float32Array(n * 3) : null, K = new Float32Array(n).fill(1);
  const d = V(), e = V(), q = turn ?? new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    d.fromBufferAttribute(src, i).normalize();
    const r = cast(f, c, d);
    A[i * 3] = d.x * r; A[i * 3 + 1] = d.y * r; A[i * 3 + 2] = d.z * r;
    const x = c.x + d.x * r, y = c.y + d.y * r, z = c.z + d.z * r;
    rest.set([x, y, z, skin ? skin(x, y, z) : 0], i * 4);
    if (B) { e.copy(d).applyQuaternion(q); const s = cast(g, gc, e); B[i * 3] = d.x * s; B[i * 3 + 1] = d.y * s; B[i * 3 + 2] = d.z * s; if (keep) K[i] = keep(e); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(base.index);
  geo.setAttribute('position', new THREE.BufferAttribute(A, 3));
  geo.setAttribute('rest', new THREE.BufferAttribute(rest, 4));
  geo.setAttribute('keep', new THREE.BufferAttribute(K, 1));
  geo.computeVertexNormals();
  if (B) addMorph(geo, [B]);
  return geo;
}

/** Adds morph targets (with their own normals) to a geometry. */
export function addMorph(geo, targets) {
  const pos = [], nor = [];
  for (const arr of targets) {
    const t = new THREE.BufferGeometry();
    t.setIndex(geo.index); t.setAttribute('position', new THREE.BufferAttribute(arr, 3)); t.computeVertexNormals();
    pos.push(t.attributes.position); nor.push(t.attributes.normal);
  }
  geo.morphAttributes.position = pos; geo.morphAttributes.normal = nor; geo.morphTargetsRelative = false;
  geo.computeBoundingSphere(); geo.boundingSphere.radius = 1e3;
  return geo;
}

/** One solid from a radius function r(direction). */
export function radial(r, detail = 28) {
  const base = ico(detail), src = base.attributes.position, n = src.count, A = new Float32Array(n * 3), d = V();
  for (let i = 0; i < n; i++) { d.fromBufferAttribute(src, i).normalize(); const k = r(d); A[i * 3] = d.x * k; A[i * 3 + 1] = d.y * k; A[i * 3 + 2] = d.z * k; }
  const geo = new THREE.BufferGeometry(); geo.setIndex(base.index); geo.setAttribute('position', new THREE.BufferAttribute(A, 3)); geo.computeVertexNormals();
  return withRest(geo);
}
/** Marks a geometry's own position as its place in the uncut fruit. */
export function withRest(geo, w = 0) {
  const p = geo.attributes.position, r = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) r.set([p.getX(i), p.getY(i), p.getZ(i), typeof w === 'function' ? w(i) : w], i * 4);
  geo.setAttribute('rest', new THREE.BufferAttribute(r, 4));
  return geo;
}

/* ---------- grids: leaves, shells, sheets ---------- */
/** Mesh from a function (u, v) -> Vector3 on an nu x nv grid. Extra shapes become morph targets. */
export function sheet(nu, nv, fns, { flip = false } = {}) {
  const list = Array.isArray(fns) ? fns : [fns], n = (nu + 1) * (nv + 1), uv = new Float32Array(n * 2), idx = [];
  const arrs = list.map((fn) => { const a = new Float32Array(n * 3); let k = 0; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); a[k++] = p.x; a[k++] = p.y; a[k++] = p.z; } return a; });
  for (let i = 0, k = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { uv[k++] = i / nu; uv[k++] = j / nv; }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; flip ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(arrs[0], 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.computeVertexNormals();
  withRest(geo);
  if (arrs.length > 1) addMorph(geo, arrs.slice(1));
  return geo;
}

/* ---------- sweeps: stems, chillies, ribbons. Cheap enough to rebuild every frame ---------- */
const _a = V(), _b = V(), _t = V(), _n = V(), _bn = V(), _v = V();
export class Sweep {
  /** n rings of m points. `flat` squashes the section along the second axis; caps are closed by taper. */
  constructor(n = 48, m = 12) {
    this.n = n; this.m = m; const c = (n + 1) * (m + 1);
    const g = (this.geo = new THREE.BufferGeometry()), idx = [], uv = new Float32Array(c * 2);
    for (let i = 0, k = 0; i <= n; i++) for (let j = 0; j <= m; j++) { uv[k++] = i / n; uv[k++] = j / m; }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const [k, s] of [['position', 3], ['normal', 3], ['rest', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(c * s), s));
    g.boundingSphere = new THREE.Sphere(V(), 1e3);
  }
  /** path(s) -> Vector3, radius(s) -> number, both for s in 0..1. ref: roughly which way the section's first axis points. */
  set(path, radius, { flat = 1, ref = V(0, 0, 1), cloth = 0 } = {}) {
    const { n, m, geo } = this, p = geo.attributes.position, no = geo.attributes.normal, re = geo.attributes.rest, U0 = geo.attributes.uv.array, P0 = p.array, N0 = no.array, R0 = re.array;
    let k = 0, r = 0, len = 0; const prev = V();
    for (let i = 0; i <= n; i++) {
      const s = i / n, e = 0.5 / n;
      _a.copy(path(Math.max(0, s - e))); _b.copy(path(Math.min(1, s + e))); _t.subVectors(_b, _a).normalize();
      _v.copy(path(s)); if (i) len += prev.distanceTo(_v); prev.copy(_v);
      const w = radius(s), slope = (radius(Math.min(1, s + e)) - radius(Math.max(0, s - e))) / Math.max(1e-5, _a.distanceTo(_b));
      _n.crossVectors(_t, ref); if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0); _n.normalize(); _bn.crossVectors(_n, _t).normalize();
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * TAU, c = Math.cos(a), q = Math.sin(a);
        P0[k] = _v.x + (_n.x * c + _bn.x * q * flat) * w; P0[k + 1] = _v.y + (_n.y * c + _bn.y * q * flat) * w; P0[k + 2] = _v.z + (_n.z * c + _bn.z * q * flat) * w;
        const nx = _n.x * c * flat + _bn.x * q - _t.x * slope, ny = _n.y * c * flat + _bn.y * q - _t.y * slope, nz = _n.z * c * flat + _bn.z * q - _t.z * slope, l = Math.hypot(nx, ny, nz) || 1;
        if (cloth) { const q0 = (i * (m + 1) + j) * 2; U0[q0] = len * cloth; U0[q0 + 1] = Math.abs(c) < 2 ? c * w * cloth : 0; }
        N0[k] = nx / l; N0[k + 1] = ny / l; N0[k + 2] = nz / l; k += 3;
        R0[r++] = c; R0[r++] = len; R0[r++] = q; R0[r++] = s;
      }
    }
    p.needsUpdate = no.needsUpdate = re.needsUpdate = true; if (cloth) geo.attributes.uv.needsUpdate = true;
    return this;
  }
}
/** Smooth curve through points; returns s -> Vector3 (allocation-free after the first call). */
export function curve(pts, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', tension), N = 200, tab = c.getSpacedPoints(N), out = V();
  return (s) => { const x = clamp(s) * N, i = Math.min(N - 1, Math.floor(x)); return out.lerpVectors(tab[i], tab[i + 1], x - i); };
}
/** Piecewise-linear profile through [x, y] pairs, smoothed. */
export function profile(pts) {
  return (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; const k = (x - a) / (b - a); return lerp(p, q, k * k * (3 - 2 * k)); } return pts[pts.length - 1][1]; };
}

/* ---------- flat cut-outs (hessian) ---------- */
/** Resamples a closed outline to n evenly spaced points, starting at the point nearest `from`. */
export function outline(pts, n, { round = 0, from } = {}) {
  let p = pts.map((q) => new THREE.Vector2(q.x, q.y));
  for (let r = 0; r < round; r++) { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; o.push(a.clone().lerp(b, 0.25), a.clone().lerp(b, 0.75)); }); p = o; }
  if (THREE.ShapeUtils.area(p) < 0) p.reverse();
  if (from) { let k = 0, best = 1e9; p.forEach((a, i) => { const d = a.distanceTo(from); if (d < best) { best = d; k = i; } }); p = [...p.slice(k), ...p.slice(0, k)]; }
  const len = [0]; p.forEach((a, i) => len.push(len[i] + a.distanceTo(p[(i + 1) % p.length])));
  const L = len[p.length], out = [];
  for (let i = 0, j = 0; i < n; i++) { const d = (i / n) * L; while (len[j + 1] < d) j++; out.push(p[j].clone().lerp(p[(j + 1) % p.length], (d - len[j]) / (len[j + 1] - len[j] || 1))); }
  return out;
}
/** A piece of cloth whose outline can change every frame. */
export class Cloth {
  constructor(n, thick = 0.07) {
    this.n = n; this.thick = thick; const g = (this.geo = new THREE.BufferGeometry());
    // front ring, front rim, back rim: 3 rings, so the front face keeps a flat normal and the edge is rounded
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 9), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 9), 3); this.uv = new THREE.BufferAttribute(new Float32Array(n * 6), 2);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', this.uv);
    g.boundingSphere = new THREE.Sphere(V(), 1e3);
    this.side = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.side.push(i + n, i + 2 * n, j + n, j + n, i + 2 * n, j + 2 * n); }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array((n - 2) * 3 + n * 6), 1));
  }
  set(pts, uvScale = 0.5) {
    const { n, thick } = this, p = this.pos, no = this.nor, u = this.uv;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], c = pts[i]; let nx = b.y - a.y, ny = a.x - b.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      p.setXYZ(i, c.x, c.y, thick); p.setXYZ(i + n, c.x, c.y, thick); p.setXYZ(i + 2 * n, c.x, c.y, 0);
      no.setXYZ(i, 0, 0, 1); no.setXYZ(i + n, nx * 0.7, ny * 0.7, 0.7); no.setXYZ(i + 2 * n, nx, ny, 0);
      for (let r = 0; r < 3; r++) u.setXY(i + r * n, c.x * uvScale + r * 0.01, c.y * uvScale);
    }
    const tri = THREE.ShapeUtils.triangulateShape(pts, []), ix = this.geo.index; let k = 0;
    for (const t of tri) { ix.setX(k++, t[0]); ix.setX(k++, t[1]); ix.setX(k++, t[2]); }
    for (const s of this.side) ix.setX(k++, s);
    this.geo.setDrawRange(0, k); ix.needsUpdate = p.needsUpdate = no.needsUpdate = u.needsUpdate = true;
    return this;
  }
  mix(a, b, k) { return this.set(a.map((p, i) => new THREE.Vector2(lerp(p.x, b[i].x, k), lerp(p.y, b[i].y, k)))); }
}

/* ---------- solids from any distance function (surface nets) ---------- */
export function nets(f, min, max, N) {
  const nx = N, s = (max.x - min.x) / nx, ny = Math.ceil((max.y - min.y) / s), nz = Math.ceil((max.z - min.z) / s), X = nx + 1, Y = ny + 1;
  const val = new Float32Array(X * Y * (nz + 1)); let q = 0;
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) val[q++] = f(min.x + i * s, min.y + j * s, min.z + k * s);
  const id = new Int32Array(val.length).fill(-1), pos = [], idx = [], at = (i, j, k) => i + X * (j + Y * k);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) { v[c] = val[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(min.x + (i + x / n) * s, min.y + (j + y / n) * s, min.z + (k + z / n) * s);
  }
  const quad = (a, b, c, d, w) => (w ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c));
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const o = val[at(i, j, k)] < 0;
    if (o !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], o);
    if (o !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], o);
    if (o !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], o);
  }
  const geo = new THREE.BufferGeometry(), nor = new Float32Array(pos.length), h = s * 0.5;
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]; let a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), c = f(x, y, z + h) - f(x, y, z - h); const l = Math.hypot(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return withRest(geo);
}

/* ---------- crowds: parts that must go round each other ---------- */
/** Closest points of two segments a-b and c-d (flat arrays with offsets). Returns the squared distance; N holds the direction from the second to the first. */
const N3 = [0, 0, 0];
function apart(A, i, B, j) {
  const ux = A[i + 3] - A[i], uy = A[i + 4] - A[i + 1], uz = A[i + 5] - A[i + 2], vx = B[j + 3] - B[j], vy = B[j + 4] - B[j + 1], vz = B[j + 5] - B[j + 2], wx = A[i] - B[j], wy = A[i + 1] - B[j + 1], wz = A[i + 2] - B[j + 2];
  const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * wx + vy * wy + vz * wz, c = ux * wx + uy * wy + uz * wz, b = ux * vx + uy * vy + uz * vz; let s = 0, t = 0;
  if (a < 1e-9) t = e < 1e-9 ? 0 : clamp(f / e); else if (e < 1e-9) s = clamp(-c / a); else { const d = a * e - b * b; s = d > 1e-9 ? clamp((b * f - c * e) / d) : 0.5; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); } }
  N3[0] = wx + ux * s - vx * t; N3[1] = wy + uy * s - vy * t; N3[2] = wz + uz * s - vz * t; return N3[0] ** 2 + N3[1] ** 2 + N3[2] ** 2;
}
/**
 * Keeps a crowd of moving parts out of each other. Every part is one or more capsules (a line with a thickness).
 * At a row of moments the ones that touch are pushed apart, so their paths bend round instead of through.
 *   caps(i, t): the capsules of part i on its planned path, [ax, ay, az, bx, by, bz, radius, ...]
 *   give(i, t): how readily it steps aside, 0 (at rest, never moves) to 1
 *   planes(t): surfaces nobody may cross, [[nx, ny, nz, d], ...] meaning n.p >= d
 * Returns add(i, t, v), which adds the sidestep to v.
 */
export function untangle({ n, from = 0, to = 1, keys = 40, caps, give, planes = () => [], passes = 16, gap = 0.012 }) {
  const K = keys + 1, off = Array.from({ length: K }, () => new Float32Array(n * 3)), all = [], W = [], P0 = [];
  for (let k = 0; k < K; k++) {
    const t = lerp(from, to, k / keys), list = Array.from({ length: n }, (_, i) => { const c = Float32Array.from(caps(i, t)); let x = 0, y = 0, z = 0, m = 0; for (let j = 0; j < c.length; j += 7) { x += (c[j] + c[j + 3]) / 2; y += (c[j + 1] + c[j + 4]) / 2; z += (c[j + 2] + c[j + 5]) / 2; m++; } x /= m; y /= m; z /= m; let r = 0; for (let j = 0; j < c.length; j += 7) for (const e of [j, j + 3]) r = Math.max(r, Math.hypot(c[e] - x, c[e + 1] - y, c[e + 2] - z) + c[j + 6]); return { c, x, y, z, r }; });
    all.push(list); W.push(Float32Array.from(list, (_, i) => give(i, t))); P0.push(planes(t));
  }
  // which side of each other two parts were on a moment ago, so that a fast pair can't swap sides by passing through
  let was = new Float32Array(n * n * 3), now = new Float32Array(n * n * 3);
  const relax = (k, o, count) => {
    const list = all[k], w = W[k]; for (let i = 0; i < n; i++) { const s = Math.min(1, w[i] * 5); o[i * 3] *= s; o[i * 3 + 1] *= s; o[i * 3 + 2] *= s; }
    for (let it = 0; it < count; it++) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const ws = w[i] + w[j]; if (ws < 0.004) continue; const A = list[i], B = list[j], dx = A.x + o[i * 3] - B.x - o[j * 3], dy = A.y + o[i * 3 + 1] - B.y - o[j * 3 + 1], dz = A.z + o[i * 3 + 2] - B.z - o[j * 3 + 2], R = A.r + B.r + gap; if (dx * dx + dy * dy + dz * dz > R * R) continue;
        let near = 1e9; for (let p = 0; p < A.c.length; p += 7) for (let q = 0; q < B.c.length; q += 7) {
          const X = o[i * 3] - o[j * 3], Y = o[i * 3 + 1] - o[j * 3 + 1], Z = o[i * 3 + 2] - o[j * 3 + 2]; tmpA[0] = A.c[p] + X; tmpA[1] = A.c[p + 1] + Y; tmpA[2] = A.c[p + 2] + Z; tmpA[3] = A.c[p + 3] + X; tmpA[4] = A.c[p + 4] + Y; tmpA[5] = A.c[p + 5] + Z;
          const r = A.c[p + 6] + B.c[q + 6] + gap, d2 = apart(tmpA, 0, B.c, q), at = (i * n + j) * 3, l = Math.sqrt(d2) || 1e-4; let deep = r - l;
          N3[0] /= l; N3[1] /= l; N3[2] /= l; const side = was[at] * N3[0] + was[at + 1] * N3[1] + was[at + 2] * N3[2];
          if (side < -0.1 && deep > 0) { N3[0] = was[at]; N3[1] = was[at + 1]; N3[2] = was[at + 2]; deep = r + l; } else if (-deep < near) { near = -deep; now[at] = N3[0]; now[at + 1] = N3[1]; now[at + 2] = N3[2]; }
          if (deep <= 0) continue; const push = Math.min(deep, 0.3) * 0.9, a = (push * w[i]) / ws, b = (push * w[j]) / ws;
          for (let e = 0; e < 3; e++) { o[i * 3 + e] += N3[e] * a; o[j * 3 + e] -= N3[e] * b; }
        }
      }
      for (const [x, y, z, d] of P0[k]) for (let i = 0; i < n; i++) if (w[i] > 0.004) { const c = list[i].c; let deep = 0; for (let j = 0; j < c.length; j += 7) for (const e of [j, j + 3]) deep = Math.max(deep, d + c[j + 6] - (x * (c[e] + o[i * 3]) + y * (c[e + 1] + o[i * 3 + 1]) + z * (c[e + 2] + o[i * 3 + 2]))); if (deep > 0) { o[i * 3] += x * deep; o[i * 3 + 1] += y * deep; o[i * 3 + 2] += z * deep; } }
    }
    return o;
  };
  // walk through the moments, each starting from the one before, then smooth the paths and settle them again
  const step = (k, o, count) => { now.fill(0); relax(k, o, count); [was, now] = [now, was]; };
  for (let k = 0; k < K; k++) { if (k) off[k] = off[k - 1].map((v) => v * 0.95); step(k, off[k], passes); }
  for (let r = 0; r < 2; r++) { const old = off.map((o) => o.slice()); for (let k = 1; k < K - 1; k++) for (let i = 0; i < n * 3; i++) off[k][i] = old[k][i] * 0.5 + (old[k - 1][i] + old[k + 1][i]) * 0.25; was.fill(0); for (let k = 0; k < K; k++) step(k, off[k], passes); }
  return (i, t, v) => {
    const x = clamp((t - from) / (to - from)) * keys, k = Math.min(keys - 1, Math.floor(x)), u = x - k, a = off[Math.max(0, k - 1)], b = off[k], c = off[k + 1], d = off[Math.min(keys, k + 2)], j = i * 3;
    const f = (e) => { const p = a[j + e], q = b[j + e], r = c[j + e], s = d[j + e]; return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))); }; v.x += f(0); v.y += f(1); v.z += f(2); return v;
  };
}
const tmpA = new Float32Array(6);

/** Evenly spread directions over a sphere. */
export const fib = (i, n) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; return V(Math.cos(a) * r, y, Math.sin(a) * r); };

export function mesh(geo, mat, parent, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; parent?.add(m); return m;
}
export function group(parent) { const g = new THREE.Group(); parent?.add(g); return g; }
