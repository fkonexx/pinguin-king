// 3D-сцена: пінгвіни, крижина, море, частинки, камера
import * as T from './vendor/three.js';
import { COLORS } from '../shared/modes.js';
import { arenaAt, arenaRadii } from '../shared/physics.js';
import { Props } from './props.js';

export const HEX = Object.fromEntries(COLORS.map(c => [c.id, c.hex]));
export const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, s, dt) => lerp(b, a, Math.exp(-s * dt));
const FLAT = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2), V = new T.Vector3(), V2 = new T.Vector3(), Q = new T.Quaternion(), M4 = new T.Matrix4(), E = new T.Euler(), C = new T.Color();

export function paint(g, hex) {
  if (g.index) g = g.toNonIndexed();
  const c = new T.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
export const put = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1)));
export const ball = (r, sx, sy, sz, w = 14, h = 10) => new T.SphereGeometry(r, w, h).scale(sx, sy, sz);

const skin = new T.MeshLambertMaterial({ vertexColors: true });
let bodyGeo, flipGeo, footGeo, crownGeo;
// Один нерухомий пінгвін без шапки: з таких складається натовп
export const crowdGeo = () => hatGeos.crowd ||= keep(T.mergeGeometries([bodyGeo.clone(), ...[-1, 1].map(k => flipGeo.clone().rotateZ(k * .28).translate(k * .6, 1, .02)), ...[-1, 1].map(k => footGeo.clone().translate(k * .27, 0, .1))]));
export const plainHat = () => hatGeos.plain ||= keep(T.mergeGeometries([paint(put(new T.SphereGeometry(.47, 12, 6, 0, 7, 0, Math.PI / 2).scale(1, 1.08, 1), 0, 1.59, -.03, -.12), '#ffffff'), paint(put(new T.TorusGeometry(.45, .1, 6, 14), 0, 1.6, -.03, Math.PI / 2 - .12), '#e4e4e4'), paint(put(new T.IcosahedronGeometry(.19, 1), 0, 2.2, -.1), '#ffffff')]));
const keep = g => (g.cached = true, g);
// Прибирає об'єкт разом із його пам'яттю на відеокарті; спільні моделі (cached) лишаються
export function kill(o) {
  o.parent?.remove(o);
  o.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.geometry && !m.geometry.cached && !m.isSprite) m.geometry.dispose(); for (const x of [m.material].flat()) if (x && !x.cached) { if (x.map && !x.map.cached) x.map.dispose(); x.dispose(); } });
}
export const crownMesh = () => new T.Mesh(crownGeo, skin);
const hatGeos = {};
function penguinGeos() {
  const dark = '#1d2b4a', white = '#fdfdf8', beak = '#ff9d2e';
  const prof = [[0, .06], [.42, .08], [.62, .25], [.68, .52], [.62, .85], [.5, 1.12], [.46, 1.34], [.42, 1.56], [.27, 1.74], [0, 1.82]].map(p => new T.Vector2(...p));
  bodyGeo = T.mergeGeometries([
    paint(new T.LatheGeometry(prof, 16).deleteAttribute('uv'), dark),
    paint(put(ball(.56, .95, 1.0, .72, 20, 14), 0, .62, .36), white),
    paint(put(ball(.25, 1, 1.05, .6), -.17, 1.38, .29), white),
    paint(put(ball(.25, 1, 1.05, .6), .17, 1.38, .29), white),
    paint(put(ball(.075, 1, 1.25, .6, 8, 6), -.17, 1.43, .435), '#10182b'),
    paint(put(ball(.075, 1, 1.25, .6, 8, 6), .17, 1.43, .435), '#10182b'),
    paint(put(ball(.024, 1, 1, 1, 6, 4), -.145, 1.47, .485), '#ffffff'),
    paint(put(ball(.024, 1, 1, 1, 6, 4), .195, 1.47, .485), '#ffffff'),
    paint(put(ball(.07, 1.2, .7, .4, 8, 6), -.31, 1.25, .36), '#ffb3b0'),
    paint(put(ball(.07, 1.2, .7, .4, 8, 6), .31, 1.25, .36), '#ffb3b0'),
    paint(put(new T.ConeGeometry(.12, .3, 8).scale(1.25, 1, .7), 0, 1.27, .55, Math.PI / 2), beak),
    paint(put(new T.ConeGeometry(.2, .4, 6).scale(1, 1, .5), 0, .2, -.66, -1.9), dark),
  ].map(g => { g.computeVertexNormals(); return g; }));
  // плавне затінення тіла
  smooth(bodyGeo);
  flipGeo = paint(put(ball(.36, .22, 1, .55, 8, 8), 0, -.3, 0), dark); smooth(flipGeo);
  footGeo = paint(put(ball(.24, .85, .3, 1.25, 8, 6), 0, .06, .1), beak); smooth(footGeo);
  const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; pts.push([a, i % 2 ? .5 : .26]); }
  const parts = [paint(new T.CylinderGeometry(.36, .33, .2, 10, 1, true), '#ffc72e')];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; parts.push(paint(put(new T.ConeGeometry(.15, .34, 4), Math.sin(a) * .34, .2, Math.cos(a) * .34), '#ffc72e'), paint(put(ball(.055, 1, 1, 1, 6, 5), Math.sin(a) * .35, .39, Math.cos(a) * .35), '#ff5a6a')); }
  crownGeo = T.mergeGeometries(parts); for (const g of [bodyGeo, flipGeo, footGeo, crownGeo]) g.cached = true; skin.cached = true;
}
function smooth(g) {      // спільні нормалі для вершин в одній точці
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, map = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i), c.getX(i)].map(v => v.toFixed(3)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = map.get(k) || map.set(k, new T.Vector3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = V.copy(map.get(key(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
}
function hatGeo(id) {
  if (hatGeos[id]) return hatGeos[id];
  const c = new T.Color(HEX[id]), deep = '#' + c.clone().multiplyScalar(.62).getHexString(), light = '#' + c.clone().lerp(new T.Color('#fff'), .72).getHexString();
  const parts = [paint(put(new T.SphereGeometry(.47, 14, 7, 0, 7, 0, Math.PI / 2).scale(1, 1.08, 1), 0, .04, 0), HEX[id])];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; parts.push(paint(put(new T.TorusGeometry(.475, .022, 4, 7, Math.PI / 2).scale(1, 1.08, 1), 0, .04, 0, 0, a, 0), deep)); }
  parts.push(paint(put(new T.TorusGeometry(.445, .105, 7, 16), 0, .05, 0, Math.PI / 2), light), paint(put(new T.IcosahedronGeometry(.19, 1), 0, .64, 0), light));
  return hatGeos[id] = T.mergeGeometries(parts);
}
function scarfGeo(id) {
  const k = 's' + id; if (hatGeos[k]) return hatGeos[k];
  const deep = '#' + new T.Color(HEX[id]).multiplyScalar(.75).getHexString();
  return hatGeos[k] = T.mergeGeometries([paint(put(new T.TorusGeometry(.47, .1, 6, 16), 0, 1.08, 0, Math.PI / 2), HEX[id]), paint(put(new T.BoxGeometry(.2, .46, .08), .3, .84, .52, -.25, .4, .12), deep)]);
}

let shadowTex, ringTex;
export function canvasTex(s, f) { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
function textures() {
  shadowTex = canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(12,40,80,.55)'); r.addColorStop(.6, 'rgba(12,40,80,.3)'); r.addColorStop(1, 'rgba(12,40,80,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  ringTex = canvasTex(128, (g, s) => { g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 9, 0, 7); g.stroke(); });
}

class Penguin {
  constructor(scene, color) {
    this.root = new T.Group(); this.tilt = new T.Group(); this.root.add(this.tilt); scene.add(this.root);
    this.body = new T.Mesh(bodyGeo, skin); this.tilt.add(this.body);
    this.scarf = new T.Mesh(scarfGeo(color), skin); this.tilt.add(this.scarf);
    this.hat = new T.Mesh(hatGeo(color), skin); this.hat.position.set(0, 1.55, -.03); this.hat.rotation.x = -.12; this.tilt.add(this.hat);
    this.fl = [-1, 1].map(s => { const m = new T.Mesh(flipGeo, skin); m.position.set(s * .6, 1.0, .02); this.tilt.add(m); return m; });
    this.ft = [-1, 1].map(s => { const m = new T.Mesh(footGeo, skin); m.position.set(s * .27, 0, .1); this.root.add(m); return m; });
    const flat = (map, size, op) => { const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: op })); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
    this.shadow = flat(shadowTex, 2.3, 1); this.ring = flat(ringTex, 1.95, .95); this.ring.material.color.set(HEX[color]);
    this.crown = new T.Mesh(crownGeo, skin); this.crown.position.y = 2.32; this.crown.visible = false; this.tilt.add(this.crown);
    this.color = color; this.ph = Math.random() * 9; this.sq = 0; this.sqv = 0; this.hatv = 0; this.hatr = 0; this.scale = 1; this.spin = 0; this.lean = 0; this.dizzy = 0; this.stepT = 0;
  }
  setColor(c) { if (c === this.color) return; this.color = c; this.hat.geometry = hatGeo(c); this.scarf.geometry = scarfGeo(c); this.ring.material.color.set(HEX[c]); this.sqv = 5; }
  punch(p) { this.sqv -= Math.min(9, p * 1.1); this.hatv += p * .6; this.dizzy = Math.min(1, p / 9); }
  // s: {x,y,z,face,vx,vz,fall,dash,giant,mood,ground}
  update(dt, s, time) {
    const sp = Math.hypot(s.vx || 0, s.vz || 0), r = this.root;
    this.ph += dt * (3 + sp * 2.3);
    this.scale = damp(this.scale, s.giant ? 1.6 : 1, 7, dt);
    this.sqv += (-this.sq * 210 - this.sqv * 13) * dt; this.sq += this.sqv * dt;
    this.hatv += (-this.hatr * 130 - this.hatv * 7) * dt; this.hatr += this.hatv * dt;
    this.dizzy = Math.max(0, this.dizzy - dt * 1.6);
    const sy = 1 + Math.max(-.4, Math.min(.35, this.sq)), k = this.scale;
    r.position.set(s.x, s.y, s.z); this.squash = damp(this.squash ?? 1, s.squat ? .62 : 1, 16, dt); const w = 1 / Math.sqrt(sy * this.squash); r.scale.set(k * w, k * sy * this.squash, k * w); r.rotation.set(0, s.face, 0); const nq = s.nq; if (nq) r.quaternion.premultiply(nq);
    const walk = Math.min(1, sp / 3), wad = Math.sin(this.ph) * .16 * walk, air = s.y - (s.ground ?? 0) > .25;
    this.lean = damp(this.lean, s.dash ? 1.05 : s.fall ? -.5 : Math.min(.22, sp * .035), s.dash ? 26 : 9, dt);
    if (s.mood && s.mood !== 'win') this.spin = 0; if (s.fall) this.spin += dt * 7; else this.spin = 0;
    let tx = this.lean + Math.sin(this.spin) * .5, tz = wad + Math.sin(time * 26) * this.dizzy * .22, flap = .22 + Math.sin(this.ph * 1.0) * .22 * walk, by = 0;
    if (s.dash) flap = 1.25;
    if (s.fall || air) flap = 1.5 + Math.sin(time * 38) * .75;
    if (s.mood === 'win') { by = Math.abs(Math.sin(time * 6)) * .55; flap = 2.1 + Math.sin(time * 18) * .5; tz = Math.sin(time * 6) * .13; r.rotation.y += Math.sin(time * 2) * .6; }
    else if (s.mood === 'cheer') { by = Math.abs(Math.sin(time * 5 + this.ph * .0)) * .16; flap = 1.1 + Math.sin(time * 12) * .7; }
    else if (s.mood === 'idle') { flap = .2 + Math.max(0, Math.sin(time * 1.1 + s.x * 2)) ** 14 * 1.9; tz = Math.sin(time * 1.8 + s.x) * .045; this.sq += Math.sin(time * 3.2 + s.x) * .0007; }
    else if (s.mood === 'pose') { flap = 2.3; tz = .24; tx = -.1; }
    else if (s.mood === 'sad') { tx = .22; flap = .08; }
    if (s.stun) { this.dizzy = 1; tx += .12; } if (s.dive) { tx = 1.15; flap = 1.35 + Math.sin(time * 9 + this.ph) * .12; }
    if (s.bend) { const [d, k] = s.bend; if (d === 0) tz += .6 * k; if (d === 1) tz -= .6 * k; if (d === 2) { tx -= .5 * k; flap += 2 * k; } if (d === 3) { tx += .55 * k; } if (d < 2) flap += k; }
    r.position.y += by;
    this.tilt.rotation.set(tx, 0, tz); this.tilt.position.y = s.dash ? .12 : 0;
    this.fl[0].rotation.z = -flap; this.fl[1].rotation.z = flap;
    this.fl[0].rotation.x = this.fl[1].rotation.x = s.dash ? .9 : 0;
    this.ft.forEach((f, i) => { const a = this.ph + i * Math.PI; f.position.y = Math.max(0, Math.sin(a)) * .16 * walk + (air || s.fall ? -.06 : 0); f.position.z = .1 + Math.cos(a) * .15 * walk; f.rotation.x = air || s.fall ? .7 : 0; });
    this.hat.rotation.set(-.12 + this.hatr * .16 - this.lean * .1, 0, -tz * .7 + this.hatr * .05); this.hat.position.y = 1.55 + Math.abs(this.hatr) * .03;
    const g = s.ground ?? 0, h = Math.max(0, r.position.y - g), on = !s.fall;
    this.shadow.visible = on && !s.dive; this.ring.visible = on && (!s.mood || s.mood === 'pose') && !s.dive;
    this.shadow.position.set(s.x, g + .03, s.z); this.shadow.scale.setScalar(k * (1 - Math.min(.55, h * .13)));
    this.ring.position.set(s.x, g + .045, s.z); for (const m of [this.shadow, this.ring]) { m.quaternion.copy(FLAT); if (nq) m.quaternion.premultiply(nq); }
    this.ring.scale.setScalar(k * (s.me ? 1.12 + Math.sin(time * 5) * .05 : .92));
  }
  show(v) { this.root.visible = v; if (!v) { this.shadow.visible = this.ring.visible = false; } }
  dispose(scene) { scene.remove(this.root, this.shadow, this.ring); for (const m of [this.shadow, this.ring]) { m.geometry.dispose(); m.material.dispose(); } }
}

// Крижина з клинів, що тріскаються й тонуть кільцями
class Ice {
  constructor(scene) {
    this.g = new T.Group(); scene.add(this.g); this.chunks = [];
    this.mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const tex = canvasTex(512, (g, s) => {
      g.translate(s / 2, s / 2); g.strokeStyle = g.fillStyle = '#6fb4dc'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round';
      g.globalAlpha = .8; g.beginPath(); g.arc(0, 0, 226, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 210, 0, 7); g.stroke();
      g.beginPath(); [[-120, 74], [-138, -62], [-66, 4], [0, -108], [66, 4], [138, -62], [120, 74]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.globalAlpha = .55; g.fill();
      g.fillRect(-120, 90, 240, 24); for (const p of [[-138, -82], [0, -130], [138, -82]]) { g.beginPath(); g.arc(...p, 13, 0, 7); g.fill(); }
      g.globalAlpha = .35; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const a = rnd(0, 7), r = rnd(30, 200), l = rnd(.15, .5); g.beginPath(); g.arc(rnd(-60, 60), rnd(-60, 60), r, a, a + l); g.stroke(); }
    });
    this.decal = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); this.decal.rotation.x = -Math.PI / 2; this.decal.position.y = .015; this.g.add(this.decal);
    this.pads = [0, 1, 2].map(() => { const p = new T.Group(); const rim = new T.Mesh(new T.TorusGeometry(1.02, .16, 7, 20), new T.MeshLambertMaterial({ color: '#ff5a86' })); rim.rotation.x = Math.PI / 2; rim.position.y = .13; const net = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshLambertMaterial({ color: '#23407c' })); net.rotation.x = -Math.PI / 2; net.position.y = .12; p.add(rim, net); p.net = net; p.k = 0; p.visible = false; this.g.add(p); return p; });
    this.build(11);
  }
  build(R0) {
    for (const c of this.chunks) { this.g.remove(c.m); c.m.geometry.dispose(); }
    this.chunks = []; this.R0 = R0; const rr = arenaRadii(R0), n = [18, 14, 10, 1];
    for (let s = 0; s < 4; s++) for (let i = 0; i < n[s]; i++) {
      const last = s === 3, a0 = i / n[s] * Math.PI * 2 + s * .3, a1 = (i + 1) / n[s] * Math.PI * 2 + s * .3, pts = [], seg = last ? 22 : 3;
      const j = s === 0 ? .32 : .03, pad = last ? 0 : .035;
      if (last) for (let q = 0; q < seg; q++) { const a = q / seg * Math.PI * 2; pts.push([Math.sin(a) * rr[3], Math.cos(a) * rr[3]]); }
      else {
        for (let q = 0; q <= seg; q++) { const a = lerp(a0 + pad / rr[s], a1 - pad / rr[s], q / seg), r = rr[s] + (s === 0 ? rnd(.02, j) : -pad); pts.push([Math.sin(a) * r, Math.cos(a) * r]); }
        for (let q = seg; q >= 0; q--) { const a = lerp(a0 + pad / rr[s + 1], a1 - pad / rr[s + 1], q / seg), r = rr[s + 1] + pad; pts.push([Math.sin(a) * r, Math.cos(a) * r]); }
      }
      const cx = pts.reduce((q, p) => q + p[0], 0) / pts.length, cz = pts.reduce((q, p) => q + p[1], 0) / pts.length;
      const P = [], K = [], top = C.set(s % 2 ? '#e3f3fc' : '#f6fcff').multiplyScalar(rnd(.96, 1)).clone(), side = new T.Color('#7fcbe8'), low = new T.Color('#2b86b8');
      const tri = (a, b, c, ca, cb, cc) => { P.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) K.push(q.r, q.g, q.b); };
      const m = pts.length, up = p => [p[0] - cx, 0, p[1] - cz], dn = p => [(p[0] - cx) * .8, -1.5, (p[1] - cz) * .8];
      const f2 = pts.map(p => new T.Vector2(p[0], p[1])); let faces = T.ShapeUtils.triangulateShape(f2, []);
      for (const f of faces) { const [a, b, c] = f.map(q => pts[q]); const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); cr > 0 ? tri(up(a), up(c), up(b), top, top, top) : tri(up(a), up(b), up(c), top, top, top); }
      for (let q = 0; q < m; q++) { const a = pts[q], b = pts[(q + 1) % m]; tri(up(a), dn(a), up(b), side, low, side); tri(up(b), dn(a), dn(b), side, low, low); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals();
      const mesh = new T.Mesh(g, this.mat); mesh.position.set(cx, 0, cz); this.g.add(mesh);
      this.chunks.push({ m: mesh, s, x: cx, z: cz, d: rnd(0, .35), r1: rnd(-1, 1), r2: rnd(-1, 1), v: 0, gone: false });
    }
    this.decal.scale.setScalar(rr[3] * .82);
    this.warnMat ??= new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  }
  update(t, fast, dt, time, onCrack, melts = true) {
    const A = arenaAt(melts ? t : 0, this.R0, fast);
    this.warnMat.color.setRGB(1, 1 - .5 * (.5 + .5 * Math.sin(time * 14)), 1 - .55 * (.5 + .5 * Math.sin(time * 14)));
    for (const c of this.chunks) {
      const m = c.m;
      if (c.s < A.stage) {
        if (!c.gone) { if ((c.d -= dt * 2) < 0) { c.gone = true; m.material = this.mat; onCrack?.(c.x, c.z); } }
        else if (m.position.y > -6) { c.v += 7 * dt; m.position.y -= c.v * dt; m.rotation.x += c.r1 * dt * .9; m.rotation.z += c.r2 * dt * .9; } else m.visible = false;
      } else if (c.s === A.stage && A.warn > 0) { m.material = this.warnMat; const a = .02 + .06 * A.warn; m.position.set(c.x + rnd(-a, a) * .5, rnd(-a, a), c.z + rnd(-a, a) * .5); }
      else if (c.s === 3) { m.scale.set(A.melt, 1, A.melt); }
    }
    this.decal.material.opacity = A.melt < 1 ? Math.max(0, A.melt * 2 - 1) : 1;
    for (const p of this.pads) { p.k = Math.max(0, p.k - dt * 3); p.net.position.y = .12 - Math.sin(p.k * 9) * p.k * .35; }
    return A;
  }
  reset(R0, pads) { this.build(R0); this.pads.forEach((p, i) => { p.visible = !!pads[i]; if (pads[i]) p.position.set(pads[i].x, 0, pads[i].z); }); }
}

class Particles {
  constructor(scene, n = 260) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 }));
    this.m = new T.InstancedMesh(new T.OctahedronGeometry(.16), new T.MeshLambertMaterial({ flatShading: true }), n); this.m.frustumCulled = false; scene.add(this.m);
    for (let i = 0; i < n; i++) { this.m.setColorAt(i, C.set('#fff')); this.m.setMatrixAt(i, M4.makeScale(0, 0, 0)); }
  }
  add(x, y, z, vx, vy, vz, color, life = .8, size = 1, g = 14) { const i = this.i = (this.i + 1) % this.n; Object.assign(this.p[i], { x, y, z, vx, vy, vz, l: life, L: life, s: size, g, r: rnd(0, 6) }); this.m.setColorAt(i, C.set(color)); this.m.instanceColor.needsUpdate = true; }
  burst(n, x, y, z, pw, colors, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(.3, 1) * pw; this.add(x, y, z, Math.sin(a) * s, rnd(.4, 1) * (o.up ?? pw), Math.cos(a) * s, colors[i % colors.length], rnd(.5, 1) * (o.life ?? .8), rnd(.6, 1.3) * (o.size ?? 1), o.g ?? 14); } }
  update(dt) {
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.l <= 0) continue; p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.l > 0 ? p.s * Math.min(1, p.l / p.L * 2) : 0; E.set(p.r + p.l * 6, p.r, p.l * 5); this.m.setMatrixAt(i, M4.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E), V2.set(s, s, s))); }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

export class Scene {
  constructor(canvas, onLost) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.pr = Math.min(devicePixelRatio || 1, 1.5); this.r.setPixelRatio(this.pr);
    const s = this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(38, 1, .5, 260);
    s.fog = new T.Fog('#f3b48f', 45, 150); s.background = canvasTex(256, (g, n) => { const l = g.createLinearGradient(0, 0, 0, n); l.addColorStop(0, '#1f3d86'); l.addColorStop(.3, '#5b6fc0'); l.addColorStop(.47, '#d58fae'); l.addColorStop(.56, '#ffb88a'); l.addColorStop(1, '#ffd9a0'); g.fillStyle = l; g.fillRect(0, 0, n, n); });
    s.add(new T.HemisphereLight('#dceaff', '#4b7fae', 2.1)); const sun = new T.DirectionalLight('#ffe2bd', 2.3); sun.position.set(-7, 11, 6); s.add(sun);
    textures(); penguinGeos();
    this.sea(); this.ice = new Ice(s); this.props = new Props(this); this.fx = new Particles(s);
    this.rings = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.RingGeometry(.82, 1, 24), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.l = 0; s.add(m); return m; }); this.ri = 0;
    this.pod = [[0, 1.9, '#fff3c4'], [-2.5, 1.25, '#e8f4ff'], [2.5, .8, '#ffe0c6']].map(([x, h, c]) => { const m = new T.Mesh(new T.CylinderGeometry(1.08, 1.24, h, 8), new T.MeshLambertMaterial({ color: c, flatShading: true })); m.position.set(x, h / 2, 0); m.h = h; m.visible = false; s.add(m); return m; });
    this.p = new Map(); this.time = 0; this.shake = 0; this.zoom = 11; this.look = new T.Vector3(); this.pos = new T.Vector3(0, 30, 24); this.fps = 60; this.slow = 0;
    this.arrow = new T.Mesh(new T.ConeGeometry(.24, .42, 4), new T.MeshBasicMaterial({ color: '#fff' })); this.arrow.rotation.x = Math.PI; s.add(this.arrow);
    // білі смуги, що показують напрям вітру над крижиною
    this.wv = [0, 0]; this.st = Array.from({ length: 24 }, () => ({ x: rnd(-13, 13), z: rnd(-13, 13), y: rnd(.6, 3), l: rnd(.6, 1.4), v: rnd(.8, 1.3) }));
    this.stm = new T.InstancedMesh(new T.BoxGeometry(.06, .03, 2.6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false }), 24); this.stm.frustumCulled = false; s.add(this.stm);
    this.resize(); for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, () => { this.resize(); setTimeout(() => this.resize(), 350); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; onLost?.(true); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.resize(); onLost?.(false); });
  }
  sea() {
    const g = new T.PlaneGeometry(300, 300, 46, 46).rotateX(-Math.PI / 2); this.wave = g.attributes.position; this.base = this.wave.array.slice();
    this.water = new T.Mesh(g, new T.MeshLambertMaterial({ color: '#2292b8', flatShading: true })); this.water.position.y = -1.25; this.s.add(this.water);
    this.bergs = []; const mat = new T.MeshLambertMaterial({ color: '#f0f7ff', flatShading: true });
    const berg = (x, z, r, h) => { const g = new T.ConeGeometry(r, h, 7, 3), p = g.attributes.position; const seen = {}; for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(2) + p.getY(i).toFixed(2) + p.getZ(i).toFixed(2), o = seen[k] ||= [rnd(-.22, .22) * r, rnd(-.1, .1) * h, rnd(-.22, .22) * r]; p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); } const m = new T.Mesh(g, mat); m.position.set(x, h * .3 - 1.4, z); m.b = m.position.y; m.o = rnd(0, 6); this.s.add(m); this.bergs.push(m); };
    for (let i = 0; i < 15; i++) { const a = Math.PI + (i / 14 - .5) * 3.6, d = rnd(48, 85); berg(Math.sin(a) * d, Math.cos(a) * d, rnd(6, 13), rnd(8, 24)); }
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.28 + .2, d = rnd(17, 27); berg(Math.sin(a) * d, Math.cos(a) * d, rnd(.8, 1.9), rnd(1, 2.2)); }
    const n = 220, a = this.flakes = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([rnd(-22, 22), rnd(0, 22), rnd(-20, 24)], i * 3);
    const fg = this.fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(a, 3)); const pts = new T.Points(fg, new T.PointsMaterial({ color: '#fff', size: .17, transparent: true, opacity: .85 })); pts.frustumCulled = false; this.s.add(pts);
  }
  gusts(dt) {
    const [x, z] = this.wv, sp = Math.hypot(x, z); this.stm.visible = sp > .3; if (!this.stm.visible) return;
    this.stm.material.opacity = Math.min(.6, sp * .16); Q.setFromEuler(E.set(0, Math.atan2(x, z), 0));
    this.st.forEach((p, i) => { p.x += x * 3.4 * p.v * dt; p.z += z * 3.4 * p.v * dt; if (Math.hypot(p.x, p.z) > 14) { const s = rnd(-11, 11), a = -Math.sqrt(Math.max(4, 169 - s * s)); p.x = x / sp * a - z / sp * s; p.z = z / sp * a + x / sp * s; } const e = Math.min(1, Math.max(.05, (14 - Math.hypot(p.x, p.z)) / 4)); this.stm.setMatrixAt(i, M4.compose(V.set(p.x, p.y, p.z), Q, V2.set(1, 1, p.l * e))); });
    this.stm.instanceMatrix.needsUpdate = true;
  }
  resize() { const w = Math.max(200, innerWidth || 0), h = Math.max(200, innerHeight || 0); this.sz = innerWidth + 'x' + innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  sync(players) {
    const ids = new Set(players.map(p => p.id));
    for (const [id, p] of this.p) if (!ids.has(id)) { p.dispose(this.s); this.p.delete(id); }
    for (const q of players) { const p = this.p.get(q.id); if (p) p.setColor(q.color); else { const n = new Penguin(this.s, q.color); n.drop = 5; this.p.set(q.id, n); } }
  }
  ring(x, y, z, size, color) { const m = this.rings[this.ri = (this.ri + 1) % 10]; m.position.set(x, y, z); m.l = 1; m.sz = size; m.material.color.set(color); }
  event(e) {
    const p = this.p.get(e.id), at = p?.root.position; this.props.event(e);
    if (e.k === 'hit') { this.p.get(e.a)?.punch(e.pw); this.p.get(e.b)?.punch(e.pw); this.fx.burst(Math.min(16, 4 + e.pw), e.x, e.y + this.props.height(e.x, e.z) + .9, e.z, 2 + e.pw * .5, ['#ffffff', '#ffe16b', '#bfe9ff'], { size: .8, life: .5 }); if (e.pw > 6) { this.shake = Math.min(.5, e.pw * .035); this.ring(e.x, .1, e.z, 2.6, '#fff'); } }
    else if (e.k === 'dash' && at) { this.fx.burst(9, at.x, .15, at.z, 2.4, ['#fff', '#d6f0ff'], { up: 2.4, size: .8, life: .5 }); p.sqv += 4; }
    else if (e.k === 'boing' && at) { p.sqv += 9; this.ice.pads[e.i].k = 1; this.fx.burst(8, at.x, .3, at.z, 3, ['#ff8fb0', '#fff'], { life: .5 }); }
    else if (e.k === 'splash') { const wy = this.water.position.y; this.fx.burst(34, e.x, wy + .25, e.z, 4, ['#ffffff', '#a8e4f7', '#5cc3e4'], { up: 10, size: 1.35, life: 1.1 }); this.ring(e.x, wy + .4, e.z, 4.5, '#e8fbff'); this.ring(e.x, wy + .4, e.z, 2.6, '#fff'); this.shake = Math.max(this.shake, .22); }
    else if (['hop', 'squat', 'back', 'throw'].includes(e.k) && p) p.sqv += e.k === 'squat' ? -5 : 6;
    else if (e.k === 'giant' && at) this.fx.burst(18, at.x, 1, at.z, 5, ['#ffcb1f', '#fff'], { up: 6 });
  }
  confetti() { for (let i = 0; i < 5; i++) this.fx.add(rnd(-6, 6), rnd(6, 9), rnd(-2, 3), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), COLORS[Math.random() * 9 | 0].hex, 2.6, .85, 3); }
  // v: {mode, players, me, ents:Map, t, fast, wind, ranking, hero}
  render(dt, v) {
    if (this.lost) return; if (this.sz !== innerWidth + 'x' + innerHeight) this.resize();
    this.time += dt; const time = this.time, play = v.mode === 'play', pod = v.mode === 'podium';
    const w = this.wave.array, b = this.base; for (let i = 0; i < w.length; i += 3) w[i + 1] = Math.sin(b[i] * .32 + time * 1.1) * .22 + Math.cos(b[i + 2] * .27 + time * .8) * .24; this.wave.needsUpdate = true;
    for (const m of this.bergs) { m.position.y = m.b + (this.seaD || 0) + Math.sin(time * .7 + m.o) * .13; }
    this.wv[0] = damp(this.wv[0], v.wind?.[0] || 0, 3, dt); this.wv[1] = damp(this.wv[1], v.wind?.[1] || 0, 3, dt); this.gusts(dt);
    const f = this.flakes, wx = .8 + this.wv[0] * 1.6, wz = this.wv[1] * 1.6;
    for (let i = 0; i < f.length; i += 3) { f[i] += (wx + Math.sin(time + i) * .4) * dt; f[i + 1] -= (1.5 + (i % 7) * .15) * dt; f[i + 2] += wz * dt; if (f[i + 1] < 0) f[i + 1] += 22; if (f[i] > 22) f[i] -= 44; if (f[i] < -22) f[i] += 44; if (f[i + 2] > 24) f[i + 2] -= 44; if (f[i + 2] < -20) f[i + 2] += 44; } this.fg.attributes.position.needsUpdate = true;
    const A = this.ice.update(play ? v.t : 0, v.fast, dt, time, (x, z) => { this.fx.burst(4, x, -.6, z, 2.5, ['#fff', '#a8e4f7'], { up: 5 }); this.shake = Math.max(this.shake, .16); }, this.props.mode === 'shove');
    if (play) A.R = this.props.update(dt, time, v); else this.props.update(dt, time, v);
    this.water.position.y = this.props.snap && play ? this.props.sea : damp(this.water.position.y, this.props.sea, 4, dt); this.seaD = this.water.position.y + 1.25;
    this.pod.forEach(m => m.visible = pod);
    this.arrow.visible = false;
    const list = v.players;
    list.forEach((q, i) => {
      const p = this.p.get(q.id); if (!p) return;
      let s;
      if (play) {
        const e = v.ents.get(q.id); if (!e || e.dead || e.orca || (this.props.mode === 'hidden' && !e.mark)) { p.show(false); return; }
        const gy = this.props.height(e.x, e.z);
        s = { ...e, y: e.y + gy, ground: gy, nq: e.fall ? null : this.props.slope(e.x, e.z), me: q.id === v.me, mood: (v.winner === q.id || e.fin) && !e.fall ? 'win' : e.pose ? 'pose' : null, dive: this.props.shade, bend: this.props.bend?.get(q.id) };
        p.stepT -= dt; if (!e.fall && e.y < .1 && !s.dive && Math.hypot(e.vx, e.vz) > 4 && p.stepT < 0) { p.stepT = .07; this.fx.add(e.x + rnd(-.3, .3), gy + .08, e.z + rnd(-.3, .3), rnd(-.4, .4), rnd(.5, 1.4), rnd(-.4, .4), '#ffffff', .45, .6, 4); }
        if (s.me && !e.fall && !v.noArrow) { this.arrow.visible = true; this.arrow.position.set(e.x, gy + e.y + (v.holder ? 1 : 0) + 3.15 * p.scale + Math.sin(time * 5) * .12, e.z); this.arrow.material.color.set(HEX[q.color]); this.arrow.rotation.y = time * 2; }
      } else if (pod) {
        const k = v.ranking.indexOf(q.id), top = k < 3, m = this.pod[k]; const x = top ? m.position.x : (k - 4) * 2.6, z = top ? 0 : 2.6;
        s = { x: top ? x : (k === 3 ? -4.9 : k === 4 ? 4.9 : 6.6), y: top ? m.h : 0, z: top ? 0 : (k === 5 ? 2.2 : .6), face: 0, mood: k === 0 ? 'win' : k < 3 ? 'cheer' : 'sad', ground: top ? m.h : 0 };
      } else {
        const n = list.length, sp = v.mode === 'menu' ? 0 : 1.95; p.drop = Math.max(0, p.drop - dt * 12); if (p.drop === 0 && !p.landed) { p.landed = true; p.sqv = -7; this.fx.burst(10, (i - (n - 1) / 2) * sp, .1, 0, 2.4, ['#fff']); }
        s = { x: (i - (n - 1) / 2) * sp, y: p.drop, z: 0, face: v.mode === 'menu' ? Math.sin(time * .6) * .35 : 0, mood: 'idle' };
      }
      p.show(true); p.crown.visible = pod && s.mood === 'win'; p.update(dt, s, time);
    });
    if (pod) this.confetti();
    for (const m of this.rings) if (m.l > 0) { m.l -= dt * 1.7; m.scale.setScalar(Math.max(.01, (1 - Math.max(0, m.l) ** 2) * m.sz)); m.material.opacity = Math.max(0, m.l) * .8; }
    this.fx.update(dt); this.camera(dt, v, A);
    this.r.render(this.s, this.cam); this.adapt(dt);
  }
  camera(dt, v, A) {
    const asp = this.cam.aspect, tan = Math.tan(this.cam.fov * Math.PI / 360), tall = asp < .9; let px, py, pz, lx = 0, ly = 0, lz = 0, k = 3;
    if (v.mode === 'play') {
      const hi = this.props.mode === 'peak' ? 2.6 : this.props.lift * .6; const [ex, ez] = Array.isArray(A.R) ? A.R : [Math.max(A.R, this.ice.R0 * .62), Math.max(A.R, this.ice.R0 * .62)]; this.zoom = damp(this.zoom, ex, v.intro ? 9 : 1.6, dt); this.zz = damp(this.zz ?? ez, ez, v.intro ? 9 : 1.6, dt); const R = this.zoom + 1.2, RZ = this.zz + 1.2;
      const d = Math.max(RZ * .9 / tan, R * 1.04 / (tan * asp)) * (v.intro ? 1 + (1 - Math.min(1, v.intro)) * .5 : 1), el = this.props.el || .98, sw = v.intro ? (1 - Math.min(1, v.intro)) * .9 : 0;
      px = Math.sin(sw) * Math.cos(el) * d; pz = Math.cos(sw) * Math.cos(el) * d; py = Math.sin(el) * d + hi; ly = hi; lz = .5; k = 5;
    } else if (v.mode === 'podium') { const a = Math.sin(this.time * .25) * .3, d = tall ? 23 : 13; px = Math.sin(a) * d; pz = Math.cos(a) * d; py = 3.6; ly = tall ? 1.6 : 1.75; }
    else if (v.mode === 'stats') { const a = this.time * .1; px = Math.sin(a) * 25; pz = Math.cos(a) * 25; py = 12; }
    else if (v.mode === 'lobby') { const d = tall ? 25 : 14.5; px = Math.sin(this.time * .2) * 1.2; pz = d; py = 3.5; ly = tall ? .2 : .55; }
    else { const d = tall ? 9.2 : 6.6; pz = d; py = 2.3; const o = tall ? 0 : -asp * .95; px = o; lx = o; ly = tall ? .1 : 1.12; }
    if (this.last !== v.mode) { this.last = v.mode; if (v.mode !== 'play') { this.pos.set(px, py + 1.5, pz + 3); this.look.set(lx, ly, lz); } else { this.pos.set(px, py, pz); this.look.set(lx, ly, lz); } }
    if (![px, py, pz].every(Number.isFinite)) return; if (![this.pos.x, this.pos.y, this.pos.z, this.zoom].every(Number.isFinite)) { this.pos.set(px, py, pz); this.look.set(lx, ly, lz); this.zoom = 11; this.zz = 11; }
    this.pos.set(damp(this.pos.x, px, k, dt), damp(this.pos.y, py, k, dt), damp(this.pos.z, pz, k, dt)); this.look.set(damp(this.look.x, lx, k, dt), damp(this.look.y, ly, k, dt), damp(this.look.z, lz, k, dt));
    this.shake = Math.max(0, this.shake - dt * 1.3); const q = this.still ? 0 : this.shake;
    this.cam.position.set(this.pos.x + rnd(-q, q), this.pos.y + rnd(-q, q), this.pos.z + rnd(-q, q)); this.cam.lookAt(this.look); const far = v.mode === 'play' ? this.pos.length() : 0; this.s.fog.near = 45 + far; this.s.fog.far = 150 + far;
  }
  // Якщо кадрів менше 30, знижуємо роздільність
  adapt(dt) { if (dt > 0) this.fps = lerp(this.fps, 1 / dt, .04); this.slow = this.fps < 30 ? this.slow + dt : 0; if (this.slow > 2 && this.pr > .75) { this.pr = Math.max(.75, this.pr - .25); this.r.setPixelRatio(this.pr); this.resize(); this.slow = 0; this.fps = 45; } }
  at(x, y, z) { V.set(x, y + this.props.height(x, z), z).project(this.cam); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; }
  project(id, h = 2.75) { const p = this.p.get(id); if (!p || !p.root.visible) return null; V.copy(p.root.position); V.y += h * p.scale; V.project(this.cam); return [(V.x + 1) / 2 * innerWidth, (1 - V.y) / 2 * innerHeight]; }
}
