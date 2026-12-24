import '@fontsource/young-serif';
import { clamp, ease, lerp } from './core/kit.js';
import { SPACING, Stage } from './core/stage.js';
import all from './exhibits/index.js';

const $ = (s) => document.querySelector(s), thumbs = import.meta.glob('./thumbs/*.webp', { eager: true, query: '?url', import: 'default' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD = 1.1, ADMIRE = 5; // seconds on the fruit before it starts, and on the finished piece before moving on

let stage;
try { stage = new Stage($('#stage')); } catch { $('#load').textContent = 'This page needs WebGL, which this browser has turned off.'; throw new Error('no WebGL'); }

const items = all.map((e, i) => ({ e, i, slot: stage.hang(i, e.floor), o: null, t: 1, k: 0, dirty: true, back: false }));
let at = Math.max(0, all.findIndex((e) => e.id === location.hash.slice(1))), playing = !calm, clock = 0, wait = HOLD, camX = at * SPACING, slide = null, held = null, spent = 0;

/** Builds an exhibit the first time it is needed and gets its shaders ready. */
function ready(i) {
  const it = items[(i + items.length) % items.length];
  if (!it.o) { it.o = it.e.build(); it.slot.userData.root.add(it.o.root); it.o.pose(it.t, 0, 0); stage.renderer.compileAsync?.(it.slot, stage.camera, stage.scene)?.catch(() => {}); }
  return it;
}

function go(i, jump = false) {
  at = (i + items.length) % items.length; const it = ready(at); wait = HOLD; spent = 0; it.dirty = true;
  if (calm) it.t = 1; else if (jump) it.t = 0; else rewind(it);
  if (jump || calm) { camX = at * SPACING; slide = null; } else { const d = Math.abs(at * SPACING - camX); slide = { a: camX, b: at * SPACING, u: 0, s: 1.3 + Math.min(1.4, d / 90) }; }
  label(); history.replaceState(null, '', '#' + it.e.id);
}

/** Runs a finished piece back to whole fruit, quickly, so it can start again. */
const rewind = (it) => { it.back = it.t > 0; it.done = undefined; };
/** Builds the nearest exhibit that is still missing, if it is within `far` boards. */
function nearest(far) {
  for (let d = 1; d <= far; d++) for (const i of [at + d, at - d]) if (items[i] && !items[i].o) { const s = performance.now(); ready(i); spent += performance.now() - s; return true; }
  return false;
}
const inView = () => Math.ceil(Math.max(0, stage.half - 5) / SPACING); // how many boards show on each side

function label() {
  const { e } = items[at]; $('#from').textContent = e.from; $('#to').textContent = e.to; $('#scrub').setAttribute('aria-label', `${e.from} to ${e.to}`); $('#say').textContent = `${e.from}, becoming: ${e.to}`;
  document.documentElement.style.setProperty('--accent', e.accent);
  strip.forEach((b, i) => (i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const box = $('#strip'), b = strip[at]; box.scrollTo({ left: b.offsetLeft - box.offsetLeft - box.clientWidth / 2 + 23, behavior: calm ? 'auto' : 'smooth' });
}
function setPlaying(p) { playing = p; document.body.classList.toggle('playing', p); $('#play').setAttribute('aria-label', p ? 'Pause' : 'Play'); }

const strip = all.map((e, i) => {
  const li = document.createElement('li'), b = document.createElement('button'), im = new Image(92, 92); im.src = thumbs[`./thumbs/${e.id}.webp`] ?? ''; im.alt = ''; b.append(im); b.setAttribute('aria-label', `${e.to}, from ${e.from.toLowerCase()}`); b.title = e.to;
  b.onclick = () => { go(i); if (!calm) setPlaying(true); }; li.append(b); $('#strip').append(li); return b;
});

$('#prev').onclick = () => go(at - 1); $('#next').onclick = () => go(at + 1);
$('#play').onclick = () => { const it = items[at]; if (!playing && it.t >= 1) { rewind(it); wait = 0.3; } setPlaying(!playing); };
const scrub = $('#scrub'); scrub.oninput = () => { setPlaying(false); const it = items[at]; it.back = false; it.t = scrub.value / 100; it.done = undefined; it.dirty = true; };
$('#about').onclick = () => { const n = $('#note'), open = n.hidden; n.hidden = !open; $('#about').setAttribute('aria-expanded', open); $('#about').textContent = open ? 'Close' : 'About'; };
addEventListener('keydown', (ev) => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === 'Escape' && !$('#note').hidden) return $('#about').click();
  if (ev.target === scrub) return; // arrows move the slider there
  if (ev.key === 'ArrowRight') go(at + 1); else if (ev.key === 'ArrowLeft') go(at - 1); else if (ev.key === ' ' && ev.target.tagName !== 'BUTTON') { ev.preventDefault(); $('#play').click(); }
});
addEventListener('hashchange', () => { const i = all.findIndex((e) => e.id === location.hash.slice(1)); if (i >= 0 && i !== at) go(i); });

// looking around: the view leans with the pointer, and a drag swings further
const el = $('#stage'), goal = { x: 0, y: 0 }, drag = { x: 0, y: 0 };
addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !calm) { goal.x = (ev.clientX / innerWidth) * 2 - 1; goal.y = -((ev.clientY / innerHeight) * 2 - 1); } if (held && !calm) { drag.x = clamp(drag.x - (ev.clientX - held.px) / 60, -5.5, 5.5); drag.y = clamp(drag.y + (ev.clientY - held.py) / 60, -4, 6); held.px = ev.clientX; held.py = ev.clientY; } });
el.addEventListener('pointerdown', (ev) => { held = { x: ev.clientX, y: ev.clientY, px: ev.clientX, py: ev.clientY, at: ev.timeStamp }; el.setPointerCapture(ev.pointerId); });
el.addEventListener('pointercancel', () => { held = null; });
el.addEventListener('pointerup', (ev) => {
  if (!held) return; const dx = ev.clientX - held.x, dy = ev.clientY - held.y, quick = ev.timeStamp - held.at < 400; held = null;
  if (ev.pointerType !== 'mouse' && quick && Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy)) return go(at - Math.sign(dx)); // a flick turns to the next picture
  if (Math.hypot(dx, dy) > 8) return;
  const x = (camX + ((ev.clientX / innerWidth) * 2 - 1) * stage.half) / SPACING, i = Math.round(x); if (Math.abs(x - i) * SPACING > 5.6 || !items[i]) return; // the bare wall
  if (i !== at) return go(i); rewind(items[at]); wait = 0.3; setPlaying(true);
});

let dpr = Math.min(devicePixelRatio || 1, 2);
function size() { const m = $('main').getBoundingClientRect(); stage.resize(innerWidth, innerHeight, dpr, { top: innerWidth < 720 ? 52 : 34, bottom: m.height + 6 }); items.forEach((i) => (i.dirty = true)); }
addEventListener('resize', size); document.fonts?.ready.then(size);

// drop the resolution a step if the machine can't keep up
let slow = 0, seen = 0;
function pace(dt) { if (document.hidden || slide || dt > 0.25) return; seen++; slow += dt > 0.038 ? 1 : 0; if (seen === 90) { if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); size(); } seen = slow = 0; } }

let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now; clock += dt; pace(raw);
  const it = items[at];
  if (slide) { slide.u = Math.min(1, slide.u + dt / slide.s); camX = lerp(slide.a, slide.b, ease.io(slide.u)); if (slide.u === 1) slide = null; }
  if (it.back) { it.t = Math.max(0, it.t - dt / 1.2); it.dirty = true; if (it.t === 0) it.back = false; }
  else if (slide) ;
  else if (wait > 0) { wait -= dt; if (spent < 400 || !items[at + 1]?.o) nearest(spent < 400 ? 14 : inView() + 1); } // nothing moves yet, so this is the moment to build the next ones
  else if (playing) {
    if (it.t < 1) { it.t = Math.min(1, it.t + dt / it.e.secs); it.dirty = true; if (it.t === 1) it.done = clock; }
    else if (clock - (it.done ?? clock) > ADMIRE && !held) go(at + 1);
    else it.done ??= clock;
  }
  const alive = it.t >= 1 && !calm && !it.back; it.k = clamp(it.k + (alive ? dt / 1.2 : -dt / 0.4)); if (it.k > 0) it.dirty = true;
  for (const o of items) if (o !== it && (o.t < 1 || o.k > 0)) { o.back = false; o.done = undefined; o.t = Math.min(1, o.t + dt * 0.6); o.k = Math.max(0, o.k - dt); o.dirty = true; } // left behind: finishes quickly and settles

  const s = stage.sway, f = 1 - Math.exp(-dt * 5); if (!held) { drag.x *= Math.exp(-dt * 2.5); drag.y *= Math.exp(-dt * 2.5); } s.x += (goal.x + drag.x - s.x) * f; s.y += (goal.y + drag.y - s.y) * f;
  const reach = stage.half + 7.5;
  stage.frame(camX);
  for (const o of items) { const v = Math.abs(o.slot.position.x - camX) < reach; o.slot.visible = v; if (v && o.o && (o.dirty || o === it)) { if (o.dirty) o.o.pose(o.t, o.k * o.k * (3 - 2 * o.k), clock); if (o.dirty) stage.shade(o.slot); o.dirty = false; } }
  stage.render();
  scrub.value = it.t * 100; document.documentElement.style.setProperty('--t', it.t.toFixed(4));
}

setPlaying(playing);
requestAnimationFrame(() => setTimeout(() => { size(); go(at, true); while (nearest(inView())); requestAnimationFrame((n) => { last = n; tick(n); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 600); }); }, 30));
if (import.meta.env.DEV) window.gallery = { items, go, stage, setPlaying };
