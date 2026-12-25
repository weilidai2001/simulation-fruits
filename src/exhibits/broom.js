import { P, Sweep, THREE, V, curve, ease, group, lerp, mesh, noise, pose, quat, rng, seg, sheet, untangle } from '../core/kit.js';
import { leafMat, plain } from '../core/look.js';
import { quill, quillMat } from './cinnamon.js';

/** Basil leaf: glossy, domed, edges rolled under. */
const leafAt = (curl, seed) => (u, v) => { const a = (v - 0.5) * 2, w = 0.36 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.75) + 0.012 * (1 - u), rib = 0.035 * Math.abs(Math.sin((u - Math.abs(a) * 0.18) * 19)) * Math.abs(a) * (1 - a * a); return V(a * w * (1 - curl * 0.25), u - 0.5, 0.05 + 0.17 * Math.sin(u * Math.PI) * curl - a * a * 0.13 * (0.6 + curl) + rib - 0.05 * Math.exp(-((a / 0.12) ** 2)) + (noise(u * 4 + seed, v * 3) - 0.5) * 0.07); };
// swept leaves on the photo: centre, length, angle of the tip, height off the panel
const LEAVES = [[420, 577, 0.86, 1.75, 0.16], [358, 618, 1.15, 1.72, 0.18], [500, 590, 1.05, -1.45, 0.34], [462, 602, 0.8, 0.5, 0.26], [600, 607, 0.95, 0.55, 0.36], [570, 620, 0.62, -0.95, 0.2], [440, 640, 0.6, 2.7, 0.3], [512, 632, 0.72, -0.3, 0.44], [478, 645, 0.95, 1.3, 0.14], [395, 662, 0.62, 1.3, 0.1], [530, 640, 0.6, -1.3, 0.1], [553, 668, 0.52, 2.65, 0.1], [410, 517, 0.8, -1.15, 0.12], [634, 438, 0.78, -1.68, 0.1], [636, 398, 0.42, -0.7, 0.1]];

export default {
  id: 'broom', from: 'Basil, chives, cinnamon', to: 'Broom', accent: '#3f6f1f', secs: 9,
  build() {
    const root = group(), broom = group(root), tie = P(503, 432, 0.7), f = rng(12), Z = V(0, 0, 1); broom.position.copy(tie);
    const L = 3.05, R = 0.175, g = quill(L / R); g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.62), 1)); const stick = mesh(g, quillMat(), broom); stick.scale.setScalar(R); stick.name = 'stick';
    const top = P(355, 118, 0.62).sub(tie), foot = P(480, 388, 0.72).sub(tie), sb = { p: top.clone().add(foot).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), top.clone().sub(foot).normalize()), s: R }, sa = { p: P(800, 470, 0.4).sub(tie), q: quat(0, 0.6, 0.05), s: R }, axis = top.clone().sub(foot).normalize(), ready = { ...sb, p: sb.p.clone().addScaledVector(axis, 1.25).add(V(0, 0, 0.1)) };
    // chives: parallel in the bundle, pinched by the tie, fanned at the foot
    const greens = ['#39591c', '#4c7026', '#2d4d16'].map((c) => plain(c, { roughness: 0.42 })), n = 46, chives = [];
    for (let i = 0; i < n; i++) {
      f(); f(); const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n), cx = Math.cos(a) * r, cz = Math.sin(a) * r, fan = f(), w = new Sweep(26, 7); mesh(w.geo, greens[i % 3], broom).name = `chive${i}`;
      const rim = lerp(0.62, 1, r) / Math.max(r, 0.05), T = P(478 + cx * rim * 42, 378 + 14 * cx + f.range(-14, 12), 0.72 + cz * rim * 0.4).sub(tie), K = V(cx * 0.2, cx * 0.06, cz * 0.18), E = P(495 + (cx * 0.5 + 0.5) * 132 + f.range(-1, 1), 583 - (cx * 0.5 + 0.5) * 40 + f.range(-14, 14), 0.42 + cz * 0.3).sub(tie), H = K.clone().lerp(E, 0.5).add(V(-0.12 + 0.12 * cx, 0.06, 0.1));
      const x = cx * 0.44 + f.range(-0.003, 0.003); chives.push({ w, a: curve([V(x, 2.2 + f.range(-0.1, 0.1), cz * 0.4), V(x * 1.02, 0.6, cz * 0.4), V(x * 0.98, -1, cz * 0.4), V(x + f.range(-0.004, 0.004), -2.5 + f.range(-0.2, 0.2), cz * 0.4)].map((p) => p.add(V(0.35, -0.35, 0)))), b: curve([T, K, H, E]), r: f.range(0.027, 0.037), ph: f() * 6 });
    }
    const loop = new Sweep(80, 8), band = mesh(loop.geo, greens[1], broom); band.name = 'band'; let wound = -1;
    // basil sprig
    const mat = leafMat('basil'), forms = [0.3, 0.7, 1.1, 1.5].map((c, i) => leafAt(c, i * 3)), shapes = forms.map((g) => sheet(56, 24, g)), sprig = V(-2.75, 0, 0), st = new Sweep(30, 9), stem = mesh(st.geo, plain('#7d9a4a', { roughness: 0.5 }), root); st.set(curve([V(0.1, -2.3, 0), V(-0.05, -0.8, 0), V(0.02, 0.8, 0), V(0, 2.0, 0)]), (s) => 0.075 - 0.035 * s);
    // [height on the stem, lean from upright, length, how far it faces us]
    const GROW = [[-1.35, -1.45, 1.35, 0.1], [-1.3, 1.4, 1.3, 0.1], [-0.75, -0.25, 0.95, 1.05], [-0.35, 1.25, 1.35, 0.15], [-0.3, -1.3, 1.3, 0.15], [0.15, 0.35, 0.95, 0.95], [0.55, -1.05, 1.15, 0.2], [0.6, 1.0, 1.1, 0.2], [0.95, 0.1, 0.8, 0.8], [1.3, 0.75, 0.8, 0.3], [1.3, -0.8, 0.82, 0.3], [1.6, 0.3, 0.6, 0.5], [1.65, -0.35, 0.55, 0.4], [1.85, 0.45, 0.42, 0.3], [1.9, -0.1, 0.4, 0.3]];
    const leaves = LEAVES.map(([x, y, l, a, z], i) => { const [h, ang, big, face] = GROW[i], dir = V(Math.sin(ang), Math.cos(ang) * (1 - face * 0.35), 0), m = Object.assign(mesh(shapes[i % 4], mat, root), { name: `leaf${i}` }); return { m, a: { p: sprig.clone().add(V(0, h, 0.42 + face * 0.3 + i * 0.012)).addScaledVector(dir, big * 0.5 * (1 - face * 0.25) + 0.05), q: new THREE.Quaternion().setFromAxisAngle(Z, -ang).multiply(quat(-0.2 - face * 0.55, 0, 0)), s: big }, b: { p: P(x, y, z), q: new THREE.Quaternion().setFromAxisAngle(Z, a).multiply(quat(0, f.range(-0.35, 0.35), 0)), s: l }, i, ph: f() * 6 }; });
    // the leaves fly as a swarm: each is a few rods laid across it, kept clear of the others, the brush and the board
    const p = V(), fly = new THREE.Object3D(), bones = forms.map((g) => [0.2, 0.5, 0.8].map((v) => [0.05, 0.35, 0.65, 0.95].map((u) => g(u, v)))), brush = [];
    for (const cx of [-0.85, -0.42, 0, 0.42, 0.85]) { const K = V(cx * 0.2, cx * 0.06, 0), E = P(495 + (cx * 0.5 + 0.5) * 132, 583 - (cx * 0.5 + 0.5) * 40, 0.42).sub(tie), c = curve([K, K.clone().lerp(E, 0.5).add(V(-0.12 + 0.12 * cx, 0.06, 0.1)), E.lerp(K, -0.06)]); for (let j = 0; j < 3; j++) { const a = c(j / 3).clone().add(tie), b = c((j + 1) / 3).clone().add(tie); brush.push(a.x, a.y, a.z, b.x, b.y, b.z, 0.23 + 0.05 * j); } }
    const plan = (l, t) => { const d = l.i * 0.012, m = seg(t, 0.36 + d, 0.78 + d), spin = Math.sin(m * Math.PI); pose(fly, l.a, l.b, m, 1.6, 0.7); fly.rotateX(spin * 0.9 * Math.sin(l.ph)); fly.rotateY(spin * 1.1 * Math.cos(l.ph)); return m; };
    const rods = (i, t) => { if (i === leaves.length) return t < 0.5 ? [0, -50, 0, 0, -50, 0, 0.1] : brush; const l = leaves[i], out = [], a = V(), b = V(); plan(l, t); const s = fly.scale.x; for (const row of bones[i % 4]) for (let j = 0; j < 3; j++) { a.copy(row[j]).multiplyScalar(s).applyQuaternion(fly.quaternion).add(fly.position); b.copy(row[j + 1]).multiplyScalar(s).applyQuaternion(fly.quaternion).add(fly.position); out.push(a.x, a.y, a.z, b.x, b.y, b.z, 0.09 * s + 0.01); } return out; };
    const swarm = { n: leaves.length + 1, planes: () => [[0, 0, 1, 0]] }, rest = [0, 1].map((T) => untangle({ ...swarm, keys: 1, passes: 40, give: (i) => (i < leaves.length ? 1 : 0), caps: (i) => rods(i, T) }));
    for (const l of leaves) { l.a.p.add(rest[0](l.i, 0, V())); l.b.p.add(rest[1](l.i, 0, V())); }
    const round = untangle({ ...swarm, from: 0.34, to: 0.97, keys: 90, passes: 12, gap: 0.04, give: (i, t) => { if (i === leaves.length) return 0; const m = seg(t, 0.36 + i * 0.012, 0.78 + i * 0.012); return 4 * m * (1 - m); }, caps: rods });
    return {
      root,
      pose(t, k, time) {
        const sw = k * Math.sin(time * 3.4), dust = (o) => k * Math.max(0, Math.sin(time * 3.4 - 0.5 + o));
        broom.rotation.z = 0.13 * sw; broom.position.x = tie.x + 0.16 * sw; broom.position.z = lerp(tie.z, tie.z + 0.15, k);
        for (const c of chives) { const m = seg(t, 0.2, 0.55); c.w.set((s) => { p.copy(c.a(s)).lerp(c.b(s), m); const b = Math.max(0, s - 0.35); p.x -= 0.5 * sw * b * b; p.z += Math.sin(m * Math.PI) * 0.8; return p; }, (s) => c.r * (1 - 0.35 * s) * (1 - 0.42 * m * Math.exp(-(((s - 0.33) / 0.13) ** 2))), {}); }
        const w = seg(t, 0.53, 0.68); band.visible = w > 0.01; if (band.visible && w !== wound) { wound = w; loop.set((s) => { const a = s * w * 6.283 * 2.1 + 1.2, h = (s - 0.5) * 0.14; return p.set(Math.cos(a) * 0.31, h + 0.06 * Math.cos(a) + 0.02, Math.sin(a) * 0.285); }, () => 0.045, { ref: V(0, 1, 0) }); }
        if (t < 0.7) pose(stick, sa, ready, seg(t, 0.44, 0.7), 1.6); else pose(stick, ready, sb, seg(t, 0.7, 0.8));
        stem.position.copy(sprig).setZ(0.35); const gone = seg(t, 0.4, 0.62, ease.in); stem.position.y -= gone * 11; stem.rotation.z = gone * 0.8; stem.visible = gone < 1;
        for (const l of leaves) { plan(l, t); l.m.position.copy(round(l.i, t, fly.position)); l.m.quaternion.copy(fly.quaternion); l.m.scale.copy(fly.scale); const j = dust(l.ph * 0.08) * (l.i < 12 ? 1 : 0.5); l.m.position.x += 0.12 * sw * (l.i < 12 ? 1 : 0.3); l.m.position.z += 0.2 * j; l.m.rotateZ(0.07 * j * Math.sin(l.ph)); }
      },
    };
  },
};
