/** Parts the coffee pictures share: bean, cherry, hessian sack and the painted rays. */
import { P, Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, noise, profile, radial, rng, seg, sheet, smooth, withRest } from '../core/kit.js';
import { beanMat, fruit, hessian, leafMat, plain } from '../core/look.js';

let beanGeo, smallBean;
const crease = (y) => 0.05 * Math.sin(y * 2.6 + 0.4);
function makeBean(detail) {
  const g = radial((d) => {
    const e = 1 / Math.sqrt((d.x / 0.88) ** 2 + (d.y / 1.2) ** 2 + (d.z / (d.z > 0 ? 0.6 : 0.72)) ** 2), x = d.x * e - crease(d.y * e), k = smooth(-0.05, 0.35, d.z);
    return e * (1 - 0.5 * Math.exp(-((x / 0.075) ** 2)) * k - 0.09 * Math.exp(-((x / 0.24) ** 2)) * k) * (1 + 0.03 * (noise(d.x * 2.4 + 5, d.y * 2.4 + 5, d.z * 2 + 5) - 0.5));
  }, detail), p = g.attributes.position;
  return withRest(g, (i) => (p.getZ(i) > -0.05 ? Math.abs(p.getX(i) - crease(p.getY(i))) : 1));
}
/** 1.76 wide, 2.4 tall, crease towards the viewer. */
export function bean(parent, roast = 1) { const mat = beanMat(roast), m = mesh((beanGeo ??= makeBean(46)), mat, parent); m.userData.roast = mat.userData.u.uRoast; return m; }
export function beanPile(parent, n) { const im = new THREE.InstancedMesh((smallBean ??= makeBean(8)), (beanPile.mat ??= beanMat(1)), n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; parent.add(im); return im; }

/** A ripe coffee cherry with a bean inside. pose(open): 0 closed, 1 skin gone. */
export function cherry(parent) {
  const g = group(parent), skin = fruit({
    side: THREE.DoubleSide, roughness: 0.22, glow: [0.7, 0.03, 0.06], glowK: 0.2,
    bump: 'return .008*vnoise(p*9.);',
    surf: 'float n=fbm(p*1.7+4.); col=mix(vec3(.30,.006,.016),vec3(.55,.018,.022),n*1.3); col=mix(col,vec3(.60,.22,.04),.45*smoothstep(1.05,1.6,p.y+n*.4)); col=mix(col,vec3(.13,.05,.02),1.-smoothstep(.10,.2,length(p.xz)+max(0.,p.y+1.2))); if(!gl_FrontFacing) col=vec3(.80,.55,.36)*(.75+.4*fbm(p*4.)); rough=gl_FrontFacing?.2:.6;',
  });
  const halves = [-1, 1].map((s) => { const h = group(g), geo = sheet(48, 36, (u, v) => { const a = u * Math.PI, b = (v - 0.5) * Math.PI, r = 1.3 * (1 - 0.05 * Math.exp(-(((u - 1) / 0.06) ** 2))); return V(s * Math.sin(a) * Math.cos(b) * r, Math.cos(a) * r * 1.12, Math.sin(a) * Math.sin(b) * r); }, { flip: s > 0 }); h.name = s < 0 ? 'skinL' : 'skinR'; mesh(geo, skin, h); return { h, s }; });
  const top = group(g); top.name = 'top'; const stem = new Sweep(20, 8); stem.set(curve([V(0, 1.4, 0), V(0.05, 1.8, 0), V(0.25, 2.2, 0)]), (s) => 0.075 + 0.03 * s); mesh(stem.geo, plain('#6b6a2c'), top);
  const leaf = (L, W) => sheet(60, 20, (u, v) => { const a = (v - 0.5) * 2, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.85))), 0.8) * W + 0.015; return V(a * w, u * L, 0.25 * u * u * -L * 0.6 + a * a * 0.12 + 0.07 * Math.sin(u * 16) * Math.abs(a)); });
  for (const [x, z, L] of [[1.15, 0.2, 2.3], [-1.0, -0.2, 2.0]]) { const l = mesh(leaf(L, 0.62), leafMat('coffee'), top); l.position.set(0.12, 1.95, 0); l.rotation.set(-0.35, z, -x); }
  return { g, pose(open) { const a = seg(open, 0, 0.55, ease.back), fall = seg(open, 0.4, 1, ease.in); for (const { h, s } of halves) { h.rotation.z = -s * a * 1.15; h.position.set(s * (a * 1.1 + fall * 2.4), -a * 0.5 - fall * 9, a * 0.7 + fall); h.rotation.y = s * fall * 2; h.visible = open < 1; } top.position.set(fall * 1.2, a * 0.7 + fall * 9, -a * 0.2 + fall * 2.4); top.rotation.z = -fall * 0.7; top.visible = open < 1; } };
}

/** Short painted strokes that burst outwards. list: [x0, y0, x1, y1] on the photo, inside end first. */
export function rays(parent, list, color, width = 0.2) {
  const g = group(parent), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 }); g.userData.noContact = true;
  const items = list.map(([x0, y0, x1, y1], i) => {
    const a = P(x0, y0), b = P(x1, y1), L = a.distanceTo(b), s = new THREE.Shape(), w = width / 2, j = (k) => (noise(i * 3 + k, 7) - 0.5) * 0.04;
    s.moveTo(-w * 0.85, 0.02); s.lineTo(w * 0.85, j(1)); s.quadraticCurveTo(w + j(2), L / 2, w * 1.05, L - w); s.quadraticCurveTo(w, L, 0, L); s.quadraticCurveTo(-w, L, -w * 1.05, L - w); s.quadraticCurveTo(-w + j(3), L / 2, -w * 0.85, 0.02);
    const m = mesh(new THREE.ShapeGeometry(s, 10), mat, g, { cast: false }); m.position.copy(a).setZ(0.02); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2; return m;
  });
  return (k, time = 0, life = 0) => items.forEach((m, i) => { const s = seg(k, (i / items.length) * 0.5, (i / items.length) * 0.5 + 0.5, ease.back); m.visible = s > 0.01; m.scale.set(clamp(s * 1.5), Math.max(0.01, s * (1 + life * 0.07 * Math.sin(time * 4 + i * 1.9))), 1); });
}

/** Open hessian sack, heaped with beans. Flattening it (squash 0..1) leaves the outline returned in `outline`. */
export function sack(parent, w, h, color, seed = 1) {
  const g = group(parent), body = group(g); body.name = `sack${seed}`; const mat = hessian(color), f = rng(seed);
  const half = profile([[0, 0.72], [0.05, 0.93], [0.3, 1.02], [0.62, 0.95], [0.84, 0.8], [0.93, 0.9], [1, 0.86]]);
  const geo = sheet(60, 90, (u, v) => { const a = v * Math.PI * 2, y = Math.max(0, u), c = Math.cos(a), s = Math.sin(a), folds = 0.05 * smooth(0.35, 0.85, u) * Math.sin(a * 11 + seed) + (noise(c * 1.5 + 4 + seed, s * 1.5 + 4, u * 3) - 0.5) * 0.16; const r = half(y) * (1 + folds * (1 - Math.abs(c) * 0.6)); return V((c * r * w) / 2, (y - 0.5) * h, s * r * w * 0.36); }, { flip: true });
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * w * 1.35, uv.getX(i) * h * 0.5);
  mesh(geo, mat, body);
  const rim = new Sweep(90, 10); rim.set((s) => { const a = s * Math.PI * 2, r = 0.88 + 0.03 * Math.sin(a * 11 + seed); return V((Math.cos(a) * r * w) / 2, h * 0.47 + 0.03 * Math.sin(a * 5), Math.sin(a) * r * w * 0.36); }, () => 0.15, { ref: V(0, 1, 0), cloth: 0.5 }); mesh(rim.geo, mat, body);
  const n = 150, pile = beanPile(body, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const spots = Array.from({ length: n }, () => { const a = f() * 6.283, r = Math.sqrt(f()) * 0.8; return { p: V((Math.cos(a) * r * w) / 2, h * 0.46 + (1 - r * r) * 0.62 - 0.05, Math.sin(a) * r * w * 0.34), e: [f.range(-1.2, 1.2), f() * 6, f.range(-1.2, 1.2)], s: f.range(0.125, 0.16) }; });
  spots.forEach((s, i) => pile.setMatrixAt(i, M.compose(s.p, q.setFromEuler(e.set(...s.e)), V(s.s, s.s, s.s))));
  const ring = []; for (let i = 0; i <= 24; i++) ring.push(V((half(i / 24) * w) / 2, (i / 24 - 0.5) * h)); const outline = [...ring, ...ring.slice().reverse().map((p) => V(-p.x, p.y))];
  return { g, pile, outline, squash(k) { body.scale.z = lerp(1, 0.03, k); body.visible = k < 1; const s = seg(k, 0, 0.8); pile.position.y = -s * h * 0.75; pile.scale.setScalar(Math.max(0.01, 1 - s * 0.6)); pile.visible = s < 1; rim.geo && 0; } };
}
