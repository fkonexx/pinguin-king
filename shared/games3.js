// Легкі режими: одна зрозуміла дія, спокійний темп. І «Художник із пам'яті»
import { DT, hyp, clamp } from './physics.js';
import { alive, dist, pickOne, nearest, spot, to, best, wallCost, add, r2 } from './games.js';
import { QUIZ } from './quiz.js';

const shuffle = (m, a) => a.map(v => [m.rng(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const ring = (m, act, r) => act.forEach((p, i) => { const a = i / act.length * 6.283; Object.assign(p.ent, { x: Math.sin(a) * r, z: Math.cos(a) * r, face: a + Math.PI }); });
const row = (act, z, gap = 2.3) => act.forEach((p, i) => Object.assign(p.ent, { x: (i - (act.length - 1) / 2) * gap, z, face: 0 }));
const auto = p => p.bot || !p.online, int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

/* Музичні крижини: грає музика, гуляємо; стихла — займи вільне коло */
const chairs = {
  time: 200, N: 8,
  setup(m, act) { ring(m, act, m.R0 * 0.55); m.g = { i: 0, p: 0, c: [], t: {}, end: 5 }; },
  step(m, act) {
    const g = m.g;
    if (g.p === 0 && m.t > g.end) {
      g.p = 1; g.t = {}; g.c = []; const n = Math.max(1, act.length - (m.mutator === 'few' ? 2 : 1)), off = m.rng() * 6.28;
      for (let i = 0; i < n; i++) { const a = off + i / n * 6.283 + m.rng() * 0.5, r = m.R0 * (0.35 + m.rng() * 0.45); g.c.push({ id: i + 1, k: m.mutator === 'gold' && !i ? 1 : 0, x: Math.sin(a) * r, z: Math.cos(a) * r, vx: Math.cos(a) * 3.2, vz: -Math.sin(a) * 3.2 }); }
      g.end = m.t + 6; m.emit('hush', {});
    } else if (g.p === 1) {
      for (const c of g.c) { if (m.mutator === 'drift' && !g.t[c.id]) { c.x += c.vx * DT; c.z += c.vz * DT; const r = hyp(c.x, c.z); if (r > m.R0 - 2) { const q = Math.atan2(-c.x, -c.z) + (m.rng() - 0.5) * 1.6; c.vx = Math.sin(q) * 3.2; c.vz = Math.cos(q) * 3.2; } } if (g.t[c.id]) continue; const p = nearest(act.filter(p => !p.ent.mark && dist(p.ent, c) < 1.15), c); if (p) { g.t[c.id] = p.id; Object.assign(p.ent, { mark: Infinity, x: c.x, z: c.z, vx: 0, vz: 0 }); const v = c.k ? 3 : 1; add(m, p, v); p.ent.st.good++; m.emit('eat', { id: p.id, x: c.x, z: c.z, n: v }); } }
      if (m.t > g.end || g.c.every(c => g.t[c.id])) { g.p = 2; g.end = m.t + 2; for (const p of act) if (!p.ent.mark) { p.ent.st.bad++; m.emit('late', { id: p.id }); } }
    } else if (g.p === 2 && m.t > g.end) { if (++g.i >= chairs.N) { m.over = true; g.i--; return; } g.p = 0; g.c = []; g.end = m.t + 3.5 + m.rng() * 3.5; for (const p of act) p.ent.mark = 0; m.emit('tune', {}); }
  },
  bot(m, p) { const e = p.ent, g = m.g; if (g.p !== 1) { p.ai.re = m.t + 0.35 + (1 - p.ai.skill) * 1.3 + m.rng() * 0.4; const a = Math.atan2(e.x, e.z) + 1.7; return [Math.sin(a) * 0.45, Math.cos(a) * 0.45]; } if (m.t < p.ai.re) return [0, 0]; const c = nearest(g.c.filter(c => !g.t[c.id]), e, c => dist(c, e) - c.k * 2); return c ? [...to(e, c.x + (m.mutator === 'drift' ? c.vx * 0.3 : 0), c.z + (m.mutator === 'drift' ? c.vz * 0.3 : 0)), dist(c, e) > 3 && m.rng() < p.ai.skill * 0.15] : [0, 0]; },
  view: m => ({ c: m.g.c.map(c => [c.id, c.k, r2(c.x), r2(c.z)]), _t: m.g.t, _p: m.g.p, _i: m.g.i + 1 }),
};

/* Рибний дощ: стань під рибу, що падає */
const rain = {
  time: 50,
  setup(m, act) { ring(m, act, m.R0 * 0.5); m.g = { f: [], n: 0, next: 0.5 }; },
  step(m, act) {
    const g = m.g, mu = m.mutator;
    if (m.t > g.next) { g.next = m.t + (mu === 'storm' ? 0.42 : 0.7); const r = m.rng(), s = spot(m, m.R0 - 1.4); g.f.push({ id: ++g.n, k: mu === 'boots' && r < 0.3 ? 2 : mu === 'gold' && r < 0.15 ? 1 : 0, x: s.x, z: s.z, h: 1 }); }
    for (const f of g.f) { f.h -= DT / 2.3; if (f.h > 0) continue; f.dead = 1; const p = nearest(act.filter(p => dist(p.ent, f) < 1.55), f); if (!p) { m.emit('plop', { x: f.x, z: f.z, dry: 1 }); continue; } const v = [1, 5, -1][f.k]; add(m, p, v); if (v > 0) { p.ent.st.fish++; m.emit('eat', { id: p.id, x: f.x, z: f.z, n: v }); } else { p.ent.st.bad++; m.emit('boot', { id: p.id, x: f.x, z: f.z }); } }
    g.f = g.f.filter(f => !f.dead);
  },
  bot(m, p, act) { const e = p.ent, L = m.g.f.filter(f => f.k !== 2 && dist(f, e) < f.h * 2.3 * 5.5 + 1.2), f = nearest(L, e, f => f.h * 6 + dist(f, e) * 0.5 - f.k * 6 + act.filter(q => q !== p && dist(q.ent, f) < dist(e, f)).length * 2.5 + (f.id * p.id % 3)); return f ? [...to(e, f.x, f.z).map(v => v * (0.6 + p.ai.skill * 0.4)), dist(f, e) > 4 && f.h < 0.45 && m.rng() < p.ai.skill * 0.15] : [0, 0]; },
  view: m => ({ f: m.g.f.map(f => [f.id, f.k, r2(f.x), r2(f.z), r2(f.h)]) }),
};

/* Подарунки: підбери й віднеси під свою ялинку */
const gifts = {
  time: 55,
  setup(m, act) { ring(m, act, m.R0 * 0.6); m.g = { b: [], n: 0, tree: {} }; act.forEach(p => { const a = Math.atan2(p.ent.x, p.ent.z); m.g.tree[p.id] = [r2(Math.sin(a) * m.R0 * 0.84), r2(Math.cos(a) * m.R0 * 0.84)]; }); for (let i = 0; i < Math.max(2, Math.ceil(act.length / 2)); i++) gifts.put(m); },
  put(m) { const s = spot(m, m.R0 * 0.55); m.g.b.push({ id: ++m.g.n, k: m.mutator === 'big' && m.rng() < 0.3 ? 1 : 0, x: s.x, z: s.z }); },
  step(m, act) {
    const g = m.g;
    for (const p of act) {
      const e = p.ent, t = g.tree[p.id];
      if (!e.has) { const b = nearest(g.b.filter(b => dist(b, e) < 1.25), e); if (b) { g.b = g.b.filter(q => q !== b); e.has = b.k + 1; e.gift = b.id % 5; m.emit('grabf', { id: p.id, x: b.x, z: b.z }); } }
      else if (hyp(e.x - t[0], e.z - t[1]) < 2) { const v = m.mutator === 'luck' ? 1 + Math.floor(m.rng() * 5) : e.has === 2 ? 3 : 1; e.has = 0; add(m, p, v); e.st.good++; e.st.best = Math.max(e.st.best, v); m.emit('goal', { id: p.id, x: t[0], z: t[1], v }); gifts.put(m); }
    }
  },
  bot(m, p, act) { const e = p.ent, t = m.g.tree[p.id], k = 0.62 + p.ai.skill * 0.35; if (e.has) return to(e, t[0], t[1]).map(v => v * k); const b = nearest(m.g.b, e, b => dist(b, e) - b.k * 2 + (b.id * p.id % 4)); void act; return b ? [...to(e, b.x, b.z).map(v => v * k), dist(b, e) > 3 && m.rng() < p.ai.skill * 0.08] : [0, 0]; },
  view: m => ({ b: m.g.b.map(b => [b.id, b.k, r2(b.x), r2(b.z)]), _c: m.act().filter(p => p.ent.has).map(p => [p.id, 'gift', p.ent.gift + (p.ent.has === 2 ? 10 : 0)]) }), full: m => ({ tree: m.g.tree }),
};

/* Кегельбан: стрілка гойдається, натисни вчасно */
const AIMT = 7, ROLL = 3.6;
export const aimAt = (u, i, mut) => Math.sin(u * (mut === 'fast' ? 3 : 1.9) + i * 1.3);
const bowling = {
  time: 200, N: 5, bump: false,
  setup(m, act) { act.forEach((p, i) => Object.assign(p.ent, { lane: r2((i - (act.length - 1) / 2) * 2.5) })); m.g = { i: 0, t0: 0, r: {} }; bowling.rack(m, act); },
  rack(m, act) { m.g.t0 = m.t; m.g.r = {}; m.g.roll = 0; for (const p of act) { Object.assign(p.ent, { x: -10.5, z: p.ent.lane, vx: 0, vz: 0, face: Math.PI / 2 }); p.ai.go = 1 + m.rng() * 4; p.ai.er = (m.rng() - 0.5) * 2 * (1.5 - p.ai.skill) * 0.95; } },
  act(m, p, v) { const g = m.g; if (g.roll || g.r[p.id] != null || !(Math.abs(v) <= 1)) return; const o = Math.abs(v) * (m.mutator === 'wide' ? 0.6 : 1); g.r[p.id] = [r2(v), clamp(Math.round(10.6 - o * 9.5), 0, 10)]; m.emit('bid', { id: p.id }); },
  step(m, act) {
    const g = m.g, u = m.t - g.t0;
    if (!g.roll) { for (const p of act) if (auto(p) && g.r[p.id] == null && u > p.ai.go) bowling.act(m, p, clamp(p.ai.er, -1, 1)); if (u > AIMT) for (const p of act) if (g.r[p.id] == null) bowling.act(m, p, r2(0.7)); if (act.every(p => g.r[p.id] != null)) { g.roll = m.t + 0.5; m.emit('rollb', {}); } return; }
    const k = clamp((m.t - g.roll) / 1.3, 0, 1); for (const p of act) { const e = p.ent, [o] = g.r[p.id]; e.x = -10.5 + k * k * 19.5; e.z = e.lane + o * k * 0.95; e.dashT = k > 0 && k < 1 ? 0.1 : 0; }
    if (k === 1 && !g.paid) { g.paid = 1; for (const p of act) { const n = g.r[p.id][1], v = n * (m.mutator === 'last' && g.i === bowling.N - 1 ? 2 : 1); add(m, p, v); p.ent.st.balls += n; if (n === 10) p.ent.st.good++; p.ent.st.best = Math.max(p.ent.st.best, n); m.emit('pins', { id: p.id, x: p.ent.x, z: p.ent.z, n: v, s: n === 10 ? 1 : 0 }); } }
    if (m.t - g.roll > ROLL) { g.paid = 0; if (++g.i >= bowling.N) { m.over = true; g.i--; return; } bowling.rack(m, act); m.emit('rack', {}); }
  },
  bot: () => [0, 0],
  view: m => ({ _r: m.g.r, _z: r2(m.g.t0), _u: m.g.roll ? -1 : r2(m.t - m.g.t0), _i: m.g.i + 1, _k: m.g.roll ? r2(m.t - m.g.roll) : 0 }), full: m => ({ lane: Object.fromEntries(m.act().map(p => [p.id, p.ent.lane])) }),
};

/* Тюленячі перегони: тисни, коли повзунок у зеленому */
export const needle = (t, mut) => Math.sin(t * (mut === 'fast' ? 4.2 : 2.9)), zoneW = mut => mut === 'narrow' ? 0.17 : 0.32;
const derby = {
  time: 60, bump: false,
  setup(m, act) { act.forEach((p, i) => { const z = r2((i - (act.length - 1) / 2) * 2.3); Object.assign(p.ent, { x: -11, z, face: Math.PI / 2, tx: -11, last: -1 }); }); m.g = {}; },
  act(m, p, v) { const e = p.ent; if (e.fin || ![0, 1, 2].includes(v) || m.t - e.last < 0.25) return; e.last = m.t; e.st.shots++; if (v) e.st.good++; e.tx += [0.25, 1.15, m.mutator === 'turbo' ? 3 : 1.7][v]; m.emit('push', { id: p.id, v }); },
  step(m, act) {
    for (const p of act) {
      const e = p.ent; if (e.fin) continue; if (m.mutator === 'back') e.tx = Math.max(-11, e.tx - 0.22 * DT); e.x += (e.tx - e.x) * (1 - Math.exp(-3.5 * DT));
      if (auto(p)) { const a = Math.abs(needle(m.t, m.mutator)); if (a < 0.4 && !p.ai.did) { p.ai.did = 1; const r = m.rng(); if (r < 0.35 + p.ai.skill * 0.45) derby.act(m, p, r < 0.06 + p.ai.skill * 0.14 ? 2 : 1); } else if (a > 0.7) p.ai.did = 0; }
      const k = clamp(Math.floor((e.x + 11) / 22 * 100), 0, 99); if (k > e.sc) e.sc = k; if (e.x > 10.8) { e.fin = true; e.sc = 100; e.scT = m.t; e.outT = m.t; m.emit('fin', { id: p.id, x: e.x, z: e.z }); }
    }
    const n = act.filter(p => p.ent.fin).length; if (n >= act.length - 1 && n) { m.g.stop ??= m.t + 3; if (m.t > m.g.stop || n === act.length) m.over = true; }
  },
  bot: () => [0, 0], view: () => ({}),
};

/* Відчуй час: зупини годинник точно в потрібну мить */
const clock = {
  time: 200, bump: false,
  setup(m, act) { row(act, 2.5); m.g = { q: shuffle(m, m.mutator === 'long' ? [8, 10, 12, 9, 11] : m.mutator === 'half' ? [3.5, 5.5, 6.5, 4.5, 2.5] : [3, 5, 7, 4, 6]), i: 0, t0: 1.5, r: {}, show: 0 }; },
  act(m, p, v) { const g = m.g; if (g.show || g.r[p.id] != null || !(v >= 0 && v < 30) || Math.abs(m.t - g.t0 - v) > 2.5) return; g.r[p.id] = r2(v); m.emit('bid', { id: p.id }); },
  step(m, act) {
    const g = m.g, T = g.q[g.i], u = m.t - g.t0;
    if (!g.show) { for (const p of act) if (auto(p) && g.r[p.id] == null) { p.ai.at ??= T + (m.rng() - 0.5) * (2.3 - p.ai.skill * 1.7); if (u >= p.ai.at) clock.act(m, p, u); } if (act.every(p => g.r[p.id] != null) || u > T + 4) { g.show = m.t; const L = act.map(p => [Math.abs((g.r[p.id] ?? 99) - T), p]).sort((a, b) => a[0] - b[0]); g.pt = {}; L.forEach(([d, p], i) => { const v = d > 50 ? 0 : [3, 2, 1][i] || 0, x = d <= 0.1 ? 2 : 0; g.pt[p.id] = v + x; if (v + x) { add(m, p, v + x); m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v + x }); } if (!i) p.ent.st.good++; if (x) p.ent.st.best++; }); m.emit('lids2', {}); } return; }
    if (m.t - g.show > 4.5) { if (++g.i >= g.q.length) { g.i--; m.over = true; return; } g.r = {}; g.show = 0; g.t0 = m.t + 1.5; for (const p of act) p.ai.at = undefined; }
  },
  bot: () => [0, 0],
  view: m => ({ _T: m.g.q[m.g.i], _i: m.g.i + 1, _n: m.g.q.length, _z: m.g.t0, _h: m.g.show ? 1 : 0, _r: m.g.show ? m.g.r : 0, _p: m.g.show ? m.g.pt : 0, _d: Object.keys(m.g.r).map(Number) }),
};

/* Знайди пару: у кожного свої картки */
const memory = {
  time: 60, bump: false,
  setup(m, act) { row(act, 4.6); m.g = { d: [] }; const n = m.mutator === 'big' ? 8 : 6; for (let i = 0; i < 8; i++) { const k = shuffle(m, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, n); m.g.d.push(shuffle(m, [...k, ...k])); } for (const p of act) p.ent.got = new Set(); },
  act(m, p, v) { const n = m.mutator === 'big' ? 8 : 6, e = p.ent; if (v === -1) { e.st.bad++; return; } if (!int(v, 8 * 8) || e.got.has(v) || Math.floor(v / 8) > Math.floor(e.got.size / n)) return; e.got.add(v); add(m, p, 1); e.st.good++; if (e.got.size % n === 0) { add(m, p, 2); e.st.best++; m.emit('goal', { id: p.id, x: p.ent.x, z: p.ent.z, v: 2 }); } else m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: 1 }); },
  step(m, act) { const n = m.mutator === 'big' ? 8 : 6; for (const p of act) if (auto(p)) { p.ai.at ??= 3 + m.rng() * 3; if (m.t > p.ai.at) { p.ai.at = m.t + 4 + m.rng() * 4 + (1 - p.ai.skill) * 5 - (p.ent.got.size % n) * 0.35; const b = Math.floor(p.ent.got.size / n); for (let k = 0; k < 8; k++) if (m.g.d[b]?.includes(k) && !p.ent.got.has(b * 8 + k)) { memory.act(m, p, b * 8 + k); break; } } } },
  bot: () => [0, 0], view: () => ({}), full: m => ({ deck: m.g.d }),
};

/* Знайди зайвого */
const odd = {
  time: 50, bump: false,
  setup(m, act) { row(act, 4.6); const L = []; for (let i = 0; i < 60; i++) { const n = m.mutator === 'many' ? 24 : i < 4 ? 8 : 12, a = Math.floor(m.rng() * 9), w = Math.floor(m.rng() * 4); L.push([n, Math.floor(m.rng() * n), a, w, (a + 2 + Math.floor(m.rng() * 5)) % 9]); } m.g = { L }; for (const p of act) p.ent.at = 0; },
  act(m, p, v) { const e = p.ent; if (!v || v.i !== e.at || !m.g.L[e.at]) return; if (v.k === m.g.L[e.at][1]) { e.at++; add(m, p, 1); e.st.good++; m.emit('eat', { id: p.id, x: e.x, z: e.z, n: 1 }); } else { e.st.bad++; } },
  step(m, act) { for (const p of act) if (auto(p)) { p.ai.at ??= 2 + m.rng() * 2; if (m.t > p.ai.at) { const q = m.g.L[p.ent.at]; p.ai.at = m.t + (m.mutator === 'many' ? 3.2 : 2.3) + m.rng() * 2 + (1 - p.ai.skill) * 2.4; odd.act(m, p, { i: p.ent.at, k: m.rng() < 0.9 ? q[1] : -1 }); } } },
  bot: () => [0, 0], view: m => ({ _a: m.act().map(p => [p.id, p.ent.at]) }), full: m => ({ odd: m.g.L }),
};

/* Де рибка: відра міняють місцями. Рух рахується від часу, тож у всіх однаковий */
export const LIFT = 2.2;
// Що більше відер, то вони менші й ближче одне до одного
export const cupGap = n => [4.2, 4.2, 4.2, 4.2, 4.2, 3.5, 3, 2.7, 2.4][n], cupX = (i, n) => (i - (n - 1) / 2) * cupGap(n);
// sw: кроки, у кожному одна чи дві пари [місце, місце, обманка]
export function cupsAt(u, sw, d, n) {
  const at = Array.from({ length: n }, (_, i) => i), P = at.map(i => [cupX(i, n), 0]), k = Math.floor(Math.max(0, u - LIFT) / d);
  for (const step of sw.slice(0, k)) for (const [a, b, f] of step) if (!f) [at[a], at[b]] = [at[b], at[a]]; at.forEach((c, i) => { P[c] = [cupX(i, n), 0]; });      // at[місце] = відро
  if (u > LIFT && sw[k]) { const q = (u - LIFT) / d - k, e = q * q * (3 - 2 * q); for (const [a, b, f] of sw[k]) { const A = cupX(a, n), B = cupX(b, n), t = (f ? Math.sin(q * Math.PI) * 0.42 : e) * Math.PI, m = (A + B) / 2, r = (B - A) / 2, h = Math.min(3, 1.5 + r * 0.25); P[at[a]] = [m - Math.cos(t) * r, Math.sin(t) * h]; P[at[b]] = [m + Math.cos(t) * r, -Math.sin(t) * h]; } }
  return { P, at, done: u >= LIFT + sw.length * d };
}
const cups = {
  time: 200, N: 6, bump: false,
  setup(m, act) { m.g = { i: 0 }; cups.deal(m, act); },
  deal(m, act) {
    const g = m.g, n = [4, 5, 5, 6, 6, 7][g.i] + (m.mutator === 'more' ? 1 : 0); row(act, 5.2); Object.assign(g, { n, t0: m.t, f: Math.floor(m.rng() * n), c: {}, first: 0, show: 0, sw: [], d: (0.62 - g.i * 0.04) * (m.mutator === 'fast' ? 0.75 : 1) });
    for (let i = 0; i < 6 + g.i; i++) { const q = shuffle(m, Array.from({ length: n }, (_, k) => k)), one = (a, b) => [Math.min(a, b), Math.max(a, b), m.mutator === 'feint' && m.rng() < 0.4 ? 1 : 0]; g.sw.push(g.i > 1 && m.rng() < 0.5 ? [one(q[0], q[1]), one(q[2], q[3])] : [one(q[0], q[1])]); }
    g.d = r2(g.d); g.open = m.t + LIFT + g.sw.length * g.d; g.end = g.open + 9; g.ok = cupsAt(1e4, g.sw, g.d, n).at.indexOf(g.f); for (const p of act) p.ai.at = g.open + 0.8 + m.rng() * 3.5;
  },
  act(m, p, v) { const g = m.g; if (g.show || m.t < g.open - 0.4 || g.c[p.id] != null || !int(v, g.n)) return; g.c[p.id] = v; if (v === g.ok) g.first ||= p.id; m.emit('bid', { id: p.id }); },
  step(m, act) {
    const g = m.g; if (m.t < g.open) return;
    if (!g.show) { for (const p of act) if (auto(p) && g.c[p.id] == null && m.t > p.ai.at) cups.act(m, p, m.rng() < 0.45 + p.ai.skill * 0.42 - g.i * 0.07 ? g.ok : Math.floor(m.rng() * g.n)); if (m.t < g.end && !act.every(p => g.c[p.id] != null)) return; g.show = m.t; m.emit('lids', {}); return; }
    const u = m.t - g.show, w = 1 - Math.exp(-6 * DT), X = i => cupX(i, g.n);
    for (const p of act) { const v = g.c[p.id], e = p.ent; if (v == null) continue; const same = act.filter(q => g.c[q.id] === v), k = same.indexOf(p) - (same.length - 1) / 2; e.x += (X(v) + k * 1.1 - e.x) * w; e.z += (3.1 - e.z) * w; }
    if (u > 1.2 && !g.paid) { g.paid = 1; for (const p of act) if (g.c[p.id] === g.ok) { const v = g.first === p.id ? 3 : 2; add(m, p, v); p.ent.st.good++; if (v === 3) p.ent.st.best++; m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v }); } else p.ent.st.bad++; }
    if (u > 4) { g.paid = 0; if (++g.i >= cups.N) { g.i--; m.over = true; return; } cups.deal(m, act); m.emit('deal', { i: g.i }); }
  },
  bot: () => [0, 0],
  view(m) { const g = m.g; return { _i: g.i + 1, _z: r2(g.t0), _sw: g.sw, _dd: g.d, _n: g.n, _f: g.f, _h: g.show ? r2(m.t - g.show) : 0, _ok: g.show ? g.ok : -1, _d: Object.keys(g.c).map(Number), _pk: g.show ? g.c : 0 }; },
};

/* Вікторина */
const quiz = {
  time: 200, bump: false, N: 7,
  setup(m, act) { row(act, 3.6); m.g = { q: shuffle(m, QUIZ.map((_, i) => i)).slice(0, quiz.N).map(i => [i, shuffle(m, [0, 1, 2, 3])]), i: 0, c: {}, end: 0, show: 0, t0: 0 }; quiz.ask(m, act); },
  ask(m, act) { const g = m.g; g.c = {}; g.first = 0; g.show = 0; g.t0 = m.t; g.end = m.t + (m.mutator === 'fast' ? 8 : 15); for (const p of act) p.ai.at = m.t + 2.5 + m.rng() * 5; },
  act(m, p, v) { const g = m.g; if (g.show || g.c[p.id] != null || !int(v, 4)) return; g.c[p.id] = v; if (g.q[g.i][1][v] === 0) { p.ent.quick = g.first ? 0 : 1; g.first ||= p.id; } m.emit('bid', { id: p.id }); },
  step(m, act) {
    const g = m.g, ok = g.q[g.i][1].indexOf(0); if (!g.show) { for (const p of act) if (auto(p) && g.c[p.id] == null && m.t > p.ai.at) quiz.act(m, p, m.rng() < 0.3 + p.ai.skill * 0.5 ? ok : Math.floor(m.rng() * 4)); if (m.t < g.end && !act.every(p => g.c[p.id] != null)) return;
      g.show = m.t; for (const p of act) { if (g.c[p.id] === ok) { const v = (m.mutator === 'speed' ? (g.first === p.id ? 4 : 1) : g.first === p.id ? 3 : 2) * (m.mutator === 'double' && g.i % 3 === 2 ? 2 : 1); add(m, p, v); p.ent.st.good++; if (g.first === p.id) p.ent.st.best++; m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v }); } else p.ent.st.bad++; } m.emit('answer', { ok }); return; }
    if (m.t - g.show > 4) { if (++g.i >= quiz.N) { g.i--; m.over = true; return; } quiz.ask(m, act); m.emit('deal', { i: g.i }); }
  },
  bot: () => [0, 0],
  view(m) { const g = m.g; return { _q: g.q[g.i], _i: g.i + 1, _e: Math.max(0, Math.ceil(g.end - m.t)), _d: Object.keys(g.c).map(Number), _s: g.show ? 1 : 0, _all: g.show ? g.c : 0 }; },
};

/* Художник із пам'яті: малюнок зникає, відтвори його пальцем */
const circle = (x, y, r, a = 0, b = 360, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
export const FIGS = {
  'Будинок': [[[22, 88], [22, 46], [50, 16], [78, 46], [78, 88], [22, 88]], [[42, 88], [42, 62], [58, 62], [58, 88]]],
  'Човен': [[[14, 62], [86, 62], [70, 84], [30, 84], [14, 62]], [[50, 62], [50, 14], [78, 52], [50, 52]]],
  'Рибка': [[[72, 50], [62, 34], [44, 28], [26, 36], [14, 50], [26, 64], [44, 72], [62, 66], [72, 50], [90, 32], [90, 68], [72, 50]], circle(28, 46, 3, 0, 360, 8)],
  'Серце': [[[50, 86], [22, 58], [14, 38], [22, 22], [36, 20], [50, 34], [64, 20], [78, 22], [86, 38], [78, 58], [50, 86]]],
  'Зірка': [[[50, 10], [61, 38], [91, 38], [67, 56], [76, 86], [50, 68], [24, 86], [33, 56], [9, 38], [39, 38], [50, 10]]],
  'Сніговик': [circle(50, 68, 21), circle(50, 31, 14), [[50, 31], [60, 34]]],
  'Ялинка': [[[50, 10], [70, 36], [60, 36], [80, 62], [20, 62], [40, 36], [30, 36], [50, 10]], [[50, 62], [50, 88]]],
  'Гриб': [[[14, 48], [22, 26], [50, 14], [78, 26], [86, 48], [14, 48]], [[40, 48], [38, 86], [62, 86], [60, 48]]],
  'Парасолька': [[[12, 50], [22, 26], [50, 14], [78, 26], [88, 50], [12, 50]], [[50, 50], [50, 80], [44, 88], [36, 84]]],
  'Чашка': [[[22, 30], [28, 80], [62, 80], [68, 30], [22, 30]], [[67, 40], [84, 42], [82, 62], [64, 66]]],
  'Сонце': [circle(50, 50, 18), [[50, 24], [50, 8]], [[50, 76], [50, 92]], [[24, 50], [8, 50]], [[76, 50], [92, 50]], [[32, 32], [20, 20]], [[68, 32], [80, 20]], [[32, 68], [20, 80]], [[68, 68], [80, 80]]],
  'Ключ': [circle(28, 50, 16), [[44, 50], [88, 50], [88, 66]], [[74, 50], [74, 62]]],
};
const FN = Object.keys(FIGS), dense = L => { const o = []; for (const s of L) for (let i = 1; i < s.length; i++) { const [a, b] = [s[i - 1], s[i]], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
// Схожість 0–10: скільки ліній вгадано і скільки намальовано зайвого
export function likeness(fig, strokes) {
  const A = dense(fig), raw = dense(strokes.map(s => s.length > 1 ? s : [s[0], s[0]])); if (raw.length < 6) return 0;
  // малюнок може бути трохи зсунутий чи іншого розміру: беремо кращий із двох варіантів
  const mid = L => { const x = L.reduce((s, p) => s + p[0], 0) / L.length, y = L.reduce((s, p) => s + p[1], 0) / L.length; return [x, y, Math.sqrt(L.reduce((s, p) => s + (p[0] - x) ** 2 + (p[1] - y) ** 2, 0) / L.length) || 1]; }, a = mid(A), b = mid(raw), z = clamp(a[2] / b[2], 0.6, 1.6), fit = raw.map(p => [a[0] + (p[0] - b[0]) * z, a[1] + (p[1] - b[1]) * z]);
  return Math.max(score(A, raw), score(A, fit) - (b[2] < 12 ? 4 : 1), 0);
}
function score(A, B) {
  const near = (p, L) => { let d = 1e9; for (const q of L) d = Math.min(d, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); return clamp(1.3 - Math.sqrt(d) / 9, 0, 1); }, r = A.reduce((s, p) => s + near(p, B), 0) / A.length, k = B.reduce((s, p) => s + near(p, A), 0) / B.length;
  return Math.round(10 * Math.max(0, 2 * r * k / (r + k + 1e-6)) ** 2.2);
}
const SEE = 4.5, DRAW = 18, REV = 6;
const draw = {
  time: 200, bump: false,
  setup(m, act) { ring(m, act, m.R0 * 0.72); m.g = { q: shuffle(m, FN.map((_, i) => i)).slice(0, 3), r: 0, t0: 0, s: {} }; draw.fresh(m, act); },
  fresh(m, act) { const g = m.g; g.paid = 0; g.sc = {}; for (const p of act) { g.s[p.id] = []; if (auto(p)) { const er = (1.25 - p.ai.skill) * 24, w = draw.fig(m), dx = (m.rng() - 0.5) * er, dy = (m.rng() - 0.5) * er; p.ai.pl = w.filter((_, i) => !i || m.rng() < 0.55 + p.ai.skill * 0.4).map(s => s.map(([x, y]) => [clamp(x + dx + (m.rng() - 0.5) * er, 0, 100), clamp(y + dy + (m.rng() - 0.5) * er, 0, 100)].map(Math.round))); p.ai.at = m.t + SEE + 2 + m.rng() * 3; } } },
  fig(m) { const f = FIGS[FN[m.g.q[m.g.r]]]; return m.mutator === 'flip' ? f.map(s => s.map(([x, y]) => [100 - x, y])) : f; },
  // v: {n: новий штрих, s: [x, y, …]} або 0 — стерти все
  act(m, p, v) {
    const g = m.g, L = g.s[p.id], u = m.t - g.t0; if (u < SEE - 0.3 || u > SEE + DRAW + 0.6) return; if (v === 0) { if (m.mutator !== 'single') { g.s[p.id] = []; m.emit('wipe', { id: p.id }); } return; }
    if (!v || !Array.isArray(v.s) || v.s.length > 90 || v.s.length % 2 || !v.s.every(n => n >= 0 && n <= 100) || L.reduce((s, q) => s + q.length, 0) > 900) return; if (v.n || !L.length) { if (L.length >= (m.mutator === 'single' ? 1 : 40)) return; L.push([]); }
    const q = L.at(-1); for (let i = 0; i < v.s.length; i += 2) q.push([v.s[i], v.s[i + 1]]); m.emit('stk', { id: p.id, n: v.n ? 1 : 0, s: v.s }); p.ent.st.shots += v.n ? 1 : 0;
  },
  step(m, act) {
    const g = m.g, u = m.t - g.t0; for (const p of act) if (auto(p) && p.ai.pl?.length && m.t > p.ai.at && u < SEE + DRAW) { const s = p.ai.pl.shift(); p.ai.at = m.t + 1.2 + s.length * 0.12; if (m.mutator !== 'single' || !g.s[p.id].length) draw.act(m, p, { n: 1, s: s.flat() }); }
    if (u > SEE + DRAW + 0.6 && !g.paid) { g.paid = 1; for (const p of act) { const v = g.s[p.id].length ? likeness(draw.fig(m), g.s[p.id]) : 0; g.sc[p.id] = v; add(m, p, v); p.ent.st.best = Math.max(p.ent.st.best, v); if (v >= 8) p.ent.st.good++; m.emit('eat', { id: p.id, x: p.ent.x, z: p.ent.z, n: v }); } }
    if (u > SEE + DRAW + REV) { if (++g.r > 2) { g.r = 2; m.over = true; return; } g.t0 = m.t; draw.fresh(m, act); m.emit('deal', { i: g.r }); }
  },
  bot: () => [0, 0],
  view(m) { const u = m.t - m.g.t0, s = u < SEE ? 0 : u < SEE + DRAW ? 1 : 2; return { _n: m.g.r + 1, _s: s, _e: Math.max(0, Math.ceil((s ? SEE + DRAW : SEE) - u)), _f: m.g.q[m.g.r], _p: m.g.paid ? m.g.sc : 0 }; }, full: m => ({ art: m.g.s }),
};
export const FIGN = FN;
export const EASY = { chairs, rain, gifts, bowling, derby, clock, memory, odd, cups, quiz, draw };
