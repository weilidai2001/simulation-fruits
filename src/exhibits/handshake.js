import { Cloth, P, V, ease, group, lerp, mesh, outline, seg } from '../core/kit.js';
import { hessian } from '../core/look.js';
import { bean, rays, sack } from './coffee.js';

const RED = [[157, 218], [250, 268], [352, 308], [385, 300], [430, 297], [470, 315], [560, 375], [600, 412], [640, 452], [641, 474], [618, 493], [592, 483], [598, 510], [589, 530], [566, 535], [546, 550], [520, 547], [512, 558], [490, 563], [462, 550], [430, 538], [400, 500], [350, 472], [310, 448], [270, 440], [150, 400]];
const TAN = [[400, 330], [430, 297], [450, 274], [478, 262], [505, 259], [532, 264], [562, 282], [590, 292], [622, 289], [645, 283], [705, 255], [808, 172], [803, 370], [742, 390], [690, 420], [642, 452], [600, 470], [500, 480], [420, 430]];
const FINGERS = [[309, 470], [314, 452], [334, 447], [350, 460], [366, 453], [392, 452], [409, 465], [411, 481], [432, 479], [445, 492], [446, 517], [459, 523], [462, 545], [445, 565], [421, 569], [405, 552], [385, 550], [370, 536], [366, 526], [346, 520], [340, 500], [320, 493]];
const pts = (l) => l.map(([x, y]) => P(x, y));

export default {
  id: 'handshake', from: 'Two sacks of coffee', to: 'Handshake', accent: '#7a1f2b', secs: 8.5,
  build() {
    const root = group(), N = 240, red = '#4c121d';
    const mk = (color, x, seed, to, z) => {
      const s = sack(root, 3.1, 3.7, color, seed), at = P(x, 540, 1.6); s.g.position.copy(at); const from = to === RED ? V(-9, 9) : V(9, 9);
      const c = new Cloth(N, 0.08), m = mesh(c.geo, hessian(color), root); m.position.z = z; m.name = `cloth${seed}`; return { s, at, c, m, z, A: outline(s.outline.map((p) => p.clone().add(V(at.x, at.y))), N, { from }), B: outline(pts(to), N, { from }), last: -1 };
    };
    const L = mk(red, 285, 3, RED, 0.24), R = mk(undefined, 715, 5, TAN, 0.02);
    const hand = group(root), f = new Cloth(150, 0.08), fm = mesh(f.geo, hessian(), hand); f.set(outline(pts(FINGERS), 150, { round: 1 })); fm.position.z = 0.36;
    fm.name = 'fingers'; const drops = [[520, 603, 0.27, -0.2, 0], [582, 637, 0.27, 1.1, 0.06]].map(([x, y, s, r, d]) => ({ b: Object.assign(bean(root, 1), { name: `bean${d}` }), to: P(x, y, 0.2), s, r, d }));
    const burst = rays(root, [[362, 264, 298, 206], [440, 220, 414, 140], [532, 220, 540, 124], [616, 242, 668, 172], [672, 498, 768, 520], [622, 548, 690, 602], [547, 592, 572, 668], [451, 592, 444, 688], [364, 576, 318, 642], [324, 518, 232, 556]], '#a9a31b', 0.17);
    return {
      root,
      pose(t, k, time) {
        const shake = k * 0.055 * Math.sin(time * 7) * Math.max(0, Math.sin(time * 1.3)), slip = seg(t, 0.61, 0.7), fold = seg(t, 0.7, 0.8);
        for (const o of [L, R]) {
          const flat = seg(t, 0.14, 0.34), m = seg(t, 0.33, 0.62), reach = seg(t, 0.54, 0.7, ease.back), side = o === L ? -1 : 1;
          o.s.squash(flat); o.s.g.visible = flat < 1; o.s.g.position.z = lerp(o.at.z, o.z + 0.02, flat); o.s.g.rotation.y = side * -0.3 * (1 - flat);
          o.m.visible = flat >= 1; if (o.m.visible && m !== o.last) { o.last = m; o.c.mix(o.A, o.B, m); }
          o.m.position.x = side * 0.75 * (1 - reach) * m; o.m.rotation.z = side * shake; o.m.position.y = shake * 0.4;
        }
        // the fingers wrap round: out from under the red hand, clear of its edge, up, and then over the front of it
        const past = lerp(lerp(-0.8, 0.6, slip), 0, fold); fm.visible = slip > 0.001; hand.position.set(-0.52 * past, shake * 0.4 - 0.85 * past, 0); fm.rotation.z = shake;
        fm.position.z = lerp(0.13, 0.36, seg(t, 0.685, 0.715));
        // two beans slip out of the grip
        for (const d of drops) { const m = seg(t, 0.74 + d.d, 0.9 + d.d, ease.bounce); d.b.visible = t > 0.74 + d.d; d.b.position.copy(d.to); d.b.position.y += (1 - m) * 1.3; d.b.position.z = lerp(0.8, 0.23, seg(t, 0.89 + d.d, 0.94 + d.d)); d.b.rotation.set(0, (1 - m) * 3, d.r + (1 - m) * 2); d.b.scale.setScalar(d.s); }
        burst(seg(t, 0.78, 1, ease.lin), time, k);
      },
    };
  },
};
