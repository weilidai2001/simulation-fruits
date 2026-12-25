import { THREE, V, clamp, ease, fbm, group, lerp, mesh, noise, quat, radial, seg, sheet, smooth, withRest, mergeGeometries } from '../core/kit.js';
import { fruit } from '../core/look.js';

const tilt = 0.13, floorY = -0.93, LEN = 2.74;
const W = (u) => 1.28 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.3), 0.72), D = (u) => 1.86 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.5), 0.62);
/** Half a nutshell: outside, inside and the broken rim. */
function shell() {
  const skin = (off) => (u, v) => { const x = u * 2 - 1, a = v * Math.PI, w = Math.max(0, W(x) - off), d = Math.max(0, D(x) - off), rough = (fbm(x * 4 + 9, a * 2.5, 1, 4) - 0.47) * 0.13 * (off ? 0.4 : 1) * Math.sin(a), rim = 0.05 * (noise(x * 7 + 2, v > 0.5 ? 5 : 1) - 0.5) * (1 - Math.abs(x)); return V(x * (LEN - off * 0.8), -Math.sin(a) * (d + rough) + rim, Math.cos(a) * (w + rough)); };
  const out = sheet(110, 48, skin(0), { flip: false }), inn = sheet(110, 48, skin(0.09), { flip: true }), a = skin(0), b = skin(0.09), rims = [0, 1].map((v) => sheet(110, 1, (u, k) => a(u, v).lerp(b(u, v), k), { flip: v === 0 }));
  const all = [out, inn, ...rims]; all.forEach((g, i) => withRest(g, i ? 1 : 0)); return mergeGeometries(all);
}
// where each blueberry settles, measured in the boat: x, y, z, radius, turn
const BERRIES = [[-2.0, 0.9, 0.62, 0.84, [0.5, 0, 0.35]], [-1.4, 0.74, -0.84, 0.68, [0.2, 0, -0.5]], [-0.06, 0.59, 0.5, 0.8, [-0.5, 0, 0.2]], [1.1, 1.17, -0.98, 0.84, [-0.3, 0, -0.4]], [1.68, 0.9, 0.69, 0.84, [0.75, 0.2, -0.75]], [-0.96, -0.1, -0.06, 0.4, [0.4, 0, 0.2]]];
const TURN = [3, 1, 4, 2, 5, 0]; // the order they jump in
const START = [[-3.75, 1.5], [-2.15, 2.15], [-0.45, 2.4], [1.3, 2.3], [3.05, 1.95], [4.35, 1.5]];

export default {
  id: 'boat', from: 'Blueberries and a nut', to: 'Boat', accent: '#3c4a78', secs: 8.5, floor: { y: floorY, tilt, z: 4 },
  build() {
    const root = group(), geo = shell(), mat = fruit({
      side: THREE.DoubleSide, roughness: 0.6, glowK: 0.05,
      bump: 'float a=atan(-p.y,p.z); return w>.5?.01*vnoise(p*9.):.05*vnoise(vec3(p.x*1.3,a*7.,1.))+.025*fbm(vec3(p.x*3.,a*9.,3.))+.01*vnoise(p*22.);',
      surf: `float a=atan(-p.y,p.z), n=fbm(vec3(p.x*1.4,a*4.,2.)), s=vnoise(vec3(p.x*2.2,a*11.,4.)); vec3 o=mix(vec3(.085,.028,.010),vec3(.25,.105,.034),n*1.25+.12*s); o=mix(o,vec3(.055,.018,.008),.6*smoothstep(.58,.78,fbm(vec3(p.x*1.1+3.,a*2.2,7.))*1.35)); o=mix(o,vec3(.50,.28,.09),.6*smoothstep(1.7,2.7,abs(p.x)));
        col=w>.5?mix(vec3(.62,.45,.26),vec3(.78,.62,.40),vnoise(p*5.)):o; rough=w>.5?.7:.42+.2*s;`,
    });
    const boat = group(root), lid = group(root), hi = mesh(geo, mat, lid); mesh(geo, mat, boat); hi.rotation.x = Math.PI; boat.name = 'boat'; lid.name = 'lid';
    const ball = radial((d) => { const a = Math.acos(clamp(d.y, -1, 1)), k = Math.atan2(d.z, d.x); return (1 - 0.13 * Math.exp(-((a / 0.2) ** 2)) + 0.03 * Math.exp(-(((a - 0.34) / 0.09) ** 2)) * (1 + 0.6 * Math.cos(k * 5))) * (1 - 0.09 * d.y * d.y); }, 30);
    const flap = sheet(8, 6, (u, v) => { const a = (v - 0.5) * 2, w = 0.16 * (1 - u ** 1.6); return V(a * w, 0.86 + 0.13 * u + 0.02 * Math.sin(v * 9), 0.2 + 0.17 * u); });
    const blue = fruit({ roughness: 0.5, glow: [0.34, 0.42, 0.62], glowK: 0.13, glowP: 2.2, bump: 'return .006*vnoise(p*14.);', surf: 'float n=fbm(p*2.6+3.), m=vnoise(p*9.); col=mix(vec3(.004,.005,.012),vec3(.020,.027,.062),smoothstep(.25,.72,n*1.1+m*.18)); col=mix(col,vec3(.02,.015,.03),1.-smoothstep(.16,.3,length(p.xz)+step(p.y,0.))); rough=.42+.25*n;' }), dry = fruit({ side: THREE.DoubleSide, roughness: 0.7, glowK: 0.1, glow: [0.3, 0.4, 0.7], surf: 'col=mix(vec3(.03,.03,.07),vec3(.12,.13,.24),vnoise(p*12.));' });
    const berries = BERRIES.map(([x, y, z, r, e], i) => { const g = group(root); g.name = `berry${i}`; mesh(ball, blue, g); for (let j = 0; j < 5; j++) mesh(flap, dry, g).rotation.y = (j / 5) * 6.283; return { g, r, to: V(x, y, z), q: quat(...e), a: V(START[i][0], r * 0.98, START[i][1]), qa: quat(0.7 + 0.2 * (i % 3), i * 0.6, 0.35 * (i % 2 ? 1 : -1)), i, n: TURN[i] }; });
    const p = V(), e = new THREE.Euler(), q = new THREE.Quaternion();
    return {
      root,
      pose(t, k, time) {
        const crack = seg(t, 0.12, 0.22, ease.out), off = seg(t, 0.2, 0.42, ease.in), rattle = t < 0.14 ? 0.03 * Math.sin(t * 260) * smooth(0.03, 0.1, t) : 0; let dip = 0, roll = 0;
        for (const b of berries) { const land = 0.46 + b.n * 0.075, u = clamp((t - land) / 0.12); if (u > 0) { const w = Math.exp(-u * 3) * Math.sin(u * 12) * (u < 1 ? 1 : 0); dip -= 0.06 * w; roll += 0.022 * w * (b.to.x < 0 ? 1 : -1); } }
        const set = seg(t, 0.3, 0.46), sea = k * Math.sin(time * 1.5);
        e.set(rattle + k * 0.05 * Math.sin(time * 1.1), 0, set * 0.182 + roll + sea * 0.06); boat.quaternion.setFromEuler(e); boat.position.set(-0.02, 1.86 + 0.09 * set + dip + k * 0.06 * Math.sin(time * 1.5 + 1), 0); boat.position.z = lerp(-0.3, 0.1, set);
        lid.visible = off < 1; lid.position.set(-0.02 + off * 1.5, 1.86 + crack * 0.4 + off * 9, -0.3 + off * 1.5); lid.rotation.set(rattle - crack * 0.15 - off * 1.4, 0, -crack * 0.12 - off * 1.2);
        for (const b of berries) {
          const m = seg(t, 0.34 + b.n * 0.075, 0.46 + b.n * 0.075, (x) => x); p.copy(b.to).applyQuaternion(boat.quaternion).add(boat.position); b.g.position.lerpVectors(b.a, p, m); b.g.position.y += 4 * m * (1 - m) * (b.i % 2 ? 3.1 : 2.2);
          const wait = m === 0 ? Math.max(0, Math.sin(seg(t, 0.28 + b.n * 0.075, 0.34 + b.n * 0.075, (x) => x) * Math.PI)) * 0.1 : 0; b.g.scale.set(b.r * (1 + wait), b.r * (1 - wait * 1.4), b.r * (1 + wait));
          q.copy(boat.quaternion).multiply(b.q); b.g.quaternion.copy(b.qa).slerp(q, m); if (m > 0 && m < 1) b.g.rotateX(m * 6.283);
        }
      },
    };
  },
};
