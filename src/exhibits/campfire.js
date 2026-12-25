import { Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, quat, rng, seg, smooth, untangle } from '../core/kit.js';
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
    const root = group(), f = rng(8), im = Object.assign(sticks(root, N, L / Rq, f), { name: 'stick' }), M = new THREE.Matrix4(), s = V(), o = new THREE.Object3D(), Y = V(0, 1, 0);
    // start: stacked like logs. finish: spokes round the fire, the front ones on top of their neighbours
    const yaw = 0.62, turn = (p) => p.applyAxisAngle(V(0, 1, 0), yaw).add(V(-2.5, 0, 0.1)), pile = []; for (let row = 0, k = 8; row < 4; row++, k--) for (let i = 0; i < k; i++) pile.push(turn(V((i - (k - 1) / 2) * Rq * 2.02, Rq + row * Rq * 1.74, f.range(-0.08, 0.08))));
    const spokes = Array.from({ length: N }, (_, i) => {
      // every other stick lies on top of its neighbours at the inner end, and all of them touch the ground at the outer end
      const a = (i / N) * Math.PI * 2 + f.range(-0.03, 0.03), len = f.range(0.84, 0.98), fat = f.range(0.8, 1.06), r = 1.04 + f.range(0, 0.1) + (i % 2) * 0.12, d = V(Math.cos(a), 0, Math.sin(a)), foot = Rq * fat + 0.02, head = foot + (i % 2) * 0.4;
      const A = d.clone().multiplyScalar(r).setY(head), B = d.clone().multiplyScalar(r + L * len).setY(foot), dir = B.clone().sub(A).normalize();
      return { p: A.add(B).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(Y, dir).multiply(new THREE.Quaternion().setFromAxisAngle(Y, f() * 6.28)), s: V(fat, len, 0), a };
    });
    // far side first, and each low stick before the raised ones that lean over it
    const late = (i) => Math.min(spokes[i].a, Math.PI * 2 - spokes[i].a) + (i % 2) * 0.4, order = spokes.map((_, i) => i).sort((a, b) => late(a) - late(b)), logs = pile.slice(0, N).reverse().map((p, i) => ({ p, q: quat(0, yaw, 0).multiply(quat(Math.PI / 2, 0, 0)).multiply(quat(0, f() * 6.28, 0)), i }));
    const skin = (c) => fruit({ roughness: 0.24, glow: [1, 0.12 + c * 0.6, 0.03], glowK: 0.2, uniforms: { uC: { value: c }, uHot: { value: 0 } }, bump: 'return .02*vnoise(vec3(p.x*2.5,p.y*1.4,p.z*2.5));',
      surf: 'vec3 r=mix(vec3(.28,.006,.008),vec3(.50,.016,.012),vnoise(vec3(p.x*2.,p.y*1.2,p.z*2.))), y=mix(vec3(.78,.42,.02),vec3(.72,.60,.03),w), o=mix(vec3(.72,.30,.02),vec3(.70,.50,.03),smoothstep(.3,1.,w)); col=uC<.3?r:uC<.8?mix(r,o,smoothstep(.0,.45,w+.3*vnoise(p*2.))):y; glow=1.+2.5*uHot*(.6+w);' });
    const mats = new Map(), green = plain('#5c7a2a', { roughness: 0.5 });
    const chil = FLAMES.map((c, i) => {
      const w = new Sweep(44, 16), key = c.c; if (!mats.has(key)) mats.set(key, skin(key)); mesh(w.geo, mats.get(key), root).name = `chilli${i}`;
      const pts = c.p.map(([x, y]) => G(x, y, c.z)), len = pts.reduce((a, p, j) => a + (j ? p.distanceTo(pts[j - 1]) : 0), 0), row = i, x0 = 0.55 + (row % 4) * 0.72, z0 = row < 4 ? -0.95 : 1.5, bend = f.range(-0.25, 0.25);
      const flat = curve([V(x0 + bend * 0.2, c.r, z0 + 0.1 - len * 0.35), V(x0 + bend, c.r, z0), V(x0 - bend, c.r * 0.9, z0 + len * 0.35), V(x0 - bend * 2.2, c.r * 0.5, z0 + len * 0.62)]);
      const cap = group(root); cap.name = `cap${i}`; const cs = new Sweep(14, 10); cs.set(curve([V(0, 0.12, 0), V(0, 0, 0), V(0.02, -0.3, 0.04), V(0.1, -0.62, 0.1)]), (q) => (q < 0.3 ? c.r * 0.8 * Math.sqrt(1 - (q / 0.3) ** 2 * 0.85) : c.r * 0.26)); mesh(cs.geo, green, cap); return { ...c, w, to: curve(pts), flat, cap, i, m: mats.get(key), ph: f() * 6 };
    });
    const gc = canvas(128), x = gc.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,150,40,.85)'); g.addColorStop(0.4, 'rgba(255,110,20,.3)'); g.addColorStop(1, 'rgba(255,90,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: tex(gc), transparent: true, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.01; glow.userData.noContact = true; glow.renderOrder = 2; root.add(glow);
    // chilli seeds fly up as sparks
    const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), 16); sparks.userData.noContact = true; sparks.frustumCulled = false; root.add(sparks);
    const p = V(), q = V(), dir = V(), half = V(), step0 = V(), rise = (i, t) => seg(t, 0.12 + i * 0.03, 0.36 + i * 0.03);
    /** A stick's planned path: up off the pile, round the fire on its own side, down into its spoke. */
    const plan = (n, t) => {
      const a = logs[n], b = spokes[order[n]], m = seg(t, 0.32 + n * 0.0165, 0.6 + n * 0.0165, (x) => x * x * (3 - 2 * x)), go = smooth(0.12, 0.88, m), up = smooth(0, 0.3, m) * smooth(1, 0.72, m);
      const a0 = Math.atan2(a.p.z, a.p.x), a1 = b.a > Math.PI ? b.a - Math.PI * 2 : b.a, from = a1 >= 0 ? (a0 < 0 ? a0 + Math.PI * 2 : a0) : a0 > 0 ? a0 - Math.PI * 2 : a0, ang = lerp(from, a1, go), rad = lerp(Math.hypot(a.p.x, a.p.z), Math.hypot(b.p.x, b.p.z), go) + 0.9 * Math.sin(go * Math.PI);
      o.position.set(Math.cos(ang) * rad, lerp(a.p.y, b.p.y, go) + up * 1.5, Math.sin(ang) * rad); o.quaternion.copy(a.q).slerp(b.q, go); return { m, s: b.s };
    };
    const flame = (c, m) => { const hop = Math.sin(m * Math.PI) * 1.2; return (u) => { p.copy(c.flat(u)); q.copy(c.to(u)); p.lerp(q, m); p.y += hop * (1 - 0.4 * u); return p; }; }, thick = (c, u) => c.r * Math.sqrt(clamp(u * 9 + 0.12)) * (1 - 0.32 * u - 0.05 * u * u) * Math.pow(1 - u, 0.42) + 0.004;
    const round = untangle({ n: N + chil.length, from: 0.1, to: 1, keys: 150, passes: 14, gap: 0.06, planes: () => [[0, 1, 0, 0]],
      give: (i, t) => { const m = i < N ? plan(i, t).m : rise(i - N, t); return 4 * m * (1 - m); },
      caps: (i, t) => {
        if (i < N) { const b = plan(i, t), r = lerp(Rq, Rq * b.s.x, b.m); half.set(0, (L / 2) * lerp(1, b.s.y, b.m) - r * 0.6, 0).applyQuaternion(o.quaternion); const c = o.position; return [c.x - half.x, c.y - half.y, c.z - half.z, c.x + half.x, c.y + half.y, c.z + half.z, r]; }
        const c = chil[i - N], f = flame(c, rise(i - N, t)), out = []; let a = f(0).clone(); for (let k = 1; k <= 7; k++) { const e = f(k / 7).clone(); out.push(a.x, a.y, a.z, e.x, e.y, e.z, thick(c, (k - 0.5) / 7)); a = e; } return out;
      } });
    return {
      root,
      pose(t, k, time) {
        const flick = k * (0.6 + 0.25 * Math.sin(time * 9) + 0.15 * Math.sin(time * 23));
        for (let n = 0; n < N; n++) { const b = plan(n, t); round(n, t, o.position); s.set(lerp(Rq, Rq * b.s.x, b.m), lerp(Rq, Rq * b.s.y, b.m), lerp(Rq, Rq * b.s.x, b.m)); im.setMatrixAt(n, M.compose(o.position, o.quaternion, s)); }
        im.instanceMatrix.needsUpdate = true;
        for (const c of chil) {
          const m = rise(c.i, t), snap = seg(t, 0.03 + c.i * 0.022, 0.16 + c.i * 0.022, ease.in), bent = flame(c, m), step = round(N + c.i, t, step0.set(0, 0, 0));
          const path = (u) => { bent(u).add(step); const w = p.x * 0.9; p.x += k * u * u * (0.13 * Math.sin(time * 5 + w - u * 3) + 0.05 * Math.sin(time * 11 + w - u * 4)); p.y += k * u * 0.07 * Math.sin(time * 7 + w); return p; };
          c.w.set(path, (u) => thick(c, u), { ref: V(0.1, 0.2, 1) });
          c.cap.visible = snap < 1; if (c.cap.visible) { q.copy(c.flat(0)); dir.copy(c.flat(0.05)).sub(q).normalize(); const clear = smooth(0.02, 0.2, snap); c.cap.position.copy(q).addScaledVector(dir, -0.7 * clear); c.cap.position.y += (snap * 7 + 0.35) * clear; c.cap.quaternion.setFromUnitVectors(Y, dir); c.cap.rotateX(Math.max(0, snap - 0.18) * 5); }
          c.m.userData.u.uHot.value = flick;
        }
        glow.material.opacity = seg(t, 0.8, 1) * (0.32 + 0.4 * flick); glow.visible = t > 0.8;
        sparks.visible = k > 0.02; if (sparks.visible) for (let i = 0; i < 16; i++) { const u = (time * 0.55 + i * 0.618) % 1, a = i * 2.4; M.makeTranslation(Math.cos(a) * 0.5 + 0.35 * Math.sin(u * 5 + i) * u, 1.2 + u * 3.6, Math.sin(a) * 0.4 + 0.4); const z = k * Math.sin(u * Math.PI); M.scale(s.set(z, z, z)); sparks.setMatrixAt(i, M); } sparks.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
