import { P, THREE, clamp, ease, group, lerp, mesh, seg } from '../core/kit.js';
import { hessian } from '../core/look.js';
import { bean, cherry, rays } from './coffee.js';

/** Flat hessian limb from (0,0) down to (0,-L), rounded at both ends so joints overlap cleanly. */
function limb(parent, L, w, z) { const s = new THREE.Shape(), r = w / 2; s.absarc(0, 0, r, 0, Math.PI); s.lineTo(-r, -L); s.absarc(0, -L, r, Math.PI, Math.PI * 2); s.lineTo(r, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.55, uv.getY(i) * 0.55); const m = mesh(g, hessian(), parent); m.position.z = z; return m; }
// joints measured from the photo: hip, knee, ankle, toe
const LEGS = [{ j: [[492, 492], [452, 545], [398, 540], [406, 582]], z: 0.12 }, { j: [[498, 492], [545, 517], [529, 582], [578, 575]], z: 0.26 }];

export default {
  id: 'runner', from: 'Coffee cherry', to: 'Runner', accent: '#a8323a', secs: 8.5,
  build() {
    const root = group(), body = group(root), hip = P(500, 495), fruitAt = P(500, 470, 1.5), at = P(500, 370, 0.85);
    const b = bean(body, 0), c = cherry(root); b.name = 'bean';
    const legs = LEGS.map(({ j, z }) => {
      const p = j.map(([x, y]) => P(x, y)), d = [0, 1, 2].map((i) => p[i + 1].clone().sub(p[i])), ang = d.map((v) => Math.atan2(v.x, -v.y)), len = d.map((v) => v.length());
      const thigh = group(root); thigh.name = `leg${z}`; const shin = group(thigh), foot = group(shin); limb(thigh, len[0], 0.26, 0); limb(shin, len[1], 0.25, 0.012); limb(foot, len[2], 0.24, 0.024); shin.position.y = -len[0]; foot.position.y = -len[1];
      return { thigh, shin, foot, z, off: p[0].clone().sub(hip), a: [ang[0], ang[1] - ang[0], ang[2] - ang[1]] };
    });
    const burst = rays(root, [[392, 322, 322, 304], [417, 258, 360, 218], [457, 226, 440, 166], [523, 228, 530, 160], [575, 256, 620, 212], [612, 322, 672, 306]], '#d9707a', 0.17);
    const dash = rays(root, [[398, 512, 372, 524], [394, 520, 374, 530], [584, 552, 597, 566], [591, 548, 603, 560]], '#d9707a', 0.05);
    return {
      root,
      pose(t, k, time) {
        const open = seg(t, 0.12, 0.44, ease.lin), roast = seg(t, 0.36, 0.64, ease.lin), grow = seg(t, 0.67, 0.82, ease.back), up = seg(t, 0.4, 0.66);
        c.g.position.copy(fruitAt); c.g.rotation.set(0.12, 0.25 * Math.sin(t * 20) * (1 - open), 0.1 * Math.sin(seg(t, 0.05, 0.13, ease.lin) * 18) * (t < 0.13 ? 1 : 0)); c.pose(open); c.g.scale.setScalar(1.12);
        // the run: one stride every half second, settling back into the pose in the picture
        const w = time * 9, bob = k * 0.13 * Math.abs(Math.sin(w)), lean = k * -0.06, jit = roast > 0 && roast < 1 ? 0.05 * Math.sin(t * 700) : 0;
        body.position.lerpVectors(fruitAt, at, up); body.position.y += bob + 0.12 * Math.sin(seg(t, 0.64, 0.8, ease.lin) * Math.PI); body.position.x += jit; body.rotation.set(0, lerp(0.5, 0, up), lean + jit);
        const s = lerp(0.86, 0.985, seg(t, 0.4, 0.7)); b.scale.set(s, s * 0.99, s); b.userData.roast.value = roast;
        legs.forEach((l, i) => {
          const ph = w + i * Math.PI, fold = 1 - grow, sw = Math.sin(ph), g = clamp(grow * 1.4, 0.001, 1);
          l.thigh.visible = grow > 0.01; l.thigh.position.set(hip.x + l.off.x, hip.y + l.off.y + bob + (1 - g) * 0.3, l.z); l.thigh.scale.set(1, Math.max(0.01, g), 1);
          const T = [0.75 * sw, -0.35 - 0.95 * Math.max(0, Math.cos(ph)), 1.45];
          l.thigh.rotation.z = lerp(l.a[0], T[0], k) * (1 - fold) + fold * 0.2; l.shin.rotation.z = lerp(l.a[1], T[1], k) + fold * (i ? 2 : -2); l.foot.rotation.z = lerp(l.a[2], T[2], k) + fold * 1.5;
        });
        burst(seg(t, 0.8, 0.97, ease.lin), time, k); dash(seg(t, 0.88, 1, ease.lin), time, k * 3);
      },
    };
  },
};
