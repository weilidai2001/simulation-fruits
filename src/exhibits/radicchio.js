import { P, Sweep, THREE, V, curve, ease, fbm, group, lerp, mesh, noise, seg, sheet, smooth, withRest, rng } from '../core/kit.js';
import { fruit, plain, radicchio } from '../core/look.js';

const px = (a) => a.map(([x, y]) => P(x, y));
// wing outlines traced from the photo: from the root, round the edge, back to the root
const WINGS = [
  { root: [478, 500], edge: [[470, 470], [455, 430], [448, 385], [440, 345], [415, 325], [375, 298], [345, 270], [325, 258], [312, 270], [298, 295], [262, 330], [245, 365], [245, 405], [250, 445], [265, 470], [300, 497], [340, 502], [380, 505], [420, 508], [470, 504]] },
  { root: [476, 512], edge: [[472, 508], [425, 505], [390, 515], [350, 510], [305, 500], [255, 535], [220, 560], [203, 600], [205, 640], [208, 685], [250, 710], [300, 722], [332, 731], [355, 712], [400, 690], [435, 665], [460, 635], [475, 600], [478, 540]] },
  { root: [492, 500], edge: [[492, 480], [510, 440], [545, 418], [580, 392], [590, 380], [640, 365], [705, 357], [760, 370], [772, 430], [765, 470], [745, 515], [720, 545], [660, 570], [620, 555], [580, 545], [550, 530], [510, 508]] },
  { root: [490, 512], edge: [[498, 510], [545, 535], [570, 552], [620, 560], [660, 572], [690, 605], [710, 645], [713, 700], [705, 755], [680, 790], [655, 806], [630, 795], [590, 765], [550, 725], [510, 685], [492, 650], [485, 600], [486, 540]] },
];

/** One leaf in three shapes: wrapped round the head, opened like a bowl, and laid out as a wing. */
function leaf(i, n, edge, root, mirror) {
  const az = (i / n) * Math.PI * 2 + 0.5, w = edge && curve(edge, 0.3), out = V(), c = V();
  const ball = (reach, wrap, rad, open) => (u, v) => {
    const a = az + (v - 0.5) * wrap * (0.35 + 0.65 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5)), pol = u * reach, frill = (fbm(u * 4 + i * 5, v * 7, i, 3) - 0.45) * 0.34 * u + 0.05 * Math.sin(v * 21 + i) * u * u;
    const r = rad * (1 + open * u * 0.5) + frill, s = Math.sin(pol);
    return V(Math.sin(a) * s * r, -Math.cos(pol) * r * (1 - open * 0.25), Math.cos(a) * s * r);
  };
  const wrap = ball(2.75, 2.6, 1.72 + 0.045 * (i % 5), 0), bowl = ball(1.75, 2.0, 1.9, 0.55);
  const wing = (u, v) => {
    const e = w(v), k = Math.pow(u, 0.92); out.copy(root).lerp(e, k);
    // crumple: folds run from the heart out to the edge
    const fold = (fbm(v * 13 + i * 9, u * 2.2, i, 4) - 0.47) * 0.75 * smooth(0, 0.35, u) * (1 - 0.55 * u), cup = 0.62 * Math.sin(Math.min(1, u * 1.02) * Math.PI) * 0.75 * Math.sin(v * Math.PI) ** 0.6;
    c.subVectors(e, root).normalize(); const side = (noise(v * 9 + i, u * 5) - 0.5) * 0.16 * u * (1 - u) * 4;
    return V(out.x - c.y * side - root.x, out.y + c.x * side - root.y, 0.12 + fold + cup);
  };
  const g = sheet(70, 80, edge ? [wrap, bowl, wing] : [wrap, bowl], { flip: edge && mirror }); return g;
}

export default {
  id: 'butterfly', from: 'Radicchio, asparagus, chives', to: 'Butterfly', accent: '#7c1f3d', secs: 9,
  build() {
    const root = group(), rig = group(root), mid = P(486, 520, 1.0), f = rng(4); rig.position.copy(mid);
    // eight leaves wrap the head: four become wings, the rest and the heart drop away
    const order = [[0, 0], [4, 1], [2, 2], [6, 3], [1, -1], [3, -1], [5, -1], [7, -1]];
    const leaves = order.map(([i, w]) => {
      const W = WINGS[w], rootP = W && P(...W.root), edge = W && px(W.edge); if (W && w % 2 === 1) edge.reverse(); if (W && w > 1) edge.reverse();
      const pivot = group(rig), m = mesh(leaf(i, 8, edge, rootP, false), radicchio(W ? w + 1 : 1 + (i % 3)), pivot);
      return { i, w, m, pivot, to: W ? rootP.clone().sub(mid) : null, side: w < 2 ? -1 : 1, fall: V(f.range(-2, 2), -11, f.range(1, 3)), spin: f.range(-3, 3) };
    });
    const heart = mesh(sheet(60, 90, (u, v) => { const a = u * Math.PI, b = v * Math.PI * 2, r = 1.42 + (fbm(Math.cos(b) * 2 + 4, Math.sin(b) * 2 + 4, a * 2, 4) - 0.45) * 0.7; return V(Math.sin(a) * Math.sin(b) * r, -Math.cos(a) * r, Math.sin(a) * Math.cos(b) * r); }), radicchio(2), rig);
    // asparagus
    const spear = group(root), flesh = fruit({
      roughness: 0.45, glow: [0.6, 0.6, 0.1], glowK: 0.2, bump: 'return .02*vnoise(vec3(atan(p.z,p.x)*4.,p.y*2.,1.));',
      surf: 'float s=w; float n=vnoise(vec3(atan(p.z,p.x)*5.,p.y*3.,2.)); col=mix(vec3(.50,.47,.05),vec3(.33,.36,.08),smoothstep(.1,.7,s)+n*.25-.1); col=mix(col,vec3(.20,.12,.07),smoothstep(.72,.95,s+n*.06)); rough=.42;',
    });
    const stalk = new Sweep(80, 16); mesh(stalk.geo, flesh, spear);
    const sp = curve([P(477, 703), P(478, 640), P(481, 580), P(488, 505), P(498, 435), P(508, 385), P(520, 343)].map((p) => p.sub(mid)));
    const sr = (s) => (s < 0.02 ? 0.1 + s * 1.5 : lerp(0.125, 0.1, s)) * (s > 0.8 ? Math.sqrt(Math.max(0, 1 - ((s - 0.8) / 0.2) ** 2.2)) * (1 + 0.55 * Math.sin((s - 0.8) * 5 * Math.PI)) : 1);
    stalk.set(sp, sr);
    const scaleGeo = withRest(sheet(10, 6, (u, v) => { const w = 0.085 * Math.sin(Math.min(1, u * 1.1 + 0.25) * Math.PI) ** 0.8 * (1 - u ** 3); const a = (v - 0.5) * 2; return V(a * w, u * 0.27, 0.03 * Math.sin(u * 3) - a * a * w * 0.6); }));
    const bract = fruit({ side: THREE.DoubleSide, roughness: 0.55, glowK: 0.05, surf: 'col=mix(vec3(.38,.36,.12),vec3(.2,.1,.07),smoothstep(.0,.24,p.y));' });
    const spots = [[0.2, 0.4], [0.33, 2.2], [0.45, 5.6], [0.55, 0.9], [0.63, 3], [0.7, 5.9], [0.75, 0.7]]; for (let i = 0; i < 34; i++) spots.push([0.78 + 0.19 * (i / 34), i * 2.4]);
    for (const [s, a] of spots) { const b = mesh(scaleGeo, bract, spear), t = sp(Math.min(1, s + 0.01)).clone().sub(sp(s - 0.01)).normalize(), c = sp(s).clone(), r = sr(s) * 0.93, up = V(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(up, t); b.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(up, a)); b.position.copy(c).add(V(0, 0, r).applyQuaternion(b.quaternion)); b.rotateX(-0.06); b.scale.setScalar(s > 0.78 ? lerp(1.0, 0.55, (s - 0.78) / 0.2) : 0.75); }
    // chives
    const green = plain('#4d6b1f', { roughness: 0.45 }), chive = [0, 1].map(() => { const s = new Sweep(50, 8); mesh(s.geo, green, root); return s; });
    const ants = [[[505, 362], [470, 250], [425, 125]], [[516, 356], [600, 290], [650, 215], [682, 155]]].map((l) => curve(l.map(([x, y]) => P(x, y, 1.02)))), lie = [curve([P(150, 700, 0.4), P(165, 480, 0.5), P(155, 250, 0.4)]), curve([P(195, 720, 0.4), P(190, 500, 0.5), P(215, 235, 0.4)])];
    const start = { p: P(815, 500, 0.6), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12)) }, tmp = V();
    return {
      root,
      pose(t, k, time) {
        const open = seg(t, 0.1, 0.42), wing = seg(t, 0.4, 0.78), flap = k * (0.5 + 0.5 * Math.sin(time * 5.2)) * smooth(-0.2, 0.5, Math.sin(time * 0.8) + 0.5);
        const spin = -1.0 + seg(t, 0, 0.45) * 1.0; rig.rotation.set(lerp(0.12, 0.75, open) * (1 - wing), spin * 1.2, 0);
        const flutter = k * 0.12 * Math.sin(time * 1.3); rig.position.copy(mid); rig.position.y += flutter;
        for (const l of leaves) {
          const [a, b] = [open * (1 - wing), wing], inf = l.m.morphTargetInfluences;
          if (l.w >= 0) { inf[0] = a; inf[1] = b; l.pivot.position.copy(l.to).multiplyScalar(wing); l.pivot.position.z += Math.sin(wing * Math.PI) * 1.2; l.pivot.rotation.y = l.side * (-0.95 * flap - 0.9 * Math.sin(wing * Math.PI)); }
          else { const d = seg(t, 0.36 + l.i * 0.012, 0.62 + l.i * 0.012, ease.in); inf[0] = open; l.pivot.position.copy(l.fall).multiplyScalar(d); l.pivot.rotation.z = l.spin * d; l.pivot.visible = d < 1; }
        }
        const h = seg(t, 0.4, 0.64, ease.in); heart.position.set(0, -12 * h, 1.5 * h); heart.rotation.x = h * 3; heart.visible = h < 1;
        const s = seg(t, 0.5, 0.82); spear.position.lerpVectors(start.p, mid, s); spear.position.z += 2.2 * Math.sin(s * Math.PI) + 0.2 * s; spear.quaternion.copy(start.q).slerp(new THREE.Quaternion(), s); spear.position.y += flutter * s;
        chive.forEach((c, i) => { const m = seg(t, 0.62 + i * 0.05, 0.92 + i * 0.05); const wob = k * 0.06; c.set((x) => { tmp.copy(lie[i](x)).lerp(ants[i](x), m); tmp.z += 1.8 * Math.sin(m * Math.PI); tmp.x += wob * Math.sin(time * 2.4 + i * 2) * x * x; tmp.y += flutter * m; return tmp; }, (x) => 0.036 * (1 - x * 0.6) + 0.004); });
      },
    };
  },
};
