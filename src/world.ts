import * as THREE from 'three';
import { DAY, type Loose, type Names, type Plays } from './data';

/** Formations. Every one is drawn from the same 195,094 points. */
export const DUST = 0, TUNNEL = 1, COIL = 2, SHUFFLE = 3, SEA = 4, MOON = 5, GALAXY = 6, STAR = 7, RECORD = 8;
export const TZ = 0.42;            // tunnel units per day
export const SZ = 0.5, SEA0 = 1660; // sea units per day, and the day at z = 0
export const R0 = 5, R1 = 27;      // record inner and outer radius
export const DAYS = 2819;

export interface Look {
  form: number; bg: string; a: string; b: string; ink: 'light' | 'dark';
  add: number; size: number; gain: number; fog: number; win: [number, number]; dim: number; era?: number;
}
export interface Frame { A: Look; B: Look; m: number; pos: THREE.Vector3; look: THREE.Vector3; fov: number; count: number; q: number }

const vert = /* glsl */`
attribute float aT, aH, aD, aArt, aDayH, aLoop, aSel, aL;
attribute vec4 aC, aR; attribute vec3 aDir;
uniform float uTime, uM, uPx, uCount, uQ, uSelOn, uStill, uSpin;
uniform float fA, fB, sA, sB, gA, gB, fogA, fogB, dA, dB, eA, eB;
uniform float uPick; uniform vec2 wA, wB; uniform vec3 a1, b1, a2, b2; uniform vec3 uEra[8];
varying vec3 vCol; varying float vA; varying vec3 vId;
const float TAU = 6.2831853;
vec3 ball(vec4 r){ float z=r.x*2.-1., a=r.y*TAU, s=sqrt(1.-z*z); return vec3(s*cos(a),s*sin(a),z); }
vec3 form(float f, vec4 r, float id, out float k){
  k = 1.;
  float t = uTime*uStill;
  if(f < .5){ // dust
    if(id < .5){ k = 1.; return vec3(0.); }
    k = .35; vec3 p = ball(r)*(14.+70.*pow(r.z,.6)); p.y += sin(t*.1+r.w*TAU)*1.5; return p;
  }
  if(f < 1.5){ // tunnel: angle is time of day with midnight at the bottom, depth is the date
    float a = aH/24.*TAU, R = 8.5+r.x*r.x*5.; return vec3(-sin(a)*R, -cos(a)*R, -aT*${TZ});
  }
  if(f < 2.5){ // coil: 174 rings placed at the 174 real start times of one day
    float a = r.x*TAU + t*.05, ring = mod(id,174.);
    float R = 6.+sin(ring*.21)*1.1+(r.y-.5)*.22;
    k = ring < uCount ? 1. : .05;
    return vec3(cos(a)*R, sin(a)*R, -(aLoop-10.1)*6.);
  }
  if(f < 3.5){ // shuffle: ordered lanes that come apart
    float lane = floor(r.x*13.)-6., q = uQ;
    vec3 o = vec3(lane*3.2, (r.y-.5)*.5, (r.z-.5)*110.);
    vec3 s = vec3((r.y-.5)*70., (r.w-.5)*42., (fract(r.z+t*.01)-.5)*110.);
    return mix(o, s, smoothstep(r.w*.6,r.w*.6+.4,q));
  }
  if(f < 4.5){ // sea: x is time of day, depth is the date, height is that week's listening
    float x = (aH/24.-.5)*130., z = -(aT-${SEA0}.)*${SZ};
    float y = aDayH*1.35*(.3+.7*sqrt(r.x)) + sin(x*.09+t*.5+z*.05)*.7 + sin(z*.12-t*.35)*.5;
    return vec3(x+(r.y-.5)*1.4, y, z+(r.z-.5)*.5);
  }
  if(f < 5.5){ // moon: only plays that started between midnight and 5am
    if(aH < 5.){ return ball(r)*(13.+.25*r.w) + vec3(0.,15.,-55.); }
    k = .3; float x=(r.x-.5)*190., z=20.-r.y*150.;
    return vec3(x, -7.+sin(x*.14+t*.4)*.4+sin(z*.2+t*.3)*.4, z);
  }
  if(f < 6.5){ // galaxy: one sphere per artist, volume is hours
    float a = t*.012; vec3 c = aC.xyz; c.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*c.xz;
    return c + ball(r)*aC.w*(.82+.18*r.z);
  }
  if(f < 7.5){ // star: 2026 only, one spike per artist
    if(aL > 0.){ float u = r.x*r.x; float w = (1.-u)*.55; return aDir*(3.+u*aL) + (r.yzw-.5)*w; }
    k = .12; return ball(r)*(30.+50.*r.z);
  }
  float a = aH/24.*TAU + uSpin, R = ${R0}.+aT/${DAYS}.*${R1 - R0}.; // record: each day is a groove
  return vec3(-sin(a)*R, aD*.18, cos(a)*R);
}
vec4 shade(float f, vec4 r, vec2 w, float dim, float era, vec3 c1, vec3 c2, float k){
  float inside = step(w.x,aT)*step(aT,w.y);
  vec3 c = mix(c1,c2,smoothstep(.15,.85,fract(aArt*.6180339)));
  c = mix(c, uEra[int(clamp(floor((aT+95.5)/365.25),0.,7.))], era);
  return vec4(c, k*mix(dim,1.,inside));
}
void main(){
  float id = float(gl_VertexID); vec4 r = aR;
  float m = smoothstep(0.,1.,clamp(uM*1.5-r.w*.5,0.,1.)), kA, kB;
  vec3 p = mix(form(fA,r,id,kA), form(fB,r,id,kB), m);
  p += (ball(r.wzyx)*sin(m*3.14159)*4.);
  vec4 A = shade(fA,r,wA,dA,eA,a1,b1,kA), B = shade(fB,r,wB,dB,eB,a2,b2,kB), c = mix(A,B,m);
  vec4 mv = viewMatrix*vec4(p,1.); float d = -mv.z;
  float s = mix(sA,sB,m)*(.45+aD), fog = mix(fogA,fogB,m);
  float al = c.a*mix(gA,gB,m)*exp(-max(d,0.)/fog)*smoothstep(.6,3.5,d);
  float hero = id < .5 ? (1.-step(.5,fA))*(1.-m) + (1.-step(.5,fB))*m : 0.;
  if(hero > 0.){ s = mix(s, 9.+sin(uTime*1.3)*.5, hero); al = mix(al,1.,hero); c.rgb = mix(c.rgb, vec3(1.,.78,.5), hero); }
  float sel = aSel*uSelOn;
  al = mix(al*mix(1.,.1,uSelOn), 1., sel); s *= 1.+sel*2.2; c.rgb = mix(c.rgb, vec3(1.), sel*.65);
  float px = s*uPx/max(d,.1);
  vA = al*min(1.,px*px/1.6); vCol = c.rgb;
  gl_PointSize = clamp(px,1.2, hero>0. ? 420. : 34.);
  gl_Position = projectionMatrix*mv;
  if(uPick > .5){ float n = id+1.; vId = vec3(mod(n,256.), mod(floor(n/256.),256.), floor(n/65536.))/255.; gl_PointSize = max(gl_PointSize/uPick, 4.); if(vA < .05) gl_Position = vec4(9.,9.,9.,1.); }
}`;
const pickFrag = /* glsl */`varying vec3 vId; void main(){ if(length(gl_PointCoord-.5) > .5) discard; gl_FragColor = vec4(vId,1.); }`;
const PICK = 25; // CSS pixels around the pointer
const mix = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (v: number) => Math.max(0, Math.min(1, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
const frag = /* glsl */`
uniform float uAdd; varying vec3 vCol; varying float vA;
void main(){ float d = length(gl_PointCoord-.5)*2.; float a = (exp(-d*d*4.5)+.35*smoothstep(.35,.2,d))*smoothstep(1.,.8,d)*vA;
  a = min(a,1.); if(a<.004) discard; gl_FragColor = vec4(vCol*a, a*(1.-uAdd)); }`;

export const ERA = ['#6fd0c5', '#4aa3df', '#ffd166', '#ff7fa5', '#c9b8ff', '#ff3b2f', '#ff9d5c', '#e9eef2'];

type V3 = [number, number, number];
export class World {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(55, 1, 0.1, 600);
  /** How far the record has turned, in radians. */
  spin = 0;
  pts!: THREE.Points; mat: THREE.ShaderMaterial; sel: THREE.BufferAttribute; bg = new THREE.Color();
  private cache = new Map<string, THREE.Color>(); private ratio = Math.min(devicePixelRatio, 1.6); private slow = 0;
  private at!: Record<'R' | 'T' | 'H' | 'D' | 'DH' | 'Loop' | 'L' | 'C' | 'Dir', Float32Array>; private pickMat!: THREE.ShaderMaterial; private pickTo = new THREE.WebGLRenderTarget(PICK, PICK, { depthBuffer: false }); private v = new THREE.Vector3(); private o: V3 = [0, 0, 0];

  constructor(canvas: HTMLCanvasElement, plays: Plays, names: Names, facts: Loose, private still: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours below are used exactly as written
    const { n, start, dur, song } = plays;
    const f = () => new Float32Array(n);
    const T = f(), H = f(), D = f(), Art = f(), DH = f(), Loop = f(), L = f(), C = new Float32Array(n * 4), Dir = new Float32Array(n * 3);
    const day = new Float32Array(DAYS + 8), hours = new Float32Array(names.artists.length), h26 = new Map<number, number>();
    const d26 = 2462; // 1 January 2026
    for (let i = 0; i < n; i++) {
      const d = Math.floor(start[i]! / DAY), a = names.songs[song[i]!]![1], h = dur[i]! / 3.6e6;
      day[d]! += h; hours[a]! += h; if (d >= d26) h26.set(a, (h26.get(a) ?? 0) + h);
    }
    const week = day.map((_, i) => { let s = 0, c = 0; for (let j = i - 3; j <= i + 3; j++) if (j >= 0 && j < day.length) { s += day[j]!; c++; } return s / c; });
    const centre = [...hours].map((h, i) => {
      const r = i ? 13 + Math.pow(i, 0.6) * 2.6 : 0, a = i * 2.39996;
      return [Math.cos(a) * r, Math.sin(i * 1.7) * Math.min(5, i * 0.6), Math.sin(a) * r, Math.max(0.12, Math.cbrt(h) * 0.68)];
    });
    const top26 = [...h26].sort((x, y) => y[1] - x[1]), spike = new Map<number, [number, number, number, number]>();
    top26.forEach(([a, h], i) => {
      const k = (i * 0.754877) % 1, y = k * 2 - 1, s = Math.sqrt(1 - y * y), th = i * 2.39996;
      spike.set(a, [Math.cos(th) * s, y, Math.sin(th) * s, 2.5 + Math.sqrt(h) * 3.1]);
    });
    const times: number[] = facts.loop.times;
    for (let i = 0; i < n; i++) {
      const s = start[i]!, a = names.songs[song[i]!]![1], d = Math.floor(s / DAY);
      T[i] = s / DAY; H[i] = (s % DAY) / 3600; D[i] = Math.min(1, Math.sqrt(dur[i]! / 300000)); Art[i] = a;
      DH[i] = week[d]!; Loop[i] = times[i % times.length]!;
      C.set(centre[a]!, i * 4);
      if (d >= d26) { const q = spike.get(a)!; Dir.set([q[0], q[1], q[2]], i * 3); L[i] = q[3]; }
    }
    const g = new THREE.BufferGeometry(), add = (k: string, a: Float32Array, z = 1) => g.setAttribute(k, new THREE.BufferAttribute(a, z));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const R = new Float32Array(n * 4); let seed = 7; for (let i = 0; i < R.length; i++) { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; R[i] = ((t ^ t >>> 14) >>> 0) / 4294967296; }
    add('aR', R, 4); add('aT', T); add('aH', H); add('aD', D); add('aArt', Art); add('aDayH', DH); add('aLoop', Loop); add('aL', L); add('aC', C, 4); add('aDir', Dir, 3);
    this.sel = new THREE.BufferAttribute(new Float32Array(n), 1); g.setAttribute('aSel', this.sel);
    const u: Record<string, THREE.IUniform> = { uEra: { value: ERA.map(c => this.col(c)) }, uStill: { value: still ? 0 : 1 }, wA: { value: new THREE.Vector2() }, wB: { value: new THREE.Vector2() } };
    for (const k of ['uTime', 'uM', 'uPx', 'uCount', 'uQ', 'uSelOn', 'uSpin', 'uAdd', 'uPick', 'fA', 'fB', 'sA', 'sB', 'gA', 'gB', 'fogA', 'fogB', 'dA', 'dB', 'eA', 'eB']) u[k] = { value: 0 };
    for (const k of ['a1', 'b1', 'a2', 'b2']) u[k] = { value: new THREE.Color() };
    this.mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.at = { R, T, H, D, DH, Loop, L, C, Dir };
    this.pickMat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: pickFrag, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const pts = this.pts = new THREE.Points(g, this.mat); pts.frustumCulled = false; this.scene.add(pts);
    this.resize();
  }
  /** Raw sRGB values: the page and the canvas then share the same hex colours. */
  col(hex: string) { let c = this.cache.get(hex); if (!c) { const v = parseInt(hex.slice(1), 16); c = new THREE.Color(); c.r = (v >> 16) / 255; c.g = (v >> 8 & 255) / 255; c.b = (v & 255) / 255; this.cache.set(hex, c); } return c; }
  resize() {
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(innerWidth, innerHeight, false);
    this.cam.aspect = innerWidth / innerHeight; this.frameUp();
  }
  /** On a phone the scene moves into the upper part of the screen and the text goes below it. */
  private get up() { return innerWidth < 760 ? Math.round(innerHeight * 0.19) : 0; }
  private frameUp() { if (this.up) this.cam.setViewOffset(innerWidth, innerHeight, 0, this.up, innerWidth, innerHeight); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  select(idx: Iterable<number> | null) {
    const a = this.sel.array as Float32Array; a.fill(0);
    if (idx) for (const i of idx) a[i] = 1;
    this.sel.needsUpdate = true; this.mat.uniforms.uSelOn!.value = idx ? 1 : 0;
  }
  /** The play drawn nearest to a screen position, or -1. Uses the frame that was drawn last. */
  async pick(x: number, y: number) {
    const u = this.mat.uniforms, h = PICK >> 1, r = this.renderer;
    u.uPick!.value = this.ratio; this.pts.material = this.pickMat; this.cam.setViewOffset(innerWidth, innerHeight, Math.round(x) - h, Math.round(y) - h + this.up, PICK, PICK);
    r.setRenderTarget(this.pickTo); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null);
    this.frameUp(); this.pts.material = this.mat; u.uPick!.value = 0;
    const px = new Uint8Array(PICK * PICK * 4); await r.readRenderTargetPixelsAsync(this.pickTo, 0, 0, PICK, PICK, px);
    let id = -1, best = h * h;
    for (let j = 0; j < PICK; j++) for (let i = 0; i < PICK; i++) { const k = (j * PICK + i) * 4, d = (i - h) ** 2 + (j - h) ** 2; if (px[k + 3] && d < best) { best = d; id = px[k]! + px[k + 1]! * 256 + px[k + 2]! * 65536 - 1; } }
    return id;
  }
  /** Mirrors form() in the shader for one play. Keep the two in step. */
  private form(f: number, i: number, q: number, count: number, t: number): number {
    const { R, T, H, D, DH, Loop, L, C, Dir } = this.at, x = R[i * 4]!, y = R[i * 4 + 1]!, z = R[i * 4 + 2]!, w = R[i * 4 + 3]!, o = this.o, a = H[i]! / 24 * TAU;
    const ball = (m: number) => { const c = x * 2 - 1, s = Math.sqrt(1 - c * c); o[0] = s * Math.cos(y * TAU) * m; o[1] = s * Math.sin(y * TAU) * m; o[2] = c * m; };
    if (f === DUST) { if (!i) { o[0] = o[1] = o[2] = 0; return 1; } ball(14 + 70 * z ** 0.6); o[1] += Math.sin(t * 0.1 + w * TAU) * 1.5; return 0.35; }
    if (f === TUNNEL) { const r = 8.5 + x * x * 5; o[0] = -Math.sin(a) * r; o[1] = -Math.cos(a) * r; o[2] = -T[i]! * TZ; return 1; }
    if (f === COIL) { const g = i % 174, b = x * TAU + t * 0.05, r = 6 + Math.sin(g * 0.21) * 1.1 + (y - 0.5) * 0.22; o[0] = Math.cos(b) * r; o[1] = Math.sin(b) * r; o[2] = -(Loop[i]! - 10.1) * 6; return g < count ? 1 : 0.05; }
    if (f === SHUFFLE) { const n = z + t * 0.01, k = step(w * 0.6, w * 0.6 + 0.4, q); o[0] = mix((Math.floor(x * 13) - 6) * 3.2, (y - 0.5) * 70, k); o[1] = mix((y - 0.5) * 0.5, (w - 0.5) * 42, k); o[2] = mix((z - 0.5) * 110, (n - Math.floor(n) - 0.5) * 110, k); return 1; }
    if (f === SEA) { const X = (H[i]! / 24 - 0.5) * 130, Z = -(T[i]! - SEA0) * SZ; o[0] = X + (y - 0.5) * 1.4; o[1] = DH[i]! * 1.35 * (0.3 + 0.7 * Math.sqrt(x)) + Math.sin(X * 0.09 + t * 0.5 + Z * 0.05) * 0.7 + Math.sin(Z * 0.12 - t * 0.35) * 0.5; o[2] = Z + (z - 0.5) * 0.5; return 1; }
    if (f === MOON) { if (H[i]! < 5) { ball(13 + 0.25 * w); o[1] += 15; o[2] -= 55; return 1; } o[0] = (x - 0.5) * 190; o[2] = 20 - y * 150; o[1] = -7 + Math.sin(o[0] * 0.14 + t * 0.4) * 0.4 + Math.sin(o[2] * 0.2 + t * 0.3) * 0.4; return 0.3; }
    if (f === GALAXY) { const g = t * 0.012, c = Math.cos(g), s = Math.sin(g), X = C[i * 4]!, Z = C[i * 4 + 2]!; ball(C[i * 4 + 3]! * (0.82 + 0.18 * z)); o[0] += c * X + s * Z; o[1] += C[i * 4 + 1]!; o[2] += -s * X + c * Z; return 1; }
    if (f === STAR) { if (L[i]! > 0) { const k = x * x, W = (1 - k) * 0.55, r = 3 + k * L[i]!; o[0] = Dir[i * 3]! * r + (y - 0.5) * W; o[1] = Dir[i * 3 + 1]! * r + (z - 0.5) * W; o[2] = Dir[i * 3 + 2]! * r + (w - 0.5) * W; return 1; } ball(30 + 50 * z); return 0.12; }
    const r = R0 + T[i]! / DAYS * (R1 - R0), b = a + this.spin; o[0] = -Math.sin(b) * r; o[1] = D[i]! * 0.18; o[2] = Math.cos(b) * r; return 1;
  }
  /** Where one play is on screen: CSS pixels, distance, drawn size and brightness. */
  place(i: number, f: Frame, time: number) {
    const { R, T, D } = this.at, t = this.still ? 0 : time, { A, B } = f, w = R[i * 4 + 3]!, m = step(0, 1, clamp(f.m * 1.5 - w * 0.5)), o = this.o;
    const inside = (l: Look) => T[i]! >= l.win[0] && T[i]! <= l.win[1] ? 1 : l.dim;
    let k = this.form(A.form, i, f.q, f.count, t) * inside(A);
    if (m > 0) {
      const a: V3 = [o[0], o[1], o[2]], k2 = this.form(B.form, i, f.q, f.count, t) * inside(B), c = w * 2 - 1, s = Math.sqrt(1 - c * c), th = R[i * 4 + 2]! * TAU, g = Math.sin(m * 3.14159) * 4;
      o[0] = mix(a[0], o[0], m) + s * Math.cos(th) * g; o[1] = mix(a[1], o[1], m) + s * Math.sin(th) * g; o[2] = mix(a[2], o[2], m) + c * g; k = mix(k, k2, m);
    }
    const v = this.v.set(o[0], o[1], o[2]).applyMatrix4(this.cam.matrixWorldInverse), d = -v.z; if (d < 1) return null;
    v.applyMatrix4(this.cam.projectionMatrix);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, d, px: mix(A.size, B.size, m) * (0.45 + D[i]!) * innerHeight * 0.06 / Math.tan(f.fov * Math.PI / 360) / d, a: k * mix(A.gain, B.gain, m) * Math.exp(-d / mix(A.fog, B.fog, m)) * step(0.6, 3.5, d) };
  }
  draw(f: Frame, time: number, dt: number) {
    const u = this.mat.uniforms, { A, B, m } = f, set = (k: string, v: number) => { u[k]!.value = v; };
    set('uTime', time); set('uSpin', this.spin); set('uM', m); set('uCount', f.count); set('uQ', f.q); set('uAdd', A.add + (B.add - A.add) * m);
    set('fA', A.form); set('fB', B.form); set('sA', A.size); set('sB', B.size); set('gA', A.gain); set('gB', B.gain);
    set('fogA', A.fog); set('fogB', B.fog); set('dA', A.dim); set('dB', B.dim); set('eA', A.era ?? 0); set('eB', B.era ?? 0);
    u.wA!.value.set(...A.win); u.wB!.value.set(...B.win);
    u.a1!.value.copy(this.col(A.a)); u.b1!.value.copy(this.col(A.b)); u.a2!.value.copy(this.col(B.a)); u.b2!.value.copy(this.col(B.b));
    this.bg.copy(this.col(A.bg)).lerp(this.col(B.bg), m); this.renderer.setClearColor(this.bg, 1);
    if (this.cam.fov !== f.fov) { this.cam.fov = f.fov; this.cam.updateProjectionMatrix(); }
    set('uPx', innerHeight * this.ratio * 0.5 / Math.tan(f.fov * Math.PI / 360) * 0.12);
    this.cam.position.copy(f.pos); this.cam.lookAt(f.look); this.renderer.render(this.scene, this.cam);
    // Drop resolution if this machine cannot hold the frame rate.
    this.slow = dt > 0.024 && dt < 0.2 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 50 && this.ratio > 0.9) { this.ratio = Math.max(0.9, this.ratio - 0.25); this.slow = 0; this.resize(); }
  }
}
