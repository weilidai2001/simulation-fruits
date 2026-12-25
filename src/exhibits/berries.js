import { P, THREE, V, ease, fib, group, mesh, pose, quat, radial, rng, seg, sheet, withRest } from '../core/kit.js';
import { canvas, fruit, leafMat } from '../core/look.js';

/** Seed positions wrapped onto a strawberry: red = dent, green = seed. */
function seeds() {
  const W = 1024, H = 512, c = canvas(W, H), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) {
    const d = fib(i, 150), u = Math.atan2(d.z, d.x) / (Math.PI * 2) + 0.5, v = Math.acos(d.y) / Math.PI, s = 1 / Math.max(0.12, Math.sqrt(1 - d.y * d.y)); if (Math.abs(d.y) > 0.96) continue;
    for (const o of [-1, 0, 1]) { const X = (u + o) * W, Y = v * H, r = 19; x.save(); x.translate(X, Y); x.scale(s, 1.15); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgb(255,0,0)'); g.addColorStop(0.45, 'rgb(190,0,0)'); g.addColorStop(1, 'rgb(0,0,0)'); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); const e = x.createRadialGradient(0, 0, 0, 0, 0, 7); e.addColorStop(0, 'rgb(0,200,0)'); e.addColorStop(0.7, 'rgb(0,235,0)'); e.addColorStop(1, 'rgb(0,0,0)'); x.scale(0.5, 0.82); x.fillStyle = e; x.fillRect(-7, -7, 14, 14); x.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
}
// strawberries: where they end up (photo), turn so the tip points outwards or down, size; `cap` keeps its leaves
const STRAW = [
  { at: [404, 436], z: 0.9, r: 0.72, q: quat(-0.9, 0, 0).premultiply(quat(0, 0, -0.75)) }, { at: [592, 428], z: 0.9, r: 0.7, q: quat(-1.0, 0, 0).premultiply(quat(0, 0, 0.8)) }, { at: [497, 404], z: 2.02, r: 0.78, q: quat(-0.35, 0, 0).premultiply(quat(0, 0, -1.25)), cap: true },
  { at: [414, 577], z: 0.9, r: 0.72, q: quat(-0.8, 0, 0).premultiply(quat(0, 0, -0.5)) }, { at: [589, 572], z: 0.9, r: 0.7, q: quat(-0.8, 0, 0).premultiply(quat(0, 0, 0.55)) }, { at: [505, 557], z: 2.06, r: 0.8, q: quat(-1.05, 0, 0).premultiply(quat(0, 0, 0.15)) },
];
const RASP = [{ at: [505, 214], z: 0.9, r: 0.56 }, { at: [402, 303], z: 0.95, r: 0.53, q: quat(0, 0, 0.5) }, { at: [598, 303], z: 0.95, r: 0.54, q: quat(0, 0, -0.5) }, { at: [490, 285], z: 1.68, r: 0.52, q: quat(0.9, 0, 0) }];

export default {
  id: 'ice-lolly', from: 'Strawberries and raspberries', to: 'Ice lolly', accent: '#c4202a', secs: 8,
  build() {
    const root = group(), rig = group(root), mid = P(500, 460, 0.9), f = rng(6); rig.position.copy(mid);
    const red = fruit({
      roughness: 0.24, glow: [0.9, 0.06, 0.03], glowK: 0.24, glowP: 2.4, core: 0.72, uniforms: { uSeed: { value: seeds() } }, defs: 'vec4 sd(vec3 p){ vec3 d=normalize(p/vec3(1.,1.18,1.)); return textureLod(uSeed,vec2(atan(d.z,d.x)/6.28318+.5,1.-acos(clamp(d.y,-1.,1.))/3.14159),0.); }',
      bump: 'vec4 s=sd(p); return -.026*s.r+.022*s.g+.012*vnoise(p*4.);',
      surf: 'vec4 s=sd(p); float n=fbm(p*2.); col=mix(vec3(.36,.005,.008),vec3(.60,.016,.012),n*1.35); col=mix(col,vec3(.80,.36,.22),.7*smoothstep(.86,1.06,p.y)); col*=1.-.35*s.r; col=mix(col,vec3(.62,.36,.08),.8*smoothstep(.35,.7,s.g)); rough=mix(.3,.55,max(s.g,s.r*.6));',
    });
    const berry = radial((d) => 1 + 0.03 * Math.sin(d.x * 5 + d.z * 3), 26), p = berry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y > 0 ? 1 - 0.1 * y * y * y : 1 - 0.3 * y * y) * (1 + 0.1 * y); p.setXYZ(i, p.getX(i) * k, y * 1.18 - (y > 0.86 ? (y - 0.86) * 1.2 : 0), p.getZ(i) * k); } berry.computeVertexNormals(); withRest(berry);
    const sepal = sheet(20, 8, (u, v) => { const a = (v - 0.5) * 2, w = 0.17 * Math.pow(Math.sin(Math.PI * Math.pow(u * 0.94 + 0.05, 0.7)), 0.9); return V(a * w, 0.05 + 0.14 * u - 0.55 * u * u + 0.3 * u ** 3.5 - a * a * 0.05, u * 0.78); });
    const calyx = (parent) => { const g = group(parent); g.position.y = 0.98; for (let i = 0; i < 9; i++) { const m = mesh(sepal, leafMat('radish'), g); m.rotation.y = (i / 9) * 6.283 + (i % 2) * 0.2; m.scale.setScalar(i % 2 ? 0.8 : 1); } const s = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.6, 8), new THREE.MeshPhysicalMaterial({ color: '#7f9a46', roughness: 0.6 }), g); s.position.y = 0.3; s.rotation.z = 0.15; return { g, s }; };
    // start: laid out in neat rows
    const straw = STRAW.map((o, i) => { const g = group(rig); mesh(berry, red, g); g.name = `straw${i}`; const qa = quat(0.25, i * 1.3, f.range(-0.2, 0.2)); return { g, i, back: qa.clone().invert(), cap: o.cap, leaf: calyx(g), a: { p: P(...[[325, 285], [675, 285], [165, 285], [245, 505], [755, 505], [835, 285]][i], 0.8).sub(mid), q: qa, s: 0.7 }, b: { p: P(...o.at, o.z).sub(mid), q: o.q, s: o.r * 0.93 }, d: [0.12, 0.15, 0.24, 0, 0.03, 0.08][i], spin: f.range(-3, 3) }; });
    const drupe = withRest(new THREE.SphereGeometry(1, 12, 9)), pink = fruit({ roughness: 0.24, glow: [0.95, 0.1, 0.14], glowK: 0.3, glowP: 1.8, seeded: true, surf: 'col=mix(vec3(.30,.008,.018),vec3(.54,.028,.042),seed); col=mix(col,vec3(.75,.16,.22),.3*smoothstep(.2,1.,p.z)); rough=.2+.15*seed;' });
    const M = new THREE.Matrix4(), n = 92;
    const rasp = RASP.map((o, i) => {
      const g = group(rig), geo = drupe.clone(); g.name = `rasp${i}`; geo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n).map(() => f()), 1)); const im = new THREE.InstancedMesh(geo, pink, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im);
      for (let j = 0; j < n; j++) { const d = fib(j, n), y = d.y, w = 0.82 * (1 - 0.12 * y), s = 0.172 * f.range(0.9, 1.12); im.setMatrixAt(j, M.compose(V(d.x * w, y * 0.92, d.z * w), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(s, s, s * 0.9))); }
      const core = mesh(withRest(new THREE.SphereGeometry(0.8, 20, 14)), new THREE.MeshStandardMaterial({ color: '#4a0713', roughness: 0.8 }), g); core.scale.y = 1.1;
      return { g, a: { p: P([835, 165, 675, 325][i], 715, 0.7).sub(mid), q: quat(0.4, i, 0.2 * i - 0.3), s: 0.56 }, b: { p: P(...o.at, o.z).sub(mid), q: o.q ?? quat(), s: o.r }, d: [0.35, 0.25, 0.28, 0.4][i], swing: [[0.5, 2.6, 2.2], [0.8, 0.4, -1.4], [0.8, 0.4, 1.4], [3.0, 1.5, -0.6]][i] };
    });
    const sh = new THREE.Shape(), hw = 0.235; sh.moveTo(-hw, 1.6); sh.lineTo(-hw, -1.4); sh.absarc(0, -1.4, hw, Math.PI, Math.PI * 2); sh.lineTo(hw, 1.6); sh.absarc(0, 1.6, hw, 0, Math.PI);
    const stick = mesh(withRest(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14 })), fruit({ roughness: 0.8, glowK: 0, bump: 'return .01*vnoise(vec3(p.x*30.,p.y*1.6,p.z*9.));', surf: 'float n=vnoise(vec3(p.x*24.,p.y*1.3,p.z*8.)); col=mix(vec3(.60,.42,.25),vec3(.76,.59,.39),n);' }), rig);
    stick.name = 'stick';
    const sa = { p: P(500, 500, 0.12).sub(mid), q: quat(0, 0, 0.05) }, sb = { p: P(501, 595, 0.05).sub(mid), q: quat() };
    return {
      root,
      pose(t, k, time) {
        pose(stick, sa, sb, seg(t, 0.12, 0.34), 1.2);
        for (const o of straw) { const free = seg(t, 0.06 + o.d * 0.3, 0.16 + o.d * 0.3), hull = seg(t, 0.13 + o.d * 0.3, 0.31 + o.d * 0.3, ease.in), m = seg(t, 0.24 + o.d, 0.5 + o.d); pose(o.g, o.a, o.b, m, o.cap || o.i === 5 ? 2.6 : 1.3, 0.4); const sq = seg(t, 0.5 + o.d, 0.58 + o.d, ease.lin); o.g.scale.multiplyScalar(1 + 0.05 * Math.sin(sq * Math.PI)); if (!o.cap) { o.leaf.g.position.set(o.spin * hull * 0.4, hull * 11, free * 3.2 + hull * 2).applyQuaternion(o.back); o.leaf.g.position.y += 0.98; o.leaf.g.rotation.set(hull * o.spin * 2, 0, hull * o.spin); o.leaf.g.visible = hull < 1; } else { o.leaf.s.scale.setScalar(Math.max(0.01, 1 - seg(t, 0.2, 0.3))); } }
        for (const o of rasp) pose(o.g, o.a, o.b, seg(t, 0.24 + o.d, 0.52 + o.d), ...o.swing);
        rig.rotation.y = k * 0.45 * Math.sin(time * 0.9); rig.rotation.z = k * 0.03 * Math.sin(time * 1.7); rig.position.z = mid.z + k * 0.45;
      },
    };
  },
};
