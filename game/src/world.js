// Game state and rules for Dawnlight Pier. Rendering lives in render.js; this
// module only simulates, so the whole loop can be stepped headlessly in tests.
import { BAITS, LINES, RODS, SPECIES, rollFish } from './data.js';
import { clamp, lerp } from './random.js';

export const W = 1280;
export const H = 800;
export const WATER_Y = 468;
export const ANGLER_X = 292;
export const DECK_Y = 452;
export const CAST_MIN_X = 430;
export const CAST_MAX_X = 1215;
export const DAY_SECONDS = 160;

export function createGame(rng, sound) {
  const g = {
    rng, sound,
    mode: 'title',          // title | idle | charging | casting | waiting | bite | reeling | caught | message | shop | log | dayend
    prevMode: 'idle',
    paused: false,
    time: 0,
    day: 1,
    dayT: 0,                // 0 dawn .. 1 dusk
    coins: 0,
    rod: 0, bait: 0, line: 0,
    catches: [],            // today's log: {species, kg, value, trophy, perfect}
    totalCatches: 0,
    bestDayValue: Number(localStorage.getItem('dawnlight-best-day') || 0),
    combo: 0,
    message: '', messageT: 0,
    aim: 0.55,              // 0..1 cast power while charging (oscillates)
    aimDir: 1,
    bobber: null,           // {x, y, vx, vy, landed}
    waitT: 0, biteAt: 0, nibbleAt: 0, biteWindow: 0,
    fish: null,             // hooked fish + fight state
    shadow: null,           // the fish approaching the bobber
    ambientFish: [],
    ripples: [],
    particles: [],
    caughtCard: null,
    shopSel: 0,
    shake: 0,
    stats: { casts: 0, hooks: 0, perfect: 0, snapped: 0, escaped: 0 },
  };
  for (let i = 0; i < 9; i++) g.ambientFish.push(spawnAmbient(g, true));
  return g;
}

function spawnAmbient(g, anywhere = false) {
  const rng = g.rng;
  return {
    x: anywhere ? rng.range(360, 1260) : (rng.chance(0.5) ? 340 : 1290),
    y: rng.range(WATER_Y + 46, H - 60),
    dir: rng.chance(0.5) ? 1 : -1,
    speed: rng.range(14, 42),
    size: rng.range(16, 44),
    hue: rng.range(0, 1),
    phase: rng.range(0, Math.PI * 2),
  };
}

export function dayValue(g) {
  return g.catches.reduce((sum, c) => sum + c.value, 0);
}

function say(g, text, seconds = 2.2) {
  g.message = text;
  g.messageT = seconds;
}

function ripple(g, x, y, big = false) {
  g.ripples.push({ x, y, r: big ? 10 : 4, max: big ? 90 : 46, t: 0 });
}

function splashParticles(g, x, y, n, color = '#dff3ff') {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      x, y,
      vx: g.rng.range(-90, 90), vy: g.rng.range(-230, -60),
      t: 0, life: g.rng.range(0.35, 0.8), color, size: g.rng.range(1.6, 3.6),
    });
  }
}

export function startDay(g) {
  g.dayT = 0;
  g.catches = [];
  g.combo = 0;
  g.bobber = null;
  g.fish = null;
  g.shadow = null;
  g.mode = 'idle';
  say(g, `Day ${g.day} — the pier is yours until dusk.`, 3);
}

export function press(g) {
  if (g.paused) return;
  if (g.mode === 'title') { startDay(g); return; }
  if (g.mode === 'dayend') { g.day += 1; startDay(g); return; }
  if (g.mode === 'caught' || g.mode === 'message') { g.mode = 'idle'; g.caughtCard = null; return; }
  if (g.mode === 'shop' || g.mode === 'log') return;
  if (g.mode === 'idle') {
    g.mode = 'charging';
    g.aim = 0; g.aimDir = 1;
    return;
  }
  if (g.mode === 'bite') { hookFish(g); return; }
  if (g.mode === 'reeling' && g.fish) g.fish.reeling = true;
}

export function release(g) {
  if (g.paused) return;
  if (g.mode === 'charging') { castLine(g); return; }
  if (g.mode === 'reeling' && g.fish) g.fish.reeling = false;
}

function castLine(g) {
  const rod = RODS[g.rod];
  const power = clamp(g.aim, 0.04, 1);
  const targetX = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X) * clamp(power * rod.cast, 0, 1);
  const fromX = ANGLER_X + 66;
  const fromY = DECK_Y - 118;
  const flight = 0.85 + power * 0.55;
  g.bobber = {
    x: fromX, y: fromY,
    vx: (targetX - fromX) / flight,
    vy: (WATER_Y + 6 - fromY) / flight - 0.5 * 620 * flight,
    landed: false, targetX,
  };
  g.mode = 'casting';
  g.stats.casts += 1;
  g.sound.cast();
}

function landBobber(g) {
  const b = g.bobber;
  b.landed = true;
  b.y = WATER_Y + 6;
  const depth = clamp((b.x - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X), 0, 1);
  g.depth = depth;
  const bait = BAITS[g.bait];
  // Deeper water takes a little longer to draw a bite; better bait draws faster.
  g.biteAt = g.rng.range(2.2, 5.2) * (0.75 + depth * 0.6) / bait.bite;
  g.nibbleAt = g.biteAt * g.rng.range(0.45, 0.7);
  g.waitT = 0;
  g.shadow = {
    x: b.x + (g.rng.chance(0.5) ? -260 : 260),
    y: WATER_Y + g.rng.range(60, 150),
    size: g.rng.range(30, 58),
    phase: g.rng.range(0, 6),
  };
  g.mode = 'waiting';
  ripple(g, b.x, WATER_Y + 8, true);
  splashParticles(g, b.x, WATER_Y + 4, 16);
  g.sound.splash(false);
}

function hookFish(g) {
  const perfect = g.biteWindow > 0.75; // hooked in the first quarter of the window
  const caught = rollFish(g.rng, g.depth ?? 0.3, BAITS[g.bait].luck);
  g.fish = {
    ...caught,
    perfect,
    progress: 0,
    tension: 0.25,
    reeling: false,
    surgeT: g.rng.range(0.8, 1.6),
    surging: 0,
    x: g.bobber.x,
    y: WATER_Y + 70,
    phase: 0,
    tickT: 0,
  };
  g.mode = 'reeling';
  g.stats.hooks += 1;
  if (perfect) { g.stats.perfect += 1; g.combo += 1; }
  ripple(g, g.bobber.x, WATER_Y + 8, true);
  splashParticles(g, g.bobber.x, WATER_Y + 4, 22);
  g.shake = Math.max(g.shake, 3);
  g.sound.hook();
  say(g, perfect ? 'Perfect hook! Combo x' + (g.combo + 1) : 'Hooked! Hold to reel, ease off when it surges.', 1.8);
}

function landFish(g) {
  const f = g.fish;
  const comboBonus = f.perfect ? 1 + Math.min(4, g.combo) * 0.12 : 1;
  const value = Math.round(f.value * comboBonus);
  const entry = { species: f.species, kg: f.kg, value, trophy: f.trophy, perfect: f.perfect };
  g.catches.push(entry);
  g.totalCatches += 1;
  g.caughtCard = entry;
  g.fish = null;
  g.bobber = null;
  g.shadow = null;
  g.mode = 'caught';
  splashParticles(g, ANGLER_X + 120, WATER_Y - 30, 30, '#ffe9a8');
  g.sound.caught(f.species.rarity);
}

function loseFish(g, snapped) {
  if (snapped) { g.stats.snapped += 1; g.sound.snap(); }
  else { g.stats.escaped += 1; g.sound.escape(); }
  g.combo = 0;
  g.fish = null;
  g.bobber = null;
  g.shadow = null;
  g.mode = 'message';
  say(g, snapped ? 'The line snapped! Ease off during a surge.' : 'It slipped the hook…', 2.4);
}

export function openOverlay(g, which) {
  if (g.mode === 'shop' || g.mode === 'log') { g.mode = g.prevMode; return; }
  if (g.mode !== 'idle' && g.mode !== 'title') return;
  g.prevMode = g.mode;
  g.mode = which;
  g.shopSel = 0;
}

export function shopRows(g) {
  return [
    { label: 'Rod', tiers: RODS, owned: g.rod, key: 'rod' },
    { label: 'Bait', tiers: BAITS, owned: g.bait, key: 'bait' },
    { label: 'Line', tiers: LINES, owned: g.line, key: 'line' },
  ];
}

export function shopAction(g, rowIndex) {
  const rows = shopRows(g);
  if (rowIndex === 3) { // sell the day's catch
    const value = dayValue(g);
    if (value <= 0) { g.sound.denied(); return; }
    g.coins += value;
    g.catches = [];
    g.sound.coin();
    say(g, `Sold the catch for ${value} coins.`, 2);
    return;
  }
  const row = rows[rowIndex];
  if (!row) return;
  const next = row.tiers[row.owned + 1];
  if (!next) { g.sound.denied(); return; }
  if (g.coins < next.cost) { g.sound.denied(); say(g, `Need ${next.cost} coins for the ${next.name}.`, 2); return; }
  g.coins -= next.cost;
  g[row.key] += 1;
  g.sound.buy();
  say(g, `${next.name} equipped!`, 2);
}

function endDay(g) {
  const value = dayValue(g);
  if (value > g.bestDayValue) {
    g.bestDayValue = value;
    localStorage.setItem('dawnlight-best-day', String(value));
  }
  g.bobber = null; g.fish = null; g.shadow = null;
  g.mode = 'dayend';
  g.sound.dayEnd();
}

export function update(g, dt) {
  g.time += dt;
  if (g.messageT > 0) g.messageT -= dt;
  g.shake = Math.max(0, g.shake - dt * 14);

  for (const r of g.ripples) { r.t += dt; r.r = lerp(r.r, r.max, dt * 2.2); }
  g.ripples = g.ripples.filter((r) => r.t < 1.6);
  for (const p of g.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
  }
  g.particles = g.particles.filter((p) => p.t < p.life);

  for (const f of g.ambientFish) {
    f.x += f.dir * f.speed * dt;
    f.phase += dt * 3;
    if (f.x < 330 || f.x > 1300) Object.assign(f, spawnAmbient(g));
  }

  if (g.paused || g.mode === 'title' || g.mode === 'shop' || g.mode === 'log' || g.mode === 'dayend') return;

  // The day runs while you fish; overlays and the title hold the sun still.
  g.dayT += dt / DAY_SECONDS;
  if (g.dayT >= 1) { endDay(g); return; }

  if (g.mode === 'charging') {
    g.aim += g.aimDir * dt * 1.15;
    if (g.aim >= 1) { g.aim = 1; g.aimDir = -1; }
    if (g.aim <= 0) { g.aim = 0; g.aimDir = 1; }
  } else if (g.mode === 'casting' && g.bobber) {
    const b = g.bobber;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += 620 * dt;
    if (b.y >= WATER_Y + 6 && b.vy > 0) landBobber(g);
  } else if (g.mode === 'waiting') {
    g.waitT += dt;
    if (g.shadow && g.bobber) {
      const s = g.shadow;
      const tx = g.bobber.x, ty = WATER_Y + 52;
      s.x += clamp(tx - s.x, -1, 1) * Math.min(Math.abs(tx - s.x), dt * 95);
      s.y += clamp(ty - s.y, -1, 1) * Math.min(Math.abs(ty - s.y), dt * 40);
      s.phase += dt * 5;
    }
    if (g.nibbleAt > 0 && g.waitT >= g.nibbleAt) {
      g.nibbleAt = -1;
      ripple(g, g.bobber.x, WATER_Y + 8);
      g.sound.nibble();
    }
    if (g.waitT >= g.biteAt) {
      g.mode = 'bite';
      g.biteWindow = 1;
      ripple(g, g.bobber.x, WATER_Y + 8, true);
      splashParticles(g, g.bobber.x, WATER_Y + 2, 12);
      g.sound.bite();
      say(g, 'BITE! Click or press Space!', 1.1);
    }
  } else if (g.mode === 'bite') {
    g.biteWindow -= dt / 1.05;
    if (g.biteWindow <= 0) {
      g.combo = 0;
      g.bobber = null; g.shadow = null;
      g.mode = 'message';
      g.stats.escaped += 1;
      say(g, 'Too slow — it took the bait and left.', 2.2);
      g.sound.escape();
    }
  } else if (g.mode === 'reeling' && g.fish) {
    const f = g.fish;
    const rod = RODS[g.rod];
    const line = LINES[g.line];
    f.phase += dt * (4 + f.species.fight * 3);
    f.surgeT -= dt;
    if (f.surgeT <= 0 && f.surging <= 0) {
      f.surging = g.rng.range(0.7, 1.3);
      f.surgeT = g.rng.range(1.1, 2.2) / (0.6 + f.species.fight * 0.5);
      splashParticles(g, f.x, WATER_Y + 2, 10);
      ripple(g, f.x, WATER_Y + 8);
    }
    if (f.surging > 0) f.surging -= dt;
    const surge = f.surging > 0 ? f.species.fight : 0;
    if (f.reeling) {
      const gain = 0.16 * rod.reel * (f.surging > 0 ? 0.35 : 1) / (0.55 + f.species.fight * 0.55);
      f.progress += gain * dt;
      f.tension += dt * (0.34 + surge * 0.85) / line.slack;
      f.tickT -= dt;
      if (f.tickT <= 0) { f.tickT = 0.09; g.sound.reelTick(); }
      if (f.tension > 0.82) g.sound.strain();
    } else {
      f.tension -= dt * 0.55 * line.slack;
      f.progress -= dt * 0.02 * f.species.fight;
    }
    f.tension = clamp(f.tension, 0, 1.15);
    f.progress = clamp(f.progress, 0, 1);
    const startX = g.bobber ? g.bobber.x : 900;
    f.x = lerp(startX, ANGLER_X + 150, f.progress) + Math.sin(f.phase * 1.7) * 14 * (f.surging > 0 ? 1.6 : 1);
    f.y = WATER_Y + 56 - f.progress * 26 + Math.sin(f.phase) * 10;
    if (g.rng.chance(dt * (f.surging > 0 ? 6 : 1.5))) {
      splashParticles(g, f.x, WATER_Y + 2, 3);
      ripple(g, f.x, WATER_Y + 8);
    }
    if (f.tension >= 1) loseFish(g, true);
    else if (f.progress >= 1) landFish(g);
  }
}

// Deterministic staged scenes for screenshots (?shot=...): real game state,
// posed at the moment each screenshot should show.
export function stageShot(g, shot) {
  startDay(g);
  g.dayT = 0.16;
  g.coins = 640;
  g.rod = 1; g.bait = 1; g.line = 1;
  g.catches = [
    { species: undefined, kg: 0.62, value: 18, trophy: false, perfect: true },
    { species: undefined, kg: 1.44, value: 52, trophy: false, perfect: false },
    { species: undefined, kg: 2.31, value: 118, trophy: true, perfect: true },
  ];
  g.catches[0].species = SPECIES[2];
  g.catches[1].species = SPECIES[4];
  g.catches[2].species = SPECIES[6];
  g.totalCatches = 3;
  g.combo = 2;
  if (shot === 'title') { g.mode = 'title'; g.dayT = 0.05; return; }
  if (shot === 'bite') {
    g.bobber = { x: 880, y: WATER_Y + 6, vx: 0, vy: 0, landed: true, targetX: 880 };
    g.depth = 0.57;
    g.shadow = { x: 880, y: WATER_Y + 52, size: 52, phase: 2 };
    g.mode = 'bite';
    g.biteWindow = 0.82;
    ripple(g, 880, WATER_Y + 8, true);
    ripple(g, 880, WATER_Y + 8);
    say(g, 'BITE! Click or press Space!', 3);
    return;
  }
  if (shot === 'reel') {
    g.bobber = { x: 1010, y: WATER_Y + 6, vx: 0, vy: 0, landed: true, targetX: 1010 };
    g.depth = 0.74;
    g.fish = {
      species: SPECIES[7], kg: 3.86, value: 301, trophy: false, perfect: true,
      progress: 0.46, tension: 0.68, reeling: true,
      surgeT: 1, surging: 0.6, x: 760, y: WATER_Y + 44, phase: 2.4, tickT: 0,
    };
    g.mode = 'reeling';
    ripple(g, 760, WATER_Y + 8, true);
    say(g, 'Dusk Catfish is surging — ease off!', 3);
    return;
  }
  if (shot === 'shop') {
    g.mode = 'shop';
    g.prevMode = 'idle';
    g.shopSel = 0;
    g.messageT = 0;
    return;
  }
  g.mode = 'idle';
}
