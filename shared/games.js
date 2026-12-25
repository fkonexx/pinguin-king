// Правила режимів. step: щокроку, press: спрацювала кнопка, bot: куди йде бот, view: що надсилати гравцям
import { DT, PR, ACC, hyp, clamp, arenaAt, arenaRadii, shoreAt, TOP } from './physics.js';

export const alive = p => !p.ent.fall && !p.ent.dead;
export const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
export const pickOne = (m, a) => a[Math.floor(m.rng() * a.length)];
export const nearest = (list, e, f = p => dist(p.ent ?? p, e)) => list.reduce((b, p) => { const d = f(p); return !b || d < b.d ? { p, d } : b; }, null)?.p;
export const spot = (m, r) => { const a = m.rng() * 6.283, q = Math.sqrt(m.rng()) * r; return { x: Math.sin(a) * q, z: Math.cos(a) * q }; };
export const to = (e, x, z) => { const dx = x - e.x, dz = z - e.z, l = hyp(dx, dz) || 1, k = Math.min(1, l / 0.6); return [dx / l * k, dz / l * k]; };
// Перебирає 14 напрямів і бере найкращий за оцінкою f(x, z) у точці попереду
export function best(e, f, ahead = 2.6) {
  let b = -Infinity, r = [0, 0];
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, x = Math.sin(a), z = Math.cos(a), s = f(e.x + x * ahead + e.vx * 0.2, e.z + z * ahead + e.vz * 0.2) + (x * e.vx + z * e.vz) * 0.06; if (s > b) { b = s; r = [x, z]; } }
  return r;
}
export const wallCost = (x, z, R) => Math.max(0, hyp(x, z) - (R - 2.2)) * 1.6;
export const add = (m, p, n) => { p.ent.sc = Math.max(0, p.ent.sc + n); p.ent.scT = m.t; };
export const r2 = v => Math.round(v * 100) / 100;

/* Удар і втеча: спільний мозок для «Штовханини» та «Гори» */
export function brawl(m, p, act, safe) {
  const e = p.ent, ai = p.ai, fx = e.x + e.vx * 0.45, fz = e.z + e.vz * 0.45, fr = hyp(fx, fz);
  ai.back = fr > safe - (ai.back ? 0.7 : 0);
  if (ai.back) return [-fx / fr, -fz / fr];
  const foes = act.filter(q => q !== p && alive(q)); if (!foes.length) return [0, 0];
  if (!foes.includes(ai.target) || m.rng() < 0.04) ai.target = nearest(foes, e, q => dist(q.ent, e) - 0.4 * hyp(q.ent.x, q.ent.z) + m.rng() * 5 + 6 * act.filter(o => o !== p && o.ai.target === q && (o.bot || !o.online)).length);
  const g = ai.target.ent, gx = g.x + g.vx * 0.2, gz = g.z + g.vz * 0.2, gr = hyp(gx, gz) || 1;
  let dx = gx - e.x, dz = gz - e.z; const d = hyp(dx, dz) || 1;
  if (d > 3.4) { dx -= gx / gr * 1.6; dz -= gz / gr * 1.6; }      // заходимо з боку центру
  const l = hyp(dx, dz) || 1, x = dx / l, z = dz / l, out = (dx * gx + dz * gz) / (l * gr);
  const btn = d < 3.2 && e.cd <= 0 && g.y <= 0 && m.t > 1.5 && (out > -0.1 || fr < safe * 0.45) && m.rng() < ai.skill * 0.8;
  const w = (m.rng() - 0.5) * (1 - ai.skill) * 1.6, c = Math.cos(w), s = Math.sin(w);
  return [x * c - z * s, x * s + z * c, btn];
}

const shove = {
  time: 75, elim: true, edge: m => arenaAt(m.t - 0.55, m.R0, m.fast).R + 0.4,
  setup(m) {
    m.g = { next: 3 }; if (m.mutator !== 'tramp') return;
    const a = m.rng() * 6.28; for (let i = 0; i < 3; i++) m.pads.push({ x: Math.sin(a + i * 2.094) * m.R0 * 0.3, z: Math.cos(a + i * 2.094) * m.R0 * 0.3 });
  },
  step(m, act) {
    const k = 1 - Math.exp(-2.6 * DT); m.wind[0] += (m.windTo[0] - m.wind[0]) * k; m.wind[1] += (m.windTo[1] - m.wind[1]) * k;
    if (m.t < m.g.next) return;
    if (m.mutator === 'wind') { const a = m.windA = (m.windA ?? m.rng() * 6.28) + 1.2 + m.rng() * 2.4; m.windTo = [Math.sin(a) * 3.9, Math.cos(a) * 3.9]; m.g.next = m.t + 7; m.emit('gust', { x: -Math.sin(a) * 9 }); }
    else if (m.mutator === 'giants') { const p = pickOne(m, act.filter(alive)); if (p) { p.ent.giant = 5; m.emit('giant', { id: p.id }); } m.g.next = m.t + 7; }
    else m.g.next = Infinity;
  },
  bot(m, p, act) { const A = arenaAt(m.t, m.R0, m.fast); return brawl(m, p, act, (A.warn > 0.15 ? arenaRadii(m.R0)[A.stage + 1] : A.R) - 0.85); },
};

/* Краб сидить на голові, поки не догорить запал. Кидок передає його іншому */
const crab = {
  time: 80, elim: true,
  setup(m) { m.g = { c: [], next: 1.5, n: 0, spin: 0 }; },
  holds: (m, id) => m.g.c.some(c => c.h === id),
  step(m, act) {
    const g = m.g, al = act.filter(alive), want = m.mutator === 'twins' && al.length >= 4 ? 2 : 1;
    if (g.c.length < want && m.t > g.next && al.length > 1) {
      const p = pickOne(m, al.filter(q => !crab.holds(m, q.id))); if (p) { g.c.push({ id: ++g.n, h: p.id, x: p.ent.x, z: p.ent.z, y: 2.2, vx: 0, vz: 0, vy: 0, f: 7 + m.rng() * 3.5, from: null }); p.ent.cd = 0.8; g.next = m.t + 1; m.emit('grab', { id: p.id }); }
    }
    for (const c of g.c) {
      c.f -= DT; const h = c.h && m.get(c.h);
      if (h) {
        const e = h.ent; c.x = e.x; c.z = e.z; c.y = 2.2 + e.y; e.st.hold += DT;
        if (c.f <= 0) { c.dead = true; const by = c.from && m.get(c.from); if (by?.ent && by !== h) by.ent.st.kos++; m.emit('pinch', { id: h.id, x: e.x, z: e.z }); m.toss(h, by === h ? null : by); g.next = m.t + 1.2; }
        continue;
      }
      c.f = Math.max(c.f, 0.5);
      if (c.y > 0) { c.vy -= 16 * DT; c.y = Math.max(0, c.y + c.vy * DT); } else { const q = nearest(al.filter(q => !crab.holds(m, q.id)), c); if (q) { const [x, z] = to(c, q.ent.x, q.ent.z); c.vx = x * 9; c.vz = z * 9; } c.run = true; }
      c.x += c.vx * DT; c.z += c.vz * DT; const r = hyp(c.x, c.z); if (r > m.R0) { c.x *= m.R0 / r; c.z *= m.R0 / r; c.vx *= -0.5; c.vz *= -0.5; }
      const q = al.find(q => (q.id !== c.from || c.run) && !crab.holds(m, q.id) && dist(q.ent, c) < 1.05 && c.y < 2.5 + q.ent.y);
      if (q) {
        const by = c.from && m.get(c.from); c.h = q.id; q.ent.cd = 0.8; q.inp.dash = 0; c.f = Math.max(c.f, 1.6);
        if (by && by !== q && !c.run) { by.ent.st.got++; if (m.mutator === 'swap' && alive(by)) { const a = by.ent, b = q.ent;[a.x, b.x, a.z, b.z] = [b.x, a.x, b.z, a.z]; m.emit('swap', { id: by.id, x: a.x, z: a.z }); } }
        c.run = false; m.emit('grab', { id: q.id });
      }
    }
    g.c = g.c.filter(c => !c.dead);
  },
  press(m, p, k) {
    if (k !== 'throw') return; const c = m.g.c.find(c => c.h === p.id), e = p.ent; if (!c) return;
    let a = e.face; const foes = m.act().filter(q => q !== p && alive(q) && dist(q.ent, e) < 9), ang = q => { const d = Math.atan2(q.ent.x - e.x, q.ent.z - e.z) - a; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
    const q = nearest(foes, e, q => ang(q) * 6 + dist(q.ent, e) * 0.4); let v = 11;
    if (q && ang(q) < 0.6) { const t = dist(q.ent, e) / 11; a = Math.atan2(q.ent.x + q.ent.vx * t * 0.6 - e.x, q.ent.z + q.ent.vz * t * 0.6 - e.z); }
    Object.assign(c, { h: null, from: p.id, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 4, y: 2.2, run: false }); e.st.throws++; m.emit('throw', { id: p.id });
  },
  bot(m, p, act) {
    const e = p.ent, foes = act.filter(q => q !== p && alive(q)); if (!foes.length) return [0, 0];
    if (crab.holds(m, p.id)) {
      const q = nearest(foes, e), d = dist(q.ent, e), a = Math.atan2(q.ent.x - e.x, q.ent.z - e.z) - e.face;
      return [...to(e, q.ent.x + q.ent.vx * 0.3, q.ent.z + q.ent.vz * 0.3), d < 6 && Math.cos(a) > 0.86 && m.rng() < 0.12 + p.ai.skill * 0.3];
    }
    const h = m.g.c.map(c => c.h ? m.get(c.h).ent : c), n = nearest(h, e);
    if (!n || dist(n, e) > 9) return best(e, (x, z) => -wallCost(x, z, m.R0) - hyp(x, z) * 0.05 - Math.min(...foes.map(q => -Math.min(3, hyp(q.ent.x - x, q.ent.z - z)))) * 0.3);
    return [...best(e, (x, z) => Math.min(...h.map(c => hyp(c.x - x, c.z - z))) - wallCost(x, z, m.R0)), dist(n, e) < 3.5 && m.rng() < 0.12];
  },
  view: m => ({ c: m.g.c.map(c => [c.id, c.h || 0, r2(c.x), r2(c.z), r2(c.y), r2(c.f)]) }),
};

/* Стіна росте за кожним. Точки лежать у сітці, щоб швидко шукати сусідів */
const CELL = 1, key = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
const trail = {
  size: 2.5, time: 90, elim: true, edge: m => m.mutator === 'portal' ? Infinity : m.R0 + 0.4, bump: false,
  setup(m, act) { m.g = { p: new Map(), grid: new Map(), n: 0 }; for (const q of act) { q.ent.face += Math.PI / 2; q.ent.lx = q.ent.x; q.ent.lz = q.ent.z; q.ent.run = 0; } },
  hit(m, x, z, id, now, R = 0.52) {
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of m.g.grid.get(key(x + i * CELL, z + j * CELL)) || []) if (hyp(q.x - x, q.z - z) < R && (q.id !== id || now - q.t > 0.5)) return q; return null;
  },
  drop(m, list) { if (!list.length) return; for (const q of list) { m.g.p.delete(q.n); const c = m.g.grid.get(q.c); c.splice(c.indexOf(q), 1); } m.emit('trx', { n: list.map(q => q.n) }); },
  step(m, act) {
    const g = m.g;
    for (const p of act) {
      const e = p.ent; if (!alive(p)) continue;
      const d = hyp(e.x - e.lx, e.z - e.lz);
      if (d > 0.42) {
        e.run += Math.min(d, 1); if (e.y <= 0.2 && e.run % 8 > 1.5 && m.t > 1) { const q = { n: ++g.n, id: p.id, x: e.lx, z: e.lz, t: m.t, a: e.face }; q.c = key(q.x, q.z); g.p.set(q.n, q); if (!g.grid.has(q.c)) g.grid.set(q.c, []); g.grid.get(q.c).push(q); m.emit('tr', { n: q.n, id: p.id, x: r2(q.x), z: r2(q.z), a: r2(q.a) }); }
        e.lx = e.x; e.lz = e.z;
      }
      if (e.y < 0.75) { const q = trail.hit(m, e.x, e.z, p.id, m.t); if (q) { const by = q.id !== p.id ? m.get(q.id) : null; if (by) by.ent.st.kos++; m.emit('crash', { id: p.id, x: e.x, z: e.z }); m.toss(p, by); } }
      if (e.fall) trail.drop(m, [...g.p.values()].filter(q => q.id === p.id));
    }
    { const old = [], life = m.mutator === 'melt' ? 4 : 13; for (const q of g.p.values()) { if (m.t - q.t < life) break; old.push(q); } trail.drop(m, old); }
  },
  bot(m, p) {
    const e = p.ent, R = m.mutator === 'portal' ? Infinity : m.R0 - 0.7; let b = -1, bi = 0, front = 9;
    for (const i of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      let a = e.face, x = e.x, z = e.z, L = 0; for (; L < 7; L += 0.45) { a += clamp(i * 0.42 - (a - e.face), -0.32, 0.32); x += Math.sin(a) * 0.45; z += Math.cos(a) * 0.45; if (hyp(x, z) > R || (L > 0.3 && trail.hit(m, x, z, p.id, m.t, 0.85))) break; }
      if (!i) front = L; const s = L - Math.abs(i) * 0.12 - (i === p.ai.li ? -0.3 : 0) + m.rng() * (1 - p.ai.skill) * 0.7 - Math.max(0, hyp(x, z) - m.R0 * 0.75) * 0.25; if (s > b) { b = s; bi = i; }
    }
    p.ai.li = bi; const a = e.face + bi * 0.42; return [Math.sin(a), Math.cos(a), b < 3 && front < 1.7 && front > 0.2 && hyp(e.x + Math.sin(e.face) * 4, e.z + Math.cos(e.face) * 4) < R];
  },
  full: m => ({ trail: [...m.g.p.values()].map(q => [q.n, q.id, r2(q.x), r2(q.z), r2(q.a)]) }),
};

/* Крижина хилиться від ваги, риба з'їжджає */
const plate = {
  power: 1.35, sink: -3.4, time: 45, respawn: 2, edge: m => m.R0 + 0.35,
  setup(m) { m.g = { t: [0, 0], v: [0, 0], f: [], n: 0, next: 0.4, gold: 6, w: m.mutator === 'walrus' ? { x: 0, z: 0, face: 0, to: spot(m, m.R0 * 0.7) } : null }; },
  fish(m, k, at) { const s = at || spot(m, m.R0 * 0.6); m.g.f.push({ id: ++m.g.n, k, x: s.x, z: s.z, vx: 0, vz: 0, t: m.t }); },
  step(m, act) {
    const g = m.g, al = act.filter(alive), w = g.w; let sx = 0, sz = 0;
    for (const p of al) { const k = p.ent.sq > 0 ? 3.5 : 1; sx += p.ent.x * k; sz += p.ent.z * k; }
    if (w) { if (dist(w, w.to) < 1) w.to = spot(m, m.R0 * 0.75); const [x, z] = to(w, w.to.x, w.to.z); w.x += x * 2.6 * DT; w.z += z * 2.6 * DT; w.face = Math.atan2(x, z); sx += w.x * 5; sz += w.z * 5; for (const p of al) { const e = p.ent, d = dist(e, w); if (d < 1.9 && d > 0 && e.y < 1) { const nx = (e.x - w.x) / d, nz = (e.z - w.z) / d; e.x = w.x + nx * 1.9; e.z = w.z + nz * 1.9; const v = e.vx * nx + e.vz * nz; if (v < 2) { e.vx += nx * (2 - v); e.vz += nz * (2 - v); } } } }
    [sx, sz].forEach((s, i) => { g.v[i] += ((clamp(s * 0.0095, -0.26, 0.26) - g.t[i]) * 9 - g.v[i] * 3.2) * DT; g.t[i] += g.v[i] * DT; });
    if (m.t > g.next && g.f.length < 9) { plate.fish(m, 0); g.next = m.t + 0.75; }
    if (m.mutator === 'gold' && m.t > g.gold) { plate.fish(m, 1); g.gold = m.t + 8; }
    if (m.mutator === 'puffer' && m.t > (g.puff ??= 3)) { g.puff = m.t + 2.6; if (g.f.filter(f => f.k === 2).length < 3) plate.fish(m, 2); }
    const A = 15, d = Math.exp(-0.55 * DT);
    for (const f of g.f) {
      f.vx = (f.vx + g.t[0] * A * DT) * d; f.vz = (f.vz + g.t[1] * A * DT) * d; f.x += f.vx * DT; f.z += f.vz * DT;
      if (hyp(f.x, f.z) > m.R0) { f.dead = 1; m.emit('plop', { x: f.x, z: f.z }); continue; }
      const p = m.t - f.t > 0.45 && al.find(p => p.ent.y < 0.6 && dist(p.ent, f) < 1.1);
      if (p && f.k === 2) {      // фугу вибухає й розкидає всіх поруч
        f.dead = 1; add(m, p, -2); p.ent.st.bad++; m.emit('puffer', { id: p.id, x: f.x, z: f.z });
        for (const q of al) { const l = dist(q.ent, f); if (l < 3.4) { const k = 13 * (1 - l / 5) / (l || 1); q.ent.vx += (q.ent.x - f.x) * k; q.ent.vz += (q.ent.z - f.z) * k; if (q !== p) { q.ent.hitBy = p.id; q.ent.hitT = m.t; } } }
      } else if (p) { f.dead = 1; add(m, p, f.k ? 5 : 1); p.ent.st.fish++; m.emit('eat', { id: p.id, x: f.x, z: f.z, n: f.k ? 5 : 1 }); }
    }
    g.f = g.f.filter(f => !f.dead);
  },
  onDrop(m, p) { add(m, p, -2); p.ent.st.falls++; },
  bot(m, p, act) {
    const e = p.ent, g = m.g, fx = e.x + e.vx * 0.5, fz = e.z + e.vz * 0.5, fr = hyp(fx, fz);
    if (fr > m.R0 - 1.5) return [-fx / fr, -fz / fr];
    const foe = nearest(act.filter(q => q !== p && alive(q)), e), fd = foe && dist(foe.ent, e), fo = foe && hyp(foe.ent.x, foe.ent.z);
    if (foe && fd < 2.6 && e.cd <= 0 && fo > m.R0 * 0.55 && fo > fr && m.rng() < p.ai.skill * 0.35) return [...to(e, foe.ent.x, foe.ent.z), true];
    const pf = nearest(g.f.filter(f => f.k === 2), e); if (pf && dist(pf, e) < 2 && p.ai.skill > 0.6) { const [x, z] = to(e, pf.x, pf.z); return [-x, -z]; }
    const f = nearest(g.f.filter(f => f.k !== 2), e, f => dist(f, e) - (f.k ? 7 : 0) + Math.max(0, hyp(f.x + f.vx, f.z + f.vz) - m.R0 + 1) * 3 + (f.id * p.id % 5) * 0.5 - (f.id === p.ai.fish ? 2.5 : 0)); if (!f) return to(e, 0, 0); p.ai.fish = f.id;
    const k = Math.min(1.2, dist(f, e) / 7); return [...to(e, clamp(f.x + f.vx * k, -m.R0 + 2, m.R0 - 2), clamp(f.z + f.vz * k, -m.R0 + 2, m.R0 - 2)), dist(f, e) > 4 && fr < m.R0 * 0.5 && m.rng() < 0.05];
  },
  view: m => ({ t: m.g.t.map(v => Math.round(v * 1e3) / 1e3), f: m.g.f.map(f => [f.id, f.k, r2(f.x), r2(f.z)]), w: m.g.w ? [[1, 0, r2(m.g.w.x), r2(m.g.w.z), r2(m.g.w.face)]] : [] }),
};

/* Кулі ростуть, коли котяться */
export const ballPts = r => clamp(1 + Math.floor((r - 0.6) / 0.24), 1, 5);
const snowball = {
  time: 50,
  setup(m, act) {
    const g = m.g = { b: [], n: 0, nest: {}, sun: [], add: [] }; act.forEach((p, i) => { const a = i / act.length * 6.283; g.nest[p.id] = [Math.sin(a) * m.R0 * 0.8, Math.cos(a) * m.R0 * 0.8]; Object.assign(p.ent, { x: Math.sin(a) * m.R0 * 0.62, z: Math.cos(a) * m.R0 * 0.62, face: a + Math.PI }); });
    if (m.mutator === 'sun') { const a = m.rng() * 6; for (let i = 0; i < 3; i++) g.sun.push([r2(Math.sin(a + i * 2.09) * m.R0 * 0.45), r2(Math.cos(a + i * 2.09) * m.R0 * 0.45), 1.9]); }
    for (let i = 0; i < act.length; i++) snowball.ball(m);
  },
  ball(m) { const s = spot(m, m.R0 * 0.36); m.g.b.push({ id: ++m.g.n, x: s.x, z: s.z, vx: 0, vz: 0, r: 0.6, t: m.t }); },
  step(m, act) {
    const g = m.g; g.add = g.add.filter(t => m.t < t || (snowball.ball(m), false));
    for (const b of g.b) {
      if (m.mutator === 'hill') { b.vx += b.x / m.R0 * 3 * DT; b.vz += b.z / m.R0 * 3 * DT; }
      const d = Math.exp(-0.95 * DT); b.vx *= d; b.vz *= d; b.x += b.vx * DT; b.z += b.vz * DT;
      b.r = Math.min(1.75, b.r + hyp(b.vx, b.vz) * DT * 0.05); for (const s of g.sun) if (hyp(b.x - s[0], b.z - s[1]) < s[2]) b.r = Math.max(0.6, b.r - 0.45 * DT);
      const r = hyp(b.x, b.z), R = m.R0 - b.r; if (r > R) { const nx = b.x / r, nz = b.z / r, v = b.vx * nx + b.vz * nz; b.x = nx * R; b.z = nz * R; if (v > 0) { b.vx -= nx * v * 1.5; b.vz -= nz * v * 1.5; } }
      for (const p of act) { const e = p.ent, d = dist(e, b), q = d - b.r - PR; if (q >= 0 || !d) continue; const nx = (b.x - e.x) / d, nz = (b.z - e.z) / d, M = 0.5 + b.r * b.r * 0.9; b.x -= nx * q * 0.8; b.z -= nz * q * 0.8; e.x += nx * q * 0.2; e.z += nz * q * 0.2; const v = (e.vx - b.vx) * nx + (e.vz - b.vz) * nz; if (v > 0) { const j = 1.25 * v / (1 + M); b.vx += nx * j; b.vz += nz * j; e.vx -= nx * j * M * 0.7; e.vz -= nz * j * M * 0.7; b.by = p.id; if (e.dashT > 0) { b.vx += nx * 4 / M; b.vz += nz * 4 / M; e.dashT = 0; m.emit('thump', { x: b.x, z: b.z }); } } }
      for (const [id, n] of Object.entries(g.nest)) if (hyp(b.x - n[0], b.z - n[1]) < 1.35 && m.t - b.t > 0.5) { const p = m.get(+id), v = ballPts(b.r); b.dead = 1; add(m, p, v); p.ent.st.balls++; p.ent.st.big = Math.max(p.ent.st.big, v); m.emit('goal', { id: p.id, x: b.x, z: b.z, v }); g.add.push(m.t + 1); break; }
    }
    for (let i = 0; i < g.b.length; i++) for (let j = i + 1; j < g.b.length; j++) { const a = g.b[i], b = g.b[j], d = dist(a, b), q = a.r + b.r - d; if (q <= 0 || !d || a.dead || b.dead) continue; if (m.mutator === 'glue') { a.r = Math.min(1.75, Math.cbrt(a.r ** 3 + b.r ** 3)); a.x = (a.x + b.x) / 2; a.z = (a.z + b.z) / 2; b.dead = 1; g.add.push(m.t + 1.5); m.emit('thump', { x: a.x, z: a.z }); continue; } const nx = (b.x - a.x) / d, nz = (b.z - a.z) / d; a.x -= nx * q / 2; a.z -= nz * q / 2; b.x += nx * q / 2; b.z += nz * q / 2; const v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (v > 0) { a.vx -= nx * v * 0.8; a.vz -= nz * v * 0.8; b.vx += nx * v * 0.8; b.vz += nz * v * 0.8; } }
    g.b = g.b.filter(b => !b.dead);
  },
  bot(m, p) {
    const e = p.ent, n = m.g.nest[p.id], ai = p.ai, val = b => dist(b, e) + hyp(b.x - n[0], b.z - n[1]) * 0.5 - b.r * 3 + (b.by && b.by !== p.id ? 2 : 0) - (b.id === ai.ball ? 2.5 : 0);
    const b = nearest(m.g.b, e, val); if (!b) return to(e, n[0] * 0.6, n[1] * 0.6); ai.ball = b.id;
    let dx = n[0] - b.x, dz = n[1] - b.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    const bx = b.x - e.x, bz = b.z - e.z, bl = hyp(bx, bz) || 1, al = (bx * dx + bz * dz) / bl;
    if (al > 0.82) { const side = bx * dz - bz * dx; return [bx / bl + dz * side * 0.5, bz / bl - dx * side * 0.5, al > 0.96 && bl < b.r + 1.5 && l < 6 && m.rng() < 0.25].map((v, i) => i < 2 ? clamp(v, -1, 1) : v); }
    let tx = b.x - dx * (b.r + 1.4), tz = b.z - dz * (b.r + 1.4); if (al < 0) { const s = bx * dz - bz * dx > 0 ? 1 : -1; tx += -dz * s * -(b.r + 1.3); tz += dx * s * -(b.r + 1.3); }
    const tr = hyp(tx, tz), lim = m.R0 - PR; if (tr > lim) { tx *= lim / tr; tz *= lim / tr; } return to(e, tx, tz);
  },
  view: m => ({ b: m.g.b.map(b => [b.id, 0, r2(b.x), r2(b.z), r2(b.r)]) }),
  full: m => ({ nest: m.g.nest, sun: m.g.sun }),
};

/* По черзі кожен керує косаткою */
const TURN = 15, REST = 3;
const orca = {
  time: 200,
  setup(m, act) { m.g = { order: act.map(p => p.id).sort(() => m.rng() - 0.5), i: -1, h: [], f: [], n: 0, s: null, o: 0 }; orca.turn(m, act); },
  turn(m, act) {
    const g = m.g; g.i++; g.s = null; g.h = []; g.f = []; g.free = m.phase === 'play' ? m.t + REST : 0; g.next = Math.max(m.t, g.free) + 1.5; if (g.i >= g.order.length) { m.over = true; g.i--; return; }
    g.o = g.order[g.i]; g.end = Math.max(m.t, g.free) + TURN; const run = act.filter(p => p.id !== g.o), off = m.rng() * 6.28;
    for (const p of act) { const k = run.indexOf(p), a = off + k / run.length * 6.283, r = k < 0 ? 0 : m.R0 * 0.68; Object.assign(p.ent, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0, vx: 0, vz: 0, vy: 0, fall: false, dead: false, face: a + Math.PI, cd: k < 0 ? 1.6 : 0, dashT: 0, orca: k < 0, giant: 0 }); p.inp.dash = 0; p.ai.x = p.ai.z = 0; }
    if (m.phase === 'play') m.emit('turn', { id: g.o });
  },
  step(m, act) {
    if (m.t < m.g.free) return;      // пауза між чергами
    const g = m.g, O = m.get(g.o), run = act.filter(p => p !== O), al = run.filter(alive);
    if (g.s && (g.s.t -= DT) <= 0) {
      const s = g.s; g.s = null; m.emit('breach', { id: O.id, x: s.x, z: s.z }); g.h.push({ id: ++g.n, x: s.x, z: s.z, r: 1.5, t: m.mutator === 'thin' ? Infinity : m.t + 5 });
      for (const p of al) if (dist(p.ent, s) < 2.35 && p.ent.y < 1) { m.toss(p, O); add(m, O, 2); O.ent.st.caught++; }
    }
    g.h = g.h.filter(h => h.t > m.t);
    for (const p of al) if (alive(p) && p.ent.y <= 0 && g.h.some(h => dist(h, p.ent) < h.r - 0.15)) { p.ent.vx *= 0.2; p.ent.vz *= 0.2; m.drop(p); p.ent.vy = 3; add(m, O, 1); O.ent.st.caught++; }
    if (m.mutator === 'bait' && m.t > g.next) { const s = spot(m, m.R0 * 0.75); g.f.push({ id: ++g.n, ...s }); if (g.f.length > 4) g.f.shift(); g.next = m.t + 1.6; }
    g.f = g.f.filter(f => { const p = al.find(p => alive(p) && dist(p.ent, f) < 1.1); if (p) { add(m, p, 1); m.emit('eat', { id: p.id, x: f.x, z: f.z, n: 1 }); } return !p; });
    const left = run.filter(alive); if (m.t < g.end && left.length) return;
    if (!left.length && !g.wait) { g.wait = m.t + 1.3; return; } if (g.wait && m.t < g.wait) return; g.wait = 0;
    for (const p of left) { add(m, p, 2); p.ent.st.safe++; } orca.turn(m, act);
  },
  press(m, p, k) { if (k === 'strike') { m.g.s = { t: 0.45, x: p.ent.x + p.ent.vx * 0.3, z: p.ent.z + p.ent.vz * 0.3 }; m.emit('rumble', { x: p.ent.x, z: p.ent.z }); } },
  bot(m, p, act) {
    const g = m.g, e = p.ent;
    if (p.id === g.o) { const q = nearest(act.filter(q => q !== p && alive(q)), e); if (!q) return [0, 0]; const R = m.R0 - 1, at = k => [clamp(q.ent.x + q.ent.vx * k, -R, R), clamp(q.ent.z + q.ent.vz * k, -R, R)], [x, z] = at(0.2), [hx, hz] = at(0.45); return [...to(e, x, z), hyp(hx - e.x - e.vx * 0.3, hz - e.z - e.vz * 0.3) < 2.1 && m.rng() < 0.1 + p.ai.skill * 0.25]; }
    const O = m.get(g.o).ent, s = g.s, bad = (x, z) => g.h.reduce((q, h) => q + Math.max(0, h.r + 1.5 - hyp(h.x - x, h.z - z)) * 5, 0), f = g.f.length && nearest(g.f, e);
    return [...best(e, (x, z) => Math.min(5.5, hyp(O.x + O.vx * 0.3 - x, O.z + O.vz * 0.3 - z)) - wallCost(x, z, m.R0) - bad(x, z) - bad((x + e.x) / 2, (z + e.z) / 2) - (f ? hyp(f.x - x, f.z - z) * 0.5 : 0)), !!s && dist(s, e) < 2.6 && m.rng() < p.ai.skill * 0.35];
  },
  bumps: p => !p.ent.orca,
  view: m => ({ o: m.g.o, _z: Math.max(0, Math.ceil(m.g.free - m.t)), _q: m.g.i + 1, _n: m.g.order.length, l: Math.min(TURN, Math.max(0, Math.ceil(m.g.end - m.t))), s: m.g.s ? [r2(m.g.s.x), r2(m.g.s.z), r2(m.g.s.t)] : 0, h: m.g.h.map(h => [h.id, 0, r2(h.x), r2(h.z), h.r]), f: m.g.f.map(f => [f.id, 0, r2(f.x), r2(f.z)]) }),
};

/* Фінал: секунди на вершині */
const peak = {
  sink: -1, time: 50, respawn: 1.8, power: 1.45, edge: m => shoreAt(m.t, m.R0) + 0.4,
  setup(m) { m.g = {}; },
  at(m) { const a = m.rng() * 6.283, r = shoreAt(m.t, m.R0) * 0.82; return { x: Math.sin(a) * r, z: Math.cos(a) * r, face: a + Math.PI }; },
  step(m, act) { const p = nearest(act.filter(p => alive(p) && p.ent.y < 0.4 && hyp(p.ent.x, p.ent.z) < TOP), { x: 0, z: 0 }); m.g.k = p?.id ?? 0; if (p) { const a = Math.floor(p.ent.sc); add(m, p, DT); if (Math.floor(p.ent.sc) > a) m.emit('top', { id: p.id }); } },
  view: m => ({ k: m.g.k || 0 }),
  onDrop(m, p) { p.ent.st.falls++; },
  bot(m, p, act) {
    const e = p.ent, r = hyp(e.x, e.z), foes = act.filter(q => q !== p && alive(q)), up = foes.filter(q => hyp(q.ent.x, q.ent.z) < TOP + 0.8);
    if (r > TOP * 0.8 && r > shoreAt(m.t, m.R0) - 1.6) return [-e.x / r, -e.z / r];
    const q = nearest(up, e); if (!q || dist(q.ent, e) > 5) return to(e, 0, 0);
    const [x, z] = to(e, q.ent.x + q.ent.vx * 0.15 - e.x * 0.25, q.ent.z + q.ent.vz * 0.15 - e.z * 0.25), d = dist(q.ent, e); return [x, z, d < 2.8 && m.t > 1.5 && m.rng() < 0.2 + p.ai.skill * 0.5];
  },
};

import { MORE } from './games2.js';
import { EASY } from './games3.js';
export const GAMES = { shove, crab, trail, plate, snowball, orca, peak };
export const allGames = () => Object.assign(GAMES, MORE, EASY);
