// Звуки гри: справжні записи з вільних наборів (CC0), див. README
const N = (n, k) => Array.from({ length: k }, (_, i) => n + i);
let ac, out, wind, wantWind = .1; const buf = {}, last = {};
export let volume = .8;
try { const v = parseFloat(localStorage.getItem('peng-vol')); if (v >= 0 && v <= 1) volume = v; } catch {}
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, gainOf = v => v ** 1.5 * 1.6;
// Усі звуки лежать в одному файлі sounds.json
let FILES = []; const pack = window.SFX ? Promise.resolve(window.SFX) : fetch(new URL('sounds.json', document.baseURI)).then(r => r.json()).catch(() => ({}));

export function unlock() {      // браузер дозволяє звук лише після дотику
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = gainOf(volume); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; out.connect(lim).connect(ac.destination);
    pack.then(p => { FILES = Object.keys(p); for (const f of FILES) ac.decodeAudioData(bytes(p[f]), a => { buf[f] = a; if (f === 'windloop') loop(); }, () => {}); });
  } catch { ac = null; }
}
function loop() { const s = ac.createBufferSource(); wind = ac.createGain(); wind.gain.value = 0; s.buffer = buf.windloop; s.loop = true; s.connect(wind).connect(out); s.start(); setWind(wantWind); }
export function setWind(v) { wantWind = v; if (wind) wind.gain.setTargetAtTime(v, ac.currentTime, .5); }
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(gainOf(v), ac.currentTime, .03); try { localStorage.setItem('peng-vol', v); } catch {} }
export const loaded = () => Object.keys(buf).length + '/' + FILES.length;

// Кожного разу трохи інша висота, щоб повтори не набридали
function play(name, vol = 1, { rate = 1, vary = .08, x = 0, at = 0, gap = .04 } = {}) {
  const b = buf[Array.isArray(name) ? name[Math.random() * name.length | 0] : name]; if (!b || !ac || !volume) return;
  const key = String(name), t = ac.currentTime + at; if (t - (last[key] ?? -9) < gap) return; last[key] = t;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol; s.connect(g);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, x / 14)); g.connect(p).connect(out); } else g.connect(out);
  s.start(t);
}
const J = { vary: 0 };
export const sfx = {
  hit: (pw, x) => { if (pw < 1.6) return; if (pw < 5) play(N('bump', 5), .25 + pw * .11, { x }); else { play(N('smack', 3), Math.min(1.3, .45 + pw * .08), { x, vary: .12 }); if (pw > 6.5) play('duck', .5, { x, rate: 1.25, vary: .22, at: .05, gap: .18 }); } },
  dash: x => { play('dash', .38, { x, rate: 1.15 }); play(N('step', 5), .5, { x, rate: 1.3 }); },
  step: x => play(N('step', 5), .2, { x, vary: .15 }),
  boing: x => play(['spring1', 'spring2'], .8, { x }),
  fall: x => play('duck', .9, { x, rate: .85, vary: .18 }),
  splash: (x, mine) => { play(mine ? 'splashbig' : ['splash1', 'splash2'], 1, { x }); play(['bub1', 'bub2'], .7, { x, at: .35 }); },
  creak: () => play(['ice2', 'ice3'], .6, { rate: .8 }), crack: () => { play(['ice1', 'ice4'], 1.3); play('thud', 1.2, { rate: .8, at: .12 }); },
  gust: x => play('gust', 1.3, { x, vary: .05 }), giant: x => { play('duck', 1.1, { x, rate: .5, vary: .04 }); play('spring1', .5, { x, rate: .6 }); },
  clack: (x, near) => play(['clack1', 'clack2'], near ? 1.1 : .45, { x, rate: 1.3, vary: .2 }), throw: x => { play('dash', .5, { x, rate: 1.4 }); play('pop1', .6, { x }); }, grab: x => { play('slap', .6, { x, rate: 1.2 }); play('duck', .5, { x, rate: 1.4, vary: .2, at: .08 }); },
  pinch: x => { play('whip', 1.1, { x }); play('slap', 1, { x, at: .05 }); }, swap: x => play('magic', .8, { x }), crash: x => { play('crash', 1.1, { x }); play('twig', .8, { x }); },
  puffer: x => { play('slam2', .8, { x, rate: 1.4 }); play('pop1', 1, { x, rate: .7 }); play('duck', .8, { x, at: .08 }); },
  hop: x => play(['pop4', 'pop5'], .5, { x }), squat: x => play('thump', .6, { x }), eat: x => play(['eat1', 'eat2', 'eat3'], .55, { x, rate: 1.25 }), plop: x => play(['bub1', 'bub2'], .5, { x, rate: 1.3 }), drat: x => play('pop2', .7, { x, rate: .8 }),
  thump: x => { play('thump', .8, { x }); play(N('step', 5), .6, { x }); }, goal: x => { play('goal', .7, { x, vary: 0 }); play('thump', .7, { x }); }, rumble: x => play(['ice2', 'ice3'], .8, { x, rate: .75 }), breach: x => { play('splashbig', 1.2, { x }); play('roar', .7, { x, rate: 1.2 }); play('ice1', 1, { x }); },
  turn: () => play('turn', .7, J), top: x => play('ding', .25, { x, rate: 1.2, vary: 0 }),
  beat: i => { play(i % 2 ? 'step1' : 'drum2', i % 2 ? .5 : .8, { vary: 0 }); if (i % 4 === 3) play('wood1', .5, { vary: 0, rate: 1.2 }); }, note: d => play('glass0', .7, { vary: 0, rate: [.75, .84, 1.12, 1, 1.5][d] }),
  grabf: x => play('pop4', .7, { x }), tile: x => play('thump', .55, { x, rate: 1.4 }), tilex: () => play('twig', .4), toss: x => play('dash', .35, { x, rate: 1.5 }), puff: x => play(N('step', 5), .6, { x }), blkx: x => { play(N('step', 5), .8, { x, rate: .8 }); play('thump', .5, { x }); }, blk: x => play('pop5', .35, { x }),
  look: () => {}, spot: x => { play('growl', .9, { x }); play('duck', .8, { x, at: .1 }); }, fin: () => play('goal', .8, J), cook: x => { play('plop', .8, { x }); play('goal', .45, { x, at: .08 }); }, burn: x => play('hiss', .7, { x }), gull: x => play(['gull1', 'gull2'], .8, { x }),
  slap: x => play('slap', .5, { x }), found: x => { play('slap', .9, { x }); play('win', .4, { vary: 0, at: .12 }); }, oops: x => play('lose', .5, { x }), bid: () => play(N('wood', 3), .6), deal: () => play('pick', .6, J), lids: () => { play('roll', .6, J); play('lever', .9, { at: 1.1 }); },
  gem: x => play('chime', .5, { x, rate: 1.2, vary: .12 }), shout: x => { play('duck', 1, { x, rate: .62 }); play('duck', .35, { x, rate: .62, at: .28 }); play('duck', .15, { x, rate: .62, at: .56 }); }, bite: x => play('wing', .8, { x }), beep: i => play('clack1', 1, J), click: () => play('shutter', .5), flash: () => { play('shutter', 1.1); play('cheer', .15, J); }, end: () => play('turn', .6, J),
  combo: () => play('win', .4, J), ring: x => play('chime', .6, { x, rate: 1, vary: .1 }), zap: x => play('zap', .7, { x }), dug: x => play('dig1', .7, { x }), chest: x => { play('lever', .8, { x }); play('win', .6, { vary: 0, at: .15 }); }, boom: x => { play('slam2', .9, { x, rate: 1.3 }); play('ice4', .8, { x }); }, fill: () => play(N('step', 5), .8, { rate: .7 }), shark: () => play('roar', .7, { rate: .7 }), chomp: x => { play('splashbig', .9, { x }); play('smack1', .8, { x }); }, snap: x => play('whip', .8, { x }), catch: x => { play('splash1', .8, { x }); play('goal', .4, { x }); }, 
  arm: () => play('creak1', .5), slam: x => { play(['slam1', 'slam2'], .9, { x }); play('ice4', .7, { x }); }, boss: x => play(['smack0', 'smack2'], .8, { x }), dead: () => { play('roar', 1.2, { rate: .8 }); play('splashbig', 1, { at: .5 }); play('cheer', .5, { at: .8, vary: 0 }); }, fire: x => play('spring1', .8, { x }), boost: x => play('dash', .6, { x, rate: 1.3 }), leap: x => play(['pop4', 'pop5'], .5, { x }), brake: x => play('step2', .9, { x, rate: 1.5 }), pose: x => play('pop1', .5, { x, rate: 1.4 }),
  melody: (n, beat) => { play('glass0', .75, { vary: 0, rate: 2 ** ((n - 3) / 12), gap: 0 }); if (beat) play('step1', .5, J); }, hush: () => { play('gust', .6); play('drum2', 1, J); }, tune: () => {}, late: () => {}, boot: x => play('thump', .9, { x, rate: .8 }), pencil: v => play('step3', v ?? .3, { rate: 2, gap: .1 }), wipe: () => {},
  pins: x => { play(N('wood', 3), 1.1, { x }); play('crash', .6, { x }); play('wood2', .9, { x, at: .09, gap: 0 }); }, rollb: () => play('dash', .9, { rate: .6 }), rack: () => play('pick', .5, J), push: x => play('duck', .25, { x, rate: 1.4, gap: .12 }), lids2: () => play('pick', .7, J), slide: () => play('dash', .3, { rate: .85, vary: .12 }), answer: () => play('picked', .5, J),
  tick: () => play('drum1', 1, J), go: () => { play('drum2', 1.2, J); play('duck', .5, { rate: 1.15, at: .06 }); },
  tap: () => play(N('wood', 3), .5), star: i => play(N('glass', 3), .5, { rate: .8 + i * .12, vary: 0 }), join: () => play('duck', .6, { rate: 1.3, vary: .2 }),
  round: () => play('round', .7, J), roll: () => play('roll', .7, J), pick: () => play('pick', .7, J), picked: () => play('picked', .7, J),
  win: () => play('win', .8, J), lose: () => play('lose', .7, J), king: () => { play('king', .9, J); play('cheer', .5, { vary: 0, at: .25 }); },
};
