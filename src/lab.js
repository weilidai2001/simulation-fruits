/** Contact sheet for checking exhibits: /lab.html?only=armchair&t=0,.25,.5,.75,1&size=400 */
import { Stage } from './core/stage.js';
import all from './exhibits/index.js';

const q = new URLSearchParams(location.search), ts = (q.get('t') ?? '0,.2,.4,.6,.8,1').split(',').map(Number), only = q.get('only')?.split(','), S = +(q.get('size') ?? 330), life = q.get('life');
const list = all.filter((e) => !only || only.includes(e.id)), out = document.createElement('canvas'); out.width = S * ts.length; out.height = S * list.length; const x = out.getContext('2d');
const el = document.querySelector('#c'), stage = new Stage(el); stage.resize(S, S, 1, { top: 0, bottom: 0 }); if (q.has('sway')) stage.sway.set(+q.get('sway'), 0.3);
const log = [];
list.forEach((e, i) => {
  const t0 = performance.now(), slot = stage.hang(i, e.floor), o = e.build(); slot.userData.root.add(o.root); stage.scene.children.forEach((c) => { if (c.userData.panel && c !== slot) c.visible = false; });
  const t1 = performance.now();
  ts.forEach((t, j) => { o.pose(t, life ? 1 : 0, life ? +life + j * 0.35 : 0); stage.frame(slot.position.x, 0); stage.shade(slot); stage.render(); x.drawImage(el, j * S, i * S, S, S); });
  log.push(`${e.id}: build ${Math.round(t1 - t0)} ms, frames ${Math.round((performance.now() - t1) / ts.length)} ms, tris ${stage.renderer.info.render.triangles}`);
});
el.replaceWith(out); console.log(log.join('\n')); document.title = 'ready';
