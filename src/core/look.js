/** Surfaces. Fruit skin and flesh are solid procedural materials: colour and bumps are worked out from
 *  each point's place inside the whole fruit, so a cut shows the right flesh wherever it lands. */
import * as THREE from 'three';
import { clamp, fbm, lerp, noise, rng, smooth, TAU } from './kit.js';

export const NOISE = /* glsl */ `
vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h33(i).x,h33(i+vec3(1,0,0)).x,f.x),mix(h33(i+vec3(0,1,0)).x,h33(i+vec3(1,1,0)).x,f.x),f.y),
             mix(mix(h33(i+vec3(0,0,1)).x,h33(i+vec3(1,0,1)).x,f.x),mix(h33(i+vec3(0,1,1)).x,h33(i+vec3(1,1,1)).x,f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*vnoise(p)+.25*vnoise(p*2.03)+.125*vnoise(p*4.1)+.0625*vnoise(p*8.2); }
float cells(vec3 p){ vec3 i=floor(p), f=fract(p); float d=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(x,y,z); vec3 r=o+h33(i+o)*.8+.1-f; d=min(d,dot(r,r)); } return sqrt(d); }
`;

/**
 * Fruit material.
 *   surf: GLSL body. Has p (place in the whole fruit), w (0 at the skin, negative inside), seed, and writes
 *         col, rough, glow (how much light comes through at the edges), lit (light scattered inside pale flesh).
 *   bump: GLSL body returning a height for (p, w, seed).
 *   core: how dark the middle gets, as the light in the pictures comes from behind.
 */
export function fruit({ surf = '', bump = '', glow = [1, 1, 1], glowK = 0.6, glowP = 2.2, core = 1, uniforms = {}, seeded = false, morphs = false, defs = '', ...rest }) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, envMapIntensity: 1, ...rest });
  const U = { uGlow: { value: new THREE.Color(...glow) }, uGlowK: { value: glowK }, uGlowP: { value: glowP }, uCore: { value: core }, ...(morphs && { uM: { value: 0 } }), ...uniforms };
  m.userData.u = U;
  const decl = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value.isTexture ? 'sampler2D' : v.value.isColor || v.value.isVector3 ? 'vec3' : 'float'} ${k};`).join('\n');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 rest; varying vec4 vRest; varying float vSeed; ${seeded ? 'attribute float seed;' : ''} ${morphs ? 'attribute float keep; uniform float uM;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = rest; ${morphs ? 'vRest.w *= mix(1., keep, uM);' : ''} vSeed = ${seeded ? 'seed' : '0.'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vRest; varying float vSeed; uniform vec3 uGlow; uniform float uGlowK, uGlowP, uCore; ${decl} ${NOISE} ${defs}
      float hgt(vec3 p, float w, float seed){ ${bump || 'return 0.;'} }
      vec3 bumped(vec3 N){ vec3 dx=dFdx(vRest.xyz), dy=dFdy(vRest.xyz); float wx=dFdx(vRest.w), wy=dFdy(vRest.w);
        float h=hgt(vRest.xyz,vRest.w,vSeed); vec2 dh=vec2(hgt(vRest.xyz+dx,vRest.w+wx,vSeed)-h, hgt(vRest.xyz+dy,vRest.w+wy,vSeed)-h);
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 R1=cross(sy,N), R2=cross(N,sx); float det=dot(sx,R1);
        vec3 g=sign(det)*(dh.x*R1+dh.y*R2); return normalize(abs(det)*N-g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 col = diffuseColor.rgb; float rough = roughness, glow = 1., lit = 0.; { vec3 p = vRest.xyz; float w = vRest.w, seed = vSeed; ${surf} } diffuseColor.rgb = col*mix(uCore,1.,max(lit>0.?1.:0.,pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),.8)));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? 'normal = bumped(normal);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float nv = abs(dot(normalize(mix(nonPerturbedNormal, normal, .35)), normalize(vViewPosition))); totalEmissiveRadiance += uGlow*glow*uGlowK*pow(1.-nv, uGlowP) + col*lit; }`);
  };
  m.customProgramCacheKey = () => surf + bump + decl + defs + seeded + morphs;
  return m;
}

/* ---------- painted textures ---------- */
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function tex(c, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Paints colour and height together: fn(u, v, o) sets o.r/g/b (0..255) and o.h. Returns { map, normalMap }. */
export function paint(w, h, fn, { bump = 2, repeat = false } = {}) {
  const c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), H = new Float32Array(w * h), o = { r: 0, g: 0, b: 0, h: 0 };
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { fn((k + 0.5) / w, 1 - (j + 0.5) / h, o); im.data[i * 4] = o.r; im.data[i * 4 + 1] = o.g; im.data[i * 4 + 2] = o.b; im.data[i * 4 + 3] = 255; H[i] = o.h; }
  x.putImageData(im, 0, 0);
  const n = canvas(w, h), y = n.getContext('2d'), nm = y.createImageData(w, h);
  const at = repeat ? (a, b) => H[((b + h) % h) * w + ((a + w) % w)] : (a, b) => H[clamp(b, 0, h - 1) * w + clamp(a, 0, w - 1)];
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { const dx = (at(k - 1, j) - at(k + 1, j)) * bump, dy = (at(k, j + 1) - at(k, j - 1)) * bump, l = Math.hypot(dx, dy, 1); nm.data[i * 4] = (dx / l) * 127 + 128; nm.data[i * 4 + 1] = (dy / l) * 127 + 128; nm.data[i * 4 + 2] = (1 / l) * 127 + 128; nm.data[i * 4 + 3] = 255; }
  y.putImageData(nm, 0, 0);
  return { map: tex(c, { repeat }), normalMap: tex(n, { srgb: false, repeat }) };
}
const mix3 = (o, a, b, t) => { o.r = lerp(a[0], b[0], t); o.g = lerp(a[1], b[1], t); o.b = lerp(a[2], b[2], t); };
export { mix3 };

const once = (fn) => { const m = new Map(); return (...a) => { const k = JSON.stringify(a); if (!m.has(k)) m.set(k, fn(...a)); return m.get(k); }; };

/** Herb leaf: midrib, curved side veins and quilting. u runs stalk to tip, v across. */
export const leafMat = once((name) => {
  const S = {
    basil: { dark: [34, 70, 24], light: [98, 134, 50], vein: [140, 168, 92], n: 6, quilt: 0.9, glow: [0.35, 0.6, 0.08], gk: 0.25, rough: 0.42 },
    mint: { dark: [16, 66, 14], light: [62, 122, 22], vein: [168, 196, 84], n: 5, quilt: 1.1, glow: [0.35, 0.6, 0.03], gk: 0.16, rough: 0.6 },
    mintlight: { dark: [84, 134, 16], light: [176, 190, 18], vein: [216, 220, 84], n: 5, quilt: 1.2, glow: [0.6, 0.65, 0.05], gk: 0.25, rough: 0.55 },
    radish: { dark: [48, 104, 30], light: [104, 152, 52], vein: [196, 214, 150], n: 7, quilt: 1.4, glow: [0.4, 0.6, 0.1], gk: 0.2, rough: 0.6 },
    coffee: { dark: [22, 70, 28], light: [46, 108, 40], vein: [120, 160, 90], n: 7, quilt: 1.7, glow: [0.2, 0.5, 0.1], gk: 0.12, rough: 0.3 },
  }[name];
  const maps = paint(512, 256, (u, v, o) => {
    const y = (v - 0.5) * 2, a = Math.abs(y), wob = noise(u * 9, y * 5) * 0.05;
    const c = (u - 0.05 - Math.pow(a, 1.25) * 0.2 + wob) * S.n + (y > 0 ? 0.5 : 0);
    const f = Math.abs(c - Math.round(c)), side = Math.exp(-((f / (0.032 * (1.15 - a * 0.7))) ** 2)) * smooth(1, 0.82, a) * smooth(0.0, 0.1, u);
    const mid = Math.exp(-((a / (0.034 * (1.2 - u))) ** 2));
    const X = u * 22, Y = y * 9; let d1 = 9, d2 = 9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const gx = Math.floor(X) + i, gy = Math.floor(Y) + j, d = Math.hypot(gx + noise(gx * 3.7 + 0.5, gy * 5.3 + 0.5) - X, gy + noise(gx * 7.1 + 9.5, gy * 2.9 + 4.5) - Y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const net = Math.exp(-(((d2 - d1) / 0.1) ** 2)) * 0.45;
    const vein = clamp(Math.max(mid, side * 0.85, net * 0.55)), blotch = fbm(u * 5, y * 3, 3);
    mix3(o, S.dark, S.light, clamp(blotch * 1.1 - 0.15 + (1 - u) * 0.18 + a * 0.12));
    o.r = lerp(o.r, S.vein[0], vein * 0.75); o.g = lerp(o.g, S.vein[1], vein * 0.75); o.b = lerp(o.b, S.vein[2], vein * 0.75);
    o.h = (Math.sqrt(clamp(f * 2)) * 0.7 + Math.min(0.5, (d2 - d1) * 0.7) - mid * 0.7) * S.quilt;
  }, { bump: 3.2 });
  return fruit({ ...maps, side: THREE.DoubleSide, roughness: S.rough, glow: S.glow, glowK: S.gk, glowP: 1.6, normalScale: new THREE.Vector2(0.9, 0.9) });
});

/** Woven hessian. One texture for every cloth; the colour tints it. */
const weave = once(() => {
  const N = 32, r = rng(5), jx = Array.from({ length: N }, () => r()), jy = Array.from({ length: N }, () => r());
  return paint(512, 512, (u, v, o) => {
    const wx = (noise(v * 40 + 3, Math.floor(u * N)) - 0.5) * 0.35, wy = (noise(u * 40 + 9, Math.floor(v * N) + 50) - 0.5) * 0.35;
    const X = u * N + wx, Y = v * N + wy, i = ((Math.floor(X) % N) + N) % N, j = ((Math.floor(Y) % N) + N) % N, fx = X - Math.floor(X) - 0.5, fy = Y - Math.floor(Y) - 0.5;
    const tw = 0.36 + jx[i] * 0.12, th = 0.36 + jy[j] * 0.12, over = (i + j) % 2 === 0;
    const warp = Math.abs(fx) < tw ? Math.sqrt(1 - (fx / tw) ** 2) * (over ? 1 : 0.55) : 0, weft = Math.abs(fy) < th ? Math.sqrt(1 - (fy / th) ** 2) * (over ? 0.55 : 1) : 0;
    const h = Math.max(warp, weft), fibre = noise(warp > weft ? u * 900 : u * 120, warp > weft ? v * 120 : v * 900);
    const k = clamp(h * 0.75 + 0.2 + (fibre - 0.5) * 0.35 + ((warp > weft ? jx[i] : jy[j]) - 0.5) * 0.18, 0.1, 1.05);
    o.r = 255 * Math.min(1, k); o.g = 255 * Math.min(1, k * 0.97); o.b = 255 * Math.min(1, k * 0.9); o.h = h + fibre * 0.15;
  }, { bump: 2.2, repeat: true });
});
export const hessian = once((color = '#8f6d4b') => new THREE.MeshPhysicalMaterial({ ...weave(), color, roughness: 1, side: THREE.DoubleSide, normalScale: new THREE.Vector2(1.1, 1.1), sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color(color).multiplyScalar(0.5) }));

/** Cinnamon bark. */
export const bark = once(() => fruit({
  roughness: 0.85, glowK: 0,
  bump: 'return .05*fbm(vec3(p.x*3.+seed*9.,p.y*.5,p.z*3.))+.022*vnoise(vec3(p.x*11.,p.y*.7+seed*5.,p.z*11.));',
  surf: `float n=fbm(vec3(p.x*2.4+seed*9.,p.y*.55+seed*30.,p.z*2.4)), f=vnoise(vec3(p.x*9.+seed*7.,p.y*.6,p.z*9.));
    col = mix(vec3(.15,.066,.024), vec3(.42,.225,.085), smoothstep(.2,.75,n*1.05+f*.22)); col = mix(col, vec3(.56,.36,.17), .4*smoothstep(.6,.9,f)); col *= .70+.34*fract(seed*7.3); rough=.8;
    if(w>.5){ vec2 q=vec2(abs(p.x)-.42,p.z+.1); float a=atan(q.y,q.x), r=length(q); float s=abs(fract(r*4.6-a/6.2832+.2)-.5)*2.; col=mix(vec3(.035,.012,.004),vec3(.46,.24,.09),smoothstep(.35,.62,s)); }`, seeded: true,
}));

/** Coffee bean. uRoast: 0 green, 1 dark. */
export const beanMat = (roast = 1) => fruit({
  roughness: 0.36, glowK: 0.05, glow: [0.5, 0.25, 0.1], uniforms: { uRoast: { value: roast } },
  bump: 'float k=smoothstep(.25,.9,uRoast); return k*(.035*fbm(vec3(p.x*3.,p.y*1.8,p.z*3.)*2.2)+.007*vnoise(p*26.)+.02*smoothstep(.42,.6,vnoise(vec3(p.x*7.,p.y*2.4,p.z*4.)+4.)));',
  surf: `float groove = 1.-smoothstep(.0,.17,w); float n=fbm(p*3.+2.);
    vec3 g=mix(vec3(.42,.47,.27),vec3(.6,.62,.4),n), y=vec3(.66,.44,.16), b=mix(vec3(.024,.008,.005),vec3(.085,.026,.014),n);
    col = uRoast<.4 ? mix(g,y,uRoast/.4) : mix(y,b,smoothstep(.4,1.,uRoast));
    float chaff = groove*smoothstep(.45,.7,vnoise(vec3(p.x*20.,p.y*3.,1.)));
    col = mix(col, mix(col*.15, vec3(.42,.25,.12), chaff*.45*step(abs(p.x),.035)), groove); rough = mix(.62,.34+.25*vnoise(p*9.),uRoast)+groove*.4;`,
});

export const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...o });

/** Radicchio: white ribs fanning out of the heart, burgundy between them. u: heart to edge, v: across. */
export const radicchio = once((seed) => {
  const s = seed * 17.3, W = 448, COL = Array.from({ length: W }, (_, k) => {
    // everything that only depends on the distance from the heart
    const u = (k + 0.5) / W, ribs = [], veins = [];
    for (let i = 0; i < 6; i++) { const reach = 0.55 + noise(i * 5.7 + s, 7) * 0.45; ribs.push([(i + 0.5) / 6 + (noise(i * 3.1 + s, 2) - 0.5) * 0.1, Math.max(0.002, 0.055 * (1 - u / (reach + 0.35)) + 0.004), 0.9 * smooth(reach, reach - 0.4, u)]); }
    for (let i = 0; i < 26; i++) { const reach = 0.4 + noise(i * 2.3 + s, 27) * 0.55; veins.push([(i + 0.5) / 26 + (noise(i * 1.7 + s, 12) - 0.5) * 0.03 - (noise(u * 6 + i, s + 5) - 0.5) * 0.05, 0.009 * (1.2 - u), 0.72 * smooth(reach + 0.1, reach - 0.15, u)]); }
    return { ribs, veins };
  });
  const maps = paint(W, W, (u, v, o) => {
    const wr = (noise(u * 3 + s, v * 4) - 0.5) * 0.14 * u + (noise(u * 9 + s, v * 11) - 0.5) * 0.035 * u, a = v + wr, col = COL[Math.floor(u * W)], sp = (a - 0.5) * (1 + 0.15 * u) + 0.5;
    let w = 0;
    for (const [c, g, k] of col.ribs) { const d = (sp - c) / g; if (d * d < 9) w = Math.max(w, Math.exp(-d * d) * k); }
    for (const [c, g, k] of col.veins) { const d = (a - c) / g; if (d * d < 9) w = Math.max(w, Math.exp(-d * d) * k); }
    const heart = smooth(0.38, 0.1, u + (fbm(v * 9 + s, u * 3, 0, 3) - 0.45) * 0.45); w = Math.max(w, heart);
    const n = fbm(u * 5 + s, v * 7, 1, 3), f = fbm(u * 3 + s, v * 26 + wr * 40, 5, 3);
    mix3(o, [40, 5, 12], [106, 18, 32], clamp(n * 1.5 - 0.3 + f * 0.25));
    o.r = lerp(o.r, 176, w * (1 - w) * 1.6); o.g = lerp(o.g, 66, w * (1 - w) * 1.4); o.b = lerp(o.b, 96, w * (1 - w) * 1.5);
    o.r = lerp(o.r, 243, w * w); o.g = lerp(o.g, 233, w * w); o.b = lerp(o.b, 224, w * w);
    o.h = f * 2.3 + n * 1.1 + w * 0.5;
  }, { bump: 3.4 });
  return fruit({ ...maps, side: THREE.DoubleSide, roughness: 0.38, glow: [0.7, 0.12, 0.22], glowK: 0.14, glowP: 2 });
});
