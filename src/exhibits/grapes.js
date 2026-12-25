import { P, Sweep, THREE, V, clamp, curve, group, lerp, mesh, profile, rng, seg, smooth, untangle, withRest } from '../core/kit.js';
import { fruit, plain } from '../core/look.js';

const N = 168;
// half-widths down the height (panel units), bottle measured from the photo, bunch from memory
const bottle = profile([[-3.72, 0.93], [-3.4, 1.0], [0.75, 1.0], [1.15, 0.93], [2.05, 0.46], [3.5, 0.42]]);
const bunch = profile([[-3.1, 0.12], [-2.6, 0.5], [-1.2, 1.15], [0.6, 1.62], [1.5, 1.45], [2.1, 0.7]]);

/** Shakes balls apart until they sit side by side inside a profile. */
function settle(prof, lo, hi, flat, r, seed) {
  const f = rng(seed), p = []; let vol = 0; const cum = [];
  for (let i = 0; i < 200; i++) { vol += prof(lerp(lo, hi, i / 199)) ** 1.75; cum.push(vol); }
  for (let i = 0; i < N; i++) { const q = ((i + f()) / N) * vol, k = cum.findIndex((c) => c >= q), y = lerp(lo, hi, k / 199), a = f() * 6.283, s = Math.sqrt(f()) * prof(y); p.push(V(Math.cos(a) * s, y, Math.sin(a) * s * flat)); }
  const d = V();
  for (let it = 0; it < 90; it++) {
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { d.subVectors(p[i], p[j]); const l = d.length() || 1e-3; if (l < r) { d.multiplyScalar(((r - l) / l) * 0.45); p[i].add(d); p[j].sub(d); } }
    for (const q of p) { q.y = clamp(q.y, lo + 0.12, hi - 0.1); const w = Math.max(0.05, prof(q.y) - 0.13), l = Math.hypot(q.x, q.z / flat); if (l > w) { q.x *= w / l; q.z *= w / l; } }
  }
  return p.sort((a, b) => b.y - a.y);
}

/** Settles grapes of their real size and tilt inside a profile and round the twigs, until nothing overlaps. */
function press(list, size, tilt, prof, lo, hi, flat, twigs) {
  const n = list.length, all = n + twigs.length, at = list.map((p) => p.clone()), axis = tilt.map((q, i) => V(0, 1, 0).applyQuaternion(q).multiplyScalar(size[i].r * (size[i].l - 1))), v = V();
  for (let round = 0; round < 14; round++) {
    const push = untangle({ n: all, keys: 1, passes: 6, gap: 0.004, give: (i) => (i < n ? 1 : 0), caps: (i) => { if (i >= n) return twigs[i - n]; const p = at[i], a = axis[i]; return [p.x - a.x, p.y - a.y, p.z - a.z, p.x + a.x, p.y + a.y, p.z + a.z, size[i].r]; } });
    at.forEach((p, i) => { p.add(push(i, 0, v.set(0, 0, 0))); if (round > 11) return; p.y = clamp(p.y, lo + 0.1, hi - 0.08); const w = Math.max(0.06, prof(p.y) - 0.1), l = Math.hypot(p.x, p.z / flat); if (l > w) { p.x *= w / l; p.z *= w / l; } });
  }
  return at;
}
/** A twig as a row of capsules, for the solver. */
const rod = (c, r0, r1, n) => { const o = []; for (let k = 0; k < n; k++) { const a = c(k / n).clone(), b = c((k + 1) / n); o.push(a.x, a.y, a.z, b.x, b.y, b.z, lerp(r0, r1, (k + 0.5) / n)); } return o; };

export default {
  id: 'wine-bottle', from: 'Grapes', to: 'Bottle of white', accent: '#a3a01c', secs: 8,
  build() {
    const root = group(), rig = group(root); rig.position.copy(P(520, 510, 1.35));
    let A = settle(bunch, -3.1, 2.1, 0.92, 0.46, 3), B = settle(bottle, -3.72, 3.5, 0.8, 0.44, 7); const f = rng(9);
    // keep neighbours together: within each band of height, match front to front and side to side
    for (let i = 0; i < N; i += 24) { const s = (l) => { const c = l.slice(i, i + 24).sort((a, b) => a.z - b.z), h = c.length / 2; [...c.slice(0, h).sort((a, b) => a.x - b.x), ...c.slice(h).sort((a, b) => a.x - b.x)].forEach((q, j) => (l[i + j] = q)); }; s(A); s(B); }
    const geo = withRest(new THREE.SphereGeometry(1, 22, 16)), seeds = new Float32Array(N).map(() => f());
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
    const mat = fruit({
      roughness: 0.3, glow: [0.95, 0.9, 0.12], glowK: 0.75, glowP: 1.9, core: 0.42, seeded: true,
      surf: `float n=fbm(p*2.2+seed*20.), v=vnoise(vec3(atan(p.z,p.x)*5.+seed*9.,p.y*1.4,seed*30.)); col=mix(vec3(.19,.21,.015),vec3(.58,.58,.07),n*.9+seed*.6-.25); col=mix(col,vec3(.72,.70,.24),.28*smoothstep(.55,.8,v));
        col=mix(col,vec3(.2,.13,.05),smoothstep(.985,.995,-p.y)); rough=.26+.22*n; glow=.75+.5*seed;`,
    });
    const im = new THREE.InstancedMesh(geo, mat, N); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = 'grape'; rig.add(im);
    // stem: the same twigs, bent from bunch to bottle
    const woody = plain('#20150b', { roughness: 0.85 }), twigs = [];
    const twig = (a, b, r0, r1) => { const s = new Sweep(26, 7); mesh(s.geo, woody, rig).name = `twig${twigs.length}`; twigs.push({ s, a: curve(a), b: curve(b), r0, r1, r: (x) => lerp(r0, r1, x) }); };
    const o = (x, y, z = 0.35) => P(x, y, z).sub(V(0.2, -0.1, 0));
    twig([V(0.1, 3.3, 0), V(0, 2.7, 0), V(0, 1.6, 0), V(0.05, 0, 0.1), V(0, -2.4, 0)], [o(520, 262, 0.3), o(512, 330, 0.45), o(518, 420, 0.62), o(505, 480, 0.66), o(502, 560, 0.62)], 0.062, 0.04);
    twig([V(0.1, 3.3, 0), V(-0.35, 3.42, 0), V(-0.7, 3.36, 0.05)], [o(507, 440, 0.64), o(492, 420, 0.68), o(478, 402, 0.7)], 0.075, 0.05);
    twig([V(0.1, 3.3, 0), V(0.4, 3.36, 0), V(0.85, 3.3, 0)], [o(514, 405, 0.62), o(528, 392, 0.68), o(536, 372, 0.7)], 0.075, 0.045);
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, y = 1.5 - i * 0.5; const e = [[575, 515], [452, 545], [560, 408], [462, 462], [590, 540], [470, 700], [600, 700]][i], b = [[505, 500], [502, 530], [516, 418], [506, 455], [560, 512], [500, 640], [590, 620]][i]; twig([V(0, y, 0), V(s * 0.45, y - 0.05, 0.3), V(s * 0.9, y - 0.25, 0.45)], [o(b[0], b[1], 0.62), o((b[0] + e[0]) / 2, (b[1] + e[1]) / 2 - 6, 0.72), o(e[0], e[1], 0.74)], 0.034, 0.02); }
    const size = A.map(() => ({ r: f.range(0.2, 0.245), l: f.range(1.05, 1.22) })), qa = A.map((a) => new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), V(a.x * 0.5, -1, a.z * 0.5).normalize())), qb = A.map(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(f.range(-1, 1), 0, f.range(-1.2, 1.2))));
    A = press(A, size, qa, bunch, -3.1, 2.1, 0.95, twigs.map((g) => rod(g.a, g.r0, g.r1, 6))); B = press(B, size, qb, bottle, -3.72, 3.5, 0.86, twigs.map((g) => rod(g.b, g.r0, g.r1, 6)));
    const it = A.map((a, i) => ({ a, b: B[i], ...size[i], qa: qa[i], qb: qb[i], d: f() }));
    const M = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), s = V(), c = V(), w = V();
    const part = (i, t) => seg(t, 0.14 + (i / N) * 0.3 + it[i].d * 0.05, 0.52 + (i / N) * 0.3 + it[i].d * 0.05), bend = (t) => seg(t, 0.2, 0.8), turn = (t) => { const go = seg(t, 0.14, 0.86); return -0.35 * (1 - go) + go * Math.PI * 2; }, forward = (t) => lerp(1.55, 1.35, t) + 0.9 * Math.sin(seg(t, 0.12, 0.9) * Math.PI);
    /** The planned path: out from the bunch, down or up, and in to the bottle. */
    const plan = (i, t) => { const g = it[i], m = part(i, t), out = Math.sin(m * Math.PI); p.lerpVectors(g.a, g.b, m); const l = Math.hypot(p.x, p.z) || 1; p.x += (p.x / l) * out * (0.35 + g.d * 0.8); p.z += (p.z / l) * out * (0.35 + g.d * 0.6); p.y += out * 0.25; return m; };
    const round = untangle({ n: N + twigs.length, from: 0.13, to: 0.95, keys: 110, passes: 6, gap: 0.03, give: (i, t) => { if (i >= N) return 0; const m = part(i, t); return Math.max(4 * m * (1 - m), 0.35 * smooth(0.13, 0.22, t) * smooth(0.95, 0.72, t)); },
      caps: (i, t) => { if (i >= N) { const g = twigs[i - N], k = bend(t); return rod((x) => w.copy(g.a(x)).lerp(g.b(x), k), g.r0, g.r1, 5); } const g = it[i], m = plan(i, t); q.copy(g.qa).slerp(g.qb, m); c.set(0, g.r * (g.l - 1), 0).applyQuaternion(q); return [p.x - c.x, p.y - c.y, p.z - c.z, p.x + c.x, p.y + c.y, p.z + c.z, g.r]; },
      planes: (t) => { const a = turn(t); return [[-Math.sin(a), 0, Math.cos(a), 0.05 - forward(t)]]; } }); // the board, seen from the turning bunch
    return {
      root,
      pose(t, k, time) {
        const go = seg(t, 0.14, 0.86); rig.position.z = forward(t);
        rig.rotation.y = turn(t) + k * 0.45 * Math.sin(time * 0.7); rig.rotation.z = 0.05 * Math.sin(t * 9) * (1 - go);
        it.forEach((g, i) => {
          const m = plan(i, t); round(i, t, p);
          q.copy(g.qa).slerp(g.qb, m); const z = g.r; s.set(z, z * g.l, z); im.setMatrixAt(i, M.compose(p, q, s));
        });
        im.instanceMatrix.needsUpdate = true;
        const u = bend(t); if (u !== this.u) { this.u = u; for (const g of twigs) g.s.set((x) => p.copy(g.a(x)).lerp(g.b(x), u), g.r, { ref: V(0.3, 0.2, 1) }); }
      },
    };
  },
};
