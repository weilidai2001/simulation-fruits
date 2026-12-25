import { P, Sweep, THREE, V, ease, group, lerp, mesh, noise, radial, seg, sheet, smooth } from '../core/kit.js';
import { fruit, leafMat, plain } from '../core/look.js';

/** Serrated mint leaf, hanging on the sprig (bent) and pressed open (flat). */
export function mintLeaf(L, W, seed, nu = 110) {
  const w = (u) => { const s = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 1.06))), 0.62) * W, k = (u * 11 + seed) % 1; return s * (1 - 0.085 * (1 - k) * smooth(0.05, 0.2, u)) + 0.03 * (1 - u); };
  const f = (bend, cup, wave) => (u, v) => {
    const a = (v - 0.5) * 2, x = a * w(u), th = bend * u, y = bend ? (Math.sin(th) / bend) * L : u * L, z = bend ? (-(1 - Math.cos(th)) / bend) * L : 0;
    return V(x * (1 - 0.12 * cup), y, z + cup * x * x * 0.5 / W + wave * (noise(u * 5 + seed, v * 4) - 0.5) * W * 0.55);
  };
  return sheet(nu, 26, [f(0.75, 0.75, 0.5), f(-0.12, -0.12, 0.55)]);
}

// angle and length of each leaf in the flower, measured from the photo. Front four are dark, back four backlit.
const C = P(487, 465);
const tip = (x, y) => { const d = P(x, y).sub(C); return { a: Math.atan2(d.y, d.x), l: Math.hypot(d.x, d.y) }; };
const NODES = [
  { y: -2.3, leaves: [tip(348, 232), tip(645, 692)], light: true, W: 0.98, z: 0.1 }, { y: -0.9, leaves: [tip(716, 325), tip(258, 622)], light: true, W: 0.98, z: 0.18 },
  { y: 0.45, leaves: [tip(767, 540), tip(193, 372)], W: 0.95, z: 0.42 }, { y: 1.45, leaves: [tip(566, 175), tip(415, 764)], W: 0.92, z: 0.55 },
];

export default {
  id: 'flower', from: 'Mint', to: 'Flower', accent: '#3f7a1c', secs: 7,
  build() {
    const root = group(), rig = group(root), sprig = group(rig); rig.position.copy(P(487, 470, 0.15));
    const leaves = [];
    NODES.forEach((n, i) => n.leaves.forEach((o, j) => {
      const az = group(sprig); az.name = `leaf${i}${j}`; const tilt = group(az), m = mesh(mintLeaf(o.l - (n.light ? 0.25 : 0.5), n.W, i * 3 + j * 1.7), leafMat(n.light ? 'mintlight' : 'mint'), tilt);
      leaves.push({ gap: n.light ? 0.25 : 0.5, az, tilt, m, n, i, to: o.a - Math.PI / 2, from: (i % 2) * Math.PI / 2 + j * Math.PI + 0.62, s0: lerp(0.98, 0.62, i / 3) });
    }));
    const st = new Sweep(40, 10), stem = mesh(st.geo, plain('#6f8a35', { roughness: 0.6 }), sprig);
    const ruff = mesh(sheet(24, 144, (u, v) => { const a = v * Math.PI * 2, r = 0.12 + u * 0.72 * (1 + 0.06 * Math.sin(a * 13)); return V(Math.cos(a) * r, 0.05 * Math.sin(a * 36) * u - 0.06 * u, Math.sin(a) * r); }), fruit({ side: THREE.DoubleSide, roughness: 0.6, glow: [0.7, 0.7, 0.05], glowK: 0.25, surf: 'float r=length(p.xz), a=atan(p.z,p.x); col=mix(vec3(.62,.60,.03),vec3(.44,.52,.03),smoothstep(.2,.85,r)); col*=.72+.4*smoothstep(-1.,1.,sin(a*36.));' }), sprig);
    const bud = fruit({ roughness: 0.5, glow: [0.2, 0.55, 0.05], glowK: 0.25, surf: 'float n=fbm(p*5.); col=mix(vec3(.04,.17,.03),vec3(.12,.33,.05),n*1.3);' }), budGeo = radial((d) => 0.235 * (1 - 0.1 * d.y + 0.04 * Math.abs(d.x)), 12);
    const buds = [[476, 433], [478, 470], [528, 470], [476, 508]].map(([x, y], i) => { const b = Object.assign(mesh(budGeo, bud, sprig), { name: `bud${i}` }), p = P(x, y).sub(C); return { b, to: V(p.x, 1.17 + (i === 1 ? 0.33 : 0), -p.y), from: V([-0.06, 0, 0.19, -0.06][i], [0.3, 0.52, 0.3, 0.3][i], [-0.18, 0, 0.02, 0.18][i]) }; });
    stem.name = 'stem'; ruff.name = 'ruff'; const up = V();
    return {
      root,
      pose(t, k, time) {
        // tip the sprig until we look straight down on it, fold the leaves open, turn them, and only then stack them:
        // while they are flat at different heights they can't cut through each other
        const tipk = seg(t, 0.08, 0.44), pack = seg(t, 0.62, 0.92), breathe = k * 0.05 * Math.sin(time * 1.4), s = 1 - tipk;
        rig.rotation.set(lerp(0.42, Math.PI / 2, tipk), 0, 0.12 * s); sprig.rotation.y = -0.25 * s + k * 0.16 * Math.sin(time * 0.6);
        rig.position.y = lerp(P(0, 560).y, P(0, 465).y, tipk); rig.position.z = 0.15 + 0.75 * s + Math.sin(rig.rotation.x) * lerp(4.0, 0.05, pack); // the foot of the stem stays in front of the board
        for (const l of leaves) {
          const m = seg(t, 0.2 + l.i * 0.035, 0.46 + l.i * 0.035), turn = seg(t, 0.42 + l.i * 0.03, 0.7 + l.i * 0.03);
          l.az.position.y = lerp(l.n.y, l.n.z, pack); let d = l.to - l.from; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
          l.az.rotation.y = l.from + d * turn; l.tilt.rotation.x = lerp(1.22 - l.i * 0.2, 1.5, m) + breathe * (1 + l.i * 0.4) * -1; l.m.scale.setScalar(lerp(l.s0, 1, m)); l.m.morphTargetInfluences[0] = m; l.m.position.y = l.gap * m;
        }
        const top = lerp(1.95, 0.5, pack), low = lerp(-4.0, -0.05, pack); st.set((x) => up.set(0.12 * Math.sin(x * 3) * s, lerp(low, top, x), 0), (x) => lerp(0.1, 0.05, x)); stem.visible = pack < 0.999;
        ruff.position.y = lerp(2.0, 0.9, pack) + k * 0.07; ruff.scale.setScalar(Math.max(0.05, seg(t, 0.58, 0.88, ease.back))); ruff.visible = t > 0.58;
        for (const b of buds) { const m = seg(t, 0.56, 0.86); b.b.position.copy(b.from); b.b.position.y += 1.95; b.b.position.x = lerp(b.from.x, b.to.x, m); b.b.position.z = lerp(b.from.z, b.to.z, m); b.b.position.y = lerp(b.b.position.y + 0.25 * m, b.to.y, pack) + k * 0.07; b.b.scale.setScalar(lerp(0.55, 1, m)); }
      },
    };
  },
};
