/** The gallery: a plaster wall, one whitewashed plywood panel per exhibit, and the light on them. */
import * as THREE from 'three';
import { clamp, fbm, group, lerp, mesh, noise, rng, smooth, V } from './kit.js';
import { canvas, paint, tex } from './look.js';

export const SPACING = 17;
export const DIST = 34;
const FOV = 20;

function plywood() {
  // whitewashed grain: short dark pores, denser in some bands, bending gently around the figure of the wood
  const N = 1024, c = canvas(N), x = c.getContext('2d'), r = rng(11);
  x.fillStyle = '#f6f6f5'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 700; i++) { const w = 20 + r() * 90, X = r() * N, Y = r() * N, g = x.createRadialGradient(X, Y, 0, X, Y, w); const k = r() < 0.5 ? '205,198,190' : '255,255,255'; g.addColorStop(0, `rgba(${k},.09)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.save(); x.translate(0, Y); x.scale(1, 3); x.translate(0, -Y); x.fillRect(X - w, Y - w, 2 * w, 2 * w); x.restore(); }
  x.lineCap = 'round';
  for (let i = 0; i < 30000; i++) {
    let px = r() * N, py = r() * N; const dens = fbm(px / 90, py / 380); if (dens < 0.27 + r() * 0.2) continue;
    const len = 5 + r() * r() * 40; x.strokeStyle = `rgba(${116 + r() * 34},${102 + r() * 28},${94 + r() * 24},${0.14 + r() * 0.44})`; x.lineWidth = 0.5 + r() * 1.0; x.beginPath(); x.moveTo(px, py);
    for (let s = 0; s < 3; s++) { const a = (noise(px / 300, py / 300) - 0.47) * 0.75; px += Math.sin(a) * len * 0.33; py += Math.cos(a) * len * 0.33; x.lineTo(px, py); }
    x.stroke();
  }
  return tex(c);
}

/** Soft shadow where things sit close to the panel (or the ground): seen from the surface, blurred. */
class Contact {
  constructor(size, reach, floor) {
    const o = { type: THREE.UnsignedByteType, generateMipmaps: false }; this.a = new THREE.WebGLRenderTarget(384, 384, o); this.b = new THREE.WebGLRenderTarget(384, 384, { ...o, depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, reach); this.size = size;
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: this.a.texture, transparent: true, depthWrite: false, toneMapped: false, color: 0xffffff }));
    this.plane.renderOrder = 1; const m = this.a.texture; // the surface sees everything mirrored
    if (floor) { m.repeat.y = -1; m.offset.y = 1; } else { m.repeat.x = -1; m.offset.x = 1; }
  }
}
const depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
depthMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace(/gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/, 'float k = 1.-gl_FragCoord.z; gl_FragColor = vec4( vec3(0.), k*k*.95 );'); };
const blurMat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, tint: { value: V(0.09, 0.075, 0.06) } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform vec3 tint; void main(){ float s=0., w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/22.); s+=texture2D(t,vUv+d*float(i)).a*k; w+=k; } gl_FragColor=vec4(tint, s/w); }' });

export class Stage {
  constructor(el) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#d8cdbb');
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120); this.look = V(); this.sway = new THREE.Vector2(); this.x = 0;
    this.wall = group(this.scene);
    this.light(); this.room();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat); this.quad.frustumCulled = false; this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  light() {
    // a photographer's light tent, used for reflections and fill
    const env = new THREE.Scene(), box = (c, k, p, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
    env.background = new THREE.Color('#8c8b89'); box('#fffdf8', 9, [-3, 9, 5], [9, 5]); box('#ffffff', 5, [9, 3, 5], [2.4, 9]); box('#ffffff', 3.4, [-10, 1, 4], [3, 10]); box('#ffffff', 1.6, [0, 0, -8], [16, 16]); box('#b8ab98', 1, [0, -9, 2], [18, 12]);
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(env, 0.015).texture; this.scene.environmentIntensity = 0.7; pm.dispose();
    const key = (this.key = new THREE.DirectionalLight('#fffdf9', 2.25)); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 9; key.shadow.intensity = 0.42;
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); this.scene.add(key, key.target);
  }
  room() {
    const pl = paint(512, 512, (u, v, o) => { const s = Math.sin(u * 6.283), c = Math.cos(u * 6.283), t = Math.sin(v * 6.283), q = Math.cos(v * 6.283), n = fbm(s * 2 + 5, c * 2 + t * 2 + 5, q * 2 + 5, 5), m = fbm(s * 9 + 20, c * 9 + t * 5 + 20, q * 5 + 20, 3); const k = 196 + (n - 0.45) * 18; o.r = k + 8; o.g = k; o.b = k - 14; o.h = n * 9 + m * 3; }, { bump: 0.22, repeat: true });
    for (const t of Object.values(pl)) t.repeat.set(28, 4.2);
    const wall = mesh(new THREE.PlaneGeometry(400, 60), new THREE.MeshStandardMaterial({ ...pl, roughness: 0.95 }), this.wall, { cast: false, receive: false }); wall.position.z = -0.45; this.plaster = wall;
    this.ply = plywood();
    const c = canvas(256), x = c.getContext('2d'), g = x.createRadialGradient(128, 40, 10, 128, 110, 170); g.addColorStop(0, 'rgba(255,246,226,.55)'); g.addColorStop(0.55, 'rgba(255,240,214,.16)'); g.addColorStop(1, 'rgba(255,236,205,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); this.pool = tex(c);
    const d = canvas(256), y = d.getContext('2d'); y.filter = 'blur(7px)'; y.fillStyle = 'rgba(52,38,22,.62)'; y.fillRect(28, 30, 200, 200); this.drop = tex(d);
  }
  /** Hangs a panel at slot i. floor: { y, tilt, z } puts the exhibit on the ground instead of against the panel. */
  hang(i, floor) {
    const slot = group(this.scene); slot.position.x = i * SPACING;
    const panel = group(slot); slot.userData.panel = panel;
    const face = new THREE.MeshStandardMaterial({ map: this.ply.clone(), roughness: 0.78, color: '#ffffff' }); face.map.center.set(0.5, 0.5); face.map.rotation = (i % 2) * Math.PI; if (i % 3 === 1) { face.map.wrapS = THREE.RepeatWrapping; face.map.repeat.x = -1; }
    const edge = new THREE.MeshStandardMaterial({ color: '#c9a878', roughness: 0.9 });
    const b = mesh(new THREE.BoxGeometry(10, 10, 0.36), [edge, edge, edge, edge, face, edge], panel); b.position.z = -0.18; b.receiveShadow = !floor;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(17, 15), new THREE.MeshBasicMaterial({ map: this.pool, transparent: true, depthWrite: false, opacity: 0.55 })); pool.position.set(0, 1.5, -0.44); panel.add(pool);
    const drop = new THREE.Mesh(new THREE.PlaneGeometry(12.9, 12.9), new THREE.MeshBasicMaterial({ map: this.drop, transparent: true, depthWrite: false })); drop.position.set(0.22, -0.32, -0.43); drop.renderOrder = 1; panel.add(drop);
    const brass = this.brass ??= new THREE.MeshStandardMaterial({ color: '#b08a4a', metalness: 1, roughness: 0.32 });
    const off = { cast: false }, bar = mesh(new THREE.CylinderGeometry(0.13, 0.13, 7.4, 20), brass, panel, off); bar.rotation.z = Math.PI / 2; bar.position.set(0, 5.5, 1.0);
    for (const s of [-3.7, 3.7]) { const e = mesh(new THREE.SphereGeometry(0.13, 16, 10), brass, panel, off); e.position.set(s, 5.5, 1); }
    const arm = mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.35, 12), brass, panel, off); arm.position.set(0, 5.18, 0.42); arm.rotation.x = Math.atan2(1.16, 0.64); // from the bar down to the panel's top edge
    // exhibits on the ground stand in front of the panel, shrunk to look the size they were measured at
    const holder = group(slot), root = group(holder), z = floor?.z ?? 0;
    if (floor) { holder.position.z = z; holder.scale.setScalar((DIST - z) / DIST); root.rotation.x = floor.tilt; root.position.y = floor.y; }
    const contact = new Contact(floor ? 11 : 10, floor ? 1.7 : 1.5, floor); slot.userData = { ...slot.userData, root, holder, contact, floor };
    if (floor) { contact.plane.rotation.x = -Math.PI / 2; root.add(contact.plane); contact.plane.position.y = 0.002; contact.plane.material.opacity = 0.75; } else { contact.plane.position.z = 0.012; slot.add(contact.plane); contact.plane.material.opacity = 0.62; }
    return slot;
  }
  shade(slot) {
    // refresh the contact shadow of one exhibit
    const { contact: k, root, floor, panel } = slot.userData, r = this.renderer, s = this.scene, bg = s.background, old = r.getRenderTarget(), env = s.environment;
    const hide = []; for (const c of s.children) if (c !== slot && c.visible && !c.isLight) { c.visible = false; hide.push(c); }
    for (const c of [panel, k.plane]) { c.visible = false; hide.push(c); }
    slot.traverse((o) => { if (o.userData.noContact && o.visible) { o.visible = false; hide.push(o); } });
    slot.updateWorldMatrix(true, true);
    if (floor) { k.cam.position.copy(root.localToWorld(V(0, 0, 0))); k.cam.quaternion.copy(root.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)); } else { k.cam.position.set(slot.position.x, 0, 0); k.cam.rotation.set(0, Math.PI, 0); }
    k.cam.updateMatrixWorld(); s.background = null; s.environment = null; s.overrideMaterial = depthMat;
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.setClearColor(0, 0);
    r.setRenderTarget(k.a); r.clear(); r.render(s, k.cam);
    s.overrideMaterial = null; s.background = bg; s.environment = env; hide.forEach((c) => (c.visible = true));
    const px = 1.35 / 384; for (const [src, dst, dx, dy] of [[k.a, k.b, px, 0], [k.b, k.a, 0, px], [k.a, k.b, px * 0.6, 0], [k.b, k.a, 0, px * 0.6]]) { blurMat.uniforms.t.value = src.texture; blurMat.uniforms.d.value.set(dx, dy); r.setRenderTarget(dst); r.render(this.quadScene, this.flat); }
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.shadowMap.autoUpdate = auto;
  }
  resize(w, h, dpr, pad = { top: 40, bottom: 130 }) {
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); const c = this.camera; c.aspect = w / h;
    // fit the 10-unit panel (plus lamp and margin) in the space the controls leave free
    const free = h - pad.top - pad.bottom, need = Math.max(12.1 / free, 10.7 / w) * h; // world units the full height must span
    this.half = (need / 2) * c.aspect; // world units from the middle of the view to its side
    c.fov = (2 * Math.atan(need / 2 / DIST) * 180) / Math.PI; this.shift = ((pad.bottom - pad.top) / 2 / h) * need - 0.45; c.updateProjectionMatrix();
    c.setViewOffset(w, h, 0, ((pad.bottom - pad.top) / 2) - (0.35 / need) * h, w, h);
  }
  frame(x, dt) {
    this.x = x; const c = this.camera, a = this.sway.x * 0.13, b = this.sway.y * 0.08;
    c.position.set(x + Math.sin(a) * DIST, Math.sin(b) * DIST, Math.cos(a) * Math.cos(b) * DIST); c.lookAt(x, 0, 0);
    this.key.position.set(x - 4, 12, 17); this.key.target.position.set(x, 0, 0); this.plaster.position.x = Math.round(x / 10) * 10;
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
