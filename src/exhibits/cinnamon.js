/** Cinnamon sticks, shared by the campfire and the broom. */
import { THREE, V, mergeGeometries, noise, sheet, withRest } from '../core/kit.js';
import { bark } from '../core/look.js';

/** A quill along y, length 1, radius 1: bark rolled in from both sides, dark spirals at the ends. */
export function quill(L) {
  const R = (a, y) => 1 - 0.42 * Math.exp(-(((a - Math.PI / 2) / 0.2) ** 2)) + 0.07 * (noise(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3, y * 2.2) - 0.5) + 0.05 * Math.sin(y * 3);
  const side = sheet(24, 40, (u, v) => { const a = v * Math.PI * 2 - Math.PI / 2, y = (u - 0.5) * L, r = R(a, y); return V(Math.cos(a) * r, y, Math.sin(a) * r); });
  const caps = [-1, 1].map((s) => sheet(12, 40, (u, v) => { const a = v * Math.PI * 2 - Math.PI / 2, y = (s * L) / 2, r = R(a, y) * u; return V(Math.cos(a) * r, y - s * 0.35 * (1 - u) * (1 - u), Math.sin(a) * r); }, { flip: s > 0 }));
  const all = [side, ...caps]; all.forEach((g, i) => { withRest(g, i ? 1 : 0); g.deleteAttribute('uv'); }); return mergeGeometries(all);
}
export const quillMat = () => { const m = bark(); return m; };
export function sticks(parent, n, L, f) {
  const g = quill(L); g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n).map(() => f()), 1));
  const im = new THREE.InstancedMesh(g, quillMat(), n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; parent.add(im); return im;
}
