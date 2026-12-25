import { Cloth, P, Sweep, THREE, V, clamp, curve, ease, group, lerp, mesh, outline, profile, seg } from '../core/kit.js';
import { canvas, fruit, hessian, tex } from '../core/look.js';
import { bean, rays, sack } from './coffee.js';

const CUP = [[293, 262], [302, 252], [400, 253], [500, 255], [600, 253], [700, 254], [718, 262], [717, 277], [704, 285], [690, 288], [672, 420], [655, 550], [640, 680], [631, 742], [614, 767], [590, 776], [500, 781], [420, 780], [386, 766], [376, 742], [364, 650], [350, 520], [336, 400], [322, 288], [303, 286], [292, 274]];
const TASH = [[498, 535, 0.2], [530, 526, 0.36], [565, 523, 0.41], [610, 530, 0.38], [655, 548, 0.29], [700, 560, 0.22], [745, 557, 0.2], [782, 528, 0.18], [791, 483, 0.17], [765, 449, 0.155], [728, 442, 0.13], [703, 460, 0.09], [702, 482, 0.055], [714, 497, 0.01]];

function words() {
  const c = canvas(1024, 1024), x = c.getContext('2d'); x.fillStyle = '#efe6d6'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const line = (s, y, px, w) => { x.font = `${px}px "Young Serif", Georgia, serif`; const m = x.measureText(s).width; x.save(); x.translate(512, y); x.scale(w / m, 1); x.fillText(s, 0, 0); x.restore(); };
  line('FULLY', 160, 140, 520); line('FROTHED', 300, 120, 500); line('LONG ★ SHORT', 760, 72, 440); line('FLAT ★ WHITE', 850, 72, 420);
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { x.globalAlpha = Math.random() * 0.5; x.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 5); } return tex(c);
}

export default {
  id: 'barista', from: 'Sack of coffee', to: 'Barista', accent: '#c98a12', secs: 8.5,
  build() {
    const root = group(), s = sack(root, 4.3, 4.9, undefined, 2), at = P(500, 530, 1.9); s.g.position.copy(at);
    const N = 220, A = outline(s.outline.map((p) => p.clone().add(V(at.x, at.y))), N, { from: V(-2, 9) }), B = outline(CUP.map(([x, y]) => P(x, y)), N, { round: 1, from: V(-2, 9) });
    const cup = new Cloth(N, 0.09), cupM = mesh(cup.geo, hessian(), root), nose = bean(root, 1); nose.name = 'nose'; cupM.name = 'cup';
    const label = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3), new THREE.MeshStandardMaterial({ map: words(), transparent: true, roughness: 1, depthWrite: false })); label.position.copy(P(503, 527, 0.13)); label.userData.noContact = true; label.receiveShadow = true; root.add(label);
    const hair = fruit({ roughness: 0.55, glowK: 0.04, bump: 'return .02*vnoise(vec3(p.y*2.,p.x*14.,p.z*14.));', surf: 'float n=vnoise(vec3(p.y*1.5,p.x*18.,p.z*18.)); col=mix(vec3(.016,.006,.004),vec3(.085,.028,.012),n*.8+.25*w); rough=.45;' });
    const pts = TASH.map(([x, y]) => P(x, y)), len = [0]; pts.forEach((p, i) => i && len.push(len[i - 1] + p.distanceTo(pts[i - 1]))); const width = profile(TASH.map((l, i) => [len[i] / len[len.length - 1], l[2]]));
    const sides = [1, -1].map((m) => { const w = new Sweep(90, 18); return { m, w, o: Object.assign(mesh(w.geo, hair, root), { name: `tash${m}` }), c: curve(TASH.map(([x, y], i) => P(m > 0 ? x : 1006 - x, y, 0.3 - 0.06 * (i / TASH.length)))) }; });
    const seeds = [0, 1].map((_) => Object.assign(bean(root, 1), { name: `seed${_}` })), burst = rays(root, [[368, 226, 306, 182], [434, 204, 392, 146], [503, 200, 502, 120], [569, 204, 598, 136], [640, 226, 700, 175]], '#dc9a14', 0.19), p = V(); let last = -1;
    return {
      root,
      pose(t, k, time) {
        const flat = seg(t, 0.22, 0.42), cut = seg(t, 0.4, 0.62), grow = seg(t, 0.62, 0.86, (x) => ease.io(x) * 0.5 + x * 0.5), tw = k * Math.sin(time * 7) * Math.max(0, Math.sin(time * 1.1));
        s.squash(flat); s.g.visible = flat < 1; s.g.position.z = lerp(at.z, 0.03, flat); s.g.scale.setScalar(1 + 0.04 * Math.sin(clamp(t / 0.12) * Math.PI)); s.g.rotation.y = -0.25 * (1 - flat);
        cupM.visible = flat >= 1; if (cupM.visible && cut !== last) { last = cut; cup.mix(A, B, cut); }
        // three beans jump out of the sack: one is the nose, two stretch into the moustache
        const jump = (o, i, to, scale) => { const m = seg(t, 0.1 + i * 0.03, 0.6 + i * 0.03); o.position.set(lerp((i - 1) * 0.6, to.x, m), lerp(at.y + 2.9, to.y, m) + 4 * m * (1 - m) * (2.3 - i * 0.2), lerp(at.z + 0.5, to.z, m) + 4 * m * (1 - m) * 1.5); o.rotation.set(m * 6.283, 0, (1 - m) * 1.2 * (i - 1) + m * scale[1]); o.scale.setScalar(lerp(0.17, scale[0], m)); };
        jump(nose, 1, P(503, 584, 0.32), [0.285, 0]); seeds.forEach((o, i) => { jump(o, i * 2, P(i ? 545 : 461, 527, 0.32), [0.3, i ? -1.4 : 1.4]); const g = seg(t, 0.62, 0.7); o.scale.multiplyScalar(1 - g); o.visible = g < 1; });
        for (const { m, w, o, c } of sides) { o.visible = grow > 0.001; if (o.visible) w.set((x) => { p.copy(c(x * grow)); const a = x * grow; p.y += 0.16 * tw * a * a; p.x += m * 0.05 * tw * a; return p; }, (x) => width(x * grow) * Math.min(1, grow * 2.5) * (grow < 1 ? clamp((1 - x) * 4) ** 0.5 : 1) * clamp(x * 14 + 0.3) + 0.002, { flat: 0.42 }); }
        const lab = seg(t, 0.72, 0.9); label.material.opacity = lab * 0.92; label.visible = lab > 0; nose.rotation.z += 0.06 * tw; burst(seg(t, 0.84, 1, ease.lin), time, k);
      },
    };
  },
};
