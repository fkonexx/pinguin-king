// Перевірка логіки без графіки: node tools/test-sim.js
import assert from 'node:assert/strict';
import { Match } from '../shared/match.js';
import { MODES, FINALS, modeById } from '../shared/modes.js';
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mk = (n, o) => { const m = new Match({ rng, ...o }); const h = m.add({ name: 'Я', color: 'red' }); h.bot = true; while (m.players.length < n) m.add({ bot: true }); return m; };
const G = +process.argv[3] || 12, only = process.argv[2]?.split(',');
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
// кожен режим із кожним мутатором
for (const k of [...MODES, ...FINALS].filter(k => k.ready && (!only || only.includes(k.id)))) for (const mut of [null, ...k.mutators.map(u => u.id)]) {
  const T = [], top = [], low = [], sum = {}; let flips = 0, sec = 0;
  for (let g = 0; g < G; g++) {
    const m = mk(4 + g % 3); m.startRound(k.id, mut); let n = 0; const pf = new Map();
    while (m.phase !== 'over') { m.step(); assert(++n < 60 * 220, k.id + ' завис'); m.takeEvents(); JSON.stringify(m.frame()); for (const p of m.players) { const e = p.ent; assert(Number.isFinite(e.x + e.z + e.y + e.vx + e.sc), `${k.id} ${mut} NaN`); if (m.phase === 'play') { sec += 1 / 60; const d = e.face - (pf.get(p) ?? e.face); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > .12) flips++; pf.set(p, e.face); } } }
    T.push(m.t); const r = m.result.rows; assert.equal(r.length, m.players.length); top.push(r[0].score); low.push(r.at(-1).score); for (const [t, key] of k.cols) sum[t] = (sum[t] || 0) + r.reduce((s, x) => s + x[key], 0) / r.length / G;
  }
  console.log(k.id.padEnd(9), String(mut).padEnd(7), 'час', med(T).toFixed(0).padStart(3), 'рахунок', med(top), '…', med(low), 'смик', (flips / sec).toFixed(1), Object.entries(sum).map(([a, b]) => a + ' ' + b.toFixed(1)).join(', '));
}
let duels = 0;
for (let g = 0; g < 40; g++) {
  const n = 4 + g % 3, R = [3, 5, 10][g % 3], m = mk(n, { rounds: R }); m.startMatch(); const seen = []; let last = '', i = 0;
  while (m.phase !== 'podium') { m.step(); assert(++i < 60 * 3000); m.takeEvents(); if (m.phase !== last) { if (m.phase === 'over') { if (m.duel) duels++; else { seen.push(m.mode); assert.deepEqual(m.result.rows.map(r => r.plus), (m.result.final ? [9, 6, 3, 1, 0, 0] : [3, 2, 1, 0, 0, 0]).slice(0, n)); } } last = m.phase; } }
  assert.equal(seen.length, R + 1); assert(FINALS.some(f => f.id === seen.at(-1))); assert.equal(new Set(seen.slice(0, R)).size, R, seen.join());
  assert.equal(m.get(m.champion).stars, Math.max(...m.players.map(p => p.stars)));
}
const s = mk(5, { sandbox: true }); assert.equal(s.cmd(s.host ?? 1, { a: 'single', v: { mode: 'crab', mut: 'swap' } }), null); assert.equal(s.single.mode, 'crab'); s.startMatch(); assert.equal(s.mode, 'crab'); const o = mk(4); o.cmd(1, { a: 'single', v: { mode: 'crab' } }); assert.equal(o.single, null);
console.log('Повних матчів: 40, дуелей:', duels, '— усе гаразд'); void modeById;
const ez = mk(5, { rounds: 10 }); ez.diff = ['easy']; ez.startMatch(); const sn = []; let lp = ''; while (ez.phase !== 'podium') { ez.step(); ez.takeEvents(); if (ez.phase !== lp) { if (ez.phase === 'over' && !ez.duel) sn.push(ez.mode); lp = ez.phase; } } assert(sn.slice(0, 10).every(k => modeById(k).diff === 'easy') && new Set(sn).size === 11); console.log('Лише легкі:', sn.join(' '));
