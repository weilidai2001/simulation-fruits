import { Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, morphSolid, nets, pose, seg, smax, smooth } from '../core/kit.js';
import { fruit, plain } from '../core/look.js';

const R = 1.72, tilt = 0.42, floorY = -0.9, ct = Math.cos(tilt), st = Math.sin(tilt);
/** From directions as seen on the photo to directions on the tilted ground. */
const local = (x, y, z) => V(x, y * ct + z * st, z * ct - y * st).normalize();
const S = local(0.465, 0.32, 0.825); // the stalk end looks at us: it is the whale's eye
const skin = (x, y, z) => {
  const l = Math.hypot(x, y, z) || 1e-6, a = Math.acos(clamp((x * S.x + y * S.y + z * S.z) / l, -1, 1));
  return l - R * (1 - 0.4 * Math.exp(-((a / 0.27) ** 2)) + 0.045 * Math.exp(-(((a - 0.75) / 0.4) ** 2)) - 0.12 * Math.exp(-(((Math.PI - a) / 0.3) ** 2)) - 0.035 * (1 - Math.cos(a)));
};
// mouth: two cuts that meet at the hinge of the jaw
const hinge = V(0.5, -0.36 * ct, 0.36 * st), up = local(-0.84, -0.55, 0.24), low = local(0.68, 0.73, -0.15), base = -0.98;
const dU = (x, y, z) => (x - hinge.x) * up.x + (y - hinge.y) * up.y + (z - hinge.z) * up.z, dL = (x, y, z) => (x - hinge.x) * low.x + (y - hinge.y) * low.y + (z - hinge.z) * low.z;
const body = (x, y, z) => smax(smax(skin(x, y, z), Math.min(dU(x, y, z), dL(x, y, z)), 0.06), base - y, 0.06);
const wedge = (x, y, z) => smax(smax(smax(skin(x, y, z), -dU(x, y, z), 0.05), -dL(x, y, z), 0.05), base - y, 0.05);
const heel = (x, y, z) => smax(skin(x, y, z), y - base, 0.05);
/** Tail fluke: a slice, straight on the inside, round on the outside, cut flat at the foot. */
const fluke = (m, w, L) => (x, y, z) => { x = x * m + 0.1 * y * y; const e = Math.hypot((x + 0.3) / w, (y + 0.12) / (L * 1.1), z / 0.5) - 1; return smax(smax(e, -(x + 0.26), 0.1), -y - L * 0.84, 0.05); };

const appleMat = (morphs) => fruit({
  roughness: 0.3, glow: [0.62, 0.68, 0.04], glowK: 0.5, glowP: 2.4, core: 0.42, morphs,
  bump: 'float peel=1.-smoothstep(.03,.06,-w); return mix(.02*vnoise(p*16.),.012*vnoise(p*2.4),peel);',
  surf: `float peel=1.-smoothstep(.03,.05,-w), c=cells(p*6.5), a=acos(clamp(dot(normalize(p),uS),-1.,1.)); float n=fbm(p*1.3+2.);
    vec3 pe=mix(vec3(.13,.24,.012),vec3(.33,.46,.03),smoothstep(.2,.7,n)); pe=mix(pe,vec3(.50,.58,.10),.35*smoothstep(1.5,2.6,a)); pe=mix(pe,vec3(.62,.68,.30),.75*(1.-smoothstep(.06,.14,c)));
    pe=mix(pe,vec3(.16,.10,.03),.9*(1.-smoothstep(.10,.34,a+.12*vnoise(p*9.))));
    float r=length(p-uS*dot(p,uS)), h=dot(p,uS); vec3 fl=mix(vec3(.90,.89,.62),vec3(.95,.94,.76),fbm(p*5.)); fl=mix(fl,vec3(.72,.76,.34),.55*(1.-smoothstep(.05,.13,-w)));
    fl=mix(fl,vec3(.70,.66,.36),.6*(1.-smoothstep(.0,.035,abs(length(vec2(r,h*.7))-.5)))); col=mix(fl,pe,peel); rough=mix(.45,.26+.1*vnoise(p*5.),peel); glow=mix(.25,1.,peel); lit=.42*(1.-peel);`,
  uniforms: { uS: { value: S } },
});

export default {
  id: 'whale', from: 'Apple', to: 'Whale', accent: '#6f8f1a', secs: 8.5, floor: { y: floorY, tilt, z: 4 },
  build() {
    const root = group(), rig = group(root), mat = appleMat(false);
    const b = mesh(nets(body, V(-1.95, -1.05, -1.95), V(1.95, 1.95, 1.95), 84), mat, rig); b.name = 'body';
    const mk = (f, c, g, turn, to, q) => { const m = appleMat(true), o = mesh(morphSolid({ f, c, g, turn, skin, detail: 34, keep: (e) => smooth(-0.1, -0.5, e.z) * 0.9 }), m, root); o.name = f === wedge ? 'wedge' : 'heel'; return { o, m, c, to, q: q.clone().multiply(turn) }; };
    const z = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
    const uncut = mesh(morphSolid({ f: skin, skin, detail: 44 }), mat, rig);
    const wc = V(-0.31, 0.87, 0.13), hc = V(0.05, -1.3, 0.1);
    const w = mk(wedge, wc, fluke(1, 0.8, 1.2), z(-0.9), V(1.2, 1.2, -1.55), z(0.24)), h = mk(heel, hc, fluke(-1, 0.72, 1.36), new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.45, 0, 0)), V(2.92, 0.95, -1.45), z(-0.98));
    const stalk = new Sweep(16, 8), foot = S.clone().multiplyScalar(R * 0.55); stalk.set(curve([V(), S.clone().multiplyScalar(0.45), S.clone().multiplyScalar(0.95).add(V(0.12, 0.05, 0))]), (s) => 0.05 + 0.03 * s * s); const stem = mesh(stalk.geo, plain('#4a3518', { roughness: 0.8 }), rig); stem.position.copy(foot);
    // the whole apple stands on its heel; rolling it brings the stalk end round to face us
    const q0 = new THREE.Quaternion().setFromUnitVectors(S, V(0.1, 1, 0.08).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(S, 0.5)), rest = V(-1.72, 0.98, 0.15), start = V(0, 1.72, 0.3), slide = up.clone().add(low).normalize().applyQuaternion(q0), c = V(), A = { p: V(), q: null }, B = {}, q = new THREE.Quaternion();
    const from = wc.clone().applyQuaternion(q0).add(start), out = from.clone().addScaledVector(slide, 2.7), over = curve([from, from.clone().addScaledVector(slide, 0.9), from.clone().addScaledVector(slide, 1.8), out, V(-3.1, 4.4, 0.35), V(-1.2, 5.3, 0.1), V(0.7, 4.5, -0.8), V(1.15, 2.7, -1.5), w.to]);
    return {
      root,
      pose(t, k, time) {
        const roll = seg(t, 0.36, 0.62), off = seg(t, 0.13, 0.27, ease.out), drop = seg(t, 0.4, 0.58, ease.bounce);
        uncut.visible = t < 0.103; b.visible = w.o.visible = h.o.visible = !uncut.visible;
        q.copy(q0).slerp(new THREE.Quaternion(), roll); const dive = k * Math.sin(time * 1.5);
        rig.quaternion.copy(q).multiply(z(k * 0.07 * Math.sin(time * 1.5 + 0.8))); rig.position.lerpVectors(start, rest, roll); rig.position.y += (1 - drop) * 0.7 * off + k * 0.17 + dive * 0.09; c.copy(rig.position);
        stem.scale.setScalar(lerp(1, 0.28, seg(t, 0.4, 0.55)));
        for (const [i, o] of [[0, w], [1, h]]) {
          const m = seg(t, 0.42 + i * 0.05, 0.76 + i * 0.05); A.p.copy(o.c).applyQuaternion(q0).add(start).add(V(1.5 * off, -0.1 * off, 0.5 * off)); A.p.y = Math.max(0.25, A.p.y); A.q = q0; B.p = o.to; B.q = o.q;
          pose(o.o, A, B, m, 0.6, 1.6); if (!i) { const s = seg(t, 0.1, 0.74, (x) => x * x * (3 - 2 * x)); o.o.position.copy(over(s)); o.o.position.y += (1 - drop) * 0.7 * off * (1 - smooth(0.24, 0.5, s)); o.o.quaternion.copy(q0).slerp(o.q, smooth(0.36, 0.92, s)); } const e = seg(t, 0.46 + i * 0.05, 0.74 + i * 0.05); o.o.morphTargetInfluences[0] = e; o.m.userData.u.uM.value = e;
          // tail: a slow slap on the water
          const s = k * 0.13 * Math.sin(time * 1.5 - 1); if (m === 1) { o.o.rotateZ(i ? -s : s); o.o.position.y = o.to.y + k * (0.17 + 0.1 * Math.sin(time * 1.5 - 0.6)); }
        }
      },
    };
  },
};
