// Предмети режимів: краб, стіни, риба, морж, кулі, косатка, гора
import * as T from './vendor/three.js';
import { kill, paint, put, ball, canvasTex, HEX, rnd, damp, crownMesh } from './scene.js';
import { setup2, update2, event2, TINT } from './props2.js';
import { setup3, update3, event3, TINT3, RIM3, giftMesh } from './props3.js';
import { shoreAt, hillY, TOP, arenaAt } from '../shared/physics.js';

const skin = new T.MeshLambertMaterial({ vertexColors: true }), flat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
skin.cached = flat.cached = true;
const UP = new T.Vector3(0, 1, 0), N = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), V = new T.Vector3(), W = new T.Vector3(), C = new T.Color();
const geos = {}, geo = (k, f) => { const g = geos[k] ||= f(); g.cached = true; return g; }, merge = a => T.mergeGeometries(a);
const crabGeo = () => geo('crab', () => { const r = '#e8402f', d = '#b52a20', p = [paint(ball(.5, 1.15, .62, .85), r), paint(ball(.4, .9, .3, .75).translate(0, -.14, .1), '#ffb38a')];
  for (const s of [-1, 1]) { p.push(paint(put(ball(.09, 1, 1, 1, 8, 6), s * .2, .47, .28), '#fff'), paint(put(ball(.045, 1, 1, 1, 6, 5), s * .2, .49, .36), '#14182b'), paint(put(new T.CylinderGeometry(.03, .03, .22, 5), s * .2, .34, .27), d), paint(put(new T.CylinderGeometry(.06, .08, .5, 6), s * .66, .1, .2, 0, 0, s * -.9), d), paint(put(ball(.24, .8, .62, 1.15, 8, 6), s * .88, .32, .34), r), paint(put(new T.ConeGeometry(.1, .34, 5), s * .8, .38, .68, 1.5), r), paint(put(new T.ConeGeometry(.08, .3, 5), s * .98, .36, .66, 1.5), d)); for (let i = 0; i < 3; i++) p.push(paint(put(new T.ConeGeometry(.055, .5, 5), s * .62, -.18, -.28 + i * .22, 0, 0, s * 2.3), d)); }
  return merge(p); });
const fishGeo = gold => geo('fish' + gold, () => { const a = gold ? '#ffc52e' : '#ff8757', b = gold ? '#fff0a8' : '#ffd9c2'; return merge([paint(ball(.36, .55, .8, 1.25, 10, 8), a), paint(ball(.3, .5, .55, 1.1, 8, 6).translate(0, -.09, .05), b), paint(put(new T.ConeGeometry(.26, .36, 4).scale(.4, 1, 1), 0, 0, -.56, 1.57), a), paint(put(new T.ConeGeometry(.12, .24, 4).scale(.4, 1, 1), 0, .32, -.02, -.5), a), paint(put(ball(.06, 1, 1, 1, 6, 5), .16, .09, .25), '#14182b'), paint(put(ball(.06, 1, 1, 1, 6, 5), -.16, .09, .25), '#14182b')]); });
const puffGeo = () => geo('puff', () => { const p = [paint(ball(.58, 1, .95, 1, 12, 9), '#8b5cf0'), paint(ball(.5, .95, .8, .95, 10, 8).translate(0, -.14, .06), '#f4e9ff')]; for (let i = 0; i < 22; i++) { const y = 1 - (i + .5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4, d = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), g = new T.ConeGeometry(.08, .32, 4).applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d)).translate(d.x * .66, d.y * .64, d.z * .66); p.push(paint(g, '#ff4d6d')); } for (const s of [-1, 1]) p.push(paint(put(ball(.15, 1, 1, .6, 8, 6), s * .22, .14, .5), '#fff'), paint(put(ball(.07, 1, 1, .6, 6, 5), s * .22, .13, .58), '#14182b')); return merge(p); });
const walrusGeo = () => geo('walrus', () => { const b = '#8a5a44', l = '#b98468', p = [paint(ball(1.15, .95, .78, 1.35, 14, 10).translate(0, .75, -.2), b), paint(ball(.72, 1, .95, .95, 12, 9).translate(0, 1.35, .95), b), paint(put(ball(.3, 1, .8, 1, 10, 8), -.22, 1.14, 1.55), l), paint(put(ball(.3, 1, .8, 1, 10, 8), .22, 1.14, 1.55), l), paint(put(ball(.12, 1.2, .8, .8, 8, 6), 0, 1.36, 1.72), '#2a1c1c'), paint(put(ball(.7, .8, .28, .9, 10, 6), 0, .3, -1.75), b)];
  for (const s of [-1, 1]) p.push(paint(put(new T.ConeGeometry(.09, .75, 6), s * .2, .68, 1.66, Math.PI), '#fffbe8'), paint(put(ball(.09, 1, 1, 1, 8, 6), s * .3, 1.62, 1.5), '#10141f'), paint(put(ball(.5, .9, .2, .55, 8, 6), s * 1.15, .18, .5, 0, s * .5), b)); return merge(p); });
const orcaGeo = () => geo('orca', () => { const k = '#141a2b', w = '#fff', p = [paint(ball(1.1, .85, .85, 2.3, 18, 12), k), paint(ball(.95, .78, .7, 2.05, 14, 10).translate(0, -.26, .25), w), paint(put(new T.ConeGeometry(.42, 1.25, 5).scale(.35, 1, 1), 0, 1.25, -.2, -.35), k), paint(put(ball(.75, 1.6, .18, .6, 10, 6), 0, 0, -2.6), k)]; for (const s of [-1, 1]) p.push(paint(put(ball(.26, .4, .55, 1.25, 8, 6), s * .72, .28, 1.35, 0, s * -.2), w), paint(put(ball(.55, 1, .16, .6, 8, 6), s * 1, -.45, .7, 0, s * .6, s * -.4), k)); return merge(p); });
const snowGeo = () => geo('snow', () => { const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(), s = m[k] ||= rnd(.93, 1.05); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.deleteAttribute('uv'); g.computeVertexNormals(); const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const s = rnd(.86, 1); for (let j = 0; j < 9; j += 3) c.set([s * .95, s * .98, 1], i * 3 + j); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; });
let orcaTex; const cacheTex = (n, f) => { const t = canvasTex(n, f); t.cached = true; return t; };
const orcaShadow = () => orcaTex ||= cacheTex(256, g => { g.translate(128, 128); g.fillStyle = 'rgba(10,30,66,.95)'; g.shadowColor = 'rgba(10,30,66,.9)'; g.shadowBlur = 14; const e = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }; e(0, 14, 34, 78); e(-46, 36, 32, 12, .6); e(46, 36, 32, 12, -.6); e(-22, -80, 26, 11, .45); e(22, -80, 26, 11, -.45); g.fillRect(-9, -84, 18, 40); });
const disc = (r, color, op, inner = 0) => { const m = new T.Mesh(inner ? new T.RingGeometry(inner, r, 44) : new T.CircleGeometry(r, 40), new T.MeshBasicMaterial({ color, transparent: op < 1, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
const CAP = 2600;

export class Props {
  constructor(sc) { this.sc = sc; this.g = new T.Group(); sc.s.add(this.g); this.pools = {}; this.mode = ''; this.nq = new T.Quaternion(); this.tilt = [0, 0]; this.lift = 0; this.sea = -1.25; }
  setup(S) {
    for (const o of [...this.g.children]) kill(o);
    this.pools = {}; this.S = S; this.mode = S.mode; this.mut = S.mut; this.R0 = S.R0; this.tilt = [0, 0]; this.lift = 0; this.sea = -1.25; this.o = {}; this.g.rotation.set(0, 0, 0); this.g.position.y = 0; this.bend = null; this.shade = false;
    const ice = this.sc.ice; ice.g.rotation.set(0, 0, 0); ice.g.position.y = 0; ice.g.visible = S.mode !== 'peak';
    ice.mat.color.set({ trail: '#6d86d8', orca: '#b5ecf5', crab: '#fff3dc', plate: '#ffffff', snowball: '#ffffff', ...TINT, ...TINT3 }[S.mode] || '#ffffff');
    const add = o => (this.g.add(o), o), rim = { crab: ['#ff6a4d', '#ffffff'], snowball: ['#ffffff', '#dcecf8'], orca: ['#1f4f8f', '#ffffff'], siege: ['#ffffff', '#c9dcf0'], chef: ['#ff8a3d', '#ffffff'], hidden: ['#dcecf8', '#ffffff'], photo: ['#ff3f7f', '#ffffff'], dig: ['#ffcb1f', '#ffffff'], octopus: ['#8d3fc4', '#ffffff'], ...RIM3, ...(S.mut === 'walls' && { curling: ['#e5343d', '#ffffff'] }) }[S.mode];
    this.giftMesh = giftMesh; this.noIce = false; setup2(this, S); setup3(this, S);
    if (rim) { const n = 44, m = add(new T.InstancedMesh(new T.BoxGeometry(1, .8, .55), new T.MeshLambertMaterial(), n)); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, r = this.R0 + .32; m.setMatrixAt(i, M.compose(V.set(Math.sin(a) * r, .22, Math.cos(a) * r), Q.setFromAxisAngle(UP, a), W.set(r * 6.2832 / n * .96, rnd(.8, 1.15), 1))); m.setColorAt(i, C.set(rim[i >> 1 & 1])); } }
    if (S.mode === 'trail') {
      const m = this.o.tr = add(new T.InstancedMesh(new T.BoxGeometry(.3, .8, .56).translate(0, .4, 0), new T.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: .12 }), CAP)); m.frustumCulled = false; M.makeScale(0, 0, 0); for (let i = 0; i < CAP; i++) { m.setMatrixAt(i, M); m.setColorAt(i, C.set('#fff')); }
      for (const [n, id, x, z, a] of S.gs.trail || []) this.wall(n, id, x, z, a);
      if (S.mut === 'portal') { this.o.portal = add(disc(this.R0, '#b46bff', .9, this.R0 - .35)); this.o.portal.position.y = .04; }
    }
    if (S.mode === 'plate') { this.lift = 2.2; const c = this.o.pivot = new T.Mesh(new T.ConeGeometry(3.4, 4.4, 9), new T.MeshLambertMaterial({ color: '#4aa9d3', flatShading: true })); c.position.y = -2.4; add(c); const r = add(disc(this.R0 - .15, '#ff6f91', .85, this.R0 - .7)); r.position.y = .03; if (S.mut === 'walrus') this.o.walrus = add(new T.Mesh(walrusGeo(), skin)); }
    if (S.mode === 'snowball') {
      for (const [id, [x, z]] of Object.entries(S.gs.nest || {})) { const c = HEX[S.players.find(p => p.id === +id)?.color] || '#fff', d = add(disc(1.35, c, .6)), t = add(new T.Mesh(new T.TorusGeometry(1.4, .2, 6, 18), new T.MeshLambertMaterial({ color: c, flatShading: true }))); d.position.set(x, .03, z); t.rotation.x = Math.PI / 2; t.position.set(x, .08, z); }
      for (const [x, z, r] of S.gs.sun || []) { const d = add(disc(r, '#ffd23e', .55)), h = add(disc(r + .3, '#ffb52e', .5, r)); d.position.set(x, .025, z); h.position.set(x, .025, z); }
    }
    if (S.mode === 'orca') {
      const s = this.o.shadow = add(new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({ map: orcaShadow(), transparent: true, depthWrite: false }))); s.rotation.order = 'YXZ'; s.rotation.x = -Math.PI / 2; s.visible = false;
      this.o.warn = add(disc(2.35, '#ff3b4e', .4)); this.o.warnR = add(disc(2.35, '#ff3b4e', .95, 2.1)); this.o.orca = add(new T.Mesh(orcaGeo(), skin)); this.o.orca.visible = this.o.warn.visible = this.o.warnR.visible = false; this.jump = 0;
    }
    if (S.mode === 'peak') {
      const m = geo('hill' + this.R0, () => { const P = [], K = [], n = 40, k = 20, top = this.R0 * 1.15, pt = (i, j) => { const r = top * i / k, a = j / n * 6.2832 + (i % 2) * .08; return [Math.sin(a) * r, hillY(r, this.R0), Math.cos(a) * r]; };
        for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1), h = i / k; for (const t of [[a, b, c], [a, c, d]]) { C.set(h < .32 ? '#ffffff' : i % 4 === 0 ? '#a9d4ec' : h < .7 ? '#dff0fb' : '#c3e2f3').multiplyScalar(rnd(.94, 1)); for (const v of t) { P.push(...v); K.push(C.r, C.g, C.b); } } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return g; });
      add(new T.Mesh(m, flat)); const y = hillY(TOP, this.R0); this.o.king = add(disc(TOP - .1, '#ffcb1f', .45)); this.o.king.position.y = hillY(1.8, this.R0) + .04; const r = add(new T.Mesh(new T.TorusGeometry(TOP, .09, 6, 40), new T.MeshLambertMaterial({ color: '#ffb400' }))); r.rotation.x = Math.PI / 2; r.position.y = y + .05;
      this.o.crown = add(crownMesh()); this.o.crown.scale.setScalar(2.1);
    }
  }
  crabGeo() { return crabGeo(); } walrusGeo() { return walrusGeo(); } orcaShadow() { return orcaShadow(); }
  wall(n, id, x, z, a) { const m = this.o.tr, i = n % CAP; if (!m) return; m.setMatrixAt(i, M.compose(V.set(x, 0, z), Q.setFromAxisAngle(UP, a), W.set(1, 1, 1))); m.setColorAt(i, C.set(HEX[this.S.players.find(p => p.id === id)?.color] || '#fff')); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  height(x, z) { return this.mode === 'plate' ? this.lift - this.tilt[0] * x - this.tilt[1] * z : this.mode === 'peak' ? hillY(Math.hypot(x, z), this.R0) : this.mode === 'dig' ? .15 : this.mode === 'derby' ? .72 : 0; }
  // Нахил поверхні під пінгвіном
  slope(x, z) {
    if (this.mode === 'plate') N.set(this.tilt[0], 1, this.tilt[1]);
    else if (this.mode === 'peak') { const r = Math.hypot(x, z) || 1, d = (hillY(r - .3, this.R0) - hillY(r + .3, this.R0)) / .6; N.set(x / r * d, 1, z / r * d); } else return null;
    return this.nq.setFromUnitVectors(UP, N.normalize());
  }
  pool(k, list, make, upd) {
    const p = this.pools[k] ||= new Map(), ids = new Set(list.map(a => a[0]));
    for (const [id, m] of p) if (!ids.has(id)) { kill(m); p.delete(id); }
    for (const a of list) { let m = p.get(a[0]); if (!m) { m = make(a); m.age = 0; p.set(a[0], m); this.g.add(m); } upd(m, a); }
  }
  // Повертає радіус, який має бути видно в камері
  update(dt, time, v) {
    const g = v.g || {}, o = this.o, on = v.mode === 'play'; this.g.visible = on; this.sc.ice.g.visible = !on || (this.mode !== 'peak' && !this.noIce); this.last = v.ents;
    if (!on) { this.dark = null; this.sea = damp(this.sea, -1.25, 3, dt); this.tilt = [0, 0]; this.sc.ice.g.rotation.set(0, 0, 0); this.sc.ice.g.position.y = 0; return 11; }
    if (this.S && !['shove', 'crab', 'trail', 'plate', 'snowball', 'orca', 'peak'].includes(this.mode)) { const a = update2(this, dt, time, v, g); return ['chairs', 'rain', 'gifts', 'bowling', 'derby', 'clock', 'memory', 'odd', 'cups', 'quiz', 'draw'].includes(this.mode) ? update3(this, dt, time, v, g) : a; }
    let R = this.mode === 'shove' ? arenaAt(v.t, this.R0, v.fast).R : this.R0; const name = id => HEX[v.players.find(p => p.id === id)?.color] || '#fff';
    if (this.mode === 'crab') this.pool('crab', g.c || [], () => new T.Mesh(crabGeo(), new T.MeshLambertMaterial({ vertexColors: true })), (m, [, h, x, z, y, f]) => {
      const e = h && v.ents.get(h); m.ph = (m.ph || 0) + dt * (4 + 26 / Math.max(.5, f)); const k = .5 + .5 * Math.sin(m.ph); if (e) { m.position.set(e.x, e.y + 2.45 + Math.abs(Math.sin(m.ph)) * .1, e.z); m.rotation.y = e.face; } else { m.position.set(x, Math.max(.35, y), z); m.rotation.y += dt * 12; }
      m.scale.setScalar(1.15 + k * (f < 3 ? .3 : .08)); m.material.emissive.set('#ff3020').multiplyScalar(k * Math.max(0, 1 - f / 5)); m.visible = this.mut !== 'unseen' || h === v.me;
    });
    if (this.mode === 'plate') {
      this.tilt = g.t || [0, 0]; for (const q of [this.g, this.sc.ice.g]) { q.rotation.set(this.tilt[1], 0, -this.tilt[0]); q.position.y = this.lift; } if (o.pivot) o.pivot.rotation.set(-this.tilt[1], 0, this.tilt[0]);
      this.fish(g.f || [], dt, time, true); const w = g.w?.[0]; if (o.walrus && w) { o.walrus.position.set(w[2], Math.abs(Math.sin(time * 5)) * .1, w[3]); o.walrus.rotation.set(0, w[4], Math.sin(time * 5) * .06); }
    }
    if (this.mode === 'snowball') this.pool('ball', g.b || [], () => new T.Mesh(snowGeo(), flat), (m, [, , x, z, r]) => {
      m.age += dt; const dx = x - m.position.x, dz = z - m.position.z, d = Math.hypot(dx, dz); if (m.age > dt * 1.5 && d > 1e-4 && d < 3) m.quaternion.premultiply(Q.setFromAxisAngle(V.set(dz / d, 0, -dx / d), d / r)); m.position.set(x, r * .93, z); m.scale.setScalar(r * Math.min(1, m.age * 4));
    });
    if (this.mode === 'orca') {
      const e = v.ents.get(g.o), s = o.shadow, mine = g.o === v.me; s.visible = !!e; if (e) { s.position.set(e.x, .035, e.z); s.rotation.y = e.face + Math.PI; const vis = this.mut === 'ghost' && !mine ? Math.max(0, Math.min(1, Math.sin(v.t * 2.6) * 3 + .4)) : 1; s.material.opacity = damp(s.material.opacity, (mine ? .95 : .8) * vis, 9, dt); s.material.color.set('#fff'); s.scale.set(1 + Math.sin(time * 5) * .04, 1, 1); }
      const w = g.s; o.warn.visible = o.warnR.visible = !!w; if (w) { o.warn.position.set(w[0], .05, w[1]); o.warnR.position.set(w[0], .055, w[1]); o.warn.scale.setScalar(Math.max(.05, 1 - w[2] / .45)); if (Math.random() < dt * 40) this.sc.fx.burst(1, w[0] + rnd(-1.8, 1.8), .1, w[1] + rnd(-1.8, 1.8), 1.4, ['#fff', '#8fe0f5'], { up: 5, life: .5 }); }
      this.pool('hole', g.h || [], ([, , , , r]) => { const h = new T.Group(), a = disc(r, '#0e5f8c', 1), b = disc(r + .28, '#ffffff', 1, r - .04); a.position.y = .03; b.position.y = .04; h.add(a, b); for (let i = 0; i < 7; i++) { const c = new T.Mesh(new T.TetrahedronGeometry(rnd(.18, .34)), new T.MeshLambertMaterial({ color: '#e7f7ff', flatShading: true })), q = i / 7 * 6.28; c.position.set(Math.sin(q) * (r + .25), .12, Math.cos(q) * (r + .25)); c.rotation.set(rnd(0, 3), rnd(0, 3), 0); h.add(c); } return h; }, (m, [, , x, z]) => { m.age += dt; m.position.set(x, 0, z); m.scale.setScalar(Math.min(1, m.age * 6)); });
      this.fish(g.f || [], dt, time);
      if (this.jump > 0) { this.jump = Math.max(0, this.jump - dt * 1.15); const k = 1 - this.jump; o.orca.visible = this.jump > 0; o.orca.position.y = -3.4 + Math.sin(k * Math.PI) * 6; o.orca.rotation.set(-1.45 + k * 2.6, this.ja, 0, 'YXZ'); }
    }
    if (this.mode === 'peak') { const r = shoreAt(v.t, this.R0); R = Math.max(r, 7.4); this.sea = hillY(r, this.R0) - .3; o.crown.position.y = 11.2 + Math.sin(time * 2) * .2; o.crown.rotation.y = time; o.king.material.color.set(g.k ? name(g.k) : '#ffcb1f'); o.king.material.opacity = g.k ? .6 + Math.sin(time * 6) * .12 : .35; }
    if (o.portal) o.portal.material.opacity = .65 + Math.sin(time * 5) * .25;
    return R;
  }
  fish(list, dt, time, drop) { this.pool('fish', list, a => new T.Mesh(a[1] === 2 ? puffGeo() : fishGeo(a[1]), skin), (m, [id, k, x, z]) => { m.age += dt; if (k === 2) { m.position.set(x, .75 + (drop ? Math.max(0, 1 - m.age / .45) * 6 : 0), z); m.rotation.y = time * 1.5; m.scale.setScalar(1 + Math.sin(time * 6 + id) * .1); return; } const dx = x - m.position.x, dz = z - m.position.z; if (Math.hypot(dx, dz) > .01) m.rotation.y = Math.atan2(dx, dz); const y = drop ? Math.max(0, 1 - m.age / .45) * 6 : 0; m.position.set(x, y + .38 + Math.abs(Math.sin(time * 7 + id)) * .22, z); m.rotation.z = Math.sin(time * 13 + id) * .45; m.scale.setScalar(k ? 1.6 : 1.1); }); }
  event(e, at) {
    const fx = this.sc.fx, sc = this.sc; event2(this, e); event3(this, e);
    if (e.k === 'tr') this.wall(e.n, e.id, e.x, e.z, e.a);
    else if (e.k === 'trx' && this.o.tr) { M.makeScale(0, 0, 0); for (const n of e.n) this.o.tr.setMatrixAt(n % CAP, M); this.o.tr.instanceMatrix.needsUpdate = true; }
    else if (e.k === 'breach') { this.jump = 1; this.ja = rnd(0, 6); this.o.orca.position.set(e.x, -3, e.z); fx.burst(40, e.x, .2, e.z, 6, ['#fff', '#a8e4f7', '#5cc3e4'], { up: 12, size: 1.5, life: 1.2 }); sc.ring(e.x, .1, e.z, 5, '#fff'); sc.shake = .5; }
    else if (e.k === 'pinch') { if (e.s) return void fx.burst(16, e.x, 1.4, e.z, 4, ['#ff5a45', '#fff']); fx.burst(26, e.x, 2.2, e.z, 6, ['#ff5a45', '#ffcb1f', '#fff'], { up: 8, size: 1.2 }); sc.ring(e.x, .1, e.z, 4, '#ff6a4d'); sc.shake = .4; }
    else if (e.k === 'crash') { fx.burst(18, e.x, .6, e.z, 5, ['#fff', '#9fb6ff'], { up: 6, size: 1.1 }); sc.shake = Math.max(sc.shake, .25); }
    else if (e.k === 'goal') { fx.burst(24, e.x, .8, e.z, 4, ['#fff', HEX[this.S.players.find(p => p.id === e.id)?.color] || '#fff'], { up: 8, size: 1.2 }); sc.ring(e.x, .1, e.z, 3.2, '#fff'); }
    else if (e.k === 'eat') { fx.burst(7, e.x, this.height(e.x, e.z) + 1, e.z, 2, e.n > 1 ? ['#ffcb1f'] : ['#ffb08a', '#fff'], { up: 4, life: .5, size: .8 }); }
    else if (e.k === 'swap') { for (const p of [e]) sc.ring(p.x, .1, p.z, 3, '#b46bff'); }
    else if (e.k === 'puffer') { fx.burst(34, e.x, this.height(e.x, e.z) + .8, e.z, 8, ['#ff4d6d', '#8b5cf0', '#fff'], { up: 7, size: 1.3 }); sc.ring(e.x, this.height(e.x, e.z) + .15, e.z, 3.6, '#ff4d6d'); sc.shake = .45; }
    else if (e.k === 'thump') fx.burst(8, e.x, .5, e.z, 3, ['#fff'], { up: 4, life: .5 });
    else if (e.k === 'plop') { fx.burst(8, e.x, -.8, e.z, 2, ['#fff', '#a8e4f7'], { up: 6 }); sc.ring(e.x, sc.water.position.y + .4, e.z, 1.6, '#fff'); } void at;
  }
}
