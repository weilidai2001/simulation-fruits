import { P, Sweep, V, clamp, curve, ease, group, lerp, mesh, profile, seg } from '../core/kit.js';
import { hessian } from '../core/look.js';
import { bean, cherry, rays } from './coffee.js';

// centre line and half-width of the ribbon, followed from the bean to the end of the spiral
const LINE = [[448, 752, 0.09], [482, 777, 0.12], [527, 768, 0.16], [565, 733, 0.17], [577, 690, 0.17], [570, 640, 0.16], [557, 585, 0.15], [545, 530, 0.135], [530, 460, 0.13], [514, 392, 0.13], [494, 330, 0.14], [478, 275, 0.15], [471, 225, 0.155], [477, 168, 0.17], [500, 120, 0.18], [527, 104, 0.18], [552, 140, 0.19], [563, 200, 0.17], [548, 262, 0.17], [512, 318, 0.2], [460, 370, 0.215], [410, 428, 0.23], [388, 498, 0.225], [398, 560, 0.2], [440, 604, 0.165], [500, 615, 0.135], [560, 600, 0.145], [602, 555, 0.17], [614, 495, 0.2], [585, 440, 0.225], [530, 424, 0.225], [478, 455, 0.2], [457, 502, 0.19], [472, 546, 0.155], [512, 573, 0.05]];

export default {
  id: 'treble-clef', from: 'Coffee cherry', to: 'Treble clef', accent: '#8d8a12', secs: 8.5,
  build() {
    const root = group(), n = LINE.length;
    // later strokes ride slightly higher so crossings overlap like cloth
    const path = curve(LINE.map(([x, y], i) => P(x, y, 0.14 + 0.3 * (i / n)))), pts = LINE.map(([x, y]) => P(x, y)), len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const width = profile(LINE.map((l, i) => [len[i] / len[n - 1], l[2]]));
    const rib = new Sweep(260, 14), cloth = mesh(rib.geo, hessian(), root), b = bean(root, 0), c = cherry(root), start = P(500, 500, 1.5), rest = P(443, 710, 0.62);
    cloth.name = 'ribbon'; b.name = 'bean'; const burst = rays(root, [[579, 404, 583, 335], [633, 410, 660, 355], [652, 460, 722, 443], [663, 520, 722, 527], [640, 565, 688, 608]], '#a3a01c', 0.17), p = V(); let last = -1;
    return {
      root,
      pose(t, k, time) {
        const open = seg(t, 0.1, 0.36, ease.lin), roast = seg(t, 0.28, 0.5, ease.lin), go = seg(t, 0.36, 0.52), grow = seg(t, 0.5, 0.88, (x) => ease.io(x) * 0.6 + x * 0.4);
        c.g.position.copy(start); c.g.rotation.set(0.12, 0, 0.1 * Math.sin(seg(t, 0.04, 0.11, ease.lin) * 18) * (t < 0.11 ? 1 : 0)); c.g.scale.setScalar(1.12); c.pose(open);
        b.position.lerpVectors(start, rest, go); b.position.z += Math.sin(go * Math.PI); b.rotation.set(0, 0, go * (Math.PI / 2 + 0.03) + k * 0.05 * Math.sin(time * 3)); b.scale.setScalar(lerp(0.86, 0.51, go)); b.userData.roast.value = roast;
        cloth.visible = grow > 0.001;
        if (cloth.visible && (k > 0 || grow !== last)) {
          last = k > 0 ? -1 : grow; const tip = 0.05;
          // a shoot: it unrolls along the line, tapering at the growing end, and hums once it is done
          rib.set((s) => { const x = s * grow; p.copy(path(x)); p.x += k * 0.035 * Math.sin(time * 6 + x * 16) * x; p.z += (1 - grow) * 0.6 * s * s; return p; }, (s) => { const x = s * grow, e = grow < 1 ? clamp(((1 - s) * grow) / tip) ** 0.6 : clamp((1 - s) / 0.006) ** 0.5; return Math.max(0.004, 1.1 * width(x) * e * (s < 0.004 ? 0.5 : 1)); }, { flat: 0.2, cloth: 0.55 });
        }
        root.rotation.z = k * 0.012 * Math.sin(time * 3); burst(seg(t, 0.86, 1, ease.lin), time, k * 1.5);
      },
    };
  },
};
