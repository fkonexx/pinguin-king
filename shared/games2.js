// Режими другої–п'ятої частин
import { DT, PR, hyp, clamp, move, LX, LZ, BANK, floes, floeAt, powerAt, digCells, SLIDE } from './physics.js';
import { alive, dist, pickOne, nearest, spot, to, best, wallCost, add, r2 } from './games.js';

const row = (m, act, x) => act.forEach((p, i) => Object.assign(p.ent, { x, z: (i - (act.length - 1) / 2) * Math.min(2.2, 12 / act.length), face: Math.PI / 2 }));
const ring = (m, act, r) => act.forEach((p, i) => { const a = i / act.length * 6.283; Object.assign(p.ent, { x: Math.sin(a) * r, z: Math.cos(a) * r, face: a + Math.PI }); });
const done = (m, p) => { const e = p.ent; if (e.fin) return; e.fin = true; e.sc = 100; e.scT = m.t; e.outT = m.t; m.emit('fin', { id: p.id, x: e.x, z: e.z }); };
const raceOver = (m, act) => { const n = act.filter(p => p.ent.fin).length; if (n >= act.length - 1 && n) { m.g.stop ??= m.t + 2.5; if (m.t > m.g.stop || n === act.length) m.over = true; } };
const path = (m, p) => { const e = p.ent; if (!e.fin && alive(p)) e.sc = Math.max(e.sc, clamp(Math.floor((e.x + BANK) / (2 * BANK) * 100), 0, 99)); };
const stun = (m, p, s) => { p.ent.stun = Math.max(p.ent.stun, s); };
const shove = (p, x, z, k) => { p.ent.vx += x * k; p.ent.vz += z * k; };
const shuffle = (m, a) => a.map(v => [m.rng(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const chance = (m, p, a, b) => m.rng() < a + p.ai.skill * b;

/* ЧАСТИНА 2 */
const ferry = {
  time: 60, respawn: 1.1,
  setup(m, act) { m.g = { sink: {} }; row(m, act, -12); },
  at: (m) => ({ x: -12, z: (m.rng() - 0.5) * 8, face: Math.PI / 2 }),
  ground(m, p) { const e = p.ent; if (Math.abs(e.x) >= BANK) return true; const f = floeAt(e, m.t, m.mutator); return !!f && Math.abs(f.z) < 9.2 && !(m.g.sink[f.i] > 1.5); },
  step(m, act) {
    const g = m.g;
    if (m.mutator === 'sink') { const on = new Set(); for (const p of act) if (alive(p) && p.ent.y <= 0 && Math.abs(p.ent.x) < BANK) { const f = floeAt(p.ent, m.t, m.mutator); if (f) on.add(f.i); } for (let i = 0; i < 20; i++) g.sink[i] = clamp((g.sink[i] || 0) + (on.has(i) ? DT : -DT * 0.6), 0, 2); }
    for (const p of act) {
      const e = p.ent; if (!alive(p) || e.y > 0.2) continue;
      if (m.tri) { path(m, p); if (e.x > BANK + 0.8) done(m, p); continue; }
      if (!e.has && e.x > BANK + 0.6) { e.has = 1; m.emit('grabf', { id: p.id, x: e.x, z: e.z }); }
      if (e.has && e.x < -BANK - 0.4) { e.has = 0; add(m, p, 1); e.st.fish++; m.emit('eat', { id: p.id, x: e.x, z: e.z, n: 1 }); }
    }
    if (m.tri) raceOver(m, act);
  },
  onDrop(m, p) { p.ent.has = 0; p.ent.st.falls++; },
  onHit(m, a, b, pw) { if (m.mutator === 'rob' && pw > 2 && b.ent.has && !a.ent.has) { b.ent.has = 0; a.ent.has = 1; m.emit('grabf', { id: a.id, x: a.ent.x, z: a.ent.z }); } },
  bot(m, p) {
    const e = p.ent, s = m.tri || !e.has ? 1 : -1, F = floes(m.t, m.mutator), cur = Math.abs(e.x) >= BANK ? null : F.find(f => hyp(f.x - e.x, f.z - e.z) < 2.2), c = cur ? cur.c : e.x < 0 ? -1 : 5, n = c + s;
    if (e.y > 0) { const t = p.ai.aim; if (!t) return [s, 0]; const f = F.find(f => f.i === t - 1); return f ? to(e, f.x, f.z + f.v * 0.15) : [s, 0]; }
    if (n < 0 || n > 4) { if (!cur) return [s, 0]; if (e.cd > 0) return to(e, cur.x, cur.z + cur.v * 0.2); p.ai.aim = 0; return [s, 0, Math.abs(e.x - cur.x) < 1.3]; }
    const L = 0.42, own = cur ? cur.v * 0 : 0, k = nearest(F.filter(f => f.c === n && Math.abs(f.z + f.v * L) < 7), e, f => Math.abs(f.z + f.v * L - e.z - own));
    const near = cur ? 1.2 : 1.5, dz = k ? k.z + k.v * L - e.z : 99, bx = n * 4 - 8 - s * 3.6;
    if (k && Math.abs(dz) < near + p.ai.skill * 0.5 && !(m.g.sink[k.i] > 0.9)) { const ready = e.cd <= 0 && (cur ? Math.abs(e.x - cur.x) < 1.1 : Math.abs(e.x - bx) < 0.7); if (ready) { p.ai.aim = k.i + 1; const l = hyp(n * 4 - 8 - e.x, dz) || 1; return [(n * 4 - 8 - e.x) / l, dz / l, true]; } }
    return cur ? to(e, cur.x, cur.z + cur.v * 0.2) : to(e, bx, clamp(e.z, -5, 5));
  },
  view: m => ({ _c: m.act().filter(p => p.ent.has).map(p => [p.id, 'fish', 0]), _s: m.mutator === 'sink' ? Object.entries(m.g.sink).filter(a => a[1] > 0.3).map(a => [+a[0], r2(a[1])]) : 0 }),
};

const cellOf = (x, z) => [Math.round((x + 9) / 2), Math.round((z + 6) / 2)], cellAt = (i, j) => [i * 2 - 9, j * 2 - 6], cid = (i, j) => i * 10 + j;
const bridge = {
  time: 60, respawn: 1.4,
  setup(m, act) { m.g = { t: new Map(), n: 0 }; act.forEach((p, i) => { p.ent.x = -12; p.ent.z = (i - (act.length - 1) / 2) * 2; p.ent.face = Math.PI / 2; p.ent.stock = 3; p.ent.grow = 0; p.ent.lane = clamp(Math.round((p.ent.z + 6) / 2), 0, 6); }); },
  at: (m, p) => ({ x: -12, z: p.ent.lane * 2 - 6, face: Math.PI / 2 }),
  tile(m, e) { const [i, j] = cellOf(e.x, e.z); return i < 0 || i > 9 ? null : m.g.t.get(cid(i, j)); },
  ground(m, p) { return Math.abs(p.ent.x) >= BANK || !!bridge.tile(m, p.ent); },
  del(m, q) { m.g.t.delete(q.c); m.emit('tilex', { c: q.c }); },
  step(m, act) {
    for (const p of act) {
      const e = p.ent; if ((e.grow += DT) > 1.35) { e.grow = 0; e.stock = Math.min(4, e.stock + 1); } if (!alive(p)) { e.on = null; continue; }
      path(m, p); if (e.x > BANK + 0.5 && e.y <= 0) done(m, p);
      const q = e.y <= 0 ? bridge.tile(m, e) : e.on; e.slip = m.mutator === 'tax' && !!q && q.id !== p.id; if (e.on && q !== e.on && m.mutator === 'crack' && m.g.t.get(e.on.c) === e.on) bridge.del(m, e.on); e.on = q;
    }
    if (m.mutator === 'stream') for (const q of m.g.t.values()) if (m.t - q.t > 7) bridge.del(m, q);
    raceOver(m, act);
  },
  onDrop(m, p) { p.ent.st.falls++; },
  press(m, p, k) {
    const e = p.ent; if (k !== 'place' || e.stock < 1 || Math.abs(e.x) > 12.5) return;
    const a = e.face, sx = Math.sin(a), sz = Math.cos(a), ax = Math.abs(sx) > Math.abs(sz) ? Math.sign(sx) : 0, az = ax ? 0 : Math.sign(sz); let [i, j] = cellOf(e.x, e.z);
    if (e.x <= -BANK) { if (ax < 1) return; i = 0; } else { i += ax; j += az; } if (i < 0 || i > 9 || j < 0 || j > 6) return;
    if (m.g.t.has(cid(i, j))) { i += ax; j += az; if (i < 0 || i > 9 || j < 0 || j > 6 || m.g.t.has(cid(i, j))) return; }
    e.stock--; e.st.shots++; const [x, z] = cellAt(i, j); m.g.t.set(cid(i, j), { c: cid(i, j), id: p.id, x, z, t: m.t }); m.emit('tile', { c: cid(i, j), id: p.id, x, z });
  },
  bot(m, p) {
    const e = p.ent; if (e.fin) return [0, 0]; if (e.x <= -BANK) { const [, j] = cellOf(0, e.z), z = e.lane * 2 - 6; if (Math.abs(e.z - z) > 0.4) return to(e, -11.5, z); if (!m.g.t.has(cid(0, e.lane))) return e.x > -10.9 ? [-0.3, 0] : [0.35, 0, e.x > -11.6 && e.stock > 0 && Math.sin(e.face) > 0.8 && chance(m, p, 0.1, 0.5)]; void j; return [1, clamp(z - e.z, -1, 1)]; }
    if (e.x >= BANK) return [1, 0]; const [i, j] = cellOf(e.x, e.z), [cx, cz] = cellAt(i, j), has = (a, b) => a > 9 || m.g.t.has(cid(a, b));
    if (has(i + 1, j)) return [1, clamp((cz - e.z) * 1.5, -1, 1)];
    for (const d of [1, -1]) if (j + d >= 0 && j + d < 7 && has(i, j + d) && has(i + 1, j + d)) return Math.abs(e.x - cx) > 0.5 ? to(e, cx, e.z) : [0, d];
    if (e.x > cx + 0.6) return [-0.3, 0]; if (e.x > cx + 0.1) return [Math.sin(e.face) > 0.75 ? 0 : 0.17, 0, e.stock > 0 && Math.sin(e.face) > 0.75 && chance(m, p, 0.15, 0.45)]; return [0.22, clamp(cz - e.z, -0.3, 0.3), e.stock > 0 && Math.sin(e.face) > 0.75 && chance(m, p, 0.15, 0.45)];
  },
  view: m => ({ _k: m.act().map(p => [p.id, p.ent.stock]) }), full: m => ({ tiles: [...m.g.t.values()].map(q => [q.c, q.id, q.x, q.z]) }),
};

const siege = {
  time: 50,
  setup(m, act) {
    ring(m, act, m.R0 * 0.78); m.g = { b: [], s: [], n: 0, slot: [] };
    for (const p of act) { const a = Math.atan2(p.ent.x, p.ent.z), hx = Math.sin(a) * m.R0 * 0.8, hz = Math.cos(a) * m.R0 * 0.8; p.ent.home = [hx, hz]; for (let i = 0; i < 5; i++) { const b = a + Math.PI + (i - 2) * 0.62; m.g.slot.push({ o: p.id, x: r2(hx + Math.sin(b) * 2.3), z: r2(hz + Math.cos(b) * 2.3), id: 0 }); } }
    for (const s of m.g.slot) siege.put(m, s);
  },
  put(m, s) { s.id = ++m.g.n; const b = { id: s.id, o: s.o, x: s.x, z: s.z, s }; m.g.b.push(b); m.emit('blk', { n: b.id, id: b.o, x: b.x, z: b.z }); },
  cut(m, b) { b.s.id = 0; m.g.b = m.g.b.filter(q => q !== b); m.emit('blkx', { n: b.id, x: b.x, z: b.z }); },
  step(m, act) {
    const g = m.g, big = m.mutator === 'big';
    for (const p of act) {
      const e = p.ent; for (const b of g.b) { if (b.o === p.id) continue; const d = dist(e, b), q = PR + 0.62 - d; if (q > 0 && d > 0) { e.x += (e.x - b.x) / d * q; e.z += (e.z - b.z) / d * q; if (m.mutator === 'steal') { b.rub = (b.rub || 0) + DT; const s = g.slot.find(s => s.o === p.id && !s.id); if (b.rub > 0.7 && s) { siege.cut(m, b); siege.put(m, s); add(m, p, 1); e.st.good++; } } } }
      if (hyp(e.x - e.home[0], e.z - e.home[1]) < 2) { const s = g.slot.find(s => s.o === p.id && !s.id); if (s && (e.fix = (e.fix || 0) + DT) > 1.3) { e.fix = 0; siege.put(m, s); } } else e.fix = 0;
    }
    for (const s of g.s) {
      s.vy -= 9 * DT; s.y += s.vy * DT; s.x += s.vx * DT; s.z += s.vz * DT; const R = big ? 1 : 0.45, P = m.get(s.o);
      if (s.y < 0.1 || hyp(s.x, s.z) > m.R0 + 2) { s.dead = 1; m.emit('puff', { x: s.x, z: s.z }); continue; }
      const b = g.b.find(b => b.o !== s.o && dist(b, s) < 0.65 + R && s.y < 1.7); if (b) { siege.cut(m, b); add(m, P, 1); P.ent.st.good++; if (!big || s.hit) s.dead = 1; s.hit = 1; continue; }
      const q = act.find(q => q.id !== s.o && dist(q.ent, s) < PR + R && s.y < 2); if (q) { s.dead = 1; const l = hyp(s.vx, s.vz); shove(q, s.vx / l, s.vz / l, big ? 11 : 6); stun(m, q, 0.6); q.ent.st.taken++; add(m, P, 2); P.ent.st.best++; m.emit('puff', { x: s.x, z: s.z, id: q.id, h: 1 }); }
    }
    g.s = g.s.filter(s => !s.dead);
  },
  press(m, p, k) { if (k !== 'snow') return; const e = p.ent, v = m.mutator === 'big' ? 9 : 13; m.g.s.push({ id: ++m.g.n, o: p.id, x: e.x + Math.sin(e.face), z: e.z + Math.cos(e.face), y: 1.4, vx: Math.sin(e.face) * v, vz: Math.cos(e.face) * v, vy: 2.7 }); e.st.shots++; m.emit('toss', { id: p.id }); },
  bot(m, p, act) {
    const e = p.ent, g = m.g, miss = g.slot.filter(s => s.o === p.id && !s.id).length; if (miss > 2 || (p.ai.fix && miss)) { p.ai.fix = 1; return to(e, ...e.home); } p.ai.fix = 0;
    const b = nearest(g.b.filter(b => b.o !== p.id), e, b => dist(b, e) + (b.o * 7 + p.id * 3) % 5 * 0.7), foe = nearest(act.filter(q => q !== p), e), T = foe && dist(foe.ent, e) < 4 ? foe.ent : b; if (!T) return [0, 0];
    const d = dist(T, e), c = (Math.sin(e.face) * (T.x - e.x) + Math.cos(e.face) * (T.z - e.z)) / d, [x, z] = to(e, T.x, T.z), k = d > 5.5 ? 1 : d < 3 ? -0.5 : 0.2; return [x * Math.abs(k) * Math.sign(k) || 0.01 * x, z * k, d < 10 && c > 0.965 && k > 0 && chance(m, p, 0.1, 0.4)];
  },
  view: m => ({ s: m.g.s.map(s => [s.id, 0, r2(s.x), r2(s.z), r2(s.y)]) }), full: m => ({ blk: m.g.b.map(b => [b.id, b.o, b.x, b.z]), home: m.act().map(p => [p.id, ...p.ent.home.map(r2)]) }),
};

const AIM = 5, SLID = 4.2, ENDS = 5;
const curling = {
  time: 99, edge: m => m.mutator === 'walls' ? Infinity : m.R0,
  setup(m, act) { m.g = { i: -1 }; curling.next(m, act); },
  next(m, act) { const g = m.g; if (++g.i >= ENDS) { m.over = true; g.i--; return; } g.t0 = m.t; g.sc = false; const off = g.i * 0.7; act.forEach((p, i) => { const a = off + i / act.length * 6.283; Object.assign(p.ent, { x: Math.sin(a) * (m.R0 - 1.2), z: Math.cos(a) * (m.R0 - 1.2), y: 0, vx: 0, vz: 0, vy: 0, fall: false, dead: false, face: a + Math.PI, mark: 0, cd: 0.5 }); p.ai.go = 1 + m.rng() * 2.4; p.ai.er = (m.rng() - 0.5) * (1.1 - p.ai.skill) * 0.5; p.ai.pe = (m.rng() - 0.5) * (1.1 - p.ai.skill) * 0.7; p.inp.dash = 0; }); if (m.phase === 'play') m.emit('end', { i: g.i }); },
  goal(m) { if (m.mutator !== 'target') return { x: 0, z: 0 }; const a = m.t * 0.7; return { x: Math.sin(a) * 3.2, z: Math.cos(a) * 3.2 }; },
  ideal: m => (m.mutator === 'wet' ? 0.25 : 0.42) * 2.2 * (m.R0 - 1.2),
  press(m, p, k) { if (k === 'launch') curling.go(m, p); },
  go(m, p) { const e = p.ent, v = curling.ideal(m) * (0.45 + powerAt(m.t) * 1.1); e.mark = Infinity; e.vx = Math.sin(e.face) * v; e.vz = Math.cos(e.face) * v; m.emit('dash', { id: p.id }); },
  step(m, act) {
    const g = m.g, u = m.t - g.t0; if (u > AIM) for (const p of act) if (!p.ent.mark && alive(p)) curling.go(m, p);
    if (u > AIM + SLID && !g.sc) { g.sc = true; const c = curling.goal(m); g.fix = c; act.filter(alive).map(p => [dist(p.ent, c), p]).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([d, p], i) => { add(m, p, 3 - i); if (!i) p.ent.st.good++; m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: 3 - i }); void d; }); }
    if (u > AIM + SLID + 1.6) curling.next(m, act);
  },
  onDrop(m, p) { p.ent.st.falls++; },
  bot(m, p) { const e = p.ent, g = m.g, u = m.t - g.t0; if (e.mark) return [0, 0]; const c = curling.goal(m), k = m.mutator === 'target' ? { x: 3.2 * Math.sin((m.t + 2.5) * 0.7), z: 3.2 * Math.cos((m.t + 2.5) * 0.7) } : c, a = Math.atan2(k.x - e.x, k.z - e.z) + p.ai.er, want = dist(k, e) / (m.R0 - 1.2); return [Math.sin(a), Math.cos(a), u > p.ai.go && Math.abs(0.45 + powerAt(m.t) * 1.1 - want * 1.02 - p.ai.pe) < 0.09]; },
  view: m => ({ _u: r2(m.t - m.g.t0), _i: m.g.i + 1, c: (c => [r2(c.x), r2(c.z)])(m.g.sc && m.g.fix ? m.g.fix : curling.goal(m)) }),
};

const walrus = {
  time: 75, bump: false,
  setup(m, act) { row(m, act, -12.4); m.g = { s: 0, at: 2.6, k: 0 }; },
  step(m, act) {
    const g = m.g, two = m.mutator === 'two';
    if (m.t > g.at) {
      if (g.s === 0) { g.s = 1; g.at = m.t + 0.55; g.fake = m.mutator === 'trick' && m.rng() < 0.45; m.emit('look', { s: 1 }); }
      else if (g.s === 1) { if (g.fake) { g.s = 0; g.at = m.t + 0.8 + m.rng(); } else { g.s = 2; g.at = m.t + 1.2 + m.rng() * 0.8; g.k ^= 1; m.emit('look', { s: 2 }); } }
      else { g.s = 0; g.at = m.t + (two ? 0.9 + m.rng() * 1.1 : 1.3 + m.rng() * 2); m.emit('look', { s: 0 }); }
    }
    for (const p of act) { const e = p.ent; if (e.fin) continue; path(m, p); if (e.x > 11.4) { done(m, p); continue; } if (g.s === 2 && hyp(e.vx, e.vz) > 0.9 && e.y <= 0) { e.st.bad++; m.emit('spot', { id: p.id, x: e.x, z: e.z }); Object.assign(e, { x: Math.max(-12.4, e.x - 7), y: 5, vx: 0, vz: 0 }); stun(m, p, 0.8); } }
    raceOver(m, act);
  },
  bot(m, p) { const e = p.ent, g = m.g, ai = p.ai; if (e.fin) return [0, 0]; if (g.s) { ai.lag ??= m.t + (1 - ai.skill) * 0.75 + m.rng() * 0.3; if (m.t > ai.lag) return [0, 0, hyp(e.vx, e.vz) > 1]; return [1, 0]; } if (ai.lag) { ai.lag = undefined; ai.gap = m.t + m.rng() * 0.3; } return m.t < ai.gap ? [0, 0] : [1, (m.rng() - 0.5) * 0.3]; },
  view: m => ({ _s: m.g.s, _k: m.g.k }),
};

/* ЧАСТИНА 3 */
const KINDS = 5;
const chef = {
  time: 60,
  setup(m, act) { ring(m, act, m.R0 * 0.55); const rec = []; for (let i = 0; i < 14; i++) rec.push(Array.from({ length: 4 }, () => Math.floor(m.rng() * KINDS))); m.g = { f: [], rec, n: 0, gull: m.mutator === 'gull' ? { x: 9, z: 9, wait: 5 } : null }; for (const p of act) Object.assign(p.ent, { r: 0, i: 0, has: 0, show: 3.5 }); chef.fill(m, act); },
  fill(m, act) { const per = m.mutator === 'pot' ? 1 : 3; for (let k = 0; k < KINDS; k++) while (m.g.f.filter(f => f.k === k).length + act.filter(p => p.ent.has === k + 1).length < per) { const a = m.rng() * 6.283, r = m.R0 * (0.6 + m.rng() * 0.32); m.g.f.push({ id: ++m.g.n, k, x: Math.sin(a) * r, z: Math.cos(a) * r }); } },
  need(m, e) { const r = m.g.rec[e.r % 14]; return r[m.mutator === 'back' ? 3 - e.i : e.i]; },
  step(m, act) {
    const g = m.g;
    for (const p of act) {
      const e = p.ent; if (e.show && m.t > e.show) e.show = 0;
      if (e.has && hyp(e.x, e.z) < 1.5 + PR + 0.35) { const ok = e.has - 1 === chef.need(m, e); e.has = 0; if (ok) { e.st.good++; add(m, p, 1); m.emit('cook', { id: p.id, x: e.x, z: e.z, n: 1 }); if (++e.i > 3) { e.i = 0; e.r++; add(m, p, 2); e.st.best++; e.show = m.t + 3; m.emit('goal', { id: p.id, x: e.x, z: e.z, v: 2 }); } } else { e.st.bad++; stun(m, p, 0.9); const l = hyp(e.x, e.z); shove(p, e.x / l, e.z / l, 7); m.emit('burn', { id: p.id, x: e.x, z: e.z }); } chef.fill(m, act); }
    }
    const u = g.gull; if (u) { if (m.t > u.wait) { const c = nearest(act.filter(p => p.ent.has), u), [x, z] = c ? to(u, c.ent.x, c.ent.z) : to(u, Math.sin(m.t) * 8, Math.cos(m.t) * 8); u.x += x * 5.2 * DT; u.z += z * 5.2 * DT; u.a = Math.atan2(x, z); if (c && dist(u, c.ent) < 0.9) { c.ent.has = 0; u.wait = m.t + 4; m.emit('gull', { id: c.id, x: u.x, z: u.z }); chef.fill(m, act); } } else { u.x += (u.x > 0 ? 1 : -1) * DT * 4; if (Math.abs(u.x) > 14) u.x = 14 * Math.sign(u.x); } }
  },
  press(m, p, k) { if (k !== 'take') return; const e = p.ent, f = nearest(m.g.f, e); if (f && dist(f, e) < 1.7) { const old = e.has; m.g.f = m.g.f.filter(q => q !== f); e.has = f.k + 1; if (old) m.g.f.push({ id: ++m.g.n, k: old - 1, x: f.x, z: f.z }); m.emit('grabf', { id: p.id, x: e.x, z: e.z }); } },
  bot(m, p) { const e = p.ent; if (e.has) return to(e, 0, 0); if (p.ai.st !== e.r * 4 + e.i + e.st.bad * 100) { p.ai.st = e.r * 4 + e.i + e.st.bad * 100; p.ai.k = chance(m, p, 0.3, 0.6) ? chef.need(m, e) : Math.floor(m.rng() * KINDS); } if (e.show) return [0, 0]; const f = nearest(m.g.f.filter(f => f.k === p.ai.k), e); if (!f) return best(e, (x, z) => -wallCost(x, z, m.R0)); const a = hyp(f.x, f.z), [x, z] = to(e, f.x, f.z), r = hyp(e.x, e.z), cut = (e.x * f.x + e.z * f.z) / (a * r) < 0.2 && r < 5; return cut ? [x + e.z / r * 0.9, z - e.x / r * 0.9] : [x, z, dist(f, e) < 1.3 && m.rng() < 0.6]; },
  view: m => ({ f: m.g.f.map(f => [f.id, f.k, r2(f.x), r2(f.z)]), _c: m.act().filter(p => p.ent.has).map(p => [p.id, 'fish', p.ent.has]), _p: m.act().map(p => [p.id, p.ent.r % 14, p.ent.i, p.ent.show ? 1 : 0]), u: m.g.gull ? [[1, 0, r2(m.g.gull.x), r2(m.g.gull.z), r2(m.g.gull.a || 0)]] : [] }), full: m => ({ rec: m.g.rec }),
};

const hidden = {
  time: 60, bump: false,
  setup(m, act) { m.g = { n: [], f: [], c: 0, next: 6, h: {} }; for (let i = 0; i < 24; i++) m.g.n.push({ id: 100 + i, ...spot(m, m.R0 - 1), vx: 0, vz: 0, y: 0, vy: 0, cd: 0, dashT: 0, face: m.rng() * 6, inp: { x: 0, z: 0 }, w: 0 }); for (const p of act) Object.assign(p.ent, spot(m, m.R0 - 1), { face: m.rng() * 6 }); if (m.mutator === 'fake') for (const q of [...m.g.n, ...act]) m.g.h[q.id] = pickOne(m, act).id; },
  wander(m, q, p) { if (m.t > q.w) { q.w = m.t + 0.5 + m.rng() * 2; const s = spot(m, m.R0 - 1.5), [x, z] = to(p, s.x, s.z), k = m.rng() < 0.25 ? 0 : 1; q.d = [x * k, z * k]; if (m.mutator === 'dance' && m.rng() < 0.6) q.sp = m.t + 1.5; } if (q.sp > m.t) return [Math.sin(m.t * 6), Math.cos(m.t * 6)]; return q.d || [0, 0]; },
  step(m, act) {
    const g = m.g; for (const n of g.n) { const [x, z] = hidden.wander(m, n, n); n.inp.x += (x - n.inp.x) * 0.12; n.inp.z += (z - n.inp.z) * 0.12; move(n, n.inp, DT, { wx: 0, wz: 0, btn: 'none', acc: 0.5, drive: 0, wall: m.R0, wrap: 0, out: 0, R0: m.R0, drag: 1, cz: 0, core: 0 }); }
    if (m.t > g.next) { g.next = m.t + 4; g.f.push({ id: ++g.c, ...spot(m, m.R0 * 0.8) }); if (g.f.length > 3) g.f.shift(); }
    g.f = g.f.filter(f => { const p = act.find(p => dist(p.ent, f) < 1.1); if (p) { add(m, p, 1); p.ent.st.fish++; m.emit('eat', { x: f.x, z: f.z, n: 1 }); } return !p; });
  },
  press(m, p, k) {
    if (k !== 'slap') return; const e = p.ent, x = e.x + Math.sin(e.face) * 0.9, z = e.z + Math.cos(e.face) * 0.9, d = q => hyp(q.x - x, q.z - z), all = [...m.g.n, ...m.act().filter(q => q !== p).map(q => ({ p: q, x: q.ent.x, z: q.ent.z }))], q = nearest(all, e, d); m.emit('slap', { x, z });
    if (!q || d(q) > 1.5) return; e.st.shots++;
    if (q.p) { add(m, p, 2); e.st.good++; q.p.ent.st.taken++; m.emit('found', { id: q.p.id, by: p.id, x: q.x, z: q.z }); Object.assign(q.p.ent, spot(m, m.R0 - 2), { vx: 0, vz: 0, mark: 0 }); } else { e.st.bad++; e.mark = 2.6; stun(m, p, 1); shove({ ent: q }, Math.sin(e.face), Math.cos(e.face), 6); m.emit('oops', { id: p.id, x: e.x, z: e.z }); }
  },
  bot(m, p, act) {
    const e = p.ent, ai = p.ai; ai.w ??= 0; if (!ai.hunt || m.t > ai.hunt) { ai.hunt = m.t + 5 + m.rng() * 5; ai.q = chance(m, p, 0, 0.45) ? nearest(act.filter(q => q !== p), e)?.ent : pickOne(m, m.g.n); }
    if (ai.hunt - m.t < 3.2 && ai.q) return [...to(e, ai.q.x, ai.q.z), dist(ai.q, e) < 1.4 && m.rng() < 0.4]; const f = nearest(m.g.f, e); if (f && dist(f, e) < 5 && (f.id + p.id) % 2) return to(e, f.x, f.z); return hidden.wander(m, ai, e);
  },
  view: m => ({ n: m.g.n.map(n => [n.id, 0, r2(n.x), r2(n.z), r2(n.face)]), f: m.g.f.map(f => [f.id, 0, r2(f.x), r2(f.z)]) }), full: m => ({ hats: m.g.h }),
};

const auction = {
  time: 120, bump: false, size: -1, N: 6,
  setup(m, act) { m.g = { r: -1, c: {} }; auction.next(m, act); },
  next(m, act) { const g = m.g; if (++g.r >= auction.N) { m.over = true; g.r--; return; } g.v = shuffle(m, [1, 2, 3, 4, 6]); g.c = {}; g.show = 0; g.end = m.t + 9; g.x2 = m.mutator === 'double' ? Math.floor(m.rng() * 5) : -1; g.trap = m.mutator === 'trap' ? Math.floor(m.rng() * 5) : -1; g.pk = {}; const ids = act.map(p => p.id); if (m.mutator === 'peek') ids.forEach((id, i) => g.pk[id] = ids[(i + 1 + g.r % (ids.length - 1)) % ids.length]); act.forEach((p, i) => { p.ent.x = (i - (act.length - 1) / 2) * 2.4; p.ent.z = 4.6; p.ent.face = Math.PI; p.ai.go = m.t + 1.5 + m.rng() * 4; }); if (m.phase === 'play') m.emit('deal', { i: g.r }); },
  act(m, p, v) { if (m.g.show || !(v >= 0 && v < 5) || !Number.isInteger(v)) return; if (m.g.c[p.id] !== v) m.emit('bid', { id: p.id }); m.g.c[p.id] = v; },
  step(m, act) {
    const g = m.g;
    if (!g.show) { for (const p of act) if ((p.bot || !p.online) && g.c[p.id] == null && m.t > p.ai.go) { const w = g.v.map((v, i) => (v * (i === g.x2 ? 2 : 1)) ** (0.4 + p.ai.skill)); let q = m.rng() * w.reduce((a, b) => a + b); auction.act(m, p, Math.max(0, w.findIndex(x => (q -= x) < 0))); } if (act.every(p => g.c[p.id] != null)) g.end = Math.min(g.end, m.t + 0.8); if (m.t < g.end) return; g.show = m.t; for (const p of act) g.c[p.id] ??= Math.floor(m.rng() * 5); m.emit('lids', {}); return; }
    const u = m.t - g.show;
    for (const p of act) { const i = g.c[p.id], same = act.filter(q => g.c[q.id] === i), k = same.indexOf(p) - (same.length - 1) / 2, e = p.ent, tx = (i - 2) * 3.6 + k * 1.3, w = 1 - Math.exp(-7 * DT); e.x += (tx - e.x) * w; e.z += (-0.3 - e.z) * w; }
    if (u > 1.2 && !g.paid) { g.paid = true; for (const p of act) { const i = g.c[p.id], same = act.filter(q => g.c[q.id] === i); if (same.length > 1) { p.ent.st.bad++; m.emit('burn', { id: p.id, x: p.ent.x, z: p.ent.z }); } else { const v = i === g.trap ? -2 : g.v[i] * (i === g.x2 ? 2 : 1); add(m, p, v); if (v > 0) { p.ent.st.good++; p.ent.st.best = Math.max(p.ent.st.best, v); m.emit('goal', { id: p.id, x: p.ent.x, z: p.ent.z, v }); } else m.emit('pinch', { id: p.id, x: p.ent.x, z: p.ent.z, s: 1 }); } } }
    if (u > 3.6) { g.paid = false; auction.next(m, act); }
  },
  bot: () => [0, 0],
  view(m) { const g = m.g; return { _r: g.r + 1, _v: g.v, _x: g.x2, _e: Math.max(0, Math.ceil(g.end - m.t)), _h: g.show ? 1 : 0, _d: Object.keys(g.c).map(Number), _b: g.show ? g.c : 0, _t: g.show && m.t - g.show > 1.2 ? g.trap : -1, _k: Object.entries(g.pk).map(([a, b]) => [+a, b, g.c[b] ?? -1]) }; },
};

const echo = {
  time: 60,
  setup(m, act) { ring(m, act, m.R0 * 0.7); m.g = { c: [], l: [], b: [], n: 0 }; while (m.g.c.length < 5) echo.crystal(m); if (m.mutator === 'bats') for (let i = 0; i < 3; i++) m.g.b.push({ id: i + 1, ...spot(m, 6), go: null }); },
  crystal(m) { m.g.c.push({ id: ++m.g.n, ...spot(m, m.R0 - 1.2) }); },
  step(m, act) {
    const g = m.g, life = m.mutator === 'short' ? 0.7 : 2; for (const l of g.l) { const u = m.t - l.t; l.r = u < life ? Math.min(7, u * 22) : Math.max(0, 7 - (u - life) * 14); } g.l = g.l.filter(l => m.t - l.t < 0.2 || l.r > 0);
    for (const c of g.c) { if (m.mutator === 'run') { const l = nearest(g.l, c); if (l && dist(l, c) < l.r + 1) { const [x, z] = to(l, c.x, c.z); c.x += x * 3.4 * DT; c.z += z * 3.4 * DT; const r = hyp(c.x, c.z), R = m.R0 - 1; if (r > R) { c.x *= R / r; c.z *= R / r; } } } const p = act.find(p => alive(p) && dist(p.ent, c) < 1.15); if (p) { c.dead = 1; add(m, p, 1); p.ent.st.good++; m.emit('gem', { id: p.id, x: c.x, z: c.z, n: 1 }); } }
    g.c = g.c.filter(c => !c.dead); while (g.c.length < 5) echo.crystal(m);
    for (const b of g.b) { if (b.go && dist(b, b.go) < 0.5) b.go = null; const t = b.go || (b.i = b.i && dist(b, b.i) > 0.6 ? b.i : spot(m, 9)), [x, z] = to(b, t.x, t.z), v = b.go ? 7 : 2.2; b.x += x * v * DT; b.z += z * v * DT; b.a = Math.atan2(x, z); const p = b.go && act.find(p => p.ent.stun <= 0 && dist(p.ent, b) < 1.1); if (p) { b.go = null; add(m, p, -1); p.ent.st.bad++; stun(m, p, 1.1); m.emit('bite', { id: p.id, x: b.x, z: b.z }); } }
  },
  press(m, p, k) { if (k !== 'shout') return; const e = p.ent; m.g.l.push({ id: ++m.g.n, p: p.id, x: e.x, z: e.z, t: m.t, r: 0.1 }); e.st.shots++; m.emit('shout', { id: p.id, x: e.x, z: e.z }); const b = nearest(m.g.b, e); if (b) b.go = { x: e.x, z: e.z }; },
  bot(m, p) { const e = p.ent, ai = p.ai; for (const c of m.g.c) if (dist(c, e) < 2.4 || m.g.l.some(l => dist(l, c) < l.r && dist(l, e) < 9)) (ai.see ||= new Set()).add(c.id); const c = nearest(m.g.c.filter(c => ai.see?.has(c.id)), e); if (c) return to(e, c.x, c.z); ai.w ??= 0; return [...hidden.wander(m, ai, e), m.rng() < 0.12]; },
  view: m => ({ c: m.g.c.map(c => [c.id, 0, r2(c.x), r2(c.z)]), l: m.g.l.map(l => [l.id, l.p, r2(l.x), r2(l.z), r2(l.r)]), b: m.g.b.map(b => [b.id, 0, r2(b.x), r2(b.z), r2(b.a || 0)]) }),
};

const photo = {
  time: 99, N: 7,
  setup(m, act) { m.g = { i: 0 }; photo.next(m, act); },
  next(m) { const g = m.g, s = spot(m, m.R0 * 0.62), a = m.rng() * 6.28; Object.assign(g, { x: s.x, z: s.z, vx: Math.sin(a) * 2, vz: Math.cos(a) * 2, r: m.mutator === 'tight' ? 1.9 : 2.7, cap: m.mutator === 'tight' ? 2 : 3, at: m.t + 4.6 + m.rng() * 1.6, bluff: m.mutator === 'bluff' && m.rng() < 0.5, beep: 3 }); },
  step(m, act) {
    const g = m.g; if (m.mutator === 'move' && !g.wait) { g.x += g.vx * DT; g.z += g.vz * DT; if (hyp(g.x, g.z) > m.R0 * 0.65) { const l = hyp(g.x, g.z); g.vx = -g.x / l * 2 + g.vz * 0.4; g.vz = -g.z / l * 2; } }
    const left = g.at - m.t; if (!g.wait && left < g.beep * 0.6 && g.beep > 0) { g.beep--; m.emit('beep', { i: g.beep }); }
    if (!g.wait && left <= 0) {
      if (g.bluff) { g.bluff = false; g.at = m.t + 1.3 + m.rng(); g.beep = 1; m.emit('click', {}); return; }
      const inn = act.filter(p => alive(p) && dist(p.ent, g) < g.r).sort((a, b) => dist(a.ent, g) - dist(b.ent, g)), ok = inn.slice(0, g.cap); for (const p of ok) { const v = p.ent.pose > 0 ? 3 : 1; add(m, p, v); if (v > 1) p.ent.st.good++; p.ent.st.best++; m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v }); }
      m.emit('flash', { p: ok.map(p => [p.id, p.ent.pose > 0 ? 1 : 0]) }); g.wait = m.t + 2.2;
    }
    if (g.wait && m.t > g.wait) { g.wait = 0; if (++g.i >= photo.N) m.over = true; else photo.next(m, act); }
  },
  bot(m, p) { const e = p.ent, g = m.g, left = g.at - m.t; if (g.wait) return [0, 0]; const d = dist(e, g); p.ai.lead ??= 0.2 + m.rng() * 0.5; return [...(d > 0.7 ? to(e, g.x, g.z) : [0, 0]), d < g.r && left < p.ai.lead && g.beep === 0 && chance(m, p, 0.1, 0.5)]; },
  view: m => ({ c: [r2(m.g.x), r2(m.g.z), m.g.r], _w: m.g.wait ? 1 : 0, _b: m.g.beep, _i: m.g.i + 1, _n: m.g.cap }),
};

/* ЧАСТИНА 4 */
const disco = {
  time: 46, bump: false,
  setup(m, act) {
    act.forEach((p, i) => Object.assign(p.ent, { x: (i - (act.length - 1) / 2) * 2.6, z: 1.5, face: 0 })); const c = []; let t = 3, i = 0, d = -1;
    while (t < 43) { const beat = m.mutator === 'fast' ? 0.62 - 0.27 * t / 43 : 0.55; let n = Math.floor(m.rng() * 5); if (n === d) n = (n + 1) % 5; d = n; const rest = i % 8 === 7; if (!rest) c.push([r2(t), n]); if (t > 16 && !rest && m.rng() < 0.22) { n = (d + 1 + Math.floor(m.rng() * 3)) % 5; c.push([r2(t + beat / 2), n]); d = n; } t += beat; i++; } m.g = { c, hit: {}, mv: {} }; for (const p of act) { m.g.hit[p.id] = new Set(); p.ent.run = 0; }
  },
  act(m, p, v) { const i = v?.i, q = v?.q, n = m.g.c[i], e = p.ent; if (!n || m.g.hit[p.id].has(i) || ![0, 1, 2].includes(q) || Math.abs(n[0] - m.t) > 1.2) return; m.g.hit[p.id].add(i); if (!q) { e.run = 0; e.st.bad++; return; } e.run++; e.st.best = Math.max(e.st.best, e.run); if (q === 2) e.st.good++; add(m, p, q + (e.run >= 10 ? 1 : 0)); const d = m.mutator === 'mirror' && n[1] < 4 ? n[1] ^ 1 : n[1]; m.g.mv[p.id] = [d, r2(m.t)]; if (d === 4) { e.vy = 6.5; } if (e.run === 10) m.emit('combo', { id: p.id, x: e.x, z: e.z }); },
  step(m, act) { for (const p of act) if (p.bot || !p.online) m.g.c.forEach(([t], i) => { if (t < m.t && m.t - t < 0.3 && !m.g.hit[p.id].has(i)) disco.act(m, p, { i, q: m.rng() < 0.12 + p.ai.skill * 0.5 ? 2 : m.rng() < 0.72 ? 1 : 0 }); }); },
  bot: () => [0, 1],
  view: m => ({ _d: Object.entries(m.g.mv).map(([id, v]) => [+id, ...v]) }), full: m => ({ chart: m.g.c }),
};

// Підказка: відстань у клітинках до найближчої скрині
const gap = (a, b) => Math.round(hyp(a.i - b.i, a.j - b.j));
const dig = {
  time: 60, size: 0.5,
  setup(m, act) { ring(m, act, m.R0 * 0.62); m.g = { cells: digCells(m.R0), d: new Map(), t: [], mines: new Set(), n: 0 }; dig.hide(m); },
  hide(m) {
    const g = m.g, old = g.t[0], want = m.mutator === 'twins' ? 2 : 1; g.d.clear(); g.wait = 0; g.n++; g.t = [];
    while (g.t.length < want) { const c = pickOne(m, g.cells); if ((!old || gap(c, old) > 3) && !g.t.some(t => gap(t, c) < 4)) g.t.push(c); }
    g.mines = new Set(m.mutator === 'mines' ? shuffle(m, g.cells.filter(c => !g.t.includes(c))).slice(0, 9).map(c => c.c) : []); m.emit('fill', {});
  },
  under: (m, e) => nearest(m.g.cells, e),
  step(m) {
    const g = m.g; if (g.wait && m.t > g.wait) dig.hide(m);
    if (m.mutator === 'blizz') { const old = [...g.d.values()].filter(q => m.t - q.t > 5); if (old.length) { for (const q of old) g.d.delete(q.c); m.emit('snowed', { n: old.map(q => q.c) }); } }
  },
  press(m, p, k) {
    const g = m.g, e = p.ent, c = k === 'dig' && dig.under(m, e); if (!c || g.wait || g.d.has(c.c)) return; e.st.shots++;
    if (g.mines.has(c.c)) { g.mines.delete(c.c); e.st.bad++; add(m, p, -1); stun(m, p, 1.4); m.emit('boom', { id: p.id, x: c.x, z: c.z }); }
    const v = Math.min(...g.t.map(t => gap(t, c))), hit = g.t.includes(c), q = { c: c.c, i: c.i, j: c.j, x: c.x, z: c.z, d: hit ? 0 : Math.max(1, v), t: m.t }; g.d.set(c.c, q); m.emit('dug', { id: p.id, c: q.c, x: q.x, z: q.z, d: q.d });
    if (hit) { add(m, p, 3); e.st.good++; g.wait = m.t + 2; m.emit('chest', { id: p.id, x: c.x, z: c.z, n: 3 }); }
  },
  bot(m, p) {
    const e = p.ent, g = m.g, ai = p.ai; if (g.wait) return [0, 0];
    if (!ai.to || g.d.has(ai.to.c) || ai.gn !== g.n || (ai.seen !== g.d.size && m.t > ai.think)) {
      ai.gn = g.n; ai.seen = g.d.size; ai.think = m.t + 1 + (1 - ai.skill) * 2; const clue = [...g.d.values()].filter(() => m.rng() < 0.25 + ai.skill * 0.35), twin = g.t.length > 1;
      ai.to = nearest(g.cells.filter(c => !g.d.has(c.c)), e, c => { let s = dist(c, e) * 0.35 + m.rng() * 7; for (const q of clue) { const k = gap(c, q) - q.d; s += twin ? (k < 0 ? 9 : k * 0.4) : Math.min(3, Math.abs(k)) * 5; } return s; });
    }
    return ai.to ? [...to(e, ai.to.x, ai.to.z), dist(ai.to, e) < 0.75 && m.rng() < 0.5] : [0, 0];
  },
  view: () => ({}), full: m => ({ dug: [...m.g.d.values()].map(q => [q.c, q.x, q.z, q.d]) }),
};

const fishing = {
  time: 48, bump: false,
  setup(m, act) { ring(m, act, m.R0 * 0.72); m.g = { sh: m.mutator === 'shark' ? 9 : Infinity, s: 0 }; for (const p of act) { p.ent.face += Math.PI * 0; fishing.bite(m, p); } },
  bite(m, p) { const s = 1 + Math.floor(m.rng() * 3); p.ent.f = { ten: 0.3, pr: 0, s, boot: m.mutator === 'boot' && m.rng() < 0.3, ph: m.rng() * 6, w: 0.8 + s * 0.35, j: 0, wait: m.t + 0.8, hot: 0 }; },
  step(m, act) {
    const g = m.g; if (m.t > g.sh) { g.sh = m.t + 9; g.s = m.t + 2; m.emit('shark', {}); } const bite = g.s && m.t > g.s; if (bite) g.s = 0;
    act.forEach((p, i) => {
      const e = p.ent, f = e.f; if (bite && f.ten > 0.35) { f.pr = 0; f.ten = 0; f.wait = m.t + 1; add(m, p, -1); e.st.bad++; m.emit('chomp', { id: p.id, x: e.x, z: e.z }); return; } if (m.t < f.wait) return;
      if (m.t > f.j) { f.j = m.t + 0.8 + m.rng() * 1.4; f.pull = (m.rng() - 0.35) * 0.22 * f.s * (m.mutator === 'tangle' && act[(i + 1) % act.length].inp.hold ? 2.2 : 1); }
      f.zone = 0.56 + 0.17 * Math.sin(m.t * f.w + f.ph); f.ten = clamp(f.ten + ((p.inp.hold ? 0.62 : -0.55) + f.pull) * DT, 0, 1); const ok = Math.abs(f.ten - f.zone) < 0.17; f.pr = clamp(f.pr + (ok ? 0.42 - f.s * 0.07 : -0.1) * DT, 0, 1);
      if (f.ten >= 0.99) { if ((f.hot += DT) > 0.25) { e.st.bad++; m.emit('snap', { id: p.id, x: e.x, z: e.z }); fishing.bite(m, p); p.ent.f.wait = m.t + 1.6; } } else f.hot = 0;
      if (f.pr >= 1) { const v = f.boot ? 0 : f.s; add(m, p, v); if (v) { e.st.fish++; e.st.best = Math.max(e.st.best, v); } m.emit('catch', { id: p.id, x: e.x, z: e.z, n: v }); fishing.bite(m, p); }
    });
  },
  bot(m, p) { const f = p.ent.f, a = Math.atan2(p.ent.x, p.ent.z) + Math.PI; p.ai.er = (p.ai.er || 0) * 0.8 + (m.rng() - 0.5) * (1.2 - p.ai.skill) * 0.34; return [Math.sin(a) * 0.2, Math.cos(a) * 0.2, false, m.g.s && m.g.s - m.t < 0.6 + p.ai.skill * 0.6 && chance(m, p, 0.4, 0.6) ? false : f.ten < (f.zone || 0.5) - 0.04 + p.ai.er]; },
  view: m => ({ f: m.act().map(({ id, ent: { f } }) => [id, 0, r2(f.ten), r2(f.zone || 0.5), r2(f.pr), f.s]), _s: m.g.s ? 1 : 0 }),
};

export const FIGS = { 'Рибка': '0000000 0011001 0111111 1111111 0111111 0011001 0000000', 'Серце': '0110110 1111111 1111111 1111111 0111110 0011100 0001000', 'Корона': '1001001 1001001 1101011 1111111 1111111 1111111 0000000', 'Ялинка': '0001000 0011100 0111110 0011100 0111110 1111111 0001000', 'Будинок': '0001000 0011100 0111110 1111111 0110110 0110110 0111110', 'Якір': '0011100 0011100 0001000 0111110 1001001 1101011 0111110', 'Гриб': '0011100 0111110 1111111 1111111 0011100 0011100 0011100', 'Ключ': '0011100 0110110 0011100 0001000 0001100 0001000 0001110', 'Човен': '0001000 0001100 0001110 0001000 1111111 0111110 0011100' };
const figs = Object.values(FIGS).map(s => s.replace(/ /g, ''));
const SEE = 3.6, CUT = 14, REV = 3;
const sculpt = {
  time: 99, bump: false,
  setup(m, act) { ring(m, act, m.R0 * 0.72); m.g = { q: shuffle(m, figs.map((_, i) => i)).slice(0, 3), r: 0, t0: 0, b: {} }; sculpt.fresh(m, act); },
  fresh(m, act) { for (const p of act) { m.g.b[p.id] = '1'.repeat(49); p.ai.next2 = 0; } },
  want(m) { const f = figs[m.g.q[m.g.r]]; return m.mutator === 'flip' ? f.match(/.{7}/g).map(r => [...r].reverse().join('')).join('') : f; },
  act(m, p, v) { const g = m.g, u = m.t - g.t0; if (u < SEE || u > SEE + CUT + 0.4 || !(v >= 0 && v < 49) || g.b[p.id][v] === '0') return; const cut = i => { g.b[p.id] = g.b[p.id].slice(0, i) + '0' + g.b[p.id].slice(i + 1); }; cut(v); p.ent.st.shots++; if (m.mutator === 'brittle' && m.rng() < 0.2) { const n = [v % 7 && v - 1, v % 7 < 6 && v + 1, v - 7, v + 7].filter(i => i > 0 && i < 49 && g.b[p.id][i] === '1'); if (n.length) { cut(pickOne(m, n)); } } m.emit('chip', { id: p.id }); },
  step(m, act) {
    const g = m.g, u = m.t - g.t0, w = sculpt.want(m);
    if (u > SEE && u < SEE + CUT) for (const p of act) if ((p.bot || !p.online) && m.t > p.ai.next2) { p.ai.next2 = m.t + 0.42 + (1 - p.ai.skill) * 0.9; const b = g.b[p.id], left = [...b].map((c, i) => c === '1' && w[i] === '0' ? i : -1).filter(i => i >= 0); if (m.rng() < (1 - p.ai.skill) * 0.4) sculpt.act(m, p, Math.floor(m.rng() * 49)); else if (left.length) sculpt.act(m, p, pickOne(m, left)); }
    if (u > SEE + CUT + 0.4 && !g.paid) { g.paid = true; const off = [...w].filter(c => c === '0').length; for (const p of act) { let good = 0, bad = 0; [...g.b[p.id]].forEach((c, i) => { if (c === '0') w[i] === '0' ? good++ : bad++; }); const v = Math.max(0, Math.round(10 * (good / off - bad / (49 - off) * 1.5))); add(m, p, v); p.ent.st.good += good; p.ent.st.bad += bad; p.ent.st.best = Math.max(p.ent.st.best, v); m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v }); } }
    if (u > SEE + CUT + REV) { if (++g.r > 2) { g.r = 2; m.over = true; return; } g.paid = false; g.t0 = m.t; sculpt.fresh(m, act); m.emit('deal', { i: g.r }); }
  },
  bot: () => [0, 0],
  view(m) { const u = m.t - m.g.t0, s = u < SEE ? 0 : u < SEE + CUT ? 1 : 2; return { _n: m.g.r + 1, _s: s, _e: Math.max(0, Math.ceil((s ? SEE + CUT : SEE) - u)), _f: figs[m.g.q[m.g.r]], _w: s === 2 ? sculpt.want(m) : 0, _b: Object.entries(m.g.b).map(([k, v]) => [+k, v]) }; },
};

/* ЧАСТИНА 5 */
const octopus = {
  time: 60, respawn: 1.6, size: 0.5,
  setup(m, act) { ring(m, act, m.R0 * 0.75); m.g = { hp: act.length * 32, max: act.length * 32, b: [], s: [], sl: [], n: 0, next: 3 }; for (let i = 0; i < act.length; i++) octopus.ball(m); },
  at(m) { const a = m.rng() * 6.283; return { x: Math.sin(a) * m.R0 * 0.8, z: Math.cos(a) * m.R0 * 0.8, face: a + Math.PI }; },
  ball(m) { const a = m.rng() * 6.283, r = 5.2 + m.rng() * (m.R0 - 6.5); m.g.b.push({ id: ++m.g.n, x: Math.sin(a) * r, z: Math.cos(a) * r }); },
  cats: R => [0, 1, 2, 3].map(i => [Math.sin(i * 1.5708 + 0.785) * (R - 1), Math.cos(i * 1.5708 + 0.785) * (R - 1)]),
  hit(m, p, v, x, z) { const g = m.g; g.hp -= v; add(m, p, v); p.ent.st.best = Math.max(p.ent.st.best, v); m.emit('boss', { id: p.id, x, z, n: v }); if (g.hp <= 0 && !m.over) { add(m, p, 3); m.emit('dead', { id: p.id }); m.over = true; } },
  step(m, act) {
    const g = m.g, al = act.filter(alive), rage = 1 - g.hp / g.max;
    if (m.t > g.next) { g.next = m.t + 2.3 - rage * 0.9; const n = 1 + (m.rng() < 0.4 + rage ? 1 : 0) + (rage > 0.6 ? 1 : 0); shuffle(m, al).slice(0, n).forEach(p => g.sl.push({ id: ++g.n, a: Math.atan2(p.ent.x, p.ent.z), t: 1 })); if (g.sl.length) m.emit('arm', {}); }
    for (const s of g.sl) { const was = s.t; s.t -= DT; if (was > 0 && s.t <= 0) { const sx = Math.sin(s.a), sz = Math.cos(s.a); m.emit('slam', { x: sx * m.R0 * 0.65, z: sz * m.R0 * 0.65 }); for (const p of al) { const e = p.ent, f = e.x * sx + e.z * sz, d = Math.abs(e.x * sz - e.z * sx); if (f > 0 && d < 1.25 && e.y < 1 && alive(p)) { e.has = 0; e.st.falls++; m.toss(p, null); } } } } g.sl = g.sl.filter(s => s.t > -0.5);
    g.b = g.b.filter(b => { const p = al.find(p => !p.ent.has && alive(p) && p.ent.y <= 0 && dist(p.ent, b) < 1.15); if (p) { p.ent.has = 1; p.ent.cd = 0.25; m.emit('grabf', { id: p.id, x: b.x, z: b.z }); } return !p; }); while (g.b.length < act.length) octopus.ball(m);
    for (const p of al) if (p.ent.has) for (const [x, z] of octopus.cats(m.R0)) if (hyp(p.ent.x - x, p.ent.z - z) < 1.4) { p.ent.has = 0; p.ent.st.good++; g.s.push({ id: ++g.n, o: p.id, x, z, y: 1, vx: -x * 1.25, vz: -z * 1.25, vy: 5.6, v: 3 }); m.emit('fire', { x, z }); }
    for (const s of g.s) { s.vy -= 11 * DT; s.y += s.vy * DT; s.x += s.vx * DT; s.z += s.vz * DT; if (hyp(s.x, s.z) < 2.6) { s.dead = 1; octopus.hit(m, m.get(s.o), s.v, s.x, s.z); } else if (s.y < 0) { s.dead = 1; m.emit('puff', { x: s.x, z: s.z }); } } g.s = g.s.filter(s => !s.dead);
  },
  press(m, p, k) { if (k !== 'snow') return; const e = p.ent; e.has = 0; e.st.shots++; m.g.s.push({ id: ++m.g.n, o: p.id, x: e.x, z: e.z, y: 1.8, vx: Math.sin(e.face) * 13, vz: Math.cos(e.face) * 13, vy: 2.5, v: 1 }); m.emit('toss', { id: p.id }); },
  bot(m, p) {
    const e = p.ent, g = m.g, bad = (x, z) => g.sl.reduce((q, s) => { const sx = Math.sin(s.a), sz = Math.cos(s.a), f = x * sx + z * sz, d = Math.abs(x * sz - z * sx); return q + (s.t > 0 && f > 0 && d < 2.1 ? (2.1 - d) * 6 : 0); }, 0);
    if (bad(e.x, e.z) && !(p.ai.brave > m.t)) { if (m.rng() < 0.05 * (1.2 - p.ai.skill)) p.ai.brave = m.t + 1; return best(e, (x, z) => -bad(x, z) - wallCost(x, z, m.R0), 1.8); }
    const t = e.has ? nearest(octopus.cats(m.R0).map(c => ({ x: c[0], z: c[1] })), e) : nearest(g.b, e); if (!t) return [0, 0]; if (e.has && dist(t, e) > 7 && hyp(e.x, e.z) < 7) { const a = to(e, 0, 0); return [...a, Math.sin(e.face) * a[0] + Math.cos(e.face) * a[1] > 0.95 && m.rng() < 0.3]; }
    const r = hyp(e.x, e.z), [x, z] = to(e, t.x, t.z), in2 = (x * e.x + z * e.z) / r < -0.5 && r < 6; return in2 ? [z * 0.9 + e.x / r * 0.5, -x * 0.9 + e.z / r * 0.5] : [x, z];
  },
  view: m => ({ _h: r2(m.g.hp / m.g.max), b: m.g.b.map(b => [b.id, 0, r2(b.x), r2(b.z)]), s: m.g.s.map(s => [s.id, s.v, r2(s.x), r2(s.z), r2(s.y)]), sl: m.g.sl.map(s => [s.id, 0, r2(s.a), r2(s.t)]), _c: m.act().filter(p => p.ent.has).map(p => [p.id, 'ball', 0]) }),
};

// Перший етап триборства
const slide = {
  time: 20,
  setup(m, act) { act.forEach((p, i) => Object.assign(p.ent, { x: -5, z: (i - (act.length - 1) / 2) * 2, face: Math.PI / 2 })); const o = []; let t = 2.6, n = 0; while (t < 19) { const gap = -4.5 + m.rng() * 9; if (m.rng() < 0.5) { for (let z = -5.4; z < 6; z += 2.1) if (Math.abs(z - gap) > 2.1) o.push([++n, 0, r2(t), r2(z)]); } else { for (let i = 0; i < 2; i++) o.push([++n, 0, r2(t + i * 0.25), r2(-5 + m.rng() * 10)]); o.push([++n, 1, r2(t + 0.4), r2(-5 + m.rng() * 10)]); } t += 1.15; } m.g = { o, hit: {} }; },
  step(m, act) { for (const p of act) { const e = p.ent; if (e.y > 0.6) continue; for (const [n, k, t, z] of m.g.o) { const x = e.x, ox = (t - m.t) * SLIDE; if (Math.abs(ox - x) < 1.1 && Math.abs(z - e.z) < (k ? 1.4 : 1.35) && !m.g.hit[n + '_' + p.id]) { m.g.hit[n + '_' + p.id] = 1; if (k) { e.vx += 7; m.emit('boost', { id: p.id, x, z }); } else { e.vx -= 10; stun(m, p, 0.45); e.st.bad++; m.emit('crash', { id: p.id, x, z }); } } } e.sc = Math.round((e.x + 12) * 4); } },
  bot(m, p) { const e = p.ent, near = m.g.o.map(([, k, t, z]) => [k, (t - m.t) * SLIDE - e.x, z]).filter(o => o[1] > -1 && o[1] < 7 + p.ai.skill * 3); let b = -99, bz = 0; for (let z = -5.2; z <= 5.2; z += 1.3) { let s = -Math.abs(z - e.z) * 0.35; for (const [k, , oz] of near) if (Math.abs(oz - z) < 1.7) s += k ? 2 : -6; if (s > b) { b = s; bz = z; } } return [1, clamp((bz - e.z) * 1.2, -1, 1), !near.some(o => !o[0] && Math.abs(o[2] - e.z) < 1.8) && m.rng() < 0.15]; },
  full: m => ({ obs: m.g.o }),
};
const triathlon = { time: 1, setup() {}, step() {}, bot: () => [0, 0] };

export const MORE = { ferry, bridge, siege, curling, walrus, chef, hidden, auction, echo, photo, disco, dig, fishing, sculpt, octopus, slide, triathlon };
