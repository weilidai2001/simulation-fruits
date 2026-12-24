import { Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, pose, quat, rng, seg } from '../core/kit.js';
import { fruit, plain, canvas, tex } from '../core/look.js';
import { sticks } from './cinnamon.js';

const tilt = 0.46, floorY = -0.35, ct = Math.cos(tilt), st = Math.sin(tilt), N = 25, L = 2.45, Rq = 0.17;
/** Photo point to a point standing above the ground at depth z. */
const G = (x, y, z) => V((x - 500) / 100, ((500 - y) / 100 - floorY + z * st) / ct, z);
// chillies: points from root to tip on the photo, thickness, colour (0 red .. 1 yellow), depth
const FLAMES = [
  { p: [[474, 478], [474, 410], [472, 352]], r: 0.15, c: 1, z: -0.35 }, { p: [[535, 470], [540, 380], [549, 292]], r: 0.2, c: 0.95, z: -0.4 },
  { p: [[466, 512], [450, 420], [440, 330], [412, 270]], r: 0.22, c: 0.05, z: 0.15 }, { p: [[507, 512], [510, 420], [500, 320], [487, 240]], r: 0.3, c: 0, z: 0 }, { p: [[574, 512], [573, 430], [584, 350], [583, 284]], r: 0.25, c: 0.05, z: 0.1 },
  { p: [[440, 520], [432, 440], [415, 370], [392, 305]], r: 0.24, c: 0, z: 0.45 }, { p: [[538, 522], [540, 450], [552, 390], [556, 348]], r: 0.21, c: 0.08, z: 0.4 }, { p: [[494, 535], [498, 460], [520, 395], [566, 380]], r: 0.25, c: 0.62, z: 0.62 },
];

export default {
  id: 'campfire', from: 'Cinnamon and chillies', to: 'Campfire', accent: '#b4311c', secs: 8.5, floor: { y: floorY, tilt, z: 4 },
  build() {
    const root = group(), f = rng(8), im = sticks(root, N, L / Rq, f), M = new THREE.Matrix4(), s = V(), o = new THREE.Object3D(), Y = V(0, 1, 0);
    // start: stacked like logs. finish: spokes round the fire, the front ones on top of their neighbours
    const yaw = 0.62, turn = (p) => p.applyAxisAngle(V(0, 1, 0), yaw).add(V(-1.95, 0, 0.15)), pile = []; for (let row = 0, k = 9; row < 4; row++, k--) for (let i = 0; i < k; i++) pile.push(turn(V((i - (k - 1) / 2) * Rq * 2.02, Rq + row * Rq * 1.74, f.range(-0.08, 0.08))));
    const spokes = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2 + f.range(-0.07, 0.07), front = Math.sin(a), r = f.range(0.62, 0.86), up = (i % 2) * Rq * 1.3; const len = f.range(0.86, 1.06), d = V(Math.cos(a), 0, Math.sin(a)), c = d.clone().multiplyScalar(r + (L * len) / 2), lift = 0.09 + f.range(0, 0.05); c.y = Rq + up * 0.5 + lift; const dir = d.clone().setY(-lift * 0.75).normalize(); return { p: c, q: new THREE.Quaternion().setFromUnitVectors(Y, dir).multiply(new THREE.Quaternion().setFromAxisAngle(Y, f() * 6.28)), s: V(f.range(0.78, 1.3), len, 0), a }; });
    const order = spokes.map((_, i) => i).sort((a, b) => Math.cos(spokes[a].a) - Math.cos(spokes[b].a)), logs = pile.slice(0, N).map((p, i) => ({ p, q: quat(0, yaw, 0).multiply(quat(Math.PI / 2, 0, 0)).multiply(quat(0, f() * 6.28, 0)), i }));
    const skin = (c) => fruit({ roughness: 0.24, glow: [1, 0.12 + c * 0.6, 0.03], glowK: 0.2, uniforms: { uC: { value: c }, uHot: { value: 0 } }, bump: 'return .02*vnoise(vec3(p.x*2.5,p.y*1.4,p.z*2.5));',
      surf: 'vec3 r=mix(vec3(.28,.006,.008),vec3(.50,.016,.012),vnoise(vec3(p.x*2.,p.y*1.2,p.z*2.))), y=mix(vec3(.78,.42,.02),vec3(.72,.60,.03),w), o=mix(vec3(.72,.30,.02),vec3(.70,.50,.03),smoothstep(.3,1.,w)); col=uC<.3?r:uC<.8?mix(r,o,smoothstep(.0,.45,w+.3*vnoise(p*2.))):y; glow=1.+2.5*uHot*(.6+w);' });
    const mats = new Map(), green = plain('#5c7a2a', { roughness: 0.5 });
    const chil = FLAMES.map((c, i) => {
      const w = new Sweep(44, 16), key = c.c; if (!mats.has(key)) mats.set(key, skin(key)); mesh(w.geo, mats.get(key), root);
      const pts = c.p.map(([x, y]) => G(x, y, c.z)), len = pts.reduce((a, p, j) => a + (j ? p.distanceTo(pts[j - 1]) : 0), 0), row = i, x0 = 0.55 + (row % 4) * 0.72, z0 = row < 4 ? -0.75 : 1.35, bend = f.range(-0.25, 0.25);
      const flat = curve([V(x0 + bend * 0.2, c.r, z0 + 0.1 - len * 0.35), V(x0 + bend, c.r, z0), V(x0 - bend, c.r * 0.9, z0 + len * 0.35), V(x0 - bend * 2.2, c.r * 0.5, z0 + len * 0.62)]);
      const cap = group(root); const cs = new Sweep(14, 10); cs.set(curve([V(0, 0.12, 0), V(0, 0, 0), V(0.02, -0.3, 0.04), V(0.1, -0.62, 0.1)]), (q) => (q < 0.3 ? c.r * 0.8 * Math.sqrt(1 - (q / 0.3) ** 2 * 0.85) : c.r * 0.26)); mesh(cs.geo, green, cap); return { ...c, w, to: curve(pts), flat, cap, i, m: mats.get(key), ph: f() * 6 };
    });
    const gc = canvas(128), x = gc.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,150,40,.85)'); g.addColorStop(0.4, 'rgba(255,110,20,.3)'); g.addColorStop(1, 'rgba(255,90,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: tex(gc), transparent: true, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.01; glow.userData.noContact = true; glow.renderOrder = 2; root.add(glow);
    // chilli seeds fly up as sparks
    const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), 16); sparks.userData.noContact = true; sparks.frustumCulled = false; root.add(sparks);
    const p = V(), q = V(), dir = V();
    return {
      root,
      pose(t, k, time) {
        const flick = k * (0.6 + 0.25 * Math.sin(time * 9) + 0.15 * Math.sin(time * 23));
        order.forEach((si, n) => { const a = logs[n], b = spokes[si], d = (1 - a.p.y / 2) * 0.2 + (n / N) * 0.06, m = seg(t, 0.1 + d, 0.36 + d); pose(o, a, b, m, 0, 1.5); s.set(lerp(Rq, Rq * b.s.x, m), lerp(Rq, Rq * b.s.y, m), lerp(Rq, Rq * b.s.x, m)); im.setMatrixAt(n, M.compose(o.position, o.quaternion, s)); });
        im.instanceMatrix.needsUpdate = true;
        for (const c of chil) {
          const m = seg(t, 0.42 + c.i * 0.035, 0.68 + c.i * 0.035), hop = Math.sin(m * Math.PI) * 1.2, snap = seg(t, 0.2 + c.i * 0.02, 0.36 + c.i * 0.02, ease.in);
          const path = (u) => { p.copy(c.flat(u)); q.copy(c.to(u)); p.lerp(q, m); p.y += hop * (1 - 0.4 * u); p.x += k * u * u * (0.13 * Math.sin(time * 5 + c.ph - u * 3) + 0.05 * Math.sin(time * 11 + c.ph * 2 - u * 4)); p.y += k * u * 0.07 * Math.sin(time * 7 + c.ph); return p; };
          c.w.set(path, (u) => c.r * Math.sqrt(clamp(u * 9 + 0.12)) * (1 - 0.32 * u - 0.05 * u * u) * Math.pow(1 - u, 0.42) + 0.004, { ref: V(0.1, 0.2, 1) });
          c.cap.visible = snap < 1; if (c.cap.visible) { q.copy(c.flat(0)); dir.copy(c.flat(0.05)).sub(q).normalize(); c.cap.position.copy(q); c.cap.position.y += snap * 7; c.cap.position.z += snap * 2; c.cap.quaternion.setFromUnitVectors(Y, dir); c.cap.rotateX(snap * 5); }
          c.m.userData.u.uHot.value = flick;
        }
        glow.material.opacity = seg(t, 0.8, 1) * (0.32 + 0.4 * flick); glow.visible = t > 0.8;
        sparks.visible = k > 0.02; if (sparks.visible) for (let i = 0; i < 16; i++) { const u = (time * 0.55 + i * 0.618) % 1, a = i * 2.4; M.makeTranslation(Math.cos(a) * 0.5 + 0.35 * Math.sin(u * 5 + i) * u, 1.2 + u * 3.6, Math.sin(a) * 0.4 + 0.4); const z = k * Math.sin(u * Math.PI); M.scale(s.set(z, z, z)); sparks.setMatrixAt(i, M); } sparks.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
