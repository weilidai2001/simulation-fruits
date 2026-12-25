import { P, THREE, V, ease, group, mesh, morphSolid, pose, quat, seg, smax, smooth, without } from '../core/kit.js';
import { fruit } from '../core/look.js';

const R = V(1.9, 1.45, 1.45);
/** Uncut lime: an egg with a nipple at one end and a stalk dimple at the other. */
const skin = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1e-6, c = x / l, e = 1 / Math.sqrt((x / l / R.x) ** 2 + (y / l / R.y) ** 2 + (z / l / R.z) ** 2);
  return l - e * (1 + 0.13 * Math.exp(-((1 - c) / 0.035)) + 0.03 * Math.exp(-((1 + c) / 0.05)) - 0.04 * Math.exp(-((1 + c) / 0.004)));
};
export const limeMat = (morphs = true) => fruit({
  roughness: 0.3, glow: [0.62, 0.66, 0.02], glowK: 0.55, glowP: 2.4, core: 0.42, morphs, specularIntensity: 1,
  bump: 'float peel=1.-smoothstep(.03,.08,-w); float c=cells(p*13.); float a=atan(p.z,p.y); return mix(.02*vnoise(vec3(a*22.,length(p.yz)*5.,p.x*9.)), -.014*(1.-smoothstep(.05,.5,c))+.03*vnoise(p*3.2)+.006*vnoise(p*30.), peel);',
  surf: `float peel=1.-smoothstep(.035,.06,-w), r=length(p.yz), a=atan(p.z,p.y), c=cells(p*13.);
    vec3 pe=mix(vec3(.085,.15,.008),vec3(.24,.33,.018),smoothstep(.2,.75,fbm(p*1.5+3.))); pe=mix(pe,vec3(.46,.54,.07),.4*(1.-smoothstep(.05,.42,c))); pe=mix(pe,vec3(.42,.46,.06),smoothstep(1.55,2.1,abs(p.x)));
    float s=abs(fract(a*1.5915+.02*sin(p.x*3.))-.5)*2., mem=(1.-s)*r*.314; float ves=vnoise(vec3(a*24.,r*3.4,p.x*7.));
    vec3 fl=mix(vec3(.50,.62,.13),vec3(.74,.82,.34),ves); vec3 pith=vec3(.88,.92,.68);
    fl=mix(pith,fl,smoothstep(.012,.05,mem)*smoothstep(.07,.13,r)*smoothstep(.13,.2,-w));
    col=mix(fl,pe,peel); rough=mix(.28,.27+.12*vnoise(p*7.),peel); glow=mix(.5,1.,peel); lit=.2*(1.-peel);`,
});

const planes = (list, k = 0.05) => (x, y, z) => { let m = skin(x, y, z); for (const [a, b, c, d] of list) m = smax(m, a * x + b * y + c * z - d, k); return m; };
const sup = (a, b, c, n) => (x, y, z) => (Math.abs(x / a) ** n + Math.abs(y / b) ** n + Math.abs(z / c) ** n) ** (1 / n) - 1;
const wing = (m) => (x, y, z) => { x *= m; const e = Math.hypot((x + 0.65) / 1.14, (y + 0.72) / 1.9, z / 0.62) - 1; return smax(smax(e, -0.98 * (x + 0.62) - 0.196 * (y - 0.98), 0.12), -(y + 0.95), 0.1); };
const leg = (m) => (x, y, z) => { x *= m; return smax(Math.hypot((x + 0.26) / 0.62, (y - 0.3) / 0.7, z / 0.42) - 1, -(x + 0.29), 0.08); };
const back = (x, y, z) => (Math.abs(x / 1.42) ** 2.4 + Math.abs(y / 1.46) ** 2.5 + Math.abs(z / 0.72) ** 2.2) ** (1 / 2.4) - 1 + 0.17 * Math.exp(-((x / 0.42) ** 2)) * smooth(0.3, 1.2, y);

// slice across the lime four times, then halve the thick slices lengthways
const X = [-1.12, -0.62, 0.62, 1.12];
const PARTS = [
  { c: V(0, 0.62, 0), cut: [[-1, 0, 0, -X[1]], [1, 0, 0, X[2]], [0, -1, 0, 0]], g: back, at: P(538, 312, 0.75), turn: quat(Math.PI / 2), out: V(0, 0.55, 0), d: 0 },
  { c: V(0, -0.62, 0), cut: [[-1, 0, 0, -X[1]], [1, 0, 0, X[2]], [0, 1, 0, 0]], g: sup(1.61, 1.12, 1.35, 3.6), at: P(545, 506, 1.5), turn: quat(-Math.PI / 2), out: V(0, -0.3, 0), d: 0.05 },
  { c: V(-0.87, 0, 0), cut: [[-1, 0, 0, -X[0]], [1, 0, 0, X[1]]], g: wing(1), at: P(392, 318, 1.35), turn: quat(0.4, 1.2), out: V(-0.55, 0, 0), d: 0.1 },
  { c: V(0.87, 0, 0), cut: [[-1, 0, 0, -X[2]], [1, 0, 0, X[3]]], g: wing(-1), at: P(678, 352, 1.35), turn: quat(0.4, -1.2), out: V(0.55, 0, 0), d: 0.13 },
  { c: V(-1.4, 0.4, 0), cut: [[1, 0, 0, X[0]], [0, -1, 0, 0]], g: sup(0.47, 0.62, 0.85, 4.5), at: P(397, 438, 2.35), turn: quat(0, 1.2, -0.1), out: V(-1.9, 0.35, 0.5), d: 0.18 },
  { c: V(1.4, 0.4, 0), cut: [[-1, 0, 0, -X[3]], [0, -1, 0, 0]], g: sup(0.42, 0.59, 0.85, 4.5), at: P(690, 450, 2.35), turn: quat(0, -1.2, 0.05), out: V(1.9, 0.35, 0.5), d: 0.21 },
  { c: V(-1.4, -0.4, 0), cut: [[1, 0, 0, X[0]], [0, 1, 0, 0]], g: leg(1), at: P(442, 635, 1.8), turn: quat(0, 1.2), out: V(-1.9, -0.7, 0.5), d: 0.26 },
  { c: V(1.4, -0.4, 0), cut: [[-1, 0, 0, -X[3]], [0, 1, 0, 0]], g: leg(-1), at: P(656, 633, 1.8), turn: quat(0, -1.2), out: V(1.9, -0.7, 0.5), d: 0.28 },
];

// which finished parts each one is cut to fit round
const NEXT = [[1, 2, 3], [4, 5], [1, 4], [1, 5], [], [], [1], [1]];
// how each part swings out on its way in: towards us, up, and to the side
const SWING = [[0.2, 0.7, 0], [1.5, -0.5, 0], [0.2, 1.5, -0.3], [0.2, 1.5, 0.3], [2.0, 0.2, -1.0], [2.0, 0.2, 1.0], [1.4, -1.0, -1.0], [1.4, -1.0, 1.0]];

export default {
  id: 'armchair', from: 'Lime', to: 'Armchair', accent: '#7d9417', secs: 8.5,
  build() {
    const root = group(), rig = group(root), mid = P(540, 430, 1.7); rig.position.copy(mid);
    const parts = PARTS.map((o, i) => {
      const mat = limeMat(), fit = without(o.g, o.at, NEXT[i].map((j) => PARTS[j])), geo = morphSolid({ f: planes(o.cut), c: o.c, g: fit, turn: o.turn, skin, detail: i < 2 ? 44 : 30, keep: (e) => smooth(-0.25, -0.6, e.z) });
      return { ...o, swing: SWING[i], m: Object.assign(mesh(geo, mat, rig), { name: ['back', 'seat', 'wingL', 'wingR', 'armL', 'armR', 'legL', 'legR'][i] }), mat, to: o.at.clone().sub(mid) };
    });
    const uncut = mesh(morphSolid({ f: skin, skin, detail: 44 }), limeMat(false), rig); uncut.scale.setScalar(1.12);
    const whole = new THREE.Quaternion(), a = { p: V(), q: whole, s: 1.12 }, b = { p: null, q: null, s: 1 };
    return {
      root,
      pose(t, k, time) {
        const roll = seg(t, 0, 0.2); uncut.visible = t < 0.135;
        whole.setFromEuler(new THREE.Euler(-0.5 + roll * 0.9, -0.55 + roll * 0.35, 0.5 - roll * 0.42)); uncut.quaternion.copy(whole);
        for (const o of parts) {
          o.m.visible = !uncut.visible;
          // slices part one after another, then each tumbles into its place in the chair
          const g = seg(t, 0.172 - Math.abs(o.c.x) * 0.026, 0.31 - Math.abs(o.c.x) * 0.026, ease.out), m = seg(t, 0.32 + o.d * 0.9, 0.66 + o.d * 0.9);
          a.p.copy(o.c).multiplyScalar(1.12).addScaledVector(o.out, g * 0.7).applyQuaternion(whole); b.p = o.to; b.q = o.turn;
          pose(o.m, a, b, m, ...o.swing);
          const land = seg(t, 0.66 + o.d * 0.9, 0.72 + o.d * 0.9, ease.lin); o.m.position.y += 0.07 * Math.sin(land * Math.PI) * (1 - land);
          const q = seg(t, 0.4 + o.d * 0.9, 0.66 + o.d * 0.9); o.m.morphTargetInfluences[0] = q; o.mat.userData.u.uM.value = q;
        }
        // finished: the chair turns a little, as if someone just sat down
        rig.rotation.y = k * 0.28 * Math.sin(time * 0.8); rig.position.y = mid.y - k * 0.05 * Math.max(0, Math.sin(time * 1.6)) ** 3;
      },
    };
  },
};
