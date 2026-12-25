import { Scene } from './scene.js';
import { Match, INTRO } from '../shared/match.js';
import { move, envOf, DT, CD, arenaAt } from '../shared/physics.js';
import { COLORS, MODES, FINALS, DIFF, modeById } from '../shared/modes.js';
import { Panel } from './panels.js';
import { sfx, unlock, setWind, setVolume, volume, loaded } from './audio.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const PREVIEW = !!window.PREVIEW, HEX = Object.fromEntries(COLORS.map(c => [c.id, c.hex]));
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const sess = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { return null; } };
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const svg = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstChild; };
const hat = c => svg(`<svg class="hat" viewBox="0 0 40 36"><circle cx="20" cy="6" r="5" fill="#fff"/><path d="M6 25C6 12 12 8 20 8s14 4 14 17z" fill="${HEX[c]}"/><path d="M14 10c-2 4-3 9-3 14M20 9v15M26 10c2 4 3 9 3 14" stroke="#0003" stroke-width="2" fill="none"/><rect x="3" y="23" width="34" height="9" rx="4.5" fill="#fff"/><path d="M10 25v5M17 25v5M24 25v5M31 25v5" stroke="#c5d8e6" stroke-width="2"/></svg>`);
const star = () => svg('<svg class="star" viewBox="0 0 24 24"><path d="m12 1 3.3 7.2 7.7.9-5.7 5.3 1.5 7.7L12 18.2 5.2 22.1l1.5-7.7L1 9.1l7.7-.9z"/></svg>');
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

const scene = new Scene($('#gl'), lost => { $('#gfx').classList.toggle('on', lost); clearTimeout(scene.lt); if (lost) scene.lt = setTimeout(() => location.reload(), 5000); }); scene.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let me = { name: store('peng-name') || '', color: COLORS.some(c => c.id === store('peng-color')) ? store('peng-color') : 'red' };
let game = null, S = null, phaseAt = 0, now = 0;
const inp = { x: 0, z: 0, dash: 0, hold: false }, panel = new Panel(); panel.hat = c => hat(c); panel.scene = scene;
const info = () => modeById(S.leg ? 'triathlon' : S.mode) || {}, bits = f => ({ pose: !!(f & 64), stun: !!(f & 128), fin: !!(f & 256), mark: !!(f & 512), has: !!(f & 1024), slip: !!(f & 2048) });
document.body.classList.toggle('preview', PREVIEW);
const setTouch = t => { document.body.classList.toggle('touch', t); document.body.classList.toggle('mouse', !t); };
setTouch(matchMedia('(pointer:coarse)').matches);

// Проміжний стан предметів між двома знімками: [номер, вид, x, z, …]
function mixG(A, B, k) {
  const o = {}; if (!A) return {};
  for (const n in A) {
    const a = A[n], b = B?.[n]; if (n[0] === '_') { o[n] = a; continue; } if (!Array.isArray(a) || !Array.isArray(b)) { o[n] = a; continue; }
    if (!Array.isArray(a[0]) && a.length) { o[n] = a.map((v, i) => v + ((b[i] ?? v) - v) * k); continue; }
    o[n] = a.map(p => { const q = b.find(t => t[0] === p[0]); return q ? p.map((v, i) => i < 2 || Math.abs(q[i] - v) > 4 ? v : v + (q[i] - v) * k) : p; });
  }
  return o;
}
const ctx = (g, id, t, w, f = {}) => ({ ...f, carry: f.has, mode: S.mode, mut: S.mut, R0: S.R0, t, w, tilt: g.t || [0, 0], holder: !!g.c?.some(c => c[1] === id), orca: g.o === id, strike: !!g.s, rest: g._z > 0 });

/* ---------- Джерела гри: локальний матч із ботами або сервер ---------- */
class Local {
  constructor() { this.g = {}; this.m = new Match({ sandbox: true }); this.id = this.m.add(me).id; for (let i = 0; i < 4; i++) this.m.add({ bot: true }); this.acc = 0; this.ents = new Map(); }
  cmd(c) { const e = this.m.cmd(this.id, c); if (e) toast(e); }
  update(dt) {
    this.m.input(this.id, inp.x, inp.z, inp.dash, undefined, inp.hold); inp.dash = 0;
    this.acc = Math.min(this.acc + dt, .1);
    // малюємо проміжне положення між кроками фізики, інакше на екранах 90/120 Гц рух смикається
    while (this.acc >= DT) { this.acc -= DT; for (const p of this.m.players) if (p.ent) { const e = p.ent; e.px = e.x; e.py = e.y; e.pz = e.z; e.pf = e.face; } this.gp = this.m.view(); this.m.step(); this.gn = this.m.view(); }
    if (this.m.rev !== S?.rev) setState(this.m.state());
    this.m.takeEvents().forEach(onEvent);
    this.ents.clear(); const k = this.acc / DT, mix = (a, b) => a == null ? b : Math.abs(b - a) > 4 ? b : a + (b - a) * k;
    for (const p of this.m.players) if (p.ent) this.ents.set(p.id, { ...p.ent, x: mix(p.ent.px, p.ent.x), y: mix(p.ent.py, p.ent.y), z: mix(p.ent.pz, p.ent.z), face: mix(p.ent.pf, p.ent.face), dash: p.ent.dashT > 0, giant: p.ent.giant > 0, squat: p.ent.sq > 0, pose: p.ent.pose > 0, stun: p.ent.stun > 0, mark: p.ent.mark > 0, sc: p.ent.sc });
    this.t = this.m.t; this.w = this.m.wind; this.g = mixG(this.gp, this.gn, k);
  }
  leave() {}
}
class Online {
  constructor(hello) { this.hello = hello; this.id = null; this.lat = []; this.reset(); this.tries = 0; this.connect(); this.heard = performance.now(); this.pt = setInterval(() => { this.send({ t: 'p', c: Math.round(performance.now()) }); if (this.id && this.ws.readyState <= 1 && performance.now() - this.heard > 6000) this.revive(); }, 1000); }
  get ping() { return this.lat.length && performance.now() - this.latAt < 3500 ? Math.round([...this.lat].sort((a, b) => a - b)[this.lat.length >> 1]) : null; }
  reset() { this.buf = []; this.evq = []; this.ents = new Map(); this.t = 0; this.w = [0, 0]; this.off = null; this.pred = null; this.hist = []; this.step = 0; this.acc = 0; this.ro = [0, 0, 0]; this.g = {}; }
  connect() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    ws.onopen = () => ws.send(JSON.stringify(this.hello));
    ws.onmessage = e => this.msg(JSON.parse(e.data));
    ws.onclose = e => { if (this.dead) return; if (e.code === 4001 || (!this.id && ++this.tries > 3) || this.tries > 60) { toast(e.code === 4001 ? 'Гру відкрито в іншій вкладці' : 'Не вдалося з’єднатися з сервером'); return quit(); } if (this.id) this.tries++; $('#net').classList.add('on'); this.rt = setTimeout(() => this.connect(), 1500); };
  }
  send(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  cmd(c) { this.send({ t: 'cmd', c }); }
  msg(d) {
    this.heard = performance.now();
    if (d.t === 'joined') { this.id = d.id; this.code = d.code; this.tries = 0; this.reset(); this.hello = { ...me, t: 'join', code: d.code, token: d.token }; sess('peng', JSON.stringify(this.hello)); $('#net').classList.remove('on'); try { history.replaceState(null, '', `?room=${d.code}`); } catch {} }
    else if (d.t === 'state') setState(d.s);
    else if (d.t === 'err') { toast(d.m); if (!this.id || $('#net').classList.contains('on')) quit(); }
    else if (d.t === 'f') this.frame(d);
    else if (d.t === 'p') { this.lat.push(performance.now() - d.c); if (this.lat.length > 5) this.lat.shift(); this.latAt = performance.now(); }
  }
  frame({ f, ev, a, g }) {
    const lastT = this.buf.at(-1)?.t ?? -1; if (f.t < lastT) { this.buf = []; this.off = null; this.pred = null; this.evq = []; }
    this.gotAt = now; this.buf.push(f); if (this.buf.length > 30) this.buf.shift(); this.w = f.w;
    const o = f.t - now; this.off = this.off == null || Math.abs(o - this.off) > .5 ? o : this.off + (o - this.off) * .08;
    for (const e of ev) this.evq.push({ e, t: f.t });
    // Звіряємо власний рух із сервером: порівнюємо з тим, що передбачили на той самий крок
    const s = f.e.find(x => x[0] === this.id); if (!s) { this.pred = null; return; }
    const v = { x: s[1], z: s[2], y: s[3], vx: s[4], vz: s[5], vy: s[6] }; this.srv = s;
    if (s[8] & 3) { this.pred = null; return; }
    if (!this.pred || f.t === 0) { this.pred = { ...v, face: s[7], cd: s[9], dashT: 0, sq: 0, fall: false }; this.hist = []; return; }
    const h = this.hist.find(q => q.n === a + g); if (!h) return;
    const d = {}; let far = 0; for (const k in v) { d[k] = v[k] - h[k]; } far = Math.hypot(d.x, d.z);
    for (const q of [this.pred, ...this.hist]) for (const k in d) q[k] += d[k];
    if (this.pred.y < 0) this.pred.y = 0;
    if (far < 3) { this.ro[0] -= d.x; this.ro[1] -= d.y; this.ro[2] -= d.z; }
  }
  // З'єднання мовчить (айфон згортав гру чи зникла мережа): під'єднуємось наново, не чекаючи браузера
  revive() { if (this.dead || !this.id) return; const w = this.ws; w.onclose = w.onmessage = w.onopen = null; try { w.close(); } catch {} clearTimeout(this.rt); $('#net').classList.add('on'); this.heard = performance.now(); this.connect(); }
  update(dt) {
    if (S?.paused) return;
    const play = S?.phase === 'play', P = this.pred; let pressed = !!inp.dash;
    this.acc = Math.min(this.acc + dt, .1);
    while (this.acc >= DT) {
      this.acc -= DT; this.step++;
      if (play && P && this.srv && !(this.srv[8] & 1)) {
        const send = pressed || this.step % 2 === 0;
        this.li ??= { x: 0, z: 0, dash: 0 }; if (pressed) this.li.dash = .15;
        // новий напрям застосовуємо на тому самому кроці, на якому його надіслано
        const L = this.buf.at(-1), env = envOf(ctx(L.g, this.id, L.t + (now - this.gotAt) + .05, this.w, bits(this.srv[8])), P); move(P, this.li, DT, env); this.btn = env.btn;
        if (P.y <= 0) for (const p of S.pads) if (Math.hypot(P.x - p.x, P.z - p.z) < 1.1) { P.vy = 10.5; P.y = .01; P.vx *= 1.3; P.vz *= 1.3; }
        this.hist.push({ n: this.step, x: P.x, z: P.z, y: P.y, vx: P.vx, vz: P.vz, vy: P.vy }); if (this.hist.length > 120) this.hist.shift();
        if (send) { this.li.x = inp.x; this.li.z = inp.z; this.send({ t: 'in', s: this.step, x: +inp.x.toFixed(2), z: +inp.z.toFixed(2), d: pressed ? 1 : 0, h: inp.hold ? 1 : 0 }); }
        pressed = false; inp.dash = 0;
      }
    }
    if (!play) inp.dash = 0;
    if (this.off == null || !this.buf.length) return;
    const rt = this.t = S?.phase === 'intro' ? this.buf.at(-1).t : Math.max(this.buf[0].t, now + this.off - .1), b = this.buf; let i = b.length - 1; while (i > 0 && b[i].t > rt) i--;
    const A = b[i], B = b[i + 1] || A, k = B.t > A.t ? Math.min(1, Math.max(0, (rt - A.t) / (B.t - A.t))) : 0; this.ents.clear();
    for (const p of A.e) {
      const q = B.e.find(z => z[0] === p[0]) || p, jump = Math.hypot(q[1] - p[1], q[2] - p[2]) > 4, l = n => jump ? q[n] : p[n] + (q[n] - p[n]) * k; let da = q[7] - p[7]; da = Math.atan2(Math.sin(da), Math.cos(da));
      this.ents.set(p[0], { x: l(1), z: l(2), y: l(3), vx: l(4), vz: l(5), face: p[7] + da * k, fall: !!(p[8] & 1), dead: !!(p[8] & 2), giant: !!(p[8] & 4), dash: !!(p[8] & 8), orca: !!(p[8] & 16), squat: !!(p[8] & 32), ...bits(p[8]), cd: p[9], sc: p[10] });
    }
    this.g = mixG(A.g, B.g, k);
    const m = this.ents.get(this.id), dec = Math.exp(-9 * dt); this.ro = this.ro.map(v => v * dec);
    if (m && P && play && !(this.srv[8] & 1)) Object.assign(m, { x: P.x + this.ro[0], y: Math.max(0, P.y + this.ro[1]), z: P.z + this.ro[2], vx: P.vx, vz: P.vz, face: P.face, dash: P.dashT > 0, squat: P.sq > 0, pose: P.pose > 0, cd: P.cd, fall: false, dead: false });
    while (this.evq.length && this.evq[0].t <= rt + .02) onEvent(this.evq.shift().e);
  }
  leave() { this.dead = true; clearInterval(this.pt); clearTimeout(this.rt); this.send({ t: 'leave' }); this.ws.close(); sess('peng', null); try { history.replaceState(null, '', location.pathname); } catch {} $('#net').classList.remove('on'); }
}

/* ---------- Екрани ---------- */
const P = id => S.players.find(p => p.id === id), mine = () => P(game?.id), isHost = () => S.host === game.id;
function show(id) { $$('.scr').forEach(s => s.classList.toggle('on', s.id === id)); $('#exit').style.display = ['hud', 'stats', 'pick'].includes(id) ? '' : 'none'; document.body.dataset.scr = id; }
function setState(s) {
  const old = S; S = s; const ch = !old || old.phase !== s.phase || old.round !== s.round || old.duel !== s.duel;
  phaseAt = now - s.pt; if (old && s.players.length > old.players.length) sfx.join();
  if (old?.paused && !s.paused && game.reset) { game.pred = null; game.buf = []; game.off = null; game.hist = []; }
  pauseUI(old);
  scene.sync(s.players);
  document.body.classList.toggle('ishost', isHost()); $$('.host').forEach(n => n.hidden = !isHost()); $$('.host').forEach(n => n.style.display = isHost() ? '' : 'none');
  if (s.phase === 'lobby') { if (ch) show('lobby'); lobby(); }
  if (ch && ['intro', 'play', 'over'].includes(s.phase)) show('hud');
  if (ch && ['play', 'over'].includes(s.phase) && !['intro', 'play'].includes(old?.phase)) { scene.ice.reset(s.R0, s.pads); scene.props.setup(s); panel.setup(s, game, inp); $('#card').className = ''; }   // повернення посеред раунду
  if (!ch && old && s.phase === 'play' && old.mode !== s.mode) { scene.ice.reset(s.R0, s.pads); scene.props.setup(s); panel.setup(s, game, inp); lastStage = 0; warned = -1; big(`Етап ${s.leg} з 3: ${['спуск', 'переправа', 'сутичка'][s.leg - 1]}`, 'pop txt'); sfx.turn(); }
  if (ch && !['intro', 'play', 'over'].includes(s.phase)) panel.clear();
  if (ch && s.phase !== 'lobby') $('#rules').classList.remove('on');
  if (ch && s.phase === 'intro') intro();
  if (ch && s.phase === 'play') { big('Гайда!', 'pop'); sfx.go(); $('#card').className = ''; lastStage = 0; warned = -1; }
  if (ch && s.phase === 'over') { setWind(.1); big(s.winner === game.id ? 'Ти король крижини!' : `Раунд за гравцем ${P(s.winner).name}`, 'txt'); s.winner === game.id ? sfx.win() : sfx.lose(); }
  if (s.phase === 'stats') { if (ch) stats(); $('#next').textContent = mine()?.ready ? 'Чекаємо інших…' : s.single ? 'Ще раз' : 'Далі'; $('#other').style.display = s.single ? '' : 'none'; }
  if (s.phase === 'intro') { const hu = s.players.filter(p => !p.bot && p.online), rd = hu.filter(p => p.ready).length, boss = s.manual && isHost(); $('#rdy').disabled = s.manual ? s.go1 || (!boss && mine()?.ready) : !!mine()?.ready;
    $('#rdy span').textContent = boss ? `Почати раунд${hu.length > 1 ? ` · готові ${hu.filter(p => p.ready && p.id !== s.host).length} з ${hu.length - 1}` : ''}` : mine()?.ready ? s.manual ? 'Чекаємо господаря' : 'Чекаємо інших' : 'Готовий'; void rd; }
  if (s.phase === 'pick') pick(ch || old.picked !== s.picked || old.sel !== s.sel, ch);
  if (ch && s.phase === 'podium') podium();
  if (['intro', 'play', 'over'].includes(s.phase)) chips();
}
let resumeT = 0;
function pauseUI(old) {
  const p = $('#pause'); p.classList.toggle('on', !!S.paused); p.classList.toggle('cnt', !!S.resume); if (!S.paused) { resumeT = 0; return; }
  if (S.resume && !old?.resume) { resumeT = performance.now() + 3000; p.n = 4; } if (!S.resume) { resumeT = 0; $('#pause h2').textContent = 'Пауза'; }
  $('#pause p').textContent = isHost() ? 'Гра чекає на тебе' : `Чекаємо, поки ${P(S.host)?.name ?? 'господар'} продовжить`;
}
function quit() { $('#pause').className = ''; $('#rules').classList.remove('on'); $('#sand').classList.remove('on'); panel.clear(); setWind(.1); game?.leave(); game = null; S = null; $('#net').classList.remove('on'); $('#labels').replaceChildren(); menu(); }
function menu() { show('menu'); scene.sync([{ id: 0, color: me.color }]); swatches('#msw', me.color, []); $('#cname').textContent = `Шапка: ${COLORS.find(c => c.id === me.color).name.toLowerCase()}`; }
function swatches(q, cur, busy) {
  $(q).replaceChildren(...COLORS.map(c => { const b = el('button', c.id === cur ? 'on' : busy.includes(c.id) ? 'busy' : '', hat(c.id)); b.type = 'button'; b.title = c.name; b.setAttribute('aria-label', c.name); b.setAttribute('aria-pressed', c.id === cur); b.onclick = () => { sfx.tap(); if (game) { game.cmd({ a: 'color', v: c.id }); if (!busy.includes(c.id)) me.color = c.id; } else me.color = c.id; store('peng-color', me.color); if (!game) menu(); }; return b; }));
}
const badge = k => el('em', 'df d-' + k.diff, DIFF[k.diff]);
function rules() {
  $$('#rounds button').forEach(b => b.classList.toggle('on', +b.dataset.r === S.rounds)); $$('#mstart button').forEach(b => b.classList.toggle('on', !!+b.dataset.m === S.manual)); $$('#diff button').forEach(b => b.classList.toggle('on', S.diff.includes(b.dataset.d)));
  const d = S.diff.length === 3 ? 'усі режими' : S.diff.map(k => ({ easy: 'легкі', medium: 'середні', hard: 'важкі' })[k]).join(' і '); $('#rsum').textContent = `${S.rounds} ${plural(S.rounds, 'раунд', 'раунди', 'раундів')}, ${d}, ${S.manual ? 'раунд запускає господар' : 'раунд починається сам'}`;
  const n = MODES.filter(k => S.diff.includes(k.diff)).length; $('#dinfo').textContent = `У матчі ${n} ${plural(n, 'режим', 'режими', 'режимів')}${n < S.rounds ? ', деякі повторяться' : ''}`; for (const b of $$('#rules .seg button')) b.disabled = !isHost();
}
function lobby() {
  const n = S.players.length, code = game.code; $('#ltitle').textContent = code ? `Кімната ${code}` : 'Пісочниця'; $('#modeseg').parentNode.style.display = code ? 'none' : '';  $('#modeb').parentNode.classList.toggle('gone', !S.single);
  $$('#modeseg button').forEach(b => b.classList.toggle('on', !!+b.dataset.one === !!S.single)); if (S.single) { const k = modeById(S.single.mode), u = k.mutators.find(u => u.id === S.single.mut); $('#modeb').textContent = k.name + (u ? ` · ${u.name}` : ''); }
  $('#lsub').textContent = `${n} ${plural(n, 'пінгвін', 'пінгвіни', 'пінгвінів')} із 6${n < 4 ? '. До чотирьох додамо ботів' : ''}`; $('#copy').style.display = code ? '' : 'none';
  swatches('#lsw', mine()?.color, S.players.filter(p => p.id !== game.id).map(p => p.color)); $('#botn').textContent = S.players.filter(p => p.bot).length;
  rules(); $('#waith').style.display = isHost() ? 'none' : '';
}
const title = () => S.duel ? 'Дуель за корону' : S.leg ? `Етап ${S.leg} з 3` : S.single ? modeById(S.mode).name : S.final ? 'Фінал' : `Раунд ${S.round} з ${S.rounds}`;
let count = 0, lastStage = 0, warned = -1, walked = 0, windVol = .1, clackT = 0, beat = 0;
function intro() {
  S.final ? sfx.roll() : sfx.round(); count = 4; scene.ice.reset(S.R0, S.pads); scene.props.setup(S); panel.setup(S, game, inp); scene.fx.p.forEach(p => p.l = Math.min(p.l, .01)); $('#feed').replaceChildren(); $('#big').textContent = '';
  const m = info(), mu = m.mutators.find(x => x.id === S.mut), c = $('#card'); c.children[0].textContent = S.single ? 'Пісочниця' : title() + (S.final && !S.duel ? ': зірок утричі більше' : ''); $('#tip').textContent = S.duel ? '' : m.tip || ''; $('#keys').textContent = m.noStick && m.noBtn ? '' : m.noStick ? `Пробіл: ${m.button.toLowerCase()}` : m.noBtn ? 'WASD або стрілки' : `WASD або стрілки, пробіл: ${m.button.toLowerCase()}`; c.children[1].textContent = m.name;
  c.children[2].textContent = S.duel ? 'Порівну зірок. Хто встоїть, той і король.' : m.goal; c.children[3].textContent = mu ? `${mu.name}: ${mu.text.toLowerCase()}` : ''; c.className = 'on';
  $('#windr').style.opacity = 0; $('#labels').replaceChildren();
  const IN = mine()?.inRound; $('#dash').style.visibility = IN && !m.noBtn ? '' : 'hidden'; $('#stick').style.visibility = IN && !m.noStick ? '' : 'hidden';
}
function big(t, cls) { const b = $('#big'); clearTimeout(big.t); b.className = ''; b.textContent = t; void b.offsetWidth; b.className = cls; if (cls.includes('pop')) big.t = setTimeout(() => { b.className = ''; b.textContent = ''; }, cls.includes('txt') ? 1700 : 900); }
function chips() { $('#chips').replaceChildren(...S.ranking.map(P).filter(p => p.inRound).map(p => { const c = el('div', 'chip' + (p.id === game.id ? ' me' : ''), hat(p.color), p.name, el('b', '', String(info().score ? 0 : p.stars))); c.dataset.id = p.id; return c; })); }
function stats() {
  scene.ice.reset(11, []); const R = S.result, d = $('#stats'), order = [...S.players].sort((a, b) => R.before[b.id] - R.before[a.id] || a.id - b.id), max = Math.max(9, ...S.players.map(p => p.stars));
  show('stats'); d.classList.remove('r'); $$('.tabs button').forEach((b, i) => b.classList.toggle('on', !i)); $('.stt h2').textContent = S.single ? modeById(R.mode).name : R.final ? 'Підсумок фіналу' : `Після раунду ${S.round}`;
  const T = $('#table'); T.style.setProperty('--n', S.players.length);
  const rows = order.map((p, i) => {
    const r = R.rows.find(x => x.id === p.id), pips = el('div', 'pips', ...p.hist.slice(-11).map((h, j, H) => el('i', (h >= 3 ? 'p3' : h ? 'p' : '') + (j === H.length - 1 ? ' new' : ''), String(h)))), num = el('span', '', String(R.before[p.id]));
    const e = el('div', 'row' + (p.id === game.id ? ' me' : ''), el('div', 'fill'), el('span', 'pl', String(i + 1)), hat(p.color), el('span', 'nm', p.name), pips, el('span', 'plus', r?.plus ? `+${r.plus}` : ''), el('span', 'sum', num, star()));
    e.style.setProperty('--k', HEX[p.color]); e.style.transform = `translateY(calc(var(--h)*${i}))`; e.style.animationDelay = i * 70 + 'ms'; return { e, p, num };
  });
  T.replaceChildren(...rows.map(r => r.e)); const key = S.rev, ok = () => S?.phase === 'stats' && T.contains(rows[0].e); void key;
  rows.forEach(r => r.e.firstChild.style.width = R.before[r.p.id] / max * 100 + '%');
  setTimeout(() => { if (!ok()) return; rows.forEach(({ e, p, num }) => { e.firstChild.style.width = p.stars / max * 100 + '%'; const a = R.before[p.id], n = p.stars - a; for (let q = 1; q <= n; q++) setTimeout(() => { num.textContent = a + q; if (p.id === game?.id) sfx.star(q); }, q * 110); }); }, 1200);
  setTimeout(() => { if (!ok()) return; rows.forEach(({ e, p }) => { const i = S.ranking.indexOf(p.id); e.style.transform = `translateY(calc(var(--h)*${i}))`; e.children[1].textContent = i + 1; }); }, 2300);
  $('#awards').replaceChildren(...R.awards.map((a, i) => { const n = el('div', 'aw', hat(P(a.id).color), el('div', '', el('b', '', a.title), el('p', '', `${P(a.id).name}, ${a.text}`))); n.style.animationDelay = .5 + i * .2 + 's'; return n; }));
  const cols = modeById(R.mode).cols, tb = el('table', '', el('tr', '', el('th', '', 'Гравець'), ...cols.map(c => el('th', '', c[0]))));
  for (const r of R.rows) tb.append(el('tr', '', el('td', '', el('span', '', hat(P(r.id).color), P(r.id).name)), ...cols.map(([, k]) => el('td', r[k] > 0 && r[k] === Math.max(...R.rows.map(x => x[k])) ? 'best' : '', String(r[k])))));
  $('#roundt').replaceChildren(tb); const x = R.rows.findIndex(r => r.id === game.id), r = R.rows[x];
  $('#mine').textContent = r ? `Ти: ${x + 1} місце. ${cols.slice(0, 2).map(([a, k]) => `${a}: ${r[k]}`).join(', ')}` : '';
}
function pick(anim, first) {
  if (!anim) return; show('pick'); const ch = P(S.chooser), I = S.chooser === game.id, my = I && !S.picked, sel = S.sel && modeById(S.sel), D = $('#pick');
  D.classList.toggle('wait', !my); D.classList.toggle('mine', I); D.style.setProperty('--w', HEX[ch.color]);
  $('#who').replaceChildren(hat(ch.color), el('div', '', el('b', '', I ? 'Обираєш ти!' : `Обирає ${ch.name}`), el('span', '', (S.nextFinal ? 'Попереду фінал. Обирає той, у кого найменше зірок' : 'Наступний раунд. Обирає той, хто був останнім'))));
  $('#pick h3').textContent = S.picked ? 'Обрано!' : sel ? (I ? 'Тепер обери мутатор' : 'Лишився мутатор') : S.nextFinal ? 'Фінал' : 'Режим';
  $('#cards').replaceChildren(...S.cards.map(id => { const k = modeById(id), b = el('button', 'mc' + (S.sel === id ? ' sel' : S.sel ? ' no' : '') + (first ? '' : ' still'), badge(k), el('b', '', k.name), el('p', '', k.goal)); b.disabled = !my; b.onclick = () => { sfx.tap(); game.cmd({ a: 'mode', v: id }); }; return b; }));
  $('#muts').replaceChildren(...(sel?.mutators.length ? [{ id: null, name: 'Без мутатора', text: 'Звичайні правила' }, ...sel.mutators] : []).map(u => { const b = el('button', 'mu' + (S.picked ? S.selMut === u.id ? ' sel' : ' no' : ''), el('b', '', u.name), el('span', '', u.text)); b.disabled = !my; b.onclick = () => { sfx.tap(); game.cmd({ a: 'mut', v: u.id }); }; return b; }));
  if (S.picked) sfx.picked(); else if (first) { sfx.pick(); if (I) { sfx.go(); navigator.vibrate?.([80, 60, 80]); } } $('.bar').style.visibility = S.picked ? 'hidden' : '';
}
// Вибір окремого режиму в пісочниці
function sand() {
  const c = S.single || { mode: 'shove', mut: null }, k = modeById(c.mode), set = (mode, mut) => { sfx.tap(); game.cmd({ a: 'single', v: { mode, mut } }); setState(game.m.state()); sand(); };
  $('#slist').replaceChildren(...['easy', 'medium', 'hard'].flatMap(d => [el('h3', 'd-' + d, DIFF[d]), ...[...MODES, ...FINALS].filter(q => q.diff === d).map(q => { const b = el('button', 'mc still' + (q.id === c.mode ? ' sel' : ''), FINALS.includes(q) ? el('em', '', 'Фінал') : '', el('b', '', q.name), el('p', '', q.goal)); b.onclick = () => set(q.id, null); return b; })]));
  $('#smuts').replaceChildren(...[{ id: null, name: 'Без мутатора', text: 'Звичайні правила' }, ...k.mutators].map(u => { const b = el('button', 'mu still' + (u.id === c.mut ? ' sel' : ''), el('b', '', u.name), el('span', '', u.text)); b.onclick = () => set(c.mode, u.id); return b; }));
}
function podium() {
  scene.ice.reset(11, []); show('podium'); const w = P(S.champion); $('#podium h2').textContent = w.id === game.id ? 'Ти Король крижини!' : `Король крижини: ${w.name}`; $('#podium h2').textContent += ` ${w.stars} ★`; sfx.king();
}
function pop3(x, z, text, id) { const q = scene.at(x, 1.8, z), n = el('div', 'pt', text); n.style.cssText = `left:${q[0]}px;top:${q[1]}px;color:${HEX[P(id)?.color] || '#fff'}`; $('#hud').append(n); setTimeout(() => n.remove(), 900); }
function onEvent(e) {
  scene.event(e); panel.event(e); const my = [e.a, e.b, e.id].includes(game.id);
  const x = e.x ?? game.ents.get(e.id)?.x ?? 0;
  if (e.k === 'hit') { sfx.hit(e.pw, x); if (my && e.pw > 5) navigator.vibrate?.(25); } else if (e.k === 'splash') sfx.splash(x, e.id === game.id); else sfx[e.k]?.(x);
  if (['eat', 'cook', 'gem', 'ring', 'catch', 'boss', 'chest'].includes(e.k)) pop3(e.x, e.z, e.n ? `+${e.n}` : '0', e.id); if (e.k === 'puffer') pop3(e.x, e.z, '−2', e.id); if (e.k === 'bite' || e.k === 'chomp') pop3(e.x, e.z, '−1', e.id);
  if (e.k === 'pins') { pop3(e.x, e.z, `+${e.n}`, e.id); if (e.s && e.id === game.id) big('Страйк!', 'pop txt'); } if (e.k === 'boot') pop3(e.x, e.z, '−1', e.id);
  if (e.k === 'chest') big(e.id === game.id ? 'Скарб твій!' : `${P(e.id)?.name}: +3!`, 'pop txt'); if (e.k === 'boom') pop3(e.x, e.z, '−1', e.id);
  if (e.k === 'fin') big(e.id === game.id ? 'Фініш!' : `${P(e.id)?.name} на фініші`, 'pop txt'); if (e.id === game.id) { if (e.k === 'spot') big('Помітили!', 'pop txt'); if (e.k === 'found') big('Тебе викрили!', 'pop txt'); if (e.k === 'oops') big('Це не гравець!', 'pop txt'); if (e.k === 'gull') big('Чайка вкрала рибу!', 'pop txt'); }
  if (e.k === 'found' && e.by === game.id) big(`Викрито: ${P(e.id)?.name}!`, 'pop txt'); if (e.k === 'end') big(`Кидок ${e.i + 1}`, 'pop txt'); if (e.k === 'goal') pop3(e.x, e.z, `+${e.v}`, e.id); if (e.k === 'drat') pop3(x, game.ents.get(e.id)?.z ?? 0, '−1', e.id);
  if (e.k === 'turn') big(e.id === game.id ? 'Тепер ти косатка!' : `Далі косатка: ${P(e.id)?.name}`, 'pop txt'); if (e.k === 'grab' && e.id === game.id) { navigator.vibrate?.(60); big('Краб у тебе!', 'pop txt'); } if (e.k === 'pinch' && e.s) { if (e.id === game.id) big('Пастка: −2', 'pop txt'); } else if (e.k === 'pinch' && e.id !== game.id) big(`${P(e.id)?.name}: вщипнуто!`, 'pop txt');
  if (e.k === 'fall') { const p = P(e.id), by = P(e.by); if (p && (by || !info().score)) { const n = el('div', '', ...(by ? [hat(by.color), by.name, '→'] : []), hat(p.color), by ? p.name : `${p.name} у воді`); $('#feed').append(n); setTimeout(() => n.remove(), 3500); } if (e.id === game.id) { navigator.vibrate?.([60, 40, 90]); if (S.phase === 'play' && !info().score) big('Бовть!', 'pop'); } }
  if (e.k === 'giant' && P(e.id)) big(`${P(e.id).name} росте!`, 'pop txt');
}
function hud(hdt) {
  const el0 = now - phaseAt, t = game.t || 0;
  if (S.phase === 'intro') { const c = Math.ceil(INTRO - el0), left = S.manual && !S.go1 ? '' : String(Math.max(0, c - 3)); if ($('#rdy b').textContent !== left) $('#rdy b').textContent = left; if (c <= 3 && c < count && c > 0) { count = c; $('#card').classList.add('off'); big(String(c), 'pop'); sfx.tick(); } $('#timer b').textContent = ''; $('#timer span').textContent = ''; $('#warn').className = ''; }
  if (S.phase === 'play') { const A = S.mode === 'shove' ? arenaAt(t, S.R0, S.fast) : { warn: 0, stage: 0 }; $('#timer b').textContent = ['auction', 'curling', 'photo', 'draw', 'chairs', 'bowling', 'clock', 'cups', 'quiz'].includes(S.mode) ? '' : S.mode === 'orca' ? game.g._z || (game.g.l ?? '') : Math.max(0, Math.ceil(S.time - t)); $('#timer span').textContent = S.mode === 'orca' && game.g.o ? (game.g._z ? 'Готуйтеся!' : `Косатка: ${P(game.g.o)?.name} · ${game.g._q} з ${game.g._n}`) : title();
    for (const c of game.g.c || []) { clackT -= hdt; if (clackT <= 0) { clackT = Math.max(.12, Math.min(.8, c[5] * .1)); sfx.clack(c[2], c[1] === game.id); } }
    $('#warn').className = A.warn > 0 ? 'on' : ''; if (A.warn > 0 && warned !== A.stage) { warned = A.stage; sfx.creak(); } if (A.stage > lastStage) { lastStage = A.stage; sfx.crack(); } } else $('#warn').className = '';
  const w = game.w, wp = w ? Math.hypot(...w) : 0; $('#windr').style.opacity = Math.min(1, wp / 1.5); if (wp > .1) $('#windr').style.transform = `rotate(${Math.atan2(w[0], -w[1]).toFixed(3)}rad)`;
  const wl = S.phase === 'play' ? Math.round((.1 + wp * .2) * 10) / 10 : .1; if (wl !== windVol) setWind(windVol = wl);
  for (const c of $('#chips').children) { const e = game.ents.get(+c.dataset.id); c.classList.toggle('out', !!e && (e.fall || e.dead)); if (e && info().score) { const v = String(S.leg ? S.tri?.[c.dataset.id] ?? 0 : Math.floor(e.sc)), b = c.lastChild; if (b.textContent !== v) b.textContent = v; } }
  const m = game.ents.get(game.id); if (m && S.phase === 'play' && !m.fall && !m.dead && m.y < .1 && Math.hypot(inp.x, inp.z) > .2) { walked += Math.hypot(m.vx, m.vz) * hdt; if (walked > 1.5) { walked = 0; sfx.step(m.x); } }
  const btn = m ? envOf(ctx(game.g, game.id, t, [0, 0], m), m).btn : 'dash', bt = S.mode === 'snowball' ? 'Поштовх' : S.mode === 'fishing' ? 'Тягнути' : S.mode === 'disco' ? 'Стрибок' : S.mode === 'bowling' ? 'Пуск' : S.mode === 'derby' ? 'Вперед' : S.mode === 'clock' ? 'Стоп' : btn === 'place' ? `Плитка ×${game.g._k?.find(k => k[0] === game.id)?.[1] ?? 0}` : { leap: 'Стрибок', snow: 'Кидок', launch: 'Пуск', brake: 'Гальмо', take: 'Узяти', slap: 'Ляпас', shout: 'Крик', pose: 'Поза', dig: 'Копати', none: '…', dash: 'Ривок', hop: 'Стрибок', squat: 'Присісти', throw: 'Кинути', strike: 'Удар' }[btn]; if ($('#dash span').textContent !== bt) $('#dash span').textContent = bt;
  const r = m ? 1 - Math.min(1, m.cd / CD[btn]) : 0; beat = panel.update(hdt, t, game.ents, game.id, S.phase === 'intro'); $('#dash').style.setProperty('--c', r); $('#dash').classList.toggle('rdy', r >= 1 && !m?.fall && !m?.dead);
}
function labels() {
  const L = $('#labels'), on = S && ['lobby', 'intro', 'play', 'over', 'podium'].includes(S.phase); if (!on) { if (L.children.length) L.replaceChildren(); return; }
  const hush = (info().noNames || S.mut === 'fog') && ['play', 'over', 'intro'].includes(S.phase);
  for (const p of S.players) { let n = L.querySelector(`[data-id="${p.id}"]`); if (!n) { n = el('div'); n.dataset.id = p.id; L.append(n); } const tx = S.phase === 'podium' ? `${S.ranking.indexOf(p.id) + 1}. ${p.name}: ${p.stars} ★` : p.name; if (n.textContent !== tx) n.textContent = tx; n.className = p.id === game.id ? 'me' : ''; const q = (S.phase === 'podium' && p.id === S.champion) || (hush && !(S.mode === 'hidden' && game.ents.get(p.id)?.mark)) ? null : scene.project(p.id, S.phase === 'podium' ? 3 : 2.7); n.style.display = q ? '' : 'none'; if (q) n.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-100%)`; }
  for (const n of [...L.children]) if (!P(+n.dataset.id)) n.remove();
}

/* ---------- Керування ---------- */
const stick = $('#stick'), knob = $('#stick i'), keys = new Set(); let sid = null, sx = 0, sy = 0;
const active = () => S && ['intro', 'play', 'over'].includes(S.phase);
for (const t of ['touchend', 'click']) addEventListener(t, unlock, { passive: true });      // айфон вмикає звук лише після відпускання пальця
const letGo = () => { sid = null; inp.x = inp.z = 0; inp.hold = false; knob.style.transform = ''; stick.style.cssText = stick.style.visibility ? `visibility:${stick.style.visibility}` : ''; };
const settle = () => { if (!document.activeElement?.matches?.('input')) { scrollTo(0, 0); document.body.scrollTop = 0; } };
for (const e of ['focusout', 'resize', 'orientationchange']) addEventListener(e, () => { settle(); setTimeout(settle, 300); });
for (const e of ['gesturestart', 'dblclick']) document.addEventListener(e, v => v.preventDefault(), { passive: false });
document.addEventListener('visibilitychange', () => { letGo(); keys.clear(); if (document.hidden) return; settle(); prev = performance.now(); unlock(); if (game?.revive && performance.now() - game.heard > 2500) game.revive(); });
addEventListener('pageshow', e => { if (e.persisted) game?.revive?.(); });
addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && e.isPrimary && sid !== null) letGo();      // палець загубився: джойстик не залипає
  unlock(); if (e.pointerType === 'touch') setTouch(true);
  if (!active() || e.pointerType === 'mouse' || sid !== null || e.clientX > innerWidth * .55 || e.target.closest('button')) return;
  sid = e.pointerId; const r = stick.offsetWidth / 2; sx = Math.max(r + 6, e.clientX); sy = Math.min(innerHeight - r - 6, Math.max(r + 6, e.clientY)); Object.assign(stick.style, { left: sx - r + 'px', top: sy - r + 'px', bottom: 'auto' }); steer(e);
});
function steer(e) { const R = stick.offsetWidth * .42, dx = e.clientX - sx, dy = e.clientY - sy, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / R); inp.x = l < 6 ? 0 : dx / l * k; inp.z = l < 6 ? 0 : dy / l * k; knob.style.transform = `translate(${dx / l * k * R}px,${dy / l * k * R}px)`; }
addEventListener('pointermove', e => { if (e.pointerId === sid) steer(e); });
const up = e => { if (e.pointerId === sid) { sid = null; inp.x = inp.z = 0; knob.style.transform = ''; letGo(); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
const hold = v => { inp.hold = v; }; $('#dash').addEventListener('pointerdown', e => { e.preventDefault(); inp.dash = 1; hold(true); panel.press(4); try { e.target.setPointerCapture?.(e.pointerId); } catch {} }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#dash').addEventListener(k, () => hold(false));
const kd = () => { const h = (...a) => a.some(k => keys.has(k)) ? 1 : 0, x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), z = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'), l = Math.hypot(x, z) || 1; inp.x = x / l; inp.z = z / l; };
addEventListener('keydown', e => { if (e.target.matches('input')) return; if (active() && /^(Arrow|Space|Key[WASD])/.test(e.code)) { e.preventDefault(); setTouch(false); unlock(); if (e.code === 'Space') { if (!e.repeat) { inp.dash = 1; hold(true); panel.press(4); } } else { keys.add(e.code); kd(); } } });
addEventListener('keyup', e => { if (e.code === 'Space') hold(false); if (keys.delete(e.code)) kd(); }); addEventListener('blur', () => { hold(false); keys.clear(); inp.x = inp.z = 0; });
addEventListener('contextmenu', e => { if (!e.target.matches('input')) e.preventDefault(); });

/* ---------- Кнопки меню ---------- */
const name = $('#name'); name.value = me.name; name.oninput = () => { me.name = name.value; store('peng-name', me.name); };
const begin = g => { sfx.tap(); game = g; document.activeElement?.blur(); if (store('peng-fs') === '1' && !fsOn()) setFs(true); };
$('#bots').onclick = () => begin(new Local()); $('#codeb').onclick = () => { sfx.tap(); $('#codep').classList.toggle('on'); }; $('#create').onclick = () => begin(new Online({ ...me, t: 'create' }));
$('#joinf').onsubmit = e => { e.preventDefault(); const c = $('#code').value.trim().toUpperCase(); if (c.length !== 4) return toast('Код складається з 4 літер'); begin(new Online({ ...me, t: 'join', code: c })); };
$$('[data-leave]').forEach(b => { b.addEventListener('click', () => { if (b.id === 'exit' && !b.armed) { b.armed = true; toast('Натисни ще раз, щоб вийти'); setTimeout(() => b.armed = false, 2600); return; } quit(); }); });
for (const [id, c] of [['bot', { a: 'bot' }], ['nobot', { a: 'nobot' }], ['start', { a: 'start' }], ['next', { a: 'ready' }],  ['again', { a: 'again' }], ['other', { a: 'lobby' }]]) $('#' + id).onclick = () => { sfx.tap(); game?.cmd(c); };
$$('#rounds button').forEach(b => b.onclick = () => { sfx.tap(); game.cmd({ a: 'rounds', v: +b.dataset.r }); });
$$('#mstart button').forEach(b => b.onclick = () => { sfx.tap(); game.cmd({ a: 'manual', v: !!+b.dataset.m }); });
$$('#diff button').forEach(b => b.onclick = () => { sfx.tap(); const d = b.dataset.d, v = S.diff.includes(d) ? S.diff.filter(k => k !== d) : [...S.diff, d]; if (!v.length) return toast('Лиши хоча б одну складність'); game.cmd({ a: 'diff', v }); });
$('#ruleb').onclick = () => { sfx.tap(); $('#rules').classList.add('on'); }; $('#rclose').onclick = () => { sfx.tap(); $('#rules').classList.remove('on'); };
$$('#modeseg button').forEach(b => b.onclick = () => { sfx.tap(); if (+b.dataset.one) { if (!S.single) { game.cmd({ a: 'single', v: { mode: store('peng-mode') || 'crab', mut: null } }); if (!game.m.single) game.cmd({ a: 'single', v: { mode: 'crab', mut: null } }); setState(game.m.state()); } sand(); $('#sand').classList.add('on'); } else game.cmd({ a: 'single', v: null }); });
$('#modeb').onclick = () => { sfx.tap(); sand(); $('#sand').classList.add('on'); }; $('#sdone').onclick = () => { sfx.tap(); store('peng-mode', S.single.mode); $('#sand').classList.remove('on'); };
$('#rdy').onclick = () => { sfx.tap(); game?.cmd({ a: S.manual && isHost() ? 'begin' : 'ready' }); };
$('#copy').onclick = () => { const u = `${location.origin}/?room=${game.code}`; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Посилання скопійовано'), () => toast(u)); };
$$('.tabs button').forEach(b => b.onclick = () => { sfx.tap(); $$('.tabs button').forEach(q => q.classList.toggle('on', q === b)); $('#stats').classList.toggle('r', b.dataset.tab === 'round'); });
$('#pausb').onclick = () => { sfx.tap(); game?.cmd({ a: 'pause', v: true }); }; $('#resume').onclick = () => { sfx.tap(); game?.cmd({ a: 'pause', v: false }); };
addEventListener('keydown', e => { if (e.repeat || e.target.matches('input') || !['KeyP', 'Escape'].includes(e.code)) return; if ($('#settings').classList.contains('on')) return openSet(false); if (S && isHost()) game.cmd({ a: 'pause', v: !S.paused }); });

/* ---------- Налаштування ---------- */
const openSet = v => { $('#settings').classList.toggle('on', v); if (v) syncSet(); };
$$('[data-set]').forEach(b => b.onclick = () => { unlock(); sfx.tap(); openSet(true); }); $('#sclose').onclick = () => { sfx.tap(); openSet(false); }; $('#settings').onclick = e => { if (e.target.id === 'settings') openSet(false); };
let showPing = store('peng-ping') === '1';
const fsEl = document.documentElement, fsReq = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen, fsCan = !!fsReq && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true), alone = matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || navigator.standalone;
const iphone = /iPhone|iPod/.test(navigator.userAgent), fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
async function setFs(on) {
  try { if (on) { await fsReq.call(fsEl, { navigationUI: 'hide' }); if (document.body.classList.contains('touch')) await screen.orientation?.lock?.('landscape').catch(() => {}); } else await (document.exitFullscreen || document.webkitExitFullscreen).call(document); store('peng-fs', on ? '1' : '0'); } catch { if (on) toast('Браузер не дозволив повний екран'); }
}
function syncSet() {
  $('#vol').value = Math.round(volume * 100); $('#volt').textContent = volume ? `${Math.round(volume * 100)} %` : 'Без звуку'; $('#oping').setAttribute('aria-checked', showPing); $('#ofs').setAttribute('aria-checked', fsOn());
  $('#ofs').classList.toggle('off', !fsCan); if (!fsCan) $('#fst').textContent = alone ? 'Вже ввімкнено' : iphone && !PREVIEW ? 'На iPhone: «Поділитися», потім «На початковий екран». Гра відкриється без панелей.' : 'Цей браузер не підтримує повний екран';
}
$('#vol').oninput = e => { setVolume(e.target.value / 100); $('#volt').textContent = volume ? `${e.target.value} %` : 'Без звуку'; }; $('#vol').onchange = () => { unlock(); sfx.join(); };
$('#oping').onclick = () => { showPing = !showPing; store('peng-ping', showPing ? '1' : '0'); sfx.tap(); syncSet(); pingUI(); };
$('#ofs').onclick = $('#fsb').onclick = () => { sfx.tap(); if (fsCan) setFs(!fsOn()); };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, syncSet);
function pingUI() {
  const n = $('#ping'); n.classList.toggle('on', showPing && !!game); if (!showPing || !game) return; const p = game.ping;
  n.dataset.q = game.m || p == null ? 0 : p < 80 ? 3 : p < 160 ? 2 : 1; n.lastElementChild.textContent = game.m ? 'Без сервера' : p == null ? '…' : `${p} мс`;
}
setInterval(pingUI, 500); syncSet();
$('#modesb').onclick = () => { $('#modes').classList.add('on'); }; $('#mclose').onclick = () => $('#modes').classList.remove('on');
$('#mlist').append(...['easy', 'medium', 'hard'].flatMap(d => [el('h3', 'd-' + d, DIFF[d]), ...MODES.filter(m => m.diff === d).map(m => el('div', 'mc rdy', el('b', '', m.name), el('p', '', m.goal), el('small', '', `Мутатори: ${m.mutators.map(x => x.name.toLowerCase()).join(', ')}`)))]), el('h3', '', 'Фінали'), ...FINALS.map(m => el('div', 'mc rdy', badge(m), el('b', '', m.name), el('p', '', m.goal))));
let rotOk = false; $('#rotok').onclick = () => { rotOk = true; }; let wake; const awake = async () => { try { wake ??= await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => wake = null, { once: true }); } catch {} };

/* ---------- Темрява й туман ---------- */
const dk = $('#dark'), dg = dk.getContext('2d');
function darken(play) {
  const d = play && scene.props.dark; if (!d) { if (dk.style.display !== 'none') dk.style.display = 'none'; return; } dk.style.display = '';
  const w = Math.ceil(innerWidth / 5), h = Math.ceil(innerHeight / 5); if (dk.width !== w || dk.height !== h) { dk.width = w; dk.height = h; } dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, w, h); dg.fillStyle = `rgba(${d.c},${d.a})`; dg.fillRect(0, 0, w, h); dg.globalCompositeOperation = 'destination-out';
  for (const [x, z, r] of d.l) { if (!r) continue; const [cx, cy] = scene.at(x, .6, z), [ex] = scene.at(x + r, .6, z), R = Math.max(1, Math.abs(ex - cx) / 5), g = dg.createRadialGradient(cx / 5, cy / 5, R * .55, cx / 5, cy / 5, R); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); dg.fillStyle = g; dg.fillRect(0, 0, w, h); }
}

/* ---------- Головний цикл ---------- */
let prev = performance.now(), btnKey = '';
export function tick(ms) {
  const dt = Math.min(.1, Math.max(0, (ms - prev) / 1000)); prev = ms; const hold = !!S?.paused; if (!hold) now += dt;
  if (resumeT && S?.resume) { const c = Math.ceil((resumeT - performance.now()) / 1000), h = $('#pause'); if (c > 0 && c < h.n) { h.n = c; const t = $('#pause h2'); t.textContent = c; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; sfx.tick(); } }
  game?.update(dt);
  const ph = S?.phase, play = ['intro', 'play', 'over'].includes(ph);
  if (game && S && play && !hold) hud(dt);
  if (ph === 'pick') { const c = P(S.chooser); $('.bar i').style.transform = `scaleX(${Math.max(0, 1 - (now - phaseAt) / (c?.bot || !c?.online ? 9 : 45))})`; }
  const key = `${ph}${!!(game && S && isHost())}`; if (key !== btnKey) { btnKey = key; $('#pausb').style.display = S && isHost() && !['lobby', 'podium'].includes(ph) ? '' : 'none'; $('#fsb').style.display = fsCan && (!S || ['lobby', 'podium'].includes(ph)) ? '' : 'none'; }
  scene.render(hold ? 0 : dt, { mode: !S ? 'menu' : play ? 'play' : ph === 'pick' ? 'stats' : ph, players: S ? S.players : [{ id: 0, color: me.color }], me: game?.id, ents: game?.ents, t: ph === 'intro' ? 0 : game?.t ?? 0, fast: S?.fast, wind: play ? game?.w : null, ranking: S?.ranking, winner: ph === 'over' ? S.winner : null, g: play ? game?.g : null, beat, leg: S?.leg, noArrow: !!(S && play && ['hidden', 'auction', 'draw', 'clock', 'memory', 'odd', 'cups', 'quiz'].includes(S.mode)), holder: play && !!game?.g?.c?.some(c => c[1] === game.id), tp: S?.mode === 'ferry' && game?.buf?.length ? Math.max(0, game.buf.at(-1).t + (now - game.gotAt) + .05) : undefined, intro: ph === 'intro' ? .02 + (now - phaseAt) / 2.2 : 0 });
  darken(play); labels(); $('#rot').classList.toggle('on', !!play && !rotOk && document.body.classList.contains('touch') && innerHeight > innerWidth);
}
window.game = { get S() { return S; }, get g() { return game; }, scene, tick, loaded, stop: false };
let fails = 0;
(function loop(t) { requestAnimationFrame(loop); if (!window.game.stop) { try { tick(t ?? performance.now()); fails = 0; } catch (e) { if (!fails++) console.error(e); } if (S && now % 5 < .02) awake(); } })();
menu();
const room = new URLSearchParams(location.search).get('room'), saved = JSON.parse(sess('peng') || 'null');
if (!PREVIEW && saved && (!room || saved.code === room)) game = new Online(saved); else if (!PREVIEW && room) { $('#code').value = room; $('#codep').classList.add('on'); toast('Обери шапку й натисни «Увійти»'); }
