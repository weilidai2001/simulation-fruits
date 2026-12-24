import { Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, nets, noise, quat, radial, rng, seg, sheet, smooth, withRest } from '../core/kit.js';
import { fruit, leafMat, plain } from '../core/look.js';

const tilt = 0.17, floorY = -1.68;
const CW = 3.86, CH = 3.98, CD = 2.5, ANG = -0.3;
// bites on the cheese, in its own space (front face at z = CD/2, x -CW/2..CW/2, y 0..CH): each step takes one or two
const ALWAYS = [[-1.45, 2.95, 1.34, 0.32], [0.35, 3.45, 1.36, 0.3], [1.0, 2.5, 1.38, 0.22], [1.95, 2.2, 0.1, 0.3], [-0.6, 1.9, 1.36, 0.16]];
const BITES = [[[-0.42, 0.05, 1.05, 1.12]], [[1.02, 1.32, 1.35, 0.98]], [[1.9, 1.12, 1.02, 0.66]], [[1.32, 3.98, 1.2, 0.42]], [[2.0, 3.9, 1.1, 0.62], [2.0, 0.0, 1.1, 0.52]]];

export default {
  id: 'mouse', from: 'Radishes and cheese', to: 'Mouse', accent: '#a81e35', secs: 9.5, floor: { y: floorY, tilt, z: 4 },
  build() {
    const root = group(), f = rng(21);
    const wax = fruit({ roughness: 0.42, glow: [0.9, 0.7, 0.15], glowK: 0.16, glowP: 2, bump: 'return .012*fbm(p*4.)+.004*vnoise(p*20.);', surf: 'float n=fbm(p*.9+1.); col=mix(vec3(.78,.55,.15),vec3(.88,.69,.28),n*1.4); col*=.72+.28*smoothstep(-.2,.12,-w); rough=.36+.2*n;' });
    const box = (x, y, z) => { const dx = Math.abs(x) - CW / 2 + 0.07, dy = Math.abs(y - CH / 2) - CH / 2 + 0.07, dz = Math.abs(z) - CD / 2 + 0.07; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - 0.07 - 0.03 * (noise(x * 1.3 + 7, y * 1.3 + 7, z + 7) - 0.5); };
    const cheese = group(root); cheese.position.set(0.02, 0.02, -1.1); cheese.rotation.y = ANG;
    const stages = Array.from({ length: BITES.length + 1 }, (_, n) => { const holes = [...ALWAYS, ...BITES.slice(0, n).flat()]; const g = nets((x, y, z) => { let d = box(x, y, z); for (const [a, b, c, r] of holes) { const h = r - Math.hypot(x - a, y - b, z - c), k = 0.07, w = Math.max(k - Math.abs(d - h), 0) / k; d = Math.max(d, h) + w * w * k * 0.25; } return d; }, V(-CW / 2 - 0.12, -0.12, -CD / 2 - 0.12), V(CW / 2 + 0.12, CH + 0.12, CD / 2 + 0.12), 58), p = g.attributes.position; withRest(g, (i) => { let m = -1; for (const [a, b, c, r] of holes) m = Math.max(m, 0.02 - Math.abs(Math.hypot(p.getX(i) - a, p.getY(i) - b, p.getZ(i) - c) - r) * 1.0 - 0.02); return m > -0.05 ? 0.12 : -0.2; }); const m = mesh(g, wax, cheese); m.visible = false; return m; });
    // radish: root end down at first, later the root is the tail
    const redSurf = 'float n=fbm(p*2.4+1.); vec3 o=mix(vec3(.32,.005,.022),vec3(.54,.014,.045),n*1.3); o=mix(o,vec3(.86,.72,.72),1.-smoothstep(.05,.2,length(p.xz)+max(0.,p.y+.9)*1.2)); o=mix(o,vec3(.55,.5,.25),1.-smoothstep(.16,.26,length(p.xz)+max(0.,.86-p.y)*1.5));';
    const skin = fruit({ roughness: 0.3, glow: [0.8, 0.05, 0.15], glowK: 0.2, bump: 'return .012*vnoise(p*3.)+.004*vnoise(vec3(p.x*9.,p.y*30.,p.z*9.));', surf: redSurf + ' col=o;' });
    const shape = (d) => 1 - 0.08 * Math.exp(-((Math.acos(clamp(d.y, -1, 1)) / 0.3) ** 2)) + 0.1 * Math.exp(-((Math.acos(clamp(-d.y, -1, 1)) / 0.22) ** 2)) + 0.03 * (noise(d.x * 1.7 + 3, d.y * 1.7 + 3, d.z * 1.7 + 3) - 0.5), bulb = radial(shape, 34);
    const tops = (parent) => { const g = group(parent); for (let i = 0; i < 6; i++) { const L = 1.9 + 0.5 * f(), Wd = 0.42 + 0.12 * f(), b = 0.55 + 0.5 * f(), o = f() * 9; const l = mesh(sheet(60, 18, (u, v) => { const a = (v - 0.5) * 2, w = (u < 0.35 ? 0.045 + 0.05 * (0.5 + 0.5 * Math.sin(u * 60)) * smooth(0.1, 0.35, u) : Wd * Math.pow(Math.max(0, Math.sin(Math.PI * (0.12 + 0.88 * (u - 0.35) / 0.65))), 0.6)) * (1 + 0.12 * Math.sin(u * 45 + o)) * (1 - u ** 14), th = b * u; return V(a * w, (Math.sin(th) / b) * L, ((1 - Math.cos(th)) / b) * L + a * a * 0.12 + 0.09 * Math.sin(u * 17 + a * 3 + o) * Math.abs(a)); }), leafMat('radish'), g); l.rotation.y = i * 1.05 + 0.3; l.rotateX(0.12); } g.position.y = 0.88; return g; };
    const mouse = group(root), head = group(mouse); mesh(bulb, skin, head); const green = tops(mouse);
    const tail = new Sweep(50, 9); mesh(tail.geo, fruit({ roughness: 0.6, glowK: 0.1, surf: 'col=mix(vec3(.74,.30,.34),vec3(.90,.84,.78),smoothstep(.0,.12,w));' }), head);
    const tA = curve([V(0, -0.98, 0), V(0.02, -1.5, 0.02), V(-0.05, -2.05, 0.05), V(0.05, -2.5, 0)]), tB = curve([V(0, -0.96, 0), V(0.0, -1.15, 0.06), V(-0.05, -1.22, 0.4), V(-0.13, -1.12, 0.86)]);
    // the second radish gives the ears
    const donor = group(root), cutMat = fruit({ roughness: 0.34, glow: [0.95, 0.5, 0.55], glowK: 0.25, transparent: true, opacity: 0.74, surf: 'float r=length(p.xz), a=atan(p.z,p.x); vec3 f=mix(vec3(.93,.90,.89),vec3(.97,.95,.94),vnoise(vec3(a*7.,r*5.,1.))); f=mix(f,vec3(.85,.78,.79),.5*smoothstep(.55,.62,vnoise(vec3(a*12.,r*2.,3.)))*step(.1,r)); col=mix(f,vec3(.62,.03,.09),smoothstep(.90,.955,r));' });
    const disc = withRest(new THREE.CylinderGeometry(1, 0.985, 0.075, 64, 1)), ears = [[255, 556, 0.585, 0.3, 0.28], [342, 548, 0.555, 0.12, -0.24]].map(([x, y, r, z, rz], i) => ({ m: mesh(disc, cutMat, root), r, off: V((x - 285) / 100, (612 - y) / 100, -0.35 - 0.1 * i), q: quat(Math.PI / 2 - 0.1, 0, 0).multiply(quat(0, i, rz * 0.4)), y: i ? 0.12 : -0.12, i }));
    const cap = (s) => { const g = group(donor), geo = bulb.clone(), p = geo.attributes.position; geo.setAttribute('position', p.clone()); const q = geo.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) * s < 0.2) q.setY(i, 0.2 * s); geo.computeVertexNormals(); withRest(geo, (i) => (Math.abs(q.getY(i) * s - 0.2) < 0.004 ? 1 : 0)); mesh(geo, fruit({ roughness: 0.32, glow: [0.8, 0.05, 0.15], glowK: 0.2, surf: redSurf + ' col=mix(o,mix(vec3(.94,.91,.90),vec3(.62,.03,.09),smoothstep(.90,.95,length(p.xz))),smoothstep(.5,.9,w));' }), g); if (s > 0) tops(g); else { const r = new Sweep(30, 8); r.set(tA, (u) => 0.1 * (1 - u) ** 1.4 + 0.008); mesh(r.geo, plain('#e2cfc6', { roughness: 0.6 }), g); } return g; };
    const capT = cap(1), capB = cap(-1), uncut = mesh(bulb, skin, donor); uncut.scale.setScalar(1.01);
    const crumbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshPhysicalMaterial({ color: '#dfb860', roughness: 0.5 }), 40); crumbs.castShadow = true; crumbs.frustumCulled = false; root.add(crumbs);
    const home = V((285 - 500) / 100, 0.66, 1.05), sit = 0.72, M = new THREE.Matrix4(), s = V(), p = V(), q = new THREE.Quaternion(), qa = quat(0.12, 0.2, 0.1), qb = quat(-Math.PI / 2 + 0.38, 0, 0.02), W = (b) => V(b[0], b[1], b[2]).applyAxisAngle(V(0, 1, 0), ANG).add(cheese.position), T0 = 0.56, DT = 0.075;
    return {
      root,
      pose(t, k, time) {
        const n = clamp(Math.floor((t - T0) / DT) + 1, 0, BITES.length), since = n ? (t - T0 - (n - 1) * DT) / DT : 1; stages.forEach((m, i) => (m.visible = i === n));
        const thud = n && since < 0.5 ? Math.exp(-since * 9) : 0; cheese.scale.set(1 + 0.02 * thud, 1 - 0.03 * thud, 1); cheese.position.x = lerp(1.75, 0.02, seg(t, 0.02, 0.5));
        // topped, tipped over, and given its ears
        const lop = seg(t, 0.12, 0.3, ease.in), tip = seg(t, 0.26, 0.46), m = tip; green.position.set(-lop * 1.5, 0.88 + lop * 8, lop * 2); green.rotation.z = lop * 1.6; green.visible = lop < 1;
        q.copy(qa).slerp(qb, tip); mouse.quaternion.copy(q); mouse.position.set(lerp(-3.75, home.x, m), lerp(2.35, home.y, seg(t, 0.22, 0.46, ease.io)), lerp(1.0, home.z, m)); mouse.scale.setScalar(lerp(0.8, sit, m));
        const run = t > T0 - 0.03 && t < T0 + DT * BITES.length + 0.02; let lx = 0, ly = 0, lz = 0;
        if (run) { const w = clamp((t - T0) / DT + 1, 0, BITES.length + 1), i = Math.floor(w), a = i > 0 ? Math.min(i - 1, BITES.length - 1) : -1, b = i < BITES.length ? i : -1, at = (j) => (j < 0 ? home : p.copy(W(BITES[j][0])).add(V(-0.25, -0.15, 0.95)).clone().setY(Math.max(home.y, W(BITES[j][0]).y))), h = seg(w - i, 0.25, 1); const A = at(a), B = at(b); lx = lerp(A.x, B.x, h) - home.x; ly = lerp(A.y, B.y, h) - home.y + Math.sin(h * Math.PI) * 0.35; lz = lerp(A.z, B.z, h) - home.z + Math.sin(h * Math.PI) * 0.3; }
        const sniff = k * 0.025 * Math.sin(time * 11) * Math.max(0, Math.sin(time * 1.7)); mouse.position.x += lx; mouse.position.y += ly + sniff; mouse.position.z += lz - k * 0.1 * Math.max(0, Math.sin(time * 0.9));
        const wag = k * Math.sin(time * 4) * 0.22; tail.set((u) => { p.copy(tA(u)).lerp(tB(u), tip); p.x += wag * u * u; return p; }, (u) => lerp(0.095, 0.05, tip) * (1 - u) ** lerp(1.4, 0.7, tip) + 0.008);
        const split = seg(t, 0.12, 0.24, ease.out), away = seg(t, 0.24, 0.46, ease.in); donor.position.set(-1.95, 2.1, 1.0); donor.quaternion.copy(quat(0.12, -0.3, -0.12)); donor.scale.setScalar(0.72);
        uncut.visible = t < 0.125; capT.position.set(away * 2.5, split * 0.55 + away * 12, away * 3); capT.rotation.z = -away * 2; capB.position.set(-away * 1.5, -split * 0.55 - away * 12, away * 4); capB.rotation.z = away * 2; capT.visible = capB.visible = away < 1;
        for (const e of ears) { const g = seg(t, 0.24 + e.i * 0.04, 0.48 + e.i * 0.04), tw = k * 0.12 * Math.max(0, Math.sin(time * 6 + e.i * 2)) * Math.sin(time * 1.3 + e.i); p.set(0, e.y * (0.8 + split * 1.4), 0).applyQuaternion(donor.quaternion).multiplyScalar(0.72).add(donor.position); s.copy(e.off).add(mouse.position); e.m.position.lerpVectors(p, s, g); e.m.position.y += Math.sin(g * Math.PI) * 0.9; e.m.position.z += Math.sin(g * Math.PI); e.m.quaternion.copy(donor.quaternion).slerp(e.q, g); e.m.rotateX(tw); e.m.scale.setScalar(lerp(0.7, e.r, g)); }
        for (let i = 0; i < 40; i++) { const b = i % BITES.length, a0 = T0 + b * DT, u = (t - a0) / 0.13; if (u < 0 || u > 1) { M.makeScale(0, 0, 0); } else { const c = W(BITES[b][0]), a = i * 2.4; p.set(c.x + Math.cos(a) * u * (0.6 + (i % 7) * 0.12), Math.max(0.04 + (i % 3) * 0.02, c.y + Math.sin(i * 1.7) * 0.4 + u * (0.8 + (i % 4) * 0.5) - u * u * 5.5), c.z + 0.6 + u * (0.4 + (i % 5) * 0.35)); const z = 1 - u ** 4; M.compose(p, q.setFromEuler(new THREE.Euler(i, i * 2 + u * 9, 0)), s.set(z, z, z)); } crumbs.setMatrixAt(i, M); } crumbs.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
