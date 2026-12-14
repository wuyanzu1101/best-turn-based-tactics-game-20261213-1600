// Emberfall Tactics — lanterns against the ash.
// A complete turn-based tactics game in one module: three maps, four
// lantern-keepers, four kinds of ash wraith, terrain that matters, an
// initiative order every unit acts in, forecast combat with counters,
// enemy AI, reinforcements, levels between maps, synthesized sound and
// particles. Static files only; no network, no external assets.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const COLS = 11, ROWS = 8;
const TERRAIN = {
  '.': { name: 'Ember plain', cost: 1, def: 0, avoid: 0, desc: 'Open ground. No bonus.' },
  'F': { name: 'Cinder pines', cost: 2, def: 1, avoid: 20, desc: 'Slow going. +1 DEF, enemies hit 20% less often.' },
  'H': { name: 'Watch hill', cost: 2, def: 1, avoid: 0, desc: 'High ground. +1 DEF, +1 damage, +10% to hit.' },
  '~': { name: 'Blackwater', cost: 99, def: 0, avoid: 0, desc: 'Impassable. Nothing crosses the blackwater.' },
  'S': { name: 'Lantern shrine', cost: 1, def: 1, avoid: 10, desc: 'Sacred light. +1 DEF, and a keeper ending here mends 4 HP.' },
  'R': { name: 'Fallen ruin', cost: 2, def: 2, avoid: 15, desc: 'Broken walls. +2 DEF, enemies hit 15% less often.' },
};

const MAPS = [
  {
    name: 'I. The Drowned Causeway',
    brief: 'Ash husks are crossing the causeway. Hold the shrine and put them down.',
    grid: [
      '....F...F..',
      '.F...~~....',
      '....H~~.F..',
      '..F....R...',
      '.....S.....',
      '..R....F.H.',
      '....~~.....',
      '.H..~~..F..',
    ],
    players: [[1, 3], [1, 5], [2, 4], [0, 4]],
    enemies: [['husk', 9, 2], ['husk', 9, 5], ['stinger', 10, 4], ['hexer', 10, 1], ['husk', 8, 6]],
    reinforcements: [],
  },
  {
    name: 'II. Pines of Cinder',
    brief: 'The pines burn without flame. Something big is moving between the trees.',
    grid: [
      '.F.F...F.F.',
      '...R.F.....',
      '.F...H..F..',
      '....F...R..',
      '..H..S..F..',
      '.F....F....',
      '...R...H.F.',
      '..F..F.....',
    ],
    players: [[1, 4], [0, 2], [1, 6], [0, 4]],
    enemies: [['stinger', 9, 1], ['husk', 8, 3], ['brute', 9, 4], ['hexer', 10, 6], ['husk', 8, 6], ['stinger', 10, 2]],
    reinforcements: [{ round: 3, kind: 'stinger', x: 10, y: 7 }, { round: 3, kind: 'husk', x: 10, y: 0 }],
  },
  {
    name: 'III. The Last Lantern',
    brief: 'The Ash Herald has come for the last lantern itself. End it here.',
    grid: [
      '..F..R..F..',
      '.R...~~....',
      '...H.~~.H..',
      '.F....F....',
      '....S..R...',
      '..F....F...',
      '.H..~~...F.',
      '....~~..R..',
    ],
    players: [[1, 3], [1, 5], [2, 4], [0, 4]],
    enemies: [['herald', 9, 4], ['brute', 8, 2], ['hexer', 10, 1], ['hexer', 10, 6], ['stinger', 9, 6], ['husk', 8, 5], ['stinger', 9, 1]],
    reinforcements: [{ round: 4, kind: 'husk', x: 10, y: 3 }, { round: 4, kind: 'stinger', x: 10, y: 5 }],
  },
];

const CLASSES = {
  warden: { title: 'Warden', hp: 27, move: 4, atk: 9, def: 3, minR: 1, maxR: 1, spd: 6, color: '#f2b04e', cloak: '#8a4b22', special: 'Shieldwall', specialDesc: 'Raise a wall of light: you and adjacent allies gain +3 DEF until your next turn.' },
  archer: { title: 'Longbow', hp: 19, move: 4, atk: 8, def: 1, minR: 2, maxR: 3, spd: 8, color: '#9fd66e', cloak: '#3f6128', special: 'Piercing shot', specialDesc: 'A shot for +4 damage that ignores terrain DEF and cover.' },
  pyre: { title: 'Pyre-sister', hp: 18, move: 3, atk: 10, def: 0, minR: 2, maxR: 2, spd: 5, color: '#ff7a59', cloak: '#7c2d3e', special: 'Ember nova', specialDesc: 'Blast a tile: every wraith on or beside it takes fire damage.' },
  lantern: { title: 'Lantern-bearer', hp: 21, move: 4, atk: 5, def: 1, minR: 1, maxR: 2, spd: 7, color: '#ffe9a3', cloak: '#6b5a2e', special: 'Rekindle', specialDesc: 'Mend an ally within 2 tiles for 11 HP instead of attacking.' },
  husk: { title: 'Ash husk', hp: 16, move: 3, atk: 7, def: 1, minR: 1, maxR: 1, spd: 4, color: '#b8bdd1', cloak: '#3a3f52' },
  stinger: { title: 'Cinder stinger', hp: 13, move: 5, atk: 8, def: 0, minR: 1, maxR: 1, spd: 9, color: '#e08bd8', cloak: '#4c2a4e' },
  brute: { title: 'Slag brute', hp: 31, move: 2, atk: 11, def: 3, minR: 1, maxR: 1, spd: 2, color: '#8f9bb3', cloak: '#2c3140' },
  hexer: { title: 'Ash hexer', hp: 15, move: 3, atk: 9, def: 0, minR: 2, maxR: 2, spd: 6, color: '#7fd4d9', cloak: '#24424e' },
  herald: { title: 'The Ash Herald', hp: 38, move: 3, atk: 12, def: 2, minR: 1, maxR: 2, spd: 7, color: '#ffffff', cloak: '#171a26' },
};
const KEEPERS = [
  { kind: 'warden', name: 'Mara' },
  { kind: 'archer', name: 'Tobin' },
  { kind: 'pyre', name: 'Sef' },
  { kind: 'lantern', name: 'Lio' },
];
const ENEMY_NAMES = { husk: 'Husk', stinger: 'Stinger', brute: 'Brute', hexer: 'Hexer', herald: 'Ash Herald' };

// Deterministic RNG so staged screenshots and replays are stable.
let seed = 1234567;
function rand() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function randInt(a, b) { return a + Math.floor(rand() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize); resize();

// ---- sound: tiny synthesized cues, no assets ----
let audio = null, muted = false;
function beep(freq, dur, type = 'sine', gain = 0.05, slide = 0) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* sound is decoration */ }
}
const sfx = {
  move: () => beep(320, 0.09, 'triangle', 0.03, 120),
  hit: () => { beep(160, 0.16, 'sawtooth', 0.06, -90); beep(720, 0.08, 'square', 0.02, -300); },
  miss: () => beep(520, 0.12, 'sine', 0.03, -260),
  die: () => beep(220, 0.45, 'sawtooth', 0.05, -170),
  heal: () => { beep(660, 0.18, 'sine', 0.04, 220); setTimeout(() => beep(880, 0.2, 'sine', 0.035, 160), 90); },
  turn: () => beep(440, 0.1, 'triangle', 0.035, 110),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.3, 'triangle', 0.05), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => beep(f, 0.35, 'triangle', 0.05), i * 160)),
};

// ---- game state ----
const G = {
  screen: 'title', // title | play | mapclear | victory | defeat
  mapIndex: 0, round: 1, units: [], order: [], turnIdx: 0,
  cursor: { x: 1, y: 4 }, hover: null, specialMode: false,
  movedFrom: null, busy: false, log: [], particles: [], floaters: [],
  score: 0, kills: 0, difficulty: 1, shake: 0, time: 0, showHelp: false,
  banner: '', bannerUntil: 0, levels: [1, 1, 1, 1], spawned: new Set(),
};
let nextId = 1;
function makeUnit(kind, name, side, x, y, level = 1) {
  const c = CLASSES[kind];
  const diffHp = side === 'enemy' ? [0, 0, 3, 6][G.difficulty] : 0;
  const diffAtk = side === 'enemy' ? [0, 0, 1, 2][G.difficulty] : 0;
  const maxHp = c.hp + diffHp + (level - 1) * 3;
  return {
    id: nextId++, kind, name, side, x, y, level,
    hp: maxHp, maxHp, move: c.move, atk: c.atk + diffAtk + (level - 1),
    def: c.def, minR: c.minR, maxR: c.maxR, spd: c.spd,
    acted: false, moved: false, guard: 0, cooldown: 0, flash: 0, bob: rand() * 6.28,
  };
}
function tileAt(x, y) { return MAPS[G.mapIndex].grid[y][x]; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
function unitAt(x, y) { return G.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function alive(side) { return G.units.filter(u => u.hp > 0 && (!side || u.side === side)); }
function active() { return G.order[G.turnIdx] || null; }
function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function log(msg, color = '#cfd6ea') {
  G.log.unshift({ msg, color });
  if (G.log.length > 9) G.log.pop();
  statusEl.textContent = msg;
}
function banner(text) { G.banner = text; G.bannerUntil = G.time + 1.6; }

function startMap(index, keepScore = true) {
  G.mapIndex = index; G.round = 1; G.units = []; G.spawned = new Set();
  G.specialMode = false; G.movedFrom = null; G.busy = false;
  if (!keepScore) { G.score = 0; G.kills = 0; G.levels = [1, 1, 1, 1]; }
  const map = MAPS[index];
  KEEPERS.forEach((k, i) => {
    const [x, y] = map.players[i];
    const u = makeUnit(k.kind, k.name, 'player', x, y, G.levels[i]);
    if (index > 0) u.hp = u.maxHp; // rested between maps
    G.units.push(u);
  });
  const counts = {};
  for (const [kind, x, y] of map.enemies) {
    counts[kind] = (counts[kind] || 0) + 1;
    G.units.push(makeUnit(kind, ENEMY_NAMES[kind] + (kind === 'herald' ? '' : ' ' + counts[kind]), 'enemy', x, y));
  }
  G.log = [];
  log(map.brief, '#ffe9a3');
  log('Defeat every wraith. Units act in the order shown above the map.', '#9fb4d8');
  G.screen = 'play';
  beginRound(true);
}
function beginRound(first = false) {
  for (const u of alive()) { u.acted = false; u.moved = false; if (u.guard > 0) u.guard--; if (u.cooldown > 0) u.cooldown--; }
  // reinforcements arrive at the start of their round
  MAPS[G.mapIndex].reinforcements.forEach((r, i) => {
    if (r.round === G.round && !G.spawned.has(i) && !unitAt(r.x, r.y)) {
      G.spawned.add(i);
      const u = makeUnit(r.kind, ENEMY_NAMES[r.kind] + ' ✦', 'enemy', r.x, r.y);
      G.units.push(u);
      burst(r.x, r.y, '#e08bd8', 22);
      log('Reinforcements! A ' + ENEMY_NAMES[r.kind].toLowerCase() + ' slips in from the east.', '#e08bd8');
    }
  });
  G.order = alive().sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  G.turnIdx = 0;
  banner(first ? MAPS[G.mapIndex].name : 'Round ' + G.round);
  advanceTurn();
}
function advanceTurn() {
  G.specialMode = false; G.movedFrom = null;
  while (G.turnIdx < G.order.length && (G.order[G.turnIdx].hp <= 0 || G.order[G.turnIdx].acted)) G.turnIdx++;
  if (checkEnd()) return;
  if (G.turnIdx >= G.order.length) { G.round++; beginRound(); return; }
  const u = active();
  G.cursor = { x: u.x, y: u.y };
  if (u.side === 'player') {
    sfx.turn();
    log(u.name + ' the ' + CLASSES[u.kind].title + ' — move, then attack, use a special (S), or Wait (Space).', '#ffe9a3');
  } else {
    G.busy = true;
    setTimeout(() => enemyAct(u), 520);
  }
}
function endUnitTurn(u) {
  if (u.hp > 0 && tileAt(u.x, u.y) === 'S' && u.side === 'player' && u.hp < u.maxHp) {
    u.hp = Math.min(u.maxHp, u.hp + 4);
    floater(u.x, u.y, '+4 shrine', '#ffe9a3'); sfx.heal();
  }
  u.acted = true; G.turnIdx++; G.busy = false;
  advanceTurn();
}
function checkEnd() {
  if (G.screen !== 'play') return true;
  if (alive('enemy').length === 0) {
    const bonus = Math.max(0, 300 - G.round * 25) + alive('player').reduce((s, u) => s + u.hp, 0) * 2;
    G.score += bonus;
    log('The ash lifts. Map clear — bonus ' + bonus + '.', '#9fd66e');
    if (G.mapIndex >= MAPS.length - 1) { G.screen = 'victory'; sfx.win(); }
    else {
      G.levels = G.levels.map(l => l + 1);
      G.screen = 'mapclear'; sfx.win();
    }
    return true;
  }
  if (alive('player').length === 0) { G.screen = 'defeat'; sfx.lose(); return true; }
  return false;
}

// ---- movement: Dijkstra over terrain costs, enemies block, allies pass ----
function reachable(u) {
  const best = new Map(); const key = (x, y) => x + ',' + y;
  const queue = [{ x: u.x, y: u.y, cost: 0, path: [] }];
  best.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0, path: [] });
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = TERRAIN[tileAt(x, y)];
      if (t.cost > 90) continue;
      const occ = unitAt(x, y);
      if (occ && occ.side !== u.side) continue; // cannot pass through foes
      const cost = cur.cost + t.cost;
      if (cost > u.move) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(key(x, y), node); queue.push(node);
      }
    }
  }
  // can pass through allies but not stop on anyone
  for (const [k, v] of [...best]) {
    const occ = unitAt(v.x, v.y);
    if (occ && occ !== u) best.delete(k);
  }
  return best;
}
function targetsFrom(u, x = u.x, y = u.y, minR = u.minR, maxR = u.maxR) {
  return alive(u.side === 'player' ? 'enemy' : 'player')
    .filter(t => { const d = Math.abs(t.x - x) + Math.abs(t.y - y); return d >= minR && d <= maxR; });
}
function forecast(atk, def, opts = {}) {
  const at = TERRAIN[tileAt(atk.x, atk.y)], dt = TERRAIN[tileAt(def.x, def.y)];
  let hit = 86 + (tileAt(atk.x, atk.y) === 'H' ? 10 : 0) - (opts.pierce ? 0 : dt.avoid);
  hit = Math.max(35, Math.min(98, hit));
  const dmg = Math.max(1, atk.atk + (opts.bonus || 0) + (tileAt(atk.x, atk.y) === 'H' ? 1 : 0)
    - def.def - def.guard - (opts.pierce ? 0 : dt.def));
  const d = dist(atk, def);
  const canCounter = def.hp > dmg && d >= def.minR && d <= def.maxR;
  let counter = null;
  if (canCounter) {
    const chit = Math.max(30, Math.min(95, 80 + (tileAt(def.x, def.y) === 'H' ? 10 : 0) - at.avoid));
    const cdmg = Math.max(1, def.atk + (tileAt(def.x, def.y) === 'H' ? 1 : 0) - atk.def - atk.guard - at.def);
    counter = { hit: chit, dmg: cdmg };
  }
  return { hit, dmg, counter, kills: dmg >= def.hp };
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y, vx: (rand() - 0.5) * 2.4, vy: -rand() * 2.2 - 0.4,
      life: 0.5 + rand() * 0.6, t: 0, color, size: 2 + rand() * 3,
    });
  }
}
function floater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, t: 0 });
}
function dealDamage(atk, def, opts = {}) {
  const f = forecast(atk, def, opts);
  def.flash = 0.35;
  if (rand() * 100 < f.hit) {
    const dmg = Math.max(1, f.dmg + randInt(-1, 2));
    def.hp -= dmg; sfx.hit(); G.shake = Math.max(G.shake, 0.18);
    burst(def.x, def.y, def.side === 'enemy' ? '#c9cede' : '#ffb37a', 18);
    floater(def.x, def.y, '-' + dmg, '#ffd166');
    log(atk.name + ' hits ' + def.name + ' for ' + dmg + (opts.label ? ' (' + opts.label + ')' : '') + '.', def.side === 'enemy' ? '#bfe3a8' : '#ffb3a3');
    if (def.hp <= 0) killUnit(atk, def);
    return true;
  }
  sfx.miss(); floater(def.x, def.y, 'MISS', '#9fb4d8');
  log(atk.name + ' swings at ' + def.name + ' — and misses (' + f.hit + '% to hit).', '#9fb4d8');
  return false;
}
function killUnit(atk, def) {
  def.hp = 0; sfx.die();
  burst(def.x, def.y, def.side === 'enemy' ? '#e8ecf7' : '#ff9d7a', 34);
  floater(def.x, def.y, 'DOWN', '#ffffff');
  if (def.side === 'enemy') {
    G.kills++; const pts = def.kind === 'herald' ? 500 : def.kind === 'brute' ? 160 : 100;
    G.score += pts;
    log(def.name + ' crumbles to ash. +' + pts + ' score.', '#9fd66e');
  } else {
    log(def.name + ' the ' + CLASSES[def.kind].title + ' has fallen. The lantern dims…', '#ff9d7a');
  }
}
function attack(atk, def, opts = {}) {
  const hit = dealDamage(atk, def, opts);
  if (def.hp > 0 && !opts.noCounter) {
    const d = dist(atk, def);
    if (d >= def.minR && d <= def.maxR) {
      setTimeout(() => {
        if (atk.hp > 0 && def.hp > 0) {
          log(def.name + ' counters!', '#cfd6ea');
          dealDamage(def, atk, { label: 'counter' });
        }
      }, 380);
    }
  }
  return hit;
}

// ---- player actions ----
function playerMove(u, x, y) {
  G.movedFrom = { x: u.x, y: u.y };
  u.x = x; u.y = y; u.moved = true; sfx.move();
  burst(x, y, '#ffe9a3', 6);
  log(u.name + ' moves to the ' + TERRAIN[tileAt(x, y)].name.toLowerCase() + '. Now attack, special (S), undo (U) or Wait (Space).');
}
function playerSpecial(u, tx, ty) {
  const target = unitAt(tx, ty);
  if (u.kind === 'warden') {
    u.guard = 3;
    for (const a of alive('player')) if (dist(u, a) <= 1) a.guard = 3;
    burst(u.x, u.y, '#f2b04e', 26); sfx.heal();
    log('Mara raises a Shieldwall — nearby keepers gain +3 DEF.', '#f2b04e');
  } else if (u.kind === 'archer' && target && target.side === 'enemy') {
    attack(u, target, { bonus: 4, pierce: true, label: 'piercing shot' });
  } else if (u.kind === 'pyre') {
    G.shake = 0.35; burst(tx, ty, '#ff7a59', 42); sfx.hit();
    log('Sef calls an Ember nova on that ground!', '#ff9d7a');
    for (const e of alive('enemy')) {
      if (Math.abs(e.x - tx) + Math.abs(e.y - ty) <= 1) dealDamage(u, e, { bonus: 1, label: 'ember nova' });
    }
  } else if (u.kind === 'lantern' && target && target.side === 'player') {
    const amt = Math.min(11, target.maxHp - target.hp);
    target.hp += amt; burst(target.x, target.y, '#ffe9a3', 24); sfx.heal();
    floater(target.x, target.y, '+' + amt, '#9fd66e');
    log('Lio rekindles ' + target.name + ' for ' + amt + ' HP.', '#9fd66e');
  } else return false;
  u.cooldown = 3; // usable again after two full rounds pass
  return true;
}
function specialTargets(u) {
  if (u.cooldown > 0) return [];
  if (u.kind === 'warden') return [{ x: u.x, y: u.y }];
  if (u.kind === 'archer') return targetsFrom(u).map(t => ({ x: t.x, y: t.y }));
  if (u.kind === 'pyre') {
    const out = [];
    for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      if (d >= 1 && d <= 2) out.push({ x, y });
    }
    return out;
  }
  if (u.kind === 'lantern') return alive('player').filter(a => dist(u, a) <= 2 && a.hp < a.maxHp).map(a => ({ x: a.x, y: a.y }));
  return [];
}

// ---- enemy AI: score every reachable tile by the best attack from it ----
function enemyAct(u) {
  if (active() !== u) return;
  if (G.screen !== 'play' || u.hp <= 0) { G.busy = false; if (G.screen === 'play') endUnitTurn(u); return; }
  const reach = reachable(u);
  let best = null;
  for (const node of reach.values()) {
    const targets = targetsFrom(u, node.x, node.y);
    for (const t of targets) {
      const ghost = { ...u, x: node.x, y: node.y };
      const f = forecast(ghost, t);
      let score = f.dmg * (f.hit / 100) * 10;
      if (f.kills) score += 500;
      if (t.kind === 'lantern') score += 25; // wraiths hunt the light
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 6;
      score += TERRAIN[tileAt(node.x, node.y)].def * 4 - node.cost;
      if (!best || score > best.score) best = { score, x: node.x, y: node.y, target: t };
    }
  }
  if (!best) {
    // no attack in reach: advance on the nearest keeper (or the shrine)
    let bestNode = { x: u.x, y: u.y }, bestScore = -1e9;
    for (const node of reach.values()) {
      const near = Math.min(...alive('player').map(p => Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));
      const score = -near * 10 + TERRAIN[tileAt(node.x, node.y)].def * 3 - node.cost * 0.1 + rand();
      if (score > bestScore) { bestScore = score; bestNode = node; }
    }
    u.x = bestNode.x; u.y = bestNode.y; u.moved = true; sfx.move();
    log(u.name + ' drifts closer through the ash.', '#9fb4d8');
    setTimeout(() => { if (G.screen === 'play') endUnitTurn(u); }, 420);
    return;
  }
  u.x = best.x; u.y = best.y; u.moved = true;
  setTimeout(() => {
    if (G.screen === 'play' && u.hp > 0 && best.target.hp > 0) attack(u, best.target);
    setTimeout(() => { if (G.screen === 'play') endUnitTurn(u); else G.busy = false; }, 620);
  }, 380);
}

// ---- layout ----
function layout() {
  const panelW = Math.min(360, Math.max(280, W * 0.27));
  const boardW = W - panelW - 36;
  const tile = Math.floor(Math.min(boardW / COLS, (H - 150) / ROWS));
  const bw = tile * COLS, bh = tile * ROWS;
  return { panelW, tile, bx: Math.max(14, (boardW - bw) / 2 + 8), by: 96, bw, bh, px: W - panelW - 12 };
}
function tileCenter(L, x, y) { return { cx: L.bx + (x + 0.5) * L.tile, cy: L.by + (y + 0.5) * L.tile }; }

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(str, x, y, maxW, size, color, lh = size * 1.35) {
  ctx.font = '500 ' + size + 'px Georgia, serif'; ctx.fillStyle = color;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, x, yy); yy += lh; line = ''; }
    line += w + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}

const TILE_COLORS = { '.': ['#2c3049', '#272b42'], 'F': ['#22392e', '#1e3329'], 'H': ['#4a4030', '#423828'], '~': ['#16283e', '#122136'], 'S': ['#4d4020', '#44381c'], 'R': ['#3a3a44', '#33333c'] };
function drawTile(L, x, y) {
  const ch = tileAt(x, y), px = L.bx + x * L.tile, py = L.by + y * L.tile, t = L.tile;
  ctx.fillStyle = TILE_COLORS[ch][(x + y) % 2];
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(10,12,20,0.55)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  const cx = px + t / 2, cy = py + t / 2;
  if (ch === 'F') {
    for (const [ox, oy, s] of [[-0.2, 0.08, 0.34], [0.16, 0.02, 0.42], [0, 0.22, 0.3]]) {
      ctx.fillStyle = '#2f5d43';
      ctx.beginPath(); ctx.moveTo(cx + ox * t, cy + oy * t - s * t);
      ctx.lineTo(cx + ox * t - s * t * 0.42, cy + oy * t + s * t * 0.4);
      ctx.lineTo(cx + ox * t + s * t * 0.42, cy + oy * t + s * t * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,150,80,0.8)';
      ctx.beginPath(); ctx.arc(cx + ox * t, cy + oy * t - s * t * 0.55, Math.max(1.4, t * 0.03), 0, 7); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(232,205,150,0.5)'; ctx.lineWidth = Math.max(1.5, t * 0.04);
    ctx.beginPath(); ctx.moveTo(px + t * 0.18, py + t * 0.72); ctx.lineTo(cx, py + t * 0.3); ctx.lineTo(px + t * 0.82, py + t * 0.72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + t * 0.34, py + t * 0.82); ctx.lineTo(cx, py + t * 0.48); ctx.lineTo(px + t * 0.66, py + t * 0.82); ctx.stroke();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(110,180,230,0.45)'; ctx.lineWidth = Math.max(1.2, t * 0.035);
    for (let i = 0; i < 3; i++) {
      const wy = py + t * (0.28 + i * 0.22), wob = Math.sin(G.time * 1.6 + x + i * 2) * t * 0.03;
      ctx.beginPath(); ctx.moveTo(px + t * 0.14, wy + wob);
      ctx.quadraticCurveTo(cx, wy - t * 0.09 + wob, px + t * 0.86, wy + wob); ctx.stroke();
    }
  } else if (ch === 'S') {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 0.75);
    glow.addColorStop(0, 'rgba(255,220,130,0.55)'); glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow; ctx.fillRect(px - t * 0.3, py - t * 0.3, t * 1.6, t * 1.6);
    ctx.fillStyle = '#2b2416'; ctx.fillRect(cx - t * 0.05, cy - t * 0.3, t * 0.1, t * 0.62);
    ctx.fillStyle = '#ffe9a3'; roundRect(cx - t * 0.1, cy - t * 0.38, t * 0.2, t * 0.24, 3); ctx.fill();
    ctx.strokeStyle = '#8a6d2f'; ctx.lineWidth = 2; ctx.stroke();
  } else if (ch === 'R') {
    ctx.fillStyle = '#55555f';
    ctx.fillRect(px + t * 0.14, py + t * 0.52, t * 0.3, t * 0.3);
    ctx.fillRect(px + t * 0.52, py + t * 0.3, t * 0.26, t * 0.52);
    ctx.fillStyle = '#686874'; ctx.fillRect(px + t * 0.52, py + t * 0.3, t * 0.26, t * 0.1);
    ctx.fillRect(px + t * 0.2, py + t * 0.2, t * 0.2, t * 0.24);
  } else {
    ctx.fillStyle = 'rgba(255,170,90,0.16)';
    const hx = px + t * (0.25 + ((x * 37 + y * 17) % 50) / 100), hy = py + t * (0.3 + ((x * 13 + y * 29) % 45) / 100);
    ctx.beginPath(); ctx.arc(hx, hy, Math.max(1.2, t * 0.025), 0, 7); ctx.fill();
  }
}

function drawUnit(L, u) {
  const { cx, cy } = tileCenter(L, u.x, u.y), t = L.tile;
  const c = CLASSES[u.kind];
  const bob = Math.sin(G.time * 2.4 + u.bob) * t * 0.02;
  const isActive = active() === u && G.screen === 'play';
  const done = u.acted && G.screen === 'play';
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // ground shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.34, t * 0.26, t * 0.09, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? 'rgba(255,210,110,0.9)' : 'rgba(200,120,220,0.85)';
  ctx.lineWidth = Math.max(2, t * 0.045);
  ctx.beginPath(); ctx.ellipse(cx, cy + t * 0.34, t * 0.3, t * 0.11, 0, 0, 7); ctx.stroke();
  if (u.side === 'player') {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, t * 0.85);
    glow.addColorStop(0, 'rgba(255,205,110,0.28)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(cx - t * 0.85, cy - t * 0.85, t * 1.7, t * 1.7);
  }
  const flash = u.flash > 0;
  // cloak
  ctx.fillStyle = flash ? '#ffffff' : c.cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.34 + bob);
  ctx.quadraticCurveTo(cx + t * 0.3, cy + t * 0.05 + bob, cx + t * 0.24, cy + t * 0.36);
  ctx.lineTo(cx - t * 0.24, cy + t * 0.36);
  ctx.quadraticCurveTo(cx - t * 0.3, cy + t * 0.05 + bob, cx, cy - t * 0.34 + bob);
  ctx.fill();
  ctx.strokeStyle = flash ? '#fff' : c.color; ctx.lineWidth = Math.max(1.5, t * 0.035); ctx.stroke();
  // hood / head
  ctx.fillStyle = flash ? '#fff' : (u.side === 'player' ? '#e8c39a' : '#20242f');
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.2 + bob, t * 0.14, 0, 7); ctx.fill();
  if (u.side === 'enemy') { // ash horns + ember eyes
    ctx.strokeStyle = c.color; ctx.lineWidth = Math.max(2, t * 0.04);
    ctx.beginPath(); ctx.moveTo(cx - t * 0.1, cy - t * 0.3 + bob); ctx.lineTo(cx - t * 0.22, cy - t * 0.46 + bob);
    ctx.moveTo(cx + t * 0.1, cy - t * 0.3 + bob); ctx.lineTo(cx + t * 0.22, cy - t * 0.46 + bob); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(cx - t * 0.05, cy - t * 0.2 + bob, Math.max(1.3, t * 0.028), 0, 7);
    ctx.arc(cx + t * 0.05, cy - t * 0.2 + bob, Math.max(1.3, t * 0.028), 0, 7); ctx.fill();
  } else { // hood rim
    ctx.strokeStyle = c.color; ctx.lineWidth = Math.max(2, t * 0.05);
    ctx.beginPath(); ctx.arc(cx, cy - t * 0.2 + bob, t * 0.155, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  }
  // weapon / tool by class
  ctx.strokeStyle = flash ? '#fff' : c.color; ctx.lineWidth = Math.max(2, t * 0.045); ctx.lineCap = 'round';
  const hx = cx + t * 0.2, hy = cy + t * 0.02 + bob;
  if (u.kind === 'warden' || u.kind === 'brute' || u.kind === 'herald') {
    ctx.beginPath(); ctx.moveTo(hx, hy + t * 0.18); ctx.lineTo(hx + t * 0.1, hy - t * 0.3); ctx.stroke();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(hx + t * 0.1, hy - t * 0.33, t * 0.05, 0, 7); ctx.fill();
    if (u.kind === 'warden') { ctx.fillStyle = '#a86a2c'; roundRect(cx - t * 0.34, cy - t * 0.08 + bob, t * 0.16, t * 0.34, 4); ctx.fill(); }
  } else if (u.kind === 'archer') {
    ctx.beginPath(); ctx.arc(hx, hy, t * 0.24, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(hx + Math.cos(-1.25) * t * 0.24, hy + Math.sin(-1.25) * t * 0.24);
    ctx.lineTo(hx + Math.cos(1.25) * t * 0.24, hy + Math.sin(1.25) * t * 0.24); ctx.stroke();
  } else if (u.kind === 'pyre' || u.kind === 'hexer') {
    ctx.beginPath(); ctx.moveTo(hx, hy + t * 0.24); ctx.lineTo(hx, hy - t * 0.3); ctx.stroke();
    const fl = 0.07 + Math.sin(G.time * 9 + u.bob) * 0.02;
    ctx.fillStyle = u.kind === 'pyre' ? '#ff9d5c' : '#7fd4d9';
    ctx.beginPath(); ctx.arc(hx, hy - t * 0.36, t * fl, 0, 7); ctx.fill();
  } else if (u.kind === 'lantern') {
    ctx.beginPath(); ctx.moveTo(hx, hy - t * 0.1); ctx.lineTo(hx + t * 0.08, hy + t * 0.02); ctx.stroke();
    ctx.fillStyle = '#ffe9a3'; roundRect(hx, hy, t * 0.17, t * 0.2, 3); ctx.fill();
    ctx.strokeStyle = '#8a6d2f'; ctx.lineWidth = 1.6; ctx.stroke();
  } else if (u.kind === 'stinger' || u.kind === 'husk') {
    ctx.beginPath(); ctx.moveTo(hx, hy + t * 0.1); ctx.lineTo(hx + t * 0.2, hy - t * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - t * 0.2, hy + t * 0.1); ctx.lineTo(cx - t * 0.38, hy - t * 0.12); ctx.stroke();
  }
  if (u.guard > 0) {
    ctx.strokeStyle = 'rgba(242,176,78,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.42, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // name + HP bar
  const bw = t * 0.78, bx = cx - bw / 2, by = cy + t * 0.4;
  ctx.fillStyle = 'rgba(8,10,16,0.75)'; roundRect(bx - 2, by - 2, bw + 4, t * 0.17 + 4, 3); ctx.fill();
  ctx.fillStyle = '#3a2030'; ctx.fillRect(bx, by, bw, t * 0.11);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fc95e' : frac > 0.25 ? '#e8b64e' : '#e05a4e';
  ctx.fillRect(bx, by, bw * frac, t * 0.11);
  text(u.hp + '', cx, by + t * 0.055, Math.max(9, t * 0.15), '#ffffff', 'center', 700);
  if (isActive) {
    const pulse = 0.65 + Math.sin(G.time * 5) * 0.3;
    ctx.strokeStyle = 'rgba(255,233,163,' + pulse + ')'; ctx.lineWidth = 3;
    ctx.strokeRect(L.bx + u.x * t + 2, L.by + u.y * t + 2, t - 4, t - 4);
    text('▼', cx, L.by + u.y * t - t * 0.08 + Math.sin(G.time * 5) * 3, Math.max(12, t * 0.28), '#ffe9a3', 'center', 700);
  }
}

function drawBoard(L) {
  const u = active();
  const playerTurn = G.screen === 'play' && u && u.side === 'player' && !G.busy;
  let reach = null, atkTiles = new Set(), specTiles = new Set();
  if (playerTurn && !u.moved) reach = reachable(u);
  if (playerTurn) {
    if (G.specialMode) for (const s of specialTargets(u)) specTiles.add(s.x + ',' + s.y);
    else for (const t of targetsFrom(u)) atkTiles.add(t.x + ',' + t.y);
  }
  // frame
  ctx.fillStyle = 'rgba(8,10,18,0.8)';
  roundRect(L.bx - 10, L.by - 10, L.bw + 20, L.bh + 20, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(L, x, y);
  if (reach) {
    for (const node of reach.values()) {
      if (node.x === u.x && node.y === u.y) continue;
      ctx.fillStyle = 'rgba(120,190,255,0.30)';
      ctx.fillRect(L.bx + node.x * L.tile + 2, L.by + node.y * L.tile + 2, L.tile - 4, L.tile - 4);
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      ctx.beginPath(); ctx.arc(L.bx + (node.x + 0.5) * L.tile, L.by + (node.y + 0.5) * L.tile, Math.max(2.5, L.tile * 0.06), 0, 7); ctx.fill();
    }
  }
  for (const k of atkTiles) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillStyle = 'rgba(255,90,70,0.34)';
    ctx.fillRect(L.bx + x * L.tile + 2, L.by + y * L.tile + 2, L.tile - 4, L.tile - 4);
    ctx.strokeStyle = 'rgba(255,120,90,0.95)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(L.bx + x * L.tile + 3, L.by + y * L.tile + 3, L.tile - 6, L.tile - 6);
  }
  for (const k of specTiles) {
    const [x, y] = k.split(',').map(Number);
    ctx.fillStyle = 'rgba(255,205,90,0.36)';
    ctx.fillRect(L.bx + x * L.tile + 2, L.by + y * L.tile + 2, L.tile - 4, L.tile - 4);
    ctx.strokeStyle = 'rgba(255,220,130,0.95)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(L.bx + x * L.tile + 3, L.by + y * L.tile + 3, L.tile - 6, L.tile - 6);
  }
  // cursor
  if (G.screen === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(L.bx + G.cursor.x * L.tile + 4, L.by + G.cursor.y * L.tile + 4, L.tile - 8, L.tile - 8);
    ctx.setLineDash([]);
  }
  for (const unit of [...alive()].sort((a, b) => a.y - b.y)) drawUnit(L, unit);
  // particles + floaters (positions in tile space)
  for (const p of G.particles) {
    const { cx, cy } = tileCenter(L, p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(cx + p.vx * p.t * L.tile * 0.6, cy + p.vy * p.t * L.tile * 0.6, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    const { cx, cy } = tileCenter(L, f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    text(f.text, cx, cy - L.tile * 0.55 - f.t * 34, Math.max(14, L.tile * 0.3), f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
}

function drawOrder(L) {
  text('TURN ORDER', L.bx, 34, 13, '#9fb4d8', 'left', 700);
  let x = L.bx + 104;
  G.order.forEach((u, i) => {
    if (u.hp <= 0) return;
    const w = 66;
    if (x + w > L.bx + L.bw) return;
    const isNow = i === G.turnIdx && G.screen === 'play';
    ctx.fillStyle = isNow ? 'rgba(255,220,130,0.92)' : u.acted ? 'rgba(40,44,62,0.75)' : 'rgba(30,34,52,0.92)';
    roundRect(x, 18, w - 5, 34, 8); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? '#f2b04e' : '#c478dc'; ctx.lineWidth = isNow ? 2.5 : 1.4; ctx.stroke();
    text(u.name.split(' ')[0].slice(0, 7), x + (w - 5) / 2, 30, 12, isNow ? '#241a08' : '#e8ecf7', 'center', 700);
    text(u.spd + ' spd · ' + u.hp + ' hp', x + (w - 5) / 2, 44, 10, isNow ? '#5a4512' : '#9fb4d8', 'center', 600);
    x += w;
  });
  text(MAPS[G.mapIndex].name + '   ·   Round ' + G.round + '   ·   Score ' + G.score + '   ·   Wraiths left ' + alive('enemy').length,
    L.bx, 72, 17, '#ffe9a3', 'left', 700);
}

const BUTTONS = [];
function button(id, x, y, w, h, label, enabled = true, hot = false) {
  BUTTONS.push({ id, x, y, w, h, enabled });
  ctx.fillStyle = !enabled ? 'rgba(42,46,64,0.7)' : hot ? 'rgba(242,176,78,0.92)' : 'rgba(48,54,78,0.95)';
  roundRect(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,220,130,0.65)' : 'rgba(120,130,160,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(label, x + w / 2, y + h / 2, 15, !enabled ? '#77809c' : hot ? '#241a08' : '#f2ecd9', 'center', 700);
}

function drawPanel(L) {
  const x = L.px, w = L.panelW;
  ctx.fillStyle = 'rgba(13,16,28,0.88)';
  roundRect(x, 14, w, H - 28, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,0.3)'; ctx.lineWidth = 1.6; ctx.stroke();
  let y = 44;
  text('EMBERFALL', x + w / 2, y, 27, '#ffe9a3', 'center', 800); y += 26;
  text('TACTICS · lanterns against the ash', x + w / 2, y, 12.5, '#9fb4d8', 'center', 600); y += 30;

  const u = active();
  const hoverUnit = G.hover ? unitAt(G.hover.x, G.hover.y) : null;
  const shown = hoverUnit || u;
  if (shown && G.screen !== 'title') {
    const c = CLASSES[shown.kind];
    ctx.fillStyle = shown.side === 'player' ? 'rgba(90,64,24,0.45)' : 'rgba(70,40,86,0.45)';
    roundRect(x + 14, y - 14, w - 28, shown.side === 'player' ? 172 : 118, 12); ctx.fill();
    text(shown.name + ' — ' + c.title + (shown.side === 'player' ? '  Lv ' + shown.level : ''), x + 26, y + 2, 18, '#ffffff', 'left', 800);
    text('HP ' + Math.max(0, shown.hp) + '/' + shown.maxHp + '    ATK ' + shown.atk + '    DEF ' + (shown.def + shown.guard) + '    SPD ' + shown.spd,
      x + 26, y + 28, 15, '#cfd6ea');
    text('MOVE ' + shown.move + ' tiles    RANGE ' + (shown.minR === shown.maxR ? shown.minR : shown.minR + '–' + shown.maxR) + (shown.acted ? '    (acted)' : ''),
      x + 26, y + 50, 14, '#9fb4d8');
    const terr = TERRAIN[tileAt(shown.x, shown.y)];
    y = wrap('Standing on: ' + terr.name + '. ' + terr.desc, x + 26, y + 74, w - 52, 13.5, '#9fb4d8', 18) + 4;
    if (shown.side === 'player') {
      y = wrap('★ ' + c.special + (shown.cooldown > 0 ? ' (ready in ' + shown.cooldown + ')' : ' (S)') + ': ' + c.specialDesc, x + 26, y + 4, w - 52, 13.5, '#ffe9a3', 18) + 8;
    } else y += 16;
  }

  // forecast when hovering a targetable foe
  if (G.screen === 'play' && u && u.side === 'player' && hoverUnit && hoverUnit.side === 'enemy' && targetsFrom(u).includes(hoverUnit)) {
    const f = forecast(u, hoverUnit, G.specialMode && u.kind === 'archer' ? { bonus: 4, pierce: true } : {});
    ctx.fillStyle = 'rgba(96,36,30,0.55)';
    roundRect(x + 14, y - 12, w - 28, 76, 12); ctx.fill();
    text('FORECAST — click to strike', x + 26, y + 2, 14, '#ffb3a3', 'left', 800);
    text(u.name + ' → ' + hoverUnit.name + ':  ' + f.dmg + ' dmg · ' + f.hit + '% hit' + (f.kills ? ' · LETHAL' : ''), x + 26, y + 26, 15, '#ffffff');
    text(f.counter ? 'Counter: ' + f.counter.dmg + ' dmg · ' + f.counter.hit + '% hit' : 'No counterattack.', x + 26, y + 48, 14, '#cfd6ea');
    y += 84;
  } else if (G.screen === 'play' && G.hover && inBounds(G.hover.x, G.hover.y)) {
    const terr = TERRAIN[tileAt(G.hover.x, G.hover.y)];
    text(terr.name, x + 26, y + 2, 15, '#ffe9a3', 'left', 700);
    y = wrap(terr.desc, x + 26, y + 24, w - 52, 13.5, '#9fb4d8', 18) + 10;
  }

  if (G.screen === 'play' && u && u.side === 'player' && !G.busy) {
    const bw = (w - 42) / 2;
    button('special', x + 14, y, bw, 42, (G.specialMode ? '✦ ' : '★ ') + CLASSES[u.kind].special, u.cooldown === 0, G.specialMode);
    button('wait', x + 28 + bw, y, bw, 42, 'Wait  (Space)', true);
    y += 52;
    button('undo', x + 14, y, bw, 38, 'Undo move (U)', !!G.movedFrom);
    button('help', x + 28 + bw, y, bw, 38, 'Help (H)', true);
    y += 50;
    text(G.specialMode ? 'Choose a glowing target for ' + CLASSES[u.kind].special + '.'
      : u.moved ? 'Now click a red foe to attack, ★ for special, or Wait.'
        : 'Click a blue tile to move (or attack a red foe now).', x + w / 2, y, 13.5, '#ffe9a3', 'center', 600);
    y += 24;
  } else if (G.screen === 'play') {
    text('The ash moves…', x + w / 2, y + 10, 16, '#c478dc', 'center', 700); y += 44;
  }

  text('BATTLE LOG', x + 26, y + 6, 13, '#9fb4d8', 'left', 700); y += 28;
  for (const entry of G.log.slice(0, 7)) {
    y = wrap('· ' + entry.msg, x + 26, y, w - 52, 13.5, entry.color, 17.5) + 3;
    if (y > H - 70) break;
  }
  text('Arrow keys cursor · Enter confirm · S special · M ' + (muted ? 'unmute' : 'mute'),
    x + w / 2, H - 34, 12, '#77809c', 'center', 500);
}

function drawOverlay(L) {
  if (G.screen === 'play' && !G.showHelp && G.time > G.bannerUntil) return;
  ctx.fillStyle = 'rgba(6,8,14,0.62)'; ctx.fillRect(0, 0, W, H);
  const cx = (L.bx + L.bw / 2);
  if (G.screen === 'play' && G.time <= G.bannerUntil && !G.showHelp) {
    text(G.banner, cx, H / 2 - 40, 44, '#ffe9a3', 'center', 800);
    return;
  }
  const bw = Math.min(620, L.bw), bx = cx - bw / 2, by = H / 2 - 215;
  ctx.fillStyle = 'rgba(16,19,32,0.96)'; roundRect(bx, by, bw, 430, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  let y = by + 58;
  if (G.showHelp) {
    text('HOW TO PLAY', cx, y, 34, '#ffe9a3', 'center', 800); y += 52;
    const lines = [
      'Units act one at a time in TURN ORDER (fastest first) — friend and foe interleaved.',
      'On a keeper’s turn: click a blue tile to move (terrain costs movement), then click a',
      'red foe in range to attack. Hover a foe first to read the forecast: damage, hit %,',
      'and whether they will counter. Archers and pyre-sisters cannot strike adjacent foes.',
      '★ Specials (S): Mara’s Shieldwall, Tobin’s piercing shot, Sef’s ember nova (area),',
      'Lio’s Rekindle heal. Each needs two rounds to recharge.',
      'Terrain matters: pines and ruins give cover, hills give damage, shrines mend keepers,',
      'blackwater blocks everyone. Wraiths hunt Lio first — keep the lantern-bearer safe!',
      'Clear all three maps. Keepers level up and rest between maps. Keys: arrow keys,',
      'Enter confirm, S special, U undo move, Space wait, H help, M mute.',
    ];
    for (const line of lines) { text(line, bx + 36, y, 15.5, '#e8ecf7'); y += 27; }
    button('closehelp', cx - 90, by + 356, 180, 46, 'Back  (H)', true, true);
    return;
  }
  if (G.screen === 'title') {
    text('EMBERFALL TACTICS', cx, y, 42, '#ffe9a3', 'center', 800); y += 42;
    text('lanterns against the ash', cx, y, 18, '#9fb4d8', 'center', 600); y += 46;
    y = wrap('Four lantern-keepers. Three maps. An initiative order where every wraith moves between your own. Use pines, hills, ruins and shrines, read the forecast before you strike, and do not let them snuff Lio’s light.',
      bx + 44, y, bw - 88, 16.5, '#e8ecf7', 24) + 14;
    text('Difficulty:  ' + ['—', '1 Kindled', '2 Ashen', '3 Herald'][G.difficulty] + '   (press 1 / 2 / 3)', cx, y, 16, '#ffe9a3', 'center', 700); y += 40;
    button('start', cx - 130, y, 260, 54, 'Light the lanterns  ⏎', true, true); y += 72;
    button('help', cx - 90, y, 180, 42, 'How to play (H)', true);
  } else if (G.screen === 'mapclear') {
    text('MAP CLEAR', cx, y, 40, '#9fd66e', 'center', 800); y += 52;
    text(MAPS[G.mapIndex].name + ' is quiet again.', cx, y, 18, '#e8ecf7', 'center'); y += 36;
    text('Score ' + G.score + ' · Wraiths felled ' + G.kills + ' · Rounds ' + G.round, cx, y, 17, '#cfd6ea', 'center'); y += 40;
    y = wrap('The keepers rest, mend, and grow stronger (level ' + G.levels[0] + '). Next: ' + MAPS[G.mapIndex + 1].name + ' — ' + MAPS[G.mapIndex + 1].brief,
      bx + 44, y, bw - 88, 16, '#e8ecf7', 23) + 16;
    button('next', cx - 130, y, 260, 54, 'March on  ⏎', true, true);
  } else if (G.screen === 'victory') {
    text('THE LAST LANTERN BURNS', cx, y, 36, '#ffe9a3', 'center', 800); y += 54;
    text('The Ash Herald is ash itself now. Dawn, of a kind, returns.', cx, y, 17, '#e8ecf7', 'center'); y += 44;
    text('Final score ' + G.score + ' · Wraiths felled ' + G.kills, cx, y, 20, '#9fd66e', 'center', 800); y += 40;
    text('Keepers standing: ' + alive('player').map(u => u.name).join(', '), cx, y, 16, '#cfd6ea', 'center'); y += 52;
    button('again', cx - 130, y, 260, 54, 'Play again  ⏎', true, true);
  } else if (G.screen === 'defeat') {
    text('THE LIGHT GOES OUT', cx, y, 38, '#ff9d7a', 'center', 800); y += 54;
    text('Ash covers the causeway. The lanterns will be lit again.', cx, y, 17, '#e8ecf7', 'center'); y += 44;
    text('Score ' + G.score + ' · Wraiths felled ' + G.kills + ' · Fell on ' + MAPS[G.mapIndex].name, cx, y, 17, '#cfd6ea', 'center'); y += 52;
    button('again', cx - 130, y, 260, 54, 'Relight  ⏎', true, true);
  }
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#171b2e'); grad.addColorStop(0.55, '#10131f'); grad.addColorStop(1, '#0a0c13');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const ex = ((i * 173.3 + G.time * (6 + i % 5) * 3) % (W + 40)) - 20;
    const ey = H - ((i * 97.7 + G.time * (10 + i % 7) * 2.2) % (H + 40));
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(G.time * 1.4 + i));
    ctx.fillStyle = i % 4 ? '#ffb37a' : '#c9cede';
    ctx.beginPath(); ctx.arc(ex, ey, i % 3 + 1.1, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const L = layout();
  BUTTONS.length = 0;
  ctx.save();
  if (G.shake > 0) ctx.translate((rand() - 0.5) * G.shake * 22, (rand() - 0.5) * G.shake * 22);
  if (G.units.length) { drawOrder(L); drawBoard(L); }
  ctx.restore();
  drawPanel(L);
  drawOverlay(L);
}

let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
  G.time += dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.4);
  for (const u of G.units) if (u.flash > 0) u.flash -= dt;
  G.particles = G.particles.filter(p => (p.t += dt) < p.life);
  G.floaters = G.floaters.filter(f => (f.t += dt) < 1.25);
  draw();
  setTimeout(() => { window.__shotReady = true; }, 700);
requestAnimationFrame(frame);
}

// ---- input ----
function tileFromEvent(e) {
  const L = layout();
  const x = Math.floor((e.clientX - L.bx) / L.tile), y = Math.floor((e.clientY - L.by) / L.tile);
  return inBounds(x, y) ? { x, y } : null;
}
function confirmTile(x, y) {
  const u = active();
  if (G.screen !== 'play' || !u || u.side !== 'player' || G.busy) return;
  G.cursor = { x, y };
  const target = unitAt(x, y);
  if (G.specialMode) {
    if (specialTargets(u).some(s => s.x === x && s.y === y) && playerSpecial(u, x, y)) {
      G.busy = true;
      setTimeout(() => { if (G.screen === 'play') endUnitTurn(u); else G.busy = false; }, 650);
    } else log('That is not a valid target for ' + CLASSES[u.kind].special + '.', '#ffb3a3');
    return;
  }
  if (target && target.side === 'enemy' && targetsFrom(u).includes(target)) {
    G.busy = true;
    attack(u, target);
    setTimeout(() => { if (G.screen === 'play') endUnitTurn(u); else G.busy = false; }, 700);
    return;
  }
  if (!u.moved) {
    const node = reachable(u).get(x + ',' + y);
    if (node && (x !== u.x || y !== u.y)) { playerMove(u, x, y); return; }
  }
  if (target && target.side === 'enemy') {
    log(target.name + ' is out of ' + u.name + '’s range (' + u.minR + '–' + u.maxR + ') from here. Move closer first.', '#ffb3a3');
  } else if (target) {
    log(target.name + ' the ' + CLASSES[target.kind].title + ': ' + target.hp + '/' + target.maxHp + ' HP.', '#cfd6ea');
  }
}
function pressButton(id) {
  const u = active();
  if (id === 'start' || id === 'again') startMap(0, false);
  else if (id === 'next') startMap(G.mapIndex + 1, true);
  else if (id === 'help') G.showHelp = true;
  else if (id === 'closehelp') G.showHelp = false;
  else if (id === 'wait' && u && u.side === 'player' && !G.busy) { log(u.name + ' waits, lantern raised.'); endUnitTurn(u); }
  else if (id === 'undo' && u && G.movedFrom && !G.busy) {
    u.x = G.movedFrom.x; u.y = G.movedFrom.y; u.moved = false; G.movedFrom = null;
    log(u.name + ' steps back. Choose again.');
  } else if (id === 'special' && u && u.side === 'player' && !G.busy) {
    if (u.cooldown > 0) { log(CLASSES[u.kind].special + ' is recharging (' + u.cooldown + ' rounds).', '#ffb3a3'); return; }
    if (u.kind === 'warden') { confirmSpecialNow(u); return; }
    G.specialMode = !G.specialMode;
    if (G.specialMode) log('★ ' + CLASSES[u.kind].special + ': ' + CLASSES[u.kind].specialDesc, '#ffe9a3');
  }
}
function confirmSpecialNow(u) {
  if (playerSpecial(u, u.x, u.y)) {
    G.busy = true;
    setTimeout(() => { if (G.screen === 'play') endUnitTurn(u); else G.busy = false; }, 650);
  }
}
canvas.addEventListener('pointermove', e => { G.hover = tileFromEvent(e); if (G.hover) G.cursor = { ...G.hover }; });
canvas.addEventListener('pointerdown', e => {
  for (const b of BUTTONS) {
    if (b.enabled && e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
      pressButton(b.id); return;
    }
  }
  const t = tileFromEvent(e);
  if (t) confirmTile(t.x, t.y);
});
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'm') { muted = !muted; log(muted ? 'Sound off.' : 'Sound on.'); return; }
  if (k === 'h') { G.showHelp = !G.showHelp; return; }
  if (G.showHelp) { if (k === 'enter' || k === 'escape') G.showHelp = false; return; }
  if (G.screen === 'title') {
    if (k === '1' || k === '2' || k === '3') G.difficulty = Number(k);
    if (k === 'enter' || k === ' ') startMap(0, false);
    return;
  }
  if (G.screen === 'mapclear' && (k === 'enter' || k === ' ')) { startMap(G.mapIndex + 1, true); return; }
  if ((G.screen === 'victory' || G.screen === 'defeat') && (k === 'enter' || k === ' ')) { startMap(0, false); return; }
  if (G.screen !== 'play') return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: null, arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (k === 'arrowdown') { G.cursor.y = Math.min(ROWS - 1, G.cursor.y + 1); e.preventDefault(); return; }
  if (moves[k]) {
    G.cursor.x = Math.max(0, Math.min(COLS - 1, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(ROWS - 1, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor }; e.preventDefault(); return;
  }
  if (k === 's') pressButton('special');
  else if (k === 'u') pressButton('undo');
  else if (k === ' ') { pressButton('wait'); e.preventDefault(); }
  else if (k === 'enter') confirmTile(G.cursor.x, G.cursor.y);
  else if (k === 'escape') G.specialMode = false;
});

// ---- staged screenshots (?shot=…) and a small test hook ----
function stage(shot) {
  seed = 424242;
  if (shot === 'start') { startMap(0, false); G.screen = 'title'; G.bannerUntil = 0; return; }
  if (shot === 'play') {
    startMap(0, false); G.bannerUntil = 0;
    // Tobin (SPD 8) acts first; show his move range with a foe in bow range
    const tobin = G.units.find(u => u.kind === 'archer');
    tobin.x = 5; tobin.y = 4;
    const husk = G.units.find(u => u.kind === 'husk'); husk.x = 8; husk.y = 4; husk.hp = 11;
    G.order = [tobin, ...G.order.filter(u => u !== tobin)]; G.turnIdx = 0; G.busy = false;
    G.hover = { x: 8, y: 4 }; G.cursor = { x: 8, y: 4 };
    log('Tobin → Husk 1: forecast reads 7 dmg · 86% hit · no counter at bow range.', '#ffe9a3');
    return;
  }
  if (shot === 'battle') {
    G.levels = [2, 2, 2, 2]; startMap(1, true); G.bannerUntil = 0; G.score = 640; G.kills = 5; G.round = 3;
    const mara = G.units.find(u => u.kind === 'warden'); mara.x = 6; mara.y = 4; mara.hp = 19; mara.guard = 3;
    const sef = G.units.find(u => u.kind === 'pyre'); sef.x = 5; sef.y = 5;
    const brute = G.units.find(u => u.kind === 'brute'); brute.x = 7; brute.y = 4; brute.hp = 17;
    const stinger = G.units.find(u => u.kind === 'stinger'); stinger.x = 7; stinger.y = 5; stinger.hp = 8;
    // make Sef the active unit, mid-nova targeting
    G.order = [sef, ...G.order.filter(u => u !== sef)]; G.turnIdx = 0; G.busy = false;
    G.specialMode = true; G.hover = { x: 7, y: 4 }; G.cursor = { x: 7, y: 4 };
    burst(7, 4, '#ff7a59', 30); floater(7, 4, 'EMBER NOVA', '#ffb37a');
    log('Sef calls an Ember nova — brute and stinger both in the blast.', '#ff9d7a');
    log('Mara’s Shieldwall holds: +3 DEF around the shrine.', '#f2b04e');
    return;
  }
  if (shot === 'end') {
    G.levels = [3, 3, 3, 3]; startMap(2, true); G.bannerUntil = 0;
    G.score = 2140; G.kills = 19; G.round = 6;
    for (const e of alive('enemy')) e.hp = 0;
    G.screen = 'victory';
    return;
  }
  startMap(0, false); G.screen = 'title'; G.bannerUntil = 0;
}
const params = new URLSearchParams(location.search);
stage(params.get('shot') || 'title');
window.__emberfall = { G, startMap, confirmTile, pressButton, reachable, targetsFrom, forecast, active, alive };
setTimeout(() => { window.__shotReady = true; }, 700);
requestAnimationFrame(frame);
