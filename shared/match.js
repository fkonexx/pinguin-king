// Матч: гравці, раунди, зірки, пауза. Правила самих режимів — у games.js
import { COLORS, MODES, FINALS, POINTS, FINAL_POINTS, modeById, awardText } from './modes.js';
import { DT, PR, ACC, hyp, clamp, envOf, move } from './physics.js';
import { GAMES, allGames } from './games.js';
allGames();

export const INTRO = 12;
const BOT_NAMES = ['Бурулька', 'Сніжко', 'Пломбір', 'Крихта', 'Іній', 'Фіма', 'Сосулька', 'Заметіль'];
const STATS = ['kos', 'hits', 'taken', 'max', 'dist', 'dashes', 'throws', 'got', 'hold', 'hops', 'squats', 'fish', 'falls', 'balls', 'big', 'caught', 'safe', 'good', 'bad', 'best', 'shots'];
const DID = { dash: 'dashes', hop: 'hops', leap: 'hops', squat: 'squats', brake: 'squats' };

export class Match {
  constructor({ rounds = 3, rng = Math.random, sandbox = false } = {}) {
    Object.assign(this, { rng, rounds, sandbox, single: null, players: [], host: null, phase: 'lobby', pt: 0, round: 0, t: 0, ev: [], rev: 1, nextId: 1,
      mode: 'shove', mutator: null, R0: 11, g: {}, pads: [], wind: [0, 0], windTo: [0, 0], paused: false, resumeIn: 0, used: [], cards: [], sel: null, picked: false, manual: false, go1: false, diff: ['easy', 'medium', 'hard'] });
  }
  touch() { this.rev++; }
  emit(k, o) { this.ev.push({ k, ...o }); }
  get(id) { return this.players.find(p => p.id === id); }
  act() { return this.players.filter(p => p.ent); }
  freeColor(want) {
    const used = new Set(this.players.map(p => p.color));
    if (COLORS.some(c => c.id === want) && !used.has(want)) return want;
    const free = COLORS.filter(c => !used.has(c.id)); return free[Math.floor(this.rng() * free.length)].id;
  }
  add({ name, color, bot = false }) {
    if (this.players.length >= 6 || this.phase !== 'lobby') return null;
    if (bot) { const used = new Set(this.players.map(p => p.name)); name = BOT_NAMES.find(n => !used.has(n)); }
    const p = { id: this.nextId++, name: cleanName(name), color: this.freeColor(color), bot, online: true, stars: 0, hist: [], ready: false, inp: { x: 0, z: 0, dash: 0 }, ack: 0, age: 0, ai: {} };
    this.players.push(p); if (!bot && this.host == null) this.host = p.id; this.touch(); return p;
  }
  remove(id) { this.players = this.players.filter(p => p.id !== id); this.pickHost(); this.touch(); }
  setOnline(id, on) { const p = this.get(id); if (!p) return; p.online = on; p.inp = { x: 0, z: 0, dash: 0 }; this.pickHost(); this.touch(); }
  pickHost() { const h = this.get(this.host); if (!h || !h.online || h.bot) this.host = this.players.find(p => !p.bot && p.online)?.id ?? null; }
  input(id, x, z, dash, seq, hold) {
    const p = this.get(id); if (!p || this.paused || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const l = Math.max(1, hyp(x, z)); p.inp.x = x / l; p.inp.z = z / l; if (dash) p.inp.dash = 0.15; p.inp.hold = !!hold;
    if (Number.isFinite(seq)) { p.ack = seq; p.age = 0; }
  }
  // Команди меню. Повертає текст помилки або null
  cmd(id, c) {
    const p = this.get(id); if (!p) return null; const host = id === this.host;
    if (c.a === 'pause') {
      if (!host) return 'Паузу ставить лише господар кімнати';
      if (this.phase === 'lobby' || this.phase === 'podium') return null;
      if (c.v) { this.paused = true; this.resumeIn = 0; for (const q of this.players) q.inp = { x: 0, z: 0, dash: 0 }; }
      else if (this.paused && !this.resumeIn) { if (['play', 'intro'].includes(this.phase)) this.resumeIn = 3; else this.paused = false; }
      this.touch(); return null;
    }
    if (this.paused) return null;
    if (this.phase === 'lobby') {
      if (c.a === 'name') p.name = cleanName(c.v);
      else if (c.a === 'color') { if (c.v === p.color) return null; if (this.players.some(q => q.color === c.v)) return 'Цей колір уже зайнятий'; if (COLORS.some(k => k.id === c.v)) p.color = c.v; }
      else if (host && c.a === 'bot') { if (!this.add({ bot: true })) return 'Кімната повна'; }
      else if (host && c.a === 'nobot') { const b = this.players.findLast(q => q.bot); if (b) this.remove(b.id); }
      else if (host && c.a === 'diff' && Array.isArray(c.v)) { const d = ['easy', 'medium', 'hard'].filter(k => c.v.includes(k)); if (d.length) this.diff = d; }
      else if (host && c.a === 'manual') this.manual = !!c.v;
      else if (host && c.a === 'rounds' && [3, 5, 10].includes(c.v)) this.rounds = c.v;
      else if (this.sandbox && c.a === 'single') { const k = c.v && modeById(c.v.mode); this.single = k?.ready ? { mode: k.id, mut: k.mutators.some(u => u.id === c.v.mut) ? c.v.mut : null } : null; }
      else if (host && c.a === 'start') { while (this.players.length < 4) this.add({ bot: true }); this.startMatch(); }
    } else if (this.phase === 'intro' && c.a === 'begin' && host && this.manual) this.go1 = true;
    else if (this.phase === 'play' && c.a === 'act') { if (p.ent) GAMES[this.mode].act?.(this, p, c.v); return null; }
    else if (['stats', 'intro'].includes(this.phase) && c.a === 'ready') p.ready = true;
    else if (this.phase === 'stats' && this.single && c.a === 'lobby') this.toLobby();
    else if (this.phase === 'pick' && id === this.chooser && !this.picked && c.a === 'mode') this.pickMode(c.v);
    else if (this.phase === 'pick' && id === this.chooser && !this.picked && c.a === 'mut') this.pickMut(c.v ?? null);
    else if (this.phase === 'podium' && host && c.a === 'again') this.toLobby();
    else return null;
    this.touch(); return null;
  }
  toLobby() { this.players = this.players.filter(p => p.online); for (const p of this.players) { p.stars = 0; p.hist = []; p.ent = null; } this.pickHost(); this.go('lobby'); }
  go(phase) { this.phase = phase; this.pt = 0; for (const p of this.players) p.ready = false; this.touch(); }
  startMatch() {
    for (const p of this.players) { p.stars = 0; p.hist = []; }
    this.round = 0; this.duel = false; this.champion = null; this.result = null; this.used = [];
    if (this.single) return this.startRound(this.single.mode, this.single.mut);
    const ready = this.pool(); this.startRound(ready[Math.floor(this.rng() * ready.length)].id, null);
  }
  pool() { return MODES.filter(k => k.ready && this.diff.includes(k.diff)); }
  isFinal() { return !this.single && this.round === this.rounds + 1; }
  startRound(mode, mutator, only = null) {
    if (!only) { this.round++; this.used.push(mode); }
    this.duel = !!only; this.fast = this.duel; this.mode = mode; this.mutator = mutator; this.over = false; this.tri = mode === 'triathlon' ? { i: 0 } : null; this.pads = []; this.wind = [0, 0]; this.windTo = [0, 0]; this.t = 0; this.ev = [];
    const list = only || this.players, off = this.rng() * 6.28; this.R0 = 9 + 0.5 * Math.max(4, list.length) + (GAMES[mode].size || 0);
    for (const p of this.players) p.ent = null;
    list.forEach((p, i) => {
      const a = off + i / list.length * Math.PI * 2, r = this.R0 * 0.58;
      p.ent = { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0, vx: 0, vz: 0, vy: 0, face: a + Math.PI, cd: 0, dashT: 0, sq: 0, giant: 0, fall: false, dead: false, outT: null, hitBy: null, hitT: -9, sc: 0, scT: 0, mark: 0, stun: 0, fin: false, has: 0, off: 0, slip: false, pose: 0, st: Object.fromEntries(STATS.map(k => [k, 0])) };
      p.inp = { x: 0, z: 0, dash: 0 }; p.ai = { next: 0, skill: 0.55 + this.rng() * 0.4 };
    });
    this.go1 = false; this.phase = 'intro'; if (this.tri) this.mode = 'slide'; GAMES[this.mode].setup(this, list); this.go('intro');
  }
  step() {
    if (this.paused) { if (this.resumeIn > 0 && (this.resumeIn -= DT) <= 0) { this.resumeIn = 0; this.paused = false; this.touch(); } return; }
    this.pt += DT; for (const p of this.players) p.age++;
    const humans = this.players.filter(p => !p.bot && p.online), all = this.pt > 1 && humans.length && humans.every(p => p.ready);
    switch (this.phase) {
      case 'intro': { const w = INTRO - 3.2; if (this.manual && !this.go1) { this.pt = Math.min(this.pt, w - 0.3); break; } if ((all || this.go1) && this.pt < w) { this.pt = w; this.touch(); } } if (this.pt >= INTRO) this.go('play'); break;
      case 'play': this.sim(); break;
      case 'over': this.sim(true); if (this.pt >= 3.6) this.go(this.duel ? 'podium' : 'stats'); break;
      case 'stats': if (all || (!this.single && this.pt >= 45)) this.afterStats(); break;
      case 'pick': this.stepPick();
    }
  }
  ctx(p) { const m = this; return { mode: m.mode, mut: m.mutator, R0: m.R0, t: m.t, w: m.wind, tilt: m.g.t, holder: m.mode === 'crab' && GAMES.crab.holds(m, p.id), orca: !!p.ent.orca, strike: !!m.g.s, rest: m.g.free > m.t, mark: p.ent.mark > 0, stun: p.ent.stun > 0, fin: !!p.ent.fin, carry: !!p.ent.has, slip: !!p.ent.slip }; }
  sim(over = false) {
    this.t += DT; if (this.t < 0) return;      // пауза перед наступним етапом
    const g = GAMES[this.mode], act = this.act();
    if (!over) g.step(this, act);
    const edge = g.edge ? g.edge(this) : Infinity;
    for (const p of act) {
      const e = p.ent;
      if (e.dead) { if (g.respawn && !over && this.t > e.back) { Object.assign(e, { x: 0, z: 0, stun: 0, ...g.at?.(this, p), y: 4, vx: 0, vz: 0, vy: 0, fall: false, dead: false, cd: 0, dashT: 0, sq: 0, hitT: -9 }); this.emit('back', { id: p.id }); } continue; }
      const env = envOf(this.ctx(p), e); e.stun = Math.max(0, e.stun - DT); if (e.mark !== Infinity) e.mark = Math.max(0, e.mark - DT);
      if (p.bot || !p.online) this.think(p, act, env, over);
      if (over) p.inp.dash = 0;
      const did = move(e, p.inp, DT, env);
      if (did) { if (DID[did]) { e.st[DID[did]]++; this.emit(did, { id: p.id }); } g.press?.(this, p, did); }
      if (!e.fall) e.st.dist += hyp(e.vx, e.vz) * DT;
      e.giant = Math.max(0, e.giant - DT);
      if (!e.fall && e.y <= 0) {
        for (const [i, d] of this.pads.entries()) if (hyp(e.x - d.x, e.z - d.z) < 1.1) { e.vy = 10.5; e.y = 0.01; e.vx *= 1.3; e.vz *= 1.3; this.emit('boing', { id: p.id, i }); }
        if (e.y <= 0 && hyp(e.x, e.z) > edge) this.drop(p, over);
        else if (g.ground && !e.fin && !g.ground(this, p)) { if ((e.off += DT) > 0.2) { e.off = 0; this.drop(p, over); } } else e.off = 0;
      }
      if (e.fall && e.y < (g.sink ?? -1.6)) { e.dead = true; e.back = this.t + (g.respawn || Infinity); this.emit('splash', { id: p.id, x: e.x, z: e.z }); }
    }
    if (g.bump !== false) this.collide(g.bumps ? act.filter(g.bumps) : act, g);
    if (!over && (this.over || this.t >= g.time || (g.elim && act.filter(p => !p.ent.fall && !p.ent.dead).length <= 1))) { if (this.tri) this.nextLeg(act); else this.finish(act); }
  }
  out(p, by) { const g = GAMES[this.mode], e = p.ent; e.fall = true; e.y = Math.max(e.y, 0.01); if (g.elim && e.outT == null && this.phase === 'play') e.outT = this.t; this.emit('fall', { id: p.id, by: by?.id ?? null }); }
  // Упав із краю
  drop(p, over) {
    const e = p.ent, by = !over && this.t - e.hitT < 3.5 ? this.get(e.hitBy) : null;
    if (by?.ent) by.ent.st.kos++; if (!over) GAMES[this.mode].onDrop?.(this, p); this.out(p, by); e.vy = 3.5;
  }
  // Підкинуло так, що летить за край
  toss(p, by) { const e = p.ent, r = hyp(e.x, e.z), a = r > 0.5 ? Math.atan2(e.x, e.z) : this.rng() * 6.28, v = (this.R0 + 2.6 - r) / 1.08; this.out(p, by); e.vy = 13; e.vx = Math.sin(a) * v; e.vz = Math.cos(a) * v; }
  collide(act, g) {
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const p = act[i], q = act[j], a = p.ent, b = q.ent;
      if (a.fall || b.fall || a.dead || b.dead || Math.abs(a.y - b.y) > 1.3) continue;
      const ra = PR * (a.giant ? 1.6 : 1), rb = PR * (b.giant ? 1.6 : 1); let nx = b.x - a.x, nz = b.z - a.z, d = hyp(nx, nz);
      if (d >= ra + rb) continue;
      if (d < 1e-4) { nx = 1; nz = 0; d = 1; } else { nx /= d; nz /= d; }
      const ma = a.giant || a.sq > 0 ? 3 : 1, mb = b.giant || b.sq > 0 ? 3 : 1, M = ma + mb, pen = ra + rb - d;
      a.x -= nx * pen * mb / M; a.z -= nz * pen * mb / M; b.x += nx * pen * ma / M; b.z += nz * pen * ma / M;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) continue;
      let ja = 1.45 * rel * mb / M, jb = 1.45 * rel * ma / M;
      if (a.dashT > 0 && b.dashT <= 0) { jb += 2.4 * ma / mb; ja *= 0.7; }
      if (b.dashT > 0 && a.dashT <= 0) { ja += 2.4 * mb / ma; jb *= 0.7; }
      if (g.power) { ja *= g.power; jb *= g.power; }
      a.vx -= nx * ja; a.vz -= nz * ja; b.vx += nx * jb; b.vz += nz * jb;
      if (rel > 2.2) {
        const mark = (from, to, pw) => { to.ent.hitBy = from.id; to.ent.hitT = this.t; from.ent.st.hits++; to.ent.st.taken++; from.ent.st.max = Math.max(from.ent.st.max, pw); if (this.phase === 'play') g.onHit?.(this, from, to, pw); };
        const A = a.dashT, B = b.dashT; if (!A && !B) { mark(p, q, jb); mark(q, p, ja); } else { if (A >= B) mark(p, q, jb); if (B > 0 && B >= A) mark(q, p, ja); }
        this.emit('hit', { a: p.id, b: q.id, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y: (a.y + b.y) / 2, pw: Math.max(ja, jb) });
      }
      a.dashT = Math.min(a.dashT, 0.08); b.dashT = Math.min(b.dashT, 0.08);
    }
  }
  think(p, act, env, over) {
    const e = p.ent, ai = p.ai, inp = p.inp;
    if (over) { inp.x = clamp(-e.x, -1, 1) * 0.4; inp.z = clamp(-e.z, -1, 1) * 0.4; return; }
    if (ai.x != null) { const k = 1 - Math.exp(-11 * DT); inp.x += (ai.x - inp.x) * k; inp.z += (ai.z - inp.z) * k; }   // плавно, як джойстик
    if (this.t < ai.next || e.fall) return; ai.next = this.t + 0.09 + this.rng() * 0.12;
    let [x, z, btn, hold] = GAMES[this.mode].bot(this, p, act); if (btn) inp.dash = 0.15; inp.hold = !!hold;
    if (!env.drive) { x -= (env.wx + e.x * env.out / env.R0) / ACC; z -= (env.wz + e.z * env.out / env.R0) / ACC; }
    const l = Math.max(1, hyp(x, z)); ai.x = x / l; ai.z = z / l; if (btn) { inp.x = ai.x; inp.z = ai.z; }
  }
  // Триборство: три етапи поспіль, за місце на кожному дають очки
  order(act) { const g = GAMES[this.mode], live = p => p.ent.outT == null; return [...act].sort(g.elim ? (a, b) => (live(b) - live(a)) || (live(a) ? hyp(a.ent.x, a.ent.z) - hyp(b.ent.x, b.ent.z) : b.ent.outT - a.ent.outT) : (a, b) => b.ent.sc - a.ent.sc || a.ent.scT - b.ent.scT || b.ent.st.dist - a.ent.st.dist); }
  nextLeg(act) {
    const T = this.tri, sum = T.pts ||= {}; this.order(act).forEach((p, i) => { const v = act.length - 1 - i; sum[p.id] = (sum[p.id] || 0) + v; if (!i) p.ent.st.good++; });
    if (++T.i > 2) { for (const p of act) { p.ent.sc = sum[p.id]; p.ent.scT = -p.ent.st.good; } this.mode = 'triathlon'; this.t = 0; return this.finish(act); }
    this.mode = ['slide', 'ferry', 'shove'][T.i]; this.t = -3.5; this.over = false; this.fast = true; const off = this.rng() * 6.28;
    act.forEach((p, i) => { const a = off + i / act.length * 6.283, r = this.R0 * 0.58; Object.assign(p.ent, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0, vx: 0, vz: 0, vy: 0, face: a + Math.PI, cd: 1, dashT: 0, fall: false, dead: false, outT: null, fin: false, has: 0, sc: 0, scT: 0, stun: 0, mark: 0, hitT: -9, off: 0 }); p.ai.next = 0; p.ai.x = p.ai.z = 0; p.inp.x = p.inp.z = p.inp.dash = 0; });
    GAMES[this.mode].setup(this, act); this.emit('leg', { i: T.i }); this.touch();
  }
  finish(act) {
    const g = GAMES[this.mode], info = modeById(this.mode), live = p => p.ent.outT == null;
    const order = [...act].sort(g.elim ? (a, b) => (live(b) - live(a)) || (live(a) ? b.ent.st.kos - a.ent.st.kos || hyp(a.ent.x, a.ent.z) - hyp(b.ent.x, b.ent.z) : b.ent.outT - a.ent.outT || b.ent.st.kos - a.ent.st.kos)
      : (a, b) => b.ent.sc - a.ent.sc || a.ent.scT - b.ent.scT || b.ent.st.dist - a.ent.st.dist);
    const pts = this.duel ? [] : this.isFinal() ? FINAL_POINTS : POINTS, before = Object.fromEntries(this.players.map(p => [p.id, p.stars]));
    this.result = { mode: this.mode, final: this.isFinal(), duel: this.duel, before, rows: order.map((p, i) => {
      const s = {}; for (const k of STATS) s[k] = ['max', 'hold'].includes(k) ? +p.ent.st[k].toFixed(1) : Math.round(p.ent.st[k]);
      const plus = pts[i] || 0; p.stars += plus; p.lastRank = i; if (!this.duel) p.hist.push(plus);
      return { id: p.id, plus, ...s, score: Math.round(p.ent.sc * 10) / 10, time: +(p.ent.outT ?? this.t).toFixed(1) };
    }) };
    this.result.awards = awards(this.result.rows, info.awards); this.winner = order[0].id; if (this.duel) this.champion = this.winner; this.go('over');
  }
  ranking() { return [...this.players].sort((a, b) => (b.id === this.champion) - (a.id === this.champion) || b.stars - a.stars || (a.lastRank ?? 9) - (b.lastRank ?? 9)); }
  afterStats() {
    if (this.single) return this.startRound(this.single.mode, this.single.mut);
    if (this.isFinal()) {
      const top = Math.max(...this.players.map(p => p.stars)), lead = this.players.filter(p => p.stars === top);
      if (lead.length > 1) this.startRound('shove', null, lead); else { this.champion = lead[0].id; this.go('podium'); } return;
    }
    const fin = this.nextFinal = this.round === this.rounds;
    if (fin) { const low = Math.min(...this.players.map(p => p.stars)), l = this.players.filter(p => p.stars === low); this.chooser = l[Math.floor(this.rng() * l.length)].id; this.cards = FINALS.map(f => f.id); }
    else {
      this.chooser = this.result.rows.at(-1).id; const sh = a => a.map(k => [this.rng(), k]).sort((a, b) => a[0] - b[0]).map(k => k[1]), ids = this.pool().map(k => k.id);
      // спершу ще не зіграні; коли всі зіграно, починаємо коло знову
      if (ids.every(k => this.used.includes(k))) this.used = [this.mode];
      const fresh = sh(ids.filter(k => !this.used.includes(k))), old = sh(ids.filter(k => this.used.includes(k) && k !== this.mode)); this.cards = (fresh.length ? fresh : old).slice(0, 2);
    }
    this.sel = null; this.selMut = null; this.picked = false; this.go('pick');
  }
  stepPick() {
    if (this.picked) { if (this.pt >= 3.5) this.startRound(this.sel, this.selMut); return; }
    const c = this.get(this.chooser), auto = !c || c.bot || !c.online, open = this.cards.filter(k => modeById(k).ready), one = a => a[Math.floor(this.rng() * a.length)];
    if (!this.sel && this.pt >= (auto || open.length < 2 ? 5 : 25)) { this.pickMode(one(open)); this.touch(); }
    else if (this.sel && !this.picked && this.pt >= (auto ? 9 : 45)) { this.pickMut(one([null, ...modeById(this.sel).mutators.map(u => u.id)])); this.touch(); }
  }
  pickMode(id) { const k = this.cards.includes(id) && modeById(id); if (!k?.ready) return; this.sel = id; if (!k.mutators.length) { this.picked = true; this.pt = 0; } }
  pickMut(id) { if (this.sel && id === null) { this.selMut = null; this.picked = true; this.pt = 0; } else if (this.sel && modeById(this.sel).mutators.some(u => u.id === id)) { this.selMut = id; this.picked = true; this.pt = 0; } }

  // Повільний стан: надсилається лише тоді, коли щось змінилося
  state() {
    return { rev: this.rev, manual: this.manual, diff: this.diff, go1: this.go1, paused: this.paused, resume: this.resumeIn > 0, phase: this.phase, pt: +this.pt.toFixed(2), round: this.round, rounds: this.rounds, final: this.isFinal(), duel: this.duel, fast: this.fast,
      sandbox: this.sandbox, single: this.single, mode: this.mode, mut: this.mutator, time: GAMES[this.mode].time, leg: this.tri ? Math.min(3, this.tri.i + 1) : 0, tri: this.tri?.pts ?? null, gs: this.act().length ? GAMES[this.mode].full?.(this) ?? {} : {},
      host: this.host, R0: this.R0, pads: this.pads, winner: this.winner ?? null, champion: this.champion ?? null, result: this.result, chooser: this.chooser ?? null, cards: this.cards, sel: this.sel, selMut: this.selMut ?? null, picked: this.picked, nextFinal: !!this.nextFinal,
      ranking: this.ranking().map(p => p.id), players: this.players.map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, online: p.online, stars: p.stars, hist: p.hist, ready: p.ready, inRound: !!p.ent })) };
  }
  view() { return this.act().length ? GAMES[this.mode].view?.(this) ?? {} : {}; }
  // Швидкий стан: 20 разів на секунду
  frame() {
    const r = v => Math.round(v * 100) / 100;
    return { t: r(this.t), w: this.wind.map(r), g: this.view(), e: this.act().map(({ id, ent: e }) => [id, r(e.x), r(e.z), r(e.y), r(e.vx), r(e.vz), r(e.vy), r(e.face), flags(e), r(e.cd), Math.round(e.sc * 10) / 10]) };
  }
  takeEvents() { const e = this.ev; this.ev = []; return e; }
}
export const flags = e => (e.fall ? 1 : 0) | (e.dead ? 2 : 0) | (e.giant > 0 ? 4 : 0) | (e.dashT > 0 ? 8 : 0) | (e.orca ? 16 : 0) | (e.sq > 0 ? 32 : 0) | (e.pose > 0 ? 64 : 0) | (e.stun > 0 ? 128 : 0) | (e.fin ? 256 : 0) | (e.mark > 0 ? 512 : 0) | (e.has ? 1024 : 0) | (e.slip ? 2048 : 0);
export const cleanName = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 12) || 'Пінгвін';
function awards(rows, defs) {
  const used = new Set(), out = [];
  for (const [k, title, t] of defs) { const top = Math.max(...rows.map(r => r[k])), c = rows.find(r => !used.has(r.id) && r[k] === top && top > 0); if (c && out.length < 3) { used.add(c.id); out.push({ id: c.id, title, text: awardText(t, top) }); } }
  return out;
}
