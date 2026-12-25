/** Finds parts that pass through each other. Rebuilds every part of an exhibit as a solid at each moment
 *  of its timeline and measures how deep any part sits inside another, the board or the table.
 *    /overlap.html?only=whale&n=100&tol=0.05
 *  Add &idle to check the loop that plays once a piece is finished, &sheets for leaf against leaf.
 *  Parts that never move against each other (a berry and its leaves) count as one part. */
import { MeshBVH } from 'three-mesh-bvh';
import { THREE, V } from './core/kit.js';
import { DIST } from './core/stage.js';
import all from './exhibits/index.js';

const T = 1e-4;
/** Is the mesh a closed solid? Adds up the length of edges that belong to one triangle only. */
function closed(pos, idx) {
  const key = new Map(), id = (i) => { const k = `${Math.round(pos[i * 3] / T)},${Math.round(pos[i * 3 + 1] / T)},${Math.round(pos[i * 3 + 2] / T)}`; if (!key.has(k)) key.set(k, key.size); return key.get(k); };
  const edges = new Map(); let area = 0; const a = V(), b = V(), c = V();
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]], v = t.map(id); a.fromArray(pos, t[0] * 3); b.fromArray(pos, t[1] * 3); c.fromArray(pos, t[2] * 3);
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; area += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    for (let e = 0; e < 3; e++) { const p = v[e], q = v[(e + 1) % 3], k = p < q ? p * 1e6 + q : q * 1e6 + p, o = edges.get(k) ?? { n: 0, l: 0 }; o.n++; o.l = V().fromArray(pos, t[e] * 3).distanceTo(V().fromArray(pos, t[(e + 1) % 3] * 3)); edges.set(k, o); }
  }
  let open = 0; for (const e of edges.values()) if (e.n === 1) open += e.l; return open < Math.sqrt(area); // a tube with small open ends still counts, a leaf (rim about four times this) doesn't
}

/** Every solid or sheet in the exhibit, one entry per instance. */
function collect(root) {
  const list = [];
  root.traverse((m) => {
    if (!m.isMesh) return; for (let p = m; p; p = p.parent) if (p.userData.noContact) return;
    if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) list.push({ m, i, key: `${m.id}:${i}` }); else list.push({ m, i: -1, key: `${m.id}` });
  });
  return list.map((o, n) => ({ ...o, n, world: new THREE.Matrix4(), box: new THREE.Box3() }));
}
const shown = (m) => { for (let p = m; p; p = p.parent) if (!p.visible) return false; return true; };
const _m = new THREE.Matrix4();

/** The mesh as it is now, in its own space: morphs applied, only the triangles that are drawn. */
const shapes = new Map();
function shape(m) {
  const g = m.geometry, inf = m.morphTargetInfluences, moving = inf?.length || g.attributes.position.version > 1 || g.index?.version > 1, sig = moving ? `${inf ? [...inf].map((x) => x.toFixed(4)) : ''}|${g.attributes.position.version}|${g.index?.version}` : 'fixed';
  let s = shapes.get(m); if (s?.sig === sig) return s;
  const src = g.attributes.position.array, pos = new Float32Array(src);
  if (inf?.length) { let base = 1; for (const w of inf) base -= w; for (let i = 0; i < pos.length; i++) { let v = src[i] * base; for (let k = 0; k < inf.length; k++) v += g.morphAttributes.position[k].array[i] * inf[k]; pos[i] = v; } }
  const range = Math.min(g.index?.count ?? pos.length / 3, g.drawRange.count), idx = new Uint32Array(range); for (let i = 0; i < range; i++) idx[i] = g.index ? g.index.array[i] : i;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingBox();
  s = { sig, pos, geo, box: geo.boundingBox.clone(), solid: s ? s.solid : closed(pos, idx), step: Math.max(1, Math.floor(pos.length / 3 / 3000)) };
  s.bvh = new MeshBVH(geo, { maxLeafTris: 8 }); shapes.set(m, s); return s;
}

const p = V(), n = V(), a = V(), b = V(), c = V(), hit = {}, ray = new THREE.Ray(), DIRS = [V(0.31, 0.74, 0.6).normalize(), V(-0.8, 0.21, -0.56).normalize(), V(0.12, -0.5, 0.86).normalize()];
/** How far a point (in the shape's space) is inside it: 0 if outside. */
function inside(s, q) {
  let odd = 0; for (const d of DIRS) { ray.origin.copy(q); ray.direction.copy(d); odd += s.bvh.raycast(ray, THREE.DoubleSide).length % 2; } if (odd < 2) return 0;
  s.bvh.closestPointToPoint(q, hit); return hit.distance;
}
/** Deepest point of A inside B, in world units. */
function sink(A, B, best) {
  const sa = A.s, sb = B.s; if (!sb.solid) return best; _m.copy(B.world).invert().multiply(A.world); const k = B.scale, pad = sb.box;
  for (let i = 0; i < sa.pos.length / 3; i += sa.step) {
    p.fromArray(sa.pos, i * 3).applyMatrix4(_m); if (!pad.containsPoint(p)) continue;
    const d = inside(sb, p) * k; if (d > best.d) { best.d = d; best.at = p.clone().applyMatrix4(B.world); }
  }
  return best;
}
/** Two sheets have no inside: measure how far they cut across each other instead. */
const line = new THREE.Line3();
function cross(A, B) {
  _m.copy(A.world).invert().multiply(B.world); let len = 0;
  A.s.bvh.bvhcast(B.s.bvh, _m, { intersectsTriangles: (t1, t2) => { if (t1.intersectsTriangle(t2, line, true)) len += line.distance(); return false; } });
  return len * A.scale;
}

const q = new URLSearchParams(location.search), only = q.get('only')?.split(','), N = +(q.get('n') ?? 100), TOL = +(q.get('tol') ?? 0.05), sheets = q.has('sheets'), IDLE = q.has('idle') && 12, out = document.querySelector('#out');
// a known case, to check the ruler: a unit ball passes through another, half overlapping at the middle of its trip
const known = { id: 'self-test', build() { const root = new THREE.Group(), g = new THREE.SphereGeometry(1, 40, 30), l = new THREE.Mesh(g), r = new THREE.Mesh(g); root.add(l, r); return { root, pose(t) { l.position.set(-2 + 4 * t, 1, 3); r.position.set(0, 0, 3); } }; } };
const result = {};
for (const e of only?.[0] === 'self-test' ? [known] : all.filter((x) => !only || only.includes(x.id))) {
  const t0 = performance.now(), o = e.build(), list = collect(o.root), holder = new THREE.Group(); holder.add(o.root); shapes.clear();
  if (e.floor) { holder.position.z = e.floor.z; holder.scale.setScalar((DIST - e.floor.z) / DIST); } const table = new THREE.Matrix4(); if (e.floor) { o.root.rotation.x = e.floor.tilt; o.root.position.y = e.floor.y; }
  // which parts move against each other at all? compare relative placement at a few moments
  const rel = new Map(), still = (A, B) => { const k = A.n < B.n ? A.n * 1e5 + B.n : B.n * 1e5 + A.n; if (rel.has(k)) return rel.get(k); const same = A.snap.every((x, i) => { _m.copy(x).invert().multiply(B.snap[i]); const f = _m.elements; if (!i) { A.ref = f.slice(); return true; } return f.every((v, j) => Math.abs(v - A.ref[j]) < 1e-3); }) && !A.soft && !B.soft; rel.set(k, same); return same; };
  const place = () => { o.root.updateMatrixWorld(true); holder.updateMatrixWorld(true); for (const x of list) { x.world.copy(x.m.matrixWorld); if (x.i >= 0) { x.m.getMatrixAt(x.i, _m); x.world.multiply(_m); } } };
  for (const x of list) x.snap = [];
  const vers = list.map((x) => x.m.geometry.attributes.position.version); for (const t of [0, 0.17, 0.31, 0.43, 0.55, 0.67, 0.79, 0.91, 1]) { if (IDLE) o.pose(1, 1, t * IDLE); else o.pose(t, 0, 0); place(); for (const x of list) x.snap.push(x.world.clone()); }
  list.forEach((x, i) => { x.soft = !!x.m.morphTargetInfluences?.length || x.m.geometry.attributes.position.version !== vers[i]; });
  const pairs = new Map(), cuts = new Map(), wall = new Map();
  const note = (map, key, t, d, at) => { let r = map.get(key); if (!r) map.set(key, (r = { max: 0, t: 0, d: new Float32Array(N + 1) })); const j = Math.round(t * N); r.d[j] = d; if (d > r.max) { r.max = d; r.t = t; r.at = at; } };
  for (let j = 0; j <= N; j++) {
    const t = j / N; if (IDLE) o.pose(1, 1, t * IDLE); else o.pose(t, 0, 0); place(); const live = [];
    for (const x of list) { if (!shown(x.m)) continue; x.scale = Math.cbrt(Math.abs(x.world.determinant())); if (x.scale < 1e-3) continue; x.s = shape(x.m); x.box.copy(x.s.box).applyMatrix4(x.world); live.push(x); }
    live.sort((x, y) => x.box.min.x - y.box.min.x);
    for (let i = 0; i < live.length; i++) for (let k = i + 1; k < live.length && live[k].box.min.x < live[i].box.max.x; k++) {
      const A = live[i], B = live[k]; if (!A.box.intersectsBox(B.box) || still(A, B)) continue; const key = A.n < B.n ? `${A.n}|${B.n}` : `${B.n}|${A.n}`;
      if (A.s.solid || B.s.solid) { const r = sink(B, A, sink(A, B, { d: 0 })); if (r.d > 0.01) note(pairs, key, t, r.d, r.at); } if (sheets && !(A.s.solid && B.s.solid)) { const l = cross(A, B); if (l > 0.02) note(cuts, key, t, l, null); }
    }
    table.copy(o.root.matrixWorld).invert();
    for (const x of live) { // board: the plane z = 0, ten units square. table: y = 0 under a standing exhibit
      let bd = 0, tb = 0; for (let i = 0; i < x.s.pos.length / 3; i += x.s.step) { p.fromArray(x.s.pos, i * 3).applyMatrix4(x.world); if (Math.abs(p.x) < 5 && Math.abs(p.y) < 5 && p.z > -3) bd = Math.max(bd, -p.z); if (e.floor && Math.abs(p.x) < 5 && p.y > -5) { p.applyMatrix4(table); tb = Math.max(tb, -p.y); } }
      if (bd > 0.01) note(wall, `${x.n}|board`, t, bd); if (tb > 0.01) note(wall, `${x.n}|table`, t, tb);
    }
    if (performance.now() - t0 > 100000) { out.textContent += `${e.id}: stopped at t=${t}\n`; break; }
  }
  // sum up by whole parts. Deeper on the way than at the start or the end = a collision. Deep at the start or end = resting overlap
  const up = list.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i]))); for (const [k, same] of rel) if (same) up[find(k % 1e5)] = find(Math.floor(k / 1e5));
  const named = (x) => { for (let m = x.m; m; m = m.parent) if (m.name) return m.name + (x.i >= 0 && m === x.m ? `#${x.i}` : ''); return ''; }, title = (i) => { if (isNaN(i)) return i; const f = find(+i), own = list.filter((x) => find(x.n) === f); return own.map(named).find(Boolean) || `part${f}`; };
  const total = (maps) => {
    const whole = new Map(); for (const [key, r] of maps) { const [i, j] = key.split('|').map(title), k = i < j ? `${i} × ${j}` : `${j} × ${i}`, w = whole.get(k); if (!w) { whole.set(k, { ...r, d: r.d.slice() }); continue; } for (let n = 0; n <= N; n++) w.d[n] = Math.max(w.d[n], r.d[n]); if (r.max > w.max) { w.max = r.max; w.t = r.t; } }
    return [...whole].map(([k, r]) => { const first = r.d[0], end = r.d[N], base = Math.max(first, end), on = [...r.d].map((d, n) => (d > base + TOL ? n / N : -1)).filter((n) => n >= 0); return { k, max: +r.max.toFixed(3), t: +r.t.toFixed(3), first: +first.toFixed(3), end: +end.toFixed(3), from: on[0], to: on[on.length - 1], over: +(r.max - base).toFixed(3) }; }).sort((x, y) => y.over - x.over);
  };
  const rows = total([...pairs, ...wall]), cut = total([...cuts]).filter((r) => r.max > TOL);
  const clash = rows.filter((r) => r.over > TOL), rest = rows.filter((r) => Math.max(r.first, r.end) > TOL).sort((x, y) => Math.max(y.first, y.end) - Math.max(x.first, x.end)), top = +(q.get('top') ?? 8);
  result[e.id] = { clash, rest, cut, ms: Math.round(performance.now() - t0) };
  out.textContent += `${e.id}: ${clash.length} collisions, deepest ${clash[0]?.max ?? 0}; ${rest.length} resting overlaps, deepest ${rest[0] ? Math.max(rest[0].first, rest[0].end) : 0} (${result[e.id].ms} ms)\n` + clash.slice(0, top).map((r) => `   ${r.k}  ${r.max} at t=${r.t}  (start ${r.first}, end ${r.end})  t ${r.from?.toFixed(2)}-${r.to?.toFixed(2)}\n`).join('') + rest.slice(0, top).map((r) => `   . rest: ${r.k}  start ${r.first}, end ${r.end}\n`).join('') + cut.slice(0, top).map((r) => `   ~ leaf cuts across: ${r.k}  length ${r.max} at t=${r.t}  (start ${r.first}, end ${r.end})\n`).join('');
  await new Promise((r) => setTimeout(r));
}
window.result = result; document.title = 'ready';
