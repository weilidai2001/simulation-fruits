import { P, Sweep, THREE, V, curve, ease, group, lerp, mesh, noise, pose, quat, rng, seg, sheet } from '../core/kit.js';
import { leafMat, plain } from '../core/look.js';
import { quill, quillMat } from './cinnamon.js';

/** Basil leaf: glossy, domed, edges rolled under. */
const leafGeo = (curl, seed) => sheet(56, 24, (u, v) => { const a = (v - 0.5) * 2, w = 0.36 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.82))), 0.75) + 0.012 * (1 - u), rib = 0.035 * Math.abs(Math.sin((u - Math.abs(a) * 0.18) * 19)) * Math.abs(a) * (1 - a * a); return V(a * w * (1 - curl * 0.25), u - 0.5, 0.05 + 0.17 * Math.sin(u * Math.PI) * curl - a * a * 0.13 * (0.6 + curl) + rib - 0.05 * Math.exp(-((a / 0.12) ** 2)) + (noise(u * 4 + seed, v * 3) - 0.5) * 0.07); });
// swept leaves on the photo: centre, length, angle of the tip, height off the panel
const LEAVES = [[420, 577, 0.86, 1.75, 0.16], [358, 618, 1.15, 1.72, 0.1], [500, 590, 1.05, -1.45, 0.34], [462, 602, 0.8, 0.5, 0.26], [600, 607, 0.95, 0.55, 0.36], [570, 620, 0.62, -0.95, 0.2], [440, 640, 0.6, 2.7, 0.3], [512, 632, 0.72, -0.3, 0.44], [478, 645, 0.95, 1.3, 0.14], [395, 662, 0.62, 1.3, 0.1], [530, 640, 0.6, -1.3, 0.1], [553, 668, 0.52, 2.65, 0.1], [410, 517, 0.8, -1.15, 0.12], [634, 438, 0.78, -1.68, 0.1], [636, 398, 0.42, -0.7, 0.1]];

export default {
  id: 'broom', from: 'Basil, chives, cinnamon', to: 'Broom', accent: '#3f6f1f', secs: 9,
  build() {
    const root = group(), broom = group(root), tie = P(503, 432, 0.7), f = rng(12), Z = V(0, 0, 1); broom.position.copy(tie);
    const L = 3.05, R = 0.175, g = quill(L / R); g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.62), 1)); const stick = mesh(g, quillMat(), broom); stick.scale.setScalar(R);
    const top = P(355, 118, 0.62).sub(tie), foot = P(480, 388, 0.72).sub(tie), sb = { p: top.clone().add(foot).multiplyScalar(0.5), q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), top.clone().sub(foot).normalize()), s: R }, sa = { p: P(800, 470, 0.4).sub(tie), q: quat(0, 0.6, 0.05), s: R };
    // chives: parallel in the bundle, pinched by the tie, fanned at the foot
    const greens = ['#39591c', '#4c7026', '#2d4d16'].map((c) => plain(c, { roughness: 0.42 })), n = 46, chives = [];
    for (let i = 0; i < n; i++) {
      const a = f() * 6.283, r = Math.sqrt(f()), cx = Math.cos(a) * r, cz = Math.sin(a) * r, fan = f(), w = new Sweep(26, 7); mesh(w.geo, greens[i % 3], broom);
      const T = P(478 + cx * 40, 378 + 14 * cx + f.range(-14, 12), 0.72 + cz * 0.3).sub(tie), K = V(cx * 0.2, cx * 0.06, cz * 0.16), E = P(495 + (cx * 0.5 + 0.5) * 132 + f.range(-10, 10), 583 - (cx * 0.5 + 0.5) * 40 + f.range(-14, 14), 0.42 + cz * 0.3).sub(tie), H = K.clone().lerp(E, 0.5).add(V(-0.12 + 0.12 * cx, 0.06, 0.1));
      const x = cx * 0.42 + f.range(-0.03, 0.03); chives.push({ w, a: curve([V(x, 2.2 + f.range(-0.1, 0.1), cz * 0.25), V(x * 1.02, 0.6, cz * 0.26), V(x * 0.98, -1, cz * 0.26), V(x + f.range(-0.06, 0.06), -2.5 + f.range(-0.2, 0.2), cz * 0.25)].map((p) => p.add(V(0.35, -0.35, 0)))), b: curve([T, K, H, E]), r: f.range(0.03, 0.043), ph: f() * 6 });
    }
    const loop = new Sweep(80, 8), band = mesh(loop.geo, greens[1], broom); let wound = -1;
    // basil sprig
    const mat = leafMat('basil'), shapes = [0.3, 0.7, 1.1, 1.5].map((c, i) => leafGeo(c, i * 3)), sprig = V(-2.75, 0, 0), st = new Sweep(30, 9), stem = mesh(st.geo, plain('#7d9a4a', { roughness: 0.5 }), root); st.set(curve([V(0.1, -2.3, 0), V(-0.05, -0.8, 0), V(0.02, 0.8, 0), V(0, 2.0, 0)]), (s) => 0.075 - 0.035 * s);
    // [height on the stem, lean from upright, length, how far it faces us]
    const GROW = [[-1.35, -1.45, 1.35, 0.1], [-1.3, 1.4, 1.3, 0.1], [-0.75, -0.25, 0.95, 1.05], [-0.35, 1.25, 1.35, 0.15], [-0.3, -1.3, 1.3, 0.15], [0.15, 0.35, 0.95, 0.95], [0.55, -1.05, 1.15, 0.2], [0.6, 1.0, 1.1, 0.2], [0.95, 0.1, 0.8, 0.8], [1.3, 0.75, 0.8, 0.3], [1.3, -0.8, 0.82, 0.3], [1.6, 0.3, 0.6, 0.5], [1.65, -0.35, 0.55, 0.4], [1.85, 0.45, 0.42, 0.3], [1.9, -0.1, 0.4, 0.3]];
    const leaves = LEAVES.map(([x, y, l, a, z], i) => { const [h, ang, big, face] = GROW[i], dir = V(Math.sin(ang), Math.cos(ang) * (1 - face * 0.35), 0), m = mesh(shapes[i % 4], mat, root); return { m, a: { p: sprig.clone().add(V(0, h, 0.32 + face * 0.3 + i * 0.012)).addScaledVector(dir, big * 0.5 * (1 - face * 0.25) + 0.05), q: new THREE.Quaternion().setFromAxisAngle(Z, -ang).multiply(quat(-0.2 - face * 0.55, 0, 0)), s: big }, b: { p: P(x, y, z), q: new THREE.Quaternion().setFromAxisAngle(Z, a).multiply(quat(0, f.range(-0.35, 0.35), 0)), s: l }, i, ph: f() * 6 }; });
    const p = V();
    return {
      root,
      pose(t, k, time) {
        const sw = k * Math.sin(time * 3.4), dust = (o) => k * Math.max(0, Math.sin(time * 3.4 - 0.5 + o));
        broom.rotation.z = 0.13 * sw; broom.position.x = tie.x + 0.16 * sw; broom.position.z = lerp(tie.z, tie.z + 0.15, k);
        for (const c of chives) { const m = seg(t, 0.2, 0.55); c.w.set((s) => { p.copy(c.a(s)).lerp(c.b(s), m); const b = Math.max(0, s - 0.35); p.x -= 0.5 * sw * b * b; p.z += Math.sin(m * Math.PI) * 0.8; return p; }, (s) => c.r * (1 - 0.35 * s), {}); }
        const w = seg(t, 0.46, 0.64); band.visible = w > 0.01; if (band.visible && w !== wound) { wound = w; loop.set((s) => { const a = s * w * 6.283 * 2.1 + 1.2, h = (s - 0.5) * 0.14; return p.set(Math.cos(a) * 0.29, h + 0.06 * Math.cos(a) + 0.02, Math.sin(a) * 0.245); }, () => 0.045, { ref: V(0, 1, 0) }); }
        pose(stick, sa, sb, seg(t, 0.48, 0.74), 1.6);
        stem.position.copy(sprig).setZ(0.35); const gone = seg(t, 0.4, 0.62, ease.in); stem.position.y -= gone * 11; stem.rotation.z = gone * 0.8; stem.visible = gone < 1;
        for (const l of leaves) { const d = l.i * 0.012, m = seg(t, 0.36 + d, 0.78 + d); pose(l.m, l.a, l.b, m, 0.9, 0.7); const spin = Math.sin(m * Math.PI); l.m.rotateX(spin * 0.9 * Math.sin(l.ph)); l.m.rotateY(spin * 1.1 * Math.cos(l.ph)); const j = dust(l.ph * 0.2) * (l.i < 12 ? 1 : 0.5); l.m.position.x += 0.12 * sw * (l.i < 12 ? 1 : 0.3); l.m.position.z += 0.2 * j; l.m.rotateZ(0.15 * j * Math.sin(l.ph)); }
      },
    };
  },
};
