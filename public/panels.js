// Панелі поверх сцени: рецепт, скрині, ноти, вудка, скульптура, полароїд
import { sfx } from './audio.js';
import { FISH } from './props2.js';
import { TAP } from './panels2.js';
const el = (t, c, ...k) => { const n = document.createElement(t); if (c) n.className = c; n.append(...k); return n; }, svg = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstChild; };
const fish = (c, q) => svg(`<svg class="fi" viewBox="0 0 48 32"><path d="M3 5c6 3 8 7 9 11-1 4-3 8-9 11 1-8 1-14 0-22z" fill="${c}"/><ellipse cx="28" cy="16" rx="18" ry="12" fill="${c}"/><circle cx="37" cy="12" r="3" fill="#14244f"/>${q ? `<text x="26" y="24" text-anchor="middle" font-family="Unbounded" font-weight="800" font-size="20" fill="#14244f">?</text>` : ''}</svg>`);
const ARW = [180, 0, 270, 90], arrow = d => d === 4 ? svg('<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="currentColor"/></svg>') : svg(`<svg viewBox="0 0 40 40" style="transform:rotate(${ARW[d]}deg)"><path d="M4 14h15V4l18 16-18 16V26H4z" fill="currentColor"/></svg>`);
const NC = ['#ff5a86', '#38c6f4', '#ffcb1f', '#7fe06a', '#ffffff'], NEAR = .24;
const box = () => document.querySelector('#panel'), pill = () => document.querySelector('#pill');

export class Panel {
  setup(S, game, inp) {
    this.S = S; this.game = game; this.inp = inp; this.k = {}; const b = box(); b.style.display = 'none'; b.className = 'p-' + S.mode; b.replaceChildren(); pill().textContent = ''; pill().className = ''; this.u = {};
    if (S.mode === 'auction') { this.pick = null; this.row = el('div', 'ch'); for (let i = 0; i < 5; i++) { const c = el('button', '', el('b'), el('small')); c.onclick = () => this.bid(i); this.row.append(c); } this.who = el('p', 'who'); b.append(this.row, this.who); }
    if (S.mode === 'disco') { this.ch = S.gs.chart || []; this.st = this.ch.map(() => 0); this.pr = null; this.i0 = 0; this.beats = []; this.tr = el('div', 'tr', el('div', 'hit')); this.nt = this.ch.map(([, d]) => { const n = el('i', '', arrow(d)); n.style.color = NC[d]; n.hidden = true; this.tr.append(n); return n; }); this.jd = el('div', 'jd'); this.cb = el('div', 'cb'); b.append(this.tr, this.jd, this.cb); this.run = 0; const B = []; let t = 3; while (t > .3) t -= .55; while (t < 45) { B.push(t); t += S.mut === 'fast' && t >= 3 ? .62 - .27 * t / 43 : .55; } this.beats = B; this.bi = 0; }
    if (S.mode === 'fishing') { this.bar = el('div', 'gz', el('div', 'zn'), el('div', 'nd')); this.pg = el('div', 'pg', el('i')); this.tx = el('p'); b.append(this.pg, this.bar, this.tx); }
    this.me = game.id; this.tap = TAP[S.mode]; if (this.tap) { b.className += ' tap'; this.tap.setup(this, S, b); }
    if (S.mode === 'chef') { this.rc = el('div', 'rc'); b.append(this.rc); }
    if (S.mode === 'octopus') { this.hp = el('div', 'hp', el('i')); b.append(el('b', '', 'Король-восьминіг'), this.hp); }
    if (S.mode === 'photo') this.pol = null;
  }
  clear() { box().className = ''; box().replaceChildren(); pill().className = ''; this.S = null; }
  bid(i) { const g = this.game.g; if (g._h || this.S.leg || !(i >= 0 && i < 5)) return; this.pick = i; sfx.tap(); this.game.cmd({ a: 'act', v: i }); }
pill(x, c = '') { const P = pill(); if (P.textContent !== x) P.textContent = x; P.className = x ? 'on ' + c : ''; }
  // Напрям джойстика або кнопка: 0 ліво, 1 право, 2 вгору, 3 вниз, 4 стрибок
  press(d) {
    const S = this.S, g = this.game?.g; if (!S) return;
    if (S.mode === 'auction' && !g._h) { if (d < 2) { this.pick = Math.max(0, Math.min(4, (this.pick ?? 2) + (d ? 1 : -1))); this.bid(this.pick); } }
    this.tap?.press?.(this, d);
    if (S.mode !== 'disco') return; const t = this.game.t, need = n => S.mut === 'mirror' && n < 4 ? n ^ 1 : n; let b = -1, bd = NEAR;
    this.ch.forEach(([at], i) => { const q = Math.abs(at - t); if (!this.st[i] && q < bd) { bd = q; b = i; } }); if (b < 0) return;
    if (need(this.ch[b][1]) !== d) { const alt = this.ch.findIndex(([at, n], i) => !this.st[i] && need(n) === d && Math.abs(at - t) < NEAR); if (alt < 0) { if (bd < .15) this.judge(b, 0); return; } b = alt; bd = Math.abs(this.ch[b][0] - t); }
    this.judge(b, bd < .1 ? 2 : 1); sfx.note(d);
  }
  judge(i, q) { this.st[i] = q + 1; this.game.cmd({ a: 'act', v: { i, q } }); this.run = q ? this.run + 1 : 0; this.jd.textContent = ['Повз', 'Добре', 'Ідеально!'][q]; this.jd.className = 'jd q' + q; void this.jd.offsetWidth; this.jd.classList.add('go'); this.cb.textContent = this.run > 3 ? `Серія ${this.run}` : ''; this.nt[i].classList.add(q ? 'ok' : 'no'); }
  dir() { const { x, z } = this.inp, m = Math.hypot(x, z), d = m < .5 ? null : Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 0) : z > 0 ? 3 : 2; if (d !== this.pr) { this.pr = d; this.rep = .28; if (d != null) this.press(d); } }
  event(e) {
    if (this.S) this.tap?.event?.(this, e);
    if (e.k === 'deal') { this.pick = null; this.loc = null; }
    if (e.k === 'flash') { const f = document.querySelector('#white'); f.className = ''; void f.offsetWidth; f.className = 'go'; const S = this.S; if (!S) return; const p = el('div', 'pol', el('div', 'in', ...e.p.map(([id, z]) => { const q = S.players.find(x => x.id === id), d = el('span', z ? 'z' : '', this.hat(q.color), q.name); return d; })), el('b', '', e.p.length ? 'У кадрі!' : 'Порожній кадр')); box().replaceChildren(p); setTimeout(() => p.remove(), 2300); }
  }
  update(dt, t, ents, me, intro) {
    const hide = !!this.S && (intro || t <= 0); box().style.display = hide ? 'none' : ''; if (hide) { pill().className = ''; return 0; }      // поки йде вступ, картку нічого не закриває
    const S = this.S, g = this.game?.g; if (!S || !g) return 0; this.dt = dt; const P = pill(), set = (x, c = '') => { if (P.textContent !== x) P.textContent = x; P.className = x ? 'on ' + c : ''; };
    if (['auction', 'disco'].includes(S.mode)) this.dir();
    if (this.tap) { this.tap.update(this, dt, t, g, ents, me); return 0; }
    switch (S.mode) {
      case 'walrus': set(['Біжи!', 'Обертається…', 'Замри!'][g._s || 0], ['go', 'wait', 'stop'][g._s || 0]); break;
      case 'curling': set(`Кидок ${g._i} з 5${g._u < 5 ? ` · ${Math.max(0, Math.ceil(5 - g._u))} с` : ''}`, 'side'); break;
      case 'photo': set(g._w ? '' : `Знімок ${g._i} з 7. Місць у кадрі: ${g._n}`, 'side'); break;
      case 'dig': set('Число: скільки клітинок до скрині', 'side'); break;
      case 'echo': case 'hidden': break;
      case 'auction': { set(g._h ? '' : `Ставка ${g._r} з 6 · ${g._e} с`, 'side'); if (this.k.r !== g._r) { this.k.r = g._r; this.pick = null; } box().classList.toggle('hid', !!g._h); const pk = (g._k || []).find(k => k[0] === me); [...this.row.children].forEach((c, i) => { const v = (g._v?.[i] || 0) * (i === g._x ? 2 : 1), s = `${v}`; if (c.firstChild.textContent !== s) c.firstChild.textContent = s; c.className = (this.pick === i ? 'on' : '') + (i === g._x ? ' dbl' : ''); const q = pk && pk[2] === i ? S.players.find(p => p.id === pk[1])?.name : i === g._x ? 'подвійна' : ''; if (c.lastChild.textContent !== q) c.lastChild.textContent = q; }); const w = `Обрали: ${(g._d || []).length} з ${ents.size}`; if (this.who.textContent !== w) this.who.textContent = w; break; }
      case 'disco': { while (this.bi < this.beats.length && this.beats[this.bi] <= t) { const i = this.bi++; if (t - this.beats[i] < .2 && !(S.mut === 'mute' && t > 8)) sfx.beat(i); } const w = this.tr.clientWidth, v = Math.max(150, w * .34);
        this.ch.forEach(([at], i) => { const q = at - t, n = this.nt[i], on = q < 3 && q > -.35; if (n.hidden === on) n.hidden = !on; if (on) n.style.transform = `translateX(${(q * v).toFixed(1)}px)`; if (!this.st[i] && q < -NEAR && q > -2) this.judge(i, 0); }); break; }
      case 'fishing': { const f = (g.f || []).find(a => a[0] === me); if (!f) break; const [, , ten, zn, pr, s] = f, [z, n] = this.bar.children; z.style.bottom = (zn - .17) * 100 + '%'; n.style.bottom = ten * 100 + '%'; this.bar.className = 'gz' + (Math.abs(ten - zn) < .17 ? ' ok' : ten > .88 ? ' hot' : ''); this.pg.firstChild.style.height = pr * 100 + '%'; const x = 'Вага ' + s; if (this.tx.textContent !== x) this.tx.textContent = x; set(g._s ? 'Акула! Відпусти!' : '', 'stop'); break; }
      case 'chef': { const p = (g._p || []).find(a => a[0] === me); if (!p || !S.gs.rec) break; const k = p.join(); if (this.k.p === k) break; this.k.p = k; const r = S.gs.rec[p[1]], back = S.mut === 'back'; this.rc.replaceChildren(el('b', '', p[3] ? 'Запам’ятай!' : back ? 'Із кінця!' : 'Рецепт'), ...r.map((c, i) => { const done = back ? i > 3 - p[2] : i < p[2], now = !p[3] && i === (back ? 3 - p[2] : p[2]); const n = el('span', (done ? 'dn' : '') + (now ? ' now' : ''), p[3] || done ? fish(FISH[c]) : fish('#9fb6cc', 1), el('em', '', String(back ? 4 - i : i + 1))); return n; })); break; }
      case 'octopus': this.hp.firstChild.style.width = Math.max(0, g._h * 100) + '%'; break;
    }
    if (S.mode !== 'disco') return 0; let i = this.beats.findIndex(b => b > t); if (i < 1) return 0; return i - 1 + (t - this.beats[i - 1]) / (this.beats[i] - this.beats[i - 1]);
  }
}
