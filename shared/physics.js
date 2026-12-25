// Рух, спільний для сервера й телефона: телефон цими ж формулами передбачає власного пінгвіна
export const DT = 1 / 60, PR = 0.75, ACC = 14.5;
const DRAG = 2.2, DASH = 7.6, G = 26;
export const CD = { dash: 1.7, hop: 2.4, squat: 2, throw: 0.5, strike: 1.9, leap: 0.6, place: 0.45, snow: 0.8, launch: 9, brake: 1.3, take: 0.35, slap: 1, shout: 3, pose: 1.7, dig: 0.6, none: 1 };
export const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Крижина «Штовханини», що тане кільцями
export function arenaAt(t, R0, fast) {
  const k = fast ? 0.6 : 1, falls = [16, 29, 42].map(v => v * k), radii = [1, 0.8, 0.62, 0.45];
  let stage = 0;
  while (stage < 3 && t >= falls[stage]) stage++;
  let R = R0 * radii[stage]; const melt = 50 * k;
  if (t > melt) R = R0 * radii[3] * clamp(1 - (t - melt) / 22, 0.2, 1);
  const warn = stage < 3 && t > falls[stage] - 3 ? 1 - (falls[stage] - t) / 3 : 0;
  return { R, stage, warn, melt: t > melt ? R / (R0 * radii[3]) : 1 };
}
export const arenaRadii = R0 => [1, 0.8, 0.62, 0.45].map(k => k * R0);
// «Гора тане»: берег підступає до вершини, висота схилу залежить від відстані до центру
export const TOP = 2.6, HILL = 5;
export const shoreAt = (t, R0) => R0 * (1 - 0.52 * clamp(t / 50, 0, 1));
export const hillY = (r, R0) => { const s = clamp((r - 1.8) / (R0 * 1.15 - 1.8), 0, 1); return HILL * (1 - s * s * (3 - 2 * s)); };

// Прямокутні траси: біжимо зліва направо
export const LX = 14, LZ = 7.5, BANK = 10;
export const floes = (t, mut) => { const o = []; for (let c = 0; c < 5; c++) { const v = (1.5 + 0.4 * (c * 2 % 3)) * (mut === 'rapid' ? 1.65 : 1) * (c % 2 ? -1 : 1); for (let k = 0; k < 5; k++) { const z = ((k * 5.2 + c * 1.7 + v * t) % 26 + 26) % 26 - 13; o.push({ i: c * 5 + k, c, x: c * 4 - 8, z, v, r: 1.95 }); } } return o; };
export const floeAt = (e, t, mut) => floes(t, mut).find(f => hyp(f.x - e.x, f.z - e.z) < f.r);
export const powerAt = t => 0.5 - 0.5 * Math.cos(t * 2.5);
// Клітинки «Скарбу під снігом»
export const digCells = R => { const o = []; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (hyp(i, j) * 2 < R - 1.1) o.push({ c: (j + 7) * 15 + i + 7, i, j, x: i * 2, z: j * 2 }); return o; };
export const SLIDE = 9;

// Умови руху для одного пінгвіна. c: {mode, mut, R0, t, w, tilt, holder, orca, strike}
export function envOf(c, p = {}) {
  const e = { wx: 0, wz: 0, btn: 'dash', acc: 1, drive: 0, wall: 0, wrap: 0, out: 0, R0: c.R0, drag: 1, cz: 0, box: null, core: 0, still: false };
  switch (c.mode) {
    case 'shove': e.wx = c.w[0]; e.wz = c.w[1]; break;
    case 'crab': e.wall = c.R0; if (c.holder) { e.btn = 'throw'; e.acc = 1.15; } break;
    case 'trail': e.btn = 'hop'; e.drive = c.mut === 'speed' ? Math.min(8.5, 4.6 + c.t * 0.1) : 4.7; if (c.mut === 'portal') e.wrap = c.R0; break;
    case 'plate': e.wx = c.tilt[0] * 16; e.wz = c.tilt[1] * 16; break;
    case 'snowball': e.wall = c.R0; if (c.mut === 'hill') e.out = 4; break;
    case 'orca': e.wall = c.R0; if (c.rest) { e.still = true; e.btn = 'none'; break; } if (c.orca) { e.btn = 'strike'; e.acc = c.strike ? 0.2 : 1.6; } else e.acc = 0.85; break;
    case 'peak': e.out = 6; break;
    case 'ferry': e.btn = 'leap'; e.box = [LX, 9.4]; if (p.y <= 0) e.cz = floeAt(p, c.t, c.mut)?.v || 0; break;
    case 'bridge': e.btn = 'place'; e.box = [LX, LZ - 0.4]; e.acc = 0.75; if (c.slip) e.drag = 0.25; break;
    case 'siege': e.btn = 'snow'; e.wall = c.R0; break;
    case 'curling': e.btn = 'launch'; if (c.mark) { e.acc = 0; e.drag = c.mut === 'wet' ? 0.25 : 0.42; e.btn = 'none'; if (c.mut === 'walls') e.wall = c.R0; } else e.still = true; break;
    case 'walrus': e.btn = 'brake'; e.box = [LX, LZ - 1]; e.acc = 0.42; if (c.mut === 'slick') { e.acc = 0.22; e.drag = 0.5; } break;
    case 'chef': e.btn = 'take'; e.wall = c.R0; e.core = 1.5; break;
    case 'hidden': e.btn = 'slap'; e.wall = c.R0; e.acc = 0.5; break;
    case 'chairs': e.wall = c.R0; if (c.mark) { e.still = true; e.btn = 'none'; } break;
    case 'rain': e.wall = c.R0; break;
    case 'gifts': e.wall = c.R0; if (c.mut === 'skate') { e.acc = 1.3; e.drag = 0.8; } break;
    case 'auction': case 'disco': case 'fishing': case 'draw': case 'bowling': case 'derby': case 'clock': case 'memory': case 'odd': case 'cups': case 'quiz': e.still = true; e.btn = 'none'; break;
    case 'echo': e.btn = 'shout'; e.wall = c.R0; e.acc = 0.8; break;
    case 'photo': e.btn = 'pose'; e.wall = c.R0; break;
    case 'dig': e.btn = 'dig'; e.wall = c.R0; e.acc = 0.85; break;
    case 'octopus': e.btn = c.carry ? 'snow' : 'dash'; e.wall = c.R0; e.core = 3.4; break;
    case 'slide': e.box = [12, 6]; e.acc = 0.8;
  }
  if (c.t < 0) { e.still = true; e.btn = 'none'; }
  if (c.stun || c.fin) { e.acc = 0; e.btn = 'none'; if (c.fin) e.drag = 3; }
  return e;
}
// Повертає назву дії, якщо спрацювала кнопка
export function move(e, inp, dt, env) {
  e.cd = Math.max(0, e.cd - dt); e.dashT = Math.max(0, e.dashT - dt); e.sq = Math.max(0, (e.sq || 0) - dt); e.pose = Math.max(0, (e.pose || 0) - dt);
  if (e.fall) { e.vy -= G * dt; e.y += e.vy * dt; e.x += e.vx * dt; e.z += e.vz * dt; return ''; }
  const mag = hyp(inp.x, inp.z), air = e.y > 0;
  let da = mag > 0.15 ? Math.atan2(inp.x, inp.z) - e.face : 0; da = Math.atan2(Math.sin(da), Math.cos(da));
  if (env.still) { e.vx = e.vz = 0; e.face += da * Math.min(1, 12 * dt); }
  else if (env.drive) {
    e.face += clamp(da, -3.6 * dt, 3.6 * dt); e.vx = Math.sin(e.face) * env.drive; e.vz = Math.cos(e.face) * env.drive;
  } else {
    const a = ACC * (air ? 0.35 : 1) * env.acc * (e.sq > 0 ? 0.25 : 1) * (e.pose > 0 ? 0 : 1), o = env.out / env.R0;
    e.vx += (inp.x * a + env.wx + e.x * o) * dt; e.vz += (inp.z * a + env.wz + e.z * o) * dt;
    const d = Math.exp(-DRAG * env.drag * (e.sq > 0 || e.pose > 0 ? 3.5 : 1) * (air ? 0.3 : 1) * dt); e.vx *= d; e.vz *= d;
    e.face += da * Math.min(1, 12 * dt);
  }
  let did = '';
  if (inp.dash > 0) {
    inp.dash -= dt;
    if (e.cd <= 0 && !air && env.btn !== 'none') {
      did = env.btn; inp.dash = 0; e.cd = CD[did];
      if (did === 'dash') { const a = mag > 0.15 ? Math.atan2(inp.x, inp.z) : e.face; e.face = a; e.vx += Math.sin(a) * DASH; e.vz += Math.cos(a) * DASH; e.dashT = 0.34; }
      else if (did === 'hop') e.vy = 8;
      else if (did === 'squat') e.sq = 1.1;
      else if (did === 'leap') { e.vy = 7; const a = mag > 0.15 ? Math.atan2(inp.x, inp.z) : e.face; e.face = a; e.vx = Math.sin(a) * 5.6; e.vz = Math.cos(a) * 5.6; }
      else if (did === 'brake') { e.vx *= 0.04; e.vz *= 0.04; }
      else if (did === 'dig') { e.vx *= 0.15; e.vz *= 0.15; }
      else if (did === 'pose') e.pose = 0.9;
    }
  }
  if (e.y > 0 || e.vy > 0) { e.vy -= G * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; } }
  e.x += e.vx * dt; e.z += (e.vz + (e.y > 0 ? 0 : env.cz)) * dt;
  if (env.box) { const [X, Z] = env.box; if (Math.abs(e.x) > X) { e.x = Math.sign(e.x) * X; e.vx *= -0.3; } if (Math.abs(e.z) > Z) { e.z = Math.sign(e.z) * Z; e.vz *= -0.3; } }
  const r = hyp(e.x, e.z);
  if (env.core && r < env.core + PR) { const n = r || 1, k = env.core + PR, v = (e.vx * e.x + e.vz * e.z) / n; e.vx -= e.x / n * Math.min(0, v); e.vz -= e.z / n * Math.min(0, v); e.x = (e.x || 0.01) / n * k; e.z = e.z / n * k; }
  if (env.wall && r > env.wall - PR) { const nx = e.x / r, nz = e.z / r, R = env.wall - PR, v = e.vx * nx + e.vz * nz; e.x = nx * R; e.z = nz * R; if (v > 0) { e.vx -= nx * v * 1.5; e.vz -= nz * v * 1.5; } }
  if (env.wrap && r > env.wrap) { e.x *= -(env.wrap - 0.3) / r; e.z *= -(env.wrap - 0.3) / r; }
  return did;
}
