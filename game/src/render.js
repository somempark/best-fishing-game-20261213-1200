// Canvas rendering for Dawnlight Pier: a painted pier at dawn-to-dusk, drawn
// entirely in code. No images, no fonts, no network.
import { BAITS, LINES, RARITY_COLORS, RARITY_NAMES, RODS } from './data.js';
import { ANGLER_X, CAST_MAX_X, CAST_MIN_X, DECK_Y, H, W, WATER_Y, dayValue, shopRows } from './world.js';
import { clamp, lerp } from './random.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

// Sky palette keyframes across the day: dawn, morning, noon, afternoon, dusk.
const SKY = [
  { t: 0,    top: '#2c3e63', mid: '#7a6a8f', low: '#f2a56b', sun: '#ffd9a0', water: '#2e5a74', deep: '#17384d' },
  { t: 0.25, top: '#4a7fb5', mid: '#8fb8d9', low: '#f7d9a8', sun: '#fff0c4', water: '#35708f', deep: '#1d4a63' },
  { t: 0.5,  top: '#3f83c4', mid: '#7db6e2', low: '#cfe8f5', sun: '#fff7d6', water: '#2f7d9e', deep: '#1a5570' },
  { t: 0.75, top: '#46689e', mid: '#93a7c9', low: '#f4c48a', sun: '#ffe3ae', water: '#336a86', deep: '#1c4258' },
  { t: 1,    top: '#232c52', mid: '#6b5578', low: '#e87a5a', sun: '#ffb37a', water: '#274e66', deep: '#122c3f' },
];

function skyAt(dayT) {
  let i = 0;
  while (i < SKY.length - 2 && dayT > SKY[i + 1].t) i++;
  const a = SKY[i], b = SKY[i + 1];
  const t = clamp((dayT - a.t) / (b.t - a.t), 0, 1);
  const out = {};
  for (const k of ['top', 'mid', 'low', 'sun', 'water', 'deep']) out[k] = mix(a[k], b[k], t);
  return out;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(13,24,40,${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,160,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#f4ead8', align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawFish(ctx, x, y, size, species, dir = 1, phase = 0, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const L = size * 2;
  const bodyH = size * ({ slim: 0.62, round: 0.95, deep: 1.15, long: 0.55 }[species.shape] || 0.8);
  const wag = Math.sin(phase) * size * 0.16;
  // Tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.72, -bodyH * 0.75 + wag, -L * 0.78, -bodyH * 0.1 + wag);
  ctx.quadraticCurveTo(-L * 0.66, wag * 0.6, -L * 0.78, bodyH * 0.55 + wag);
  ctx.quadraticCurveTo(-L * 0.6, bodyH * 0.3, -L * 0.42, 0);
  ctx.fill();
  // Body
  const grad = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
  grad.addColorStop(0, species.body);
  grad.addColorStop(1, species.fin);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.18, -bodyH, -L * 0.3, -bodyH * 0.55);
  ctx.quadraticCurveTo(-L * 0.48, 0, -L * 0.3, bodyH * 0.55);
  ctx.quadraticCurveTo(L * 0.18, bodyH, L * 0.52, 0);
  ctx.fill();
  // Stripe / markings
  ctx.strokeStyle = species.stripe;
  ctx.lineWidth = Math.max(1.5, size * 0.09);
  ctx.globalAlpha = alpha * 0.75;
  for (let i = 0; i < 3; i++) {
    const sx = L * (0.22 - i * 0.2);
    ctx.beginPath();
    ctx.moveTo(sx, -bodyH * 0.62);
    ctx.quadraticCurveTo(sx - size * 0.14, 0, sx, bodyH * 0.62);
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  // Dorsal fin
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -bodyH * 0.78);
  ctx.quadraticCurveTo(L * 0.08, -bodyH * 1.35, L * 0.24, -bodyH * 0.7);
  ctx.closePath();
  ctx.fill();
  // Eye + gill
  ctx.fillStyle = '#14202e';
  ctx.beginPath(); ctx.arc(L * 0.36, -bodyH * 0.18, Math.max(1.6, size * 0.09), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(L * 0.39, -bodyH * 0.24, Math.max(0.7, size * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScene(ctx, g) {
  const sky = skyAt(g.dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y);

  // Sun on its arc
  const sunX = lerp(180, 1120, g.dayT);
  const sunY = WATER_Y - 40 - Math.sin(g.dayT * Math.PI) * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,225,170,0.85)');
  glow.addColorStop(1, 'rgba(255,225,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = sky.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  // Clouds drifting
  ctx.fillStyle = 'rgba(255,244,230,0.55)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + g.time * (4 + i)) % 1450) - 90;
    const cy = 56 + (i % 3) * 52;
    const s = 0.7 + (i % 4) * 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 6 * s, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 8 * s, 46 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Birds
  ctx.strokeStyle = 'rgba(30,42,60,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 331 + g.time * 22) % 1400) - 60;
    const by = 92 + i * 26 + Math.sin(g.time * 1.4 + i) * 6;
    const flap = Math.sin(g.time * 7 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }

  // Far hills + lighthouse
  ctx.fillStyle = mix(sky.mid, '#1d3049', 0.45);
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.quadraticCurveTo(240, WATER_Y - 96, 520, WATER_Y - 34);
  ctx.quadraticCurveTo(760, WATER_Y - 118, 1020, WATER_Y - 52);
  ctx.quadraticCurveTo(1180, WATER_Y - 88, W, WATER_Y - 30);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  const lx = 1136, ly = WATER_Y - 58;
  ctx.fillStyle = '#e8e0d0';
  ctx.beginPath();
  ctx.moveTo(lx - 13, ly); ctx.lineTo(lx - 8, ly - 86); ctx.lineTo(lx + 8, ly - 86); ctx.lineTo(lx + 13, ly);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c2503e';
  ctx.fillRect(lx - 10.5, ly - 62, 21, 15);
  ctx.fillRect(lx - 9, ly - 32, 18, 13);
  ctx.fillStyle = '#2c3e50';
  ctx.fillRect(lx - 9, ly - 98, 18, 12);
  const beam = 0.35 + 0.3 * Math.sin(g.time * 0.7);
  ctx.fillStyle = `rgba(255,232,170,${0.1 + beam * 0.12})`;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 92);
  ctx.lineTo(lx - 330, ly - 130 + Math.sin(g.time * 0.7) * 26);
  ctx.lineTo(lx - 330, ly - 52 + Math.sin(g.time * 0.7) * 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly - 92, 5.5, 0, Math.PI * 2); ctx.fill();

  // Water
  const wgrad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wgrad.addColorStop(0, sky.water);
  wgrad.addColorStop(1, sky.deep);
  ctx.fillStyle = wgrad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun glitter path
  ctx.fillStyle = 'rgba(255,226,170,0.5)';
  for (let i = 0; i < 46; i++) {
    const yy = WATER_Y + 8 + i * 7;
    const spread = 16 + i * 3.4;
    const xx = sunX + Math.sin(i * 12.9898 + Math.floor(g.time * 2.4) * 3.7) * spread;
    const len = 12 + (i % 5) * 7;
    ctx.globalAlpha = 0.1 + 0.3 * Math.abs(Math.sin(i * 3.3 + g.time * 2));
    ctx.fillRect(xx - len / 2, yy, len, 2.4);
  }
  ctx.globalAlpha = 1;

  // Wave lines
  ctx.strokeStyle = 'rgba(230,246,255,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const yy = WATER_Y + 26 + row * 44;
    ctx.beginPath();
    for (let x = 320; x <= W; x += 16) {
      const y = yy + Math.sin(x * 0.02 + g.time * (1.1 + row * 0.14) + row * 2) * 3;
      if (x === 320) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Ambient fish shadows
  for (const f of g.ambientFish) {
    ctx.save();
    ctx.translate(f.x, f.y + Math.sin(f.phase) * 4);
    ctx.scale(f.dir, 1);
    ctx.fillStyle = 'rgba(10,32,48,0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 0, f.size, f.size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    const wag = Math.sin(f.phase * 2.2) * f.size * 0.22;
    ctx.beginPath();
    ctx.moveTo(-f.size * 0.9, 0);
    ctx.lineTo(-f.size * 1.45, -f.size * 0.4 + wag);
    ctx.lineTo(-f.size * 1.45, f.size * 0.4 + wag);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Approaching shadow while waiting
  if (g.shadow && (g.mode === 'waiting' || g.mode === 'bite')) {
    const s = g.shadow;
    ctx.save();
    ctx.translate(s.x, s.y + Math.sin(s.phase) * 3);
    ctx.scale(g.bobber && s.x < g.bobber.x ? 1 : -1, 1);
    ctx.fillStyle = 'rgba(8,28,44,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s.size, s.size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    const wag = Math.sin(s.phase * 2.4) * s.size * 0.24;
    ctx.beginPath();
    ctx.moveTo(-s.size * 0.9, 0);
    ctx.lineTo(-s.size * 1.5, -s.size * 0.42 + wag);
    ctx.lineTo(-s.size * 1.5, s.size * 0.42 + wag);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Ripples
  for (const r of g.ripples) {
    ctx.strokeStyle = `rgba(235,248,255,${0.55 * (1 - r.t / 1.6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawPier(ctx, g);
}

function drawPier(ctx, g) {
  // Posts
  ctx.fillStyle = '#4a3626';
  for (const px of [36, 150, 264, 330]) {
    ctx.fillRect(px, DECK_Y + 8, 16, H - DECK_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(px, WATER_Y + 4, 16, 7);
    ctx.fillStyle = '#4a3626';
  }
  // Deck planks
  for (let x = 0; x < 372; x += 46) {
    ctx.fillStyle = (x / 46) % 2 ? '#7a5a3c' : '#86664a';
    ctx.fillRect(x, DECK_Y, 44, 15);
  }
  ctx.fillStyle = '#5d4430';
  ctx.fillRect(0, DECK_Y + 15, 372, 8);
  // Lantern post
  ctx.fillStyle = '#3c2d20';
  ctx.fillRect(64, DECK_Y - 118, 8, 118);
  ctx.fillRect(64, DECK_Y - 118, 42, 7);
  const flicker = 0.75 + Math.sin(g.time * 9) * 0.1 + Math.sin(g.time * 23) * 0.06;
  const lg = ctx.createRadialGradient(102, DECK_Y - 96, 4, 102, DECK_Y - 96, 86);
  lg.addColorStop(0, `rgba(255,205,120,${0.55 * flicker})`);
  lg.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(10, DECK_Y - 190, 190, 190);
  ctx.fillStyle = '#2c2118';
  roundRect(ctx, 90, DECK_Y - 112, 24, 32, 4); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  roundRect(ctx, 95, DECK_Y - 107, 14, 22, 3); ctx.fill();
  // Bucket + crate
  ctx.fillStyle = '#5a7a8a';
  ctx.beginPath();
  ctx.moveTo(196, DECK_Y); ctx.lineTo(202, DECK_Y - 34); ctx.lineTo(234, DECK_Y - 34); ctx.lineTo(240, DECK_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#47616e';
  ctx.fillRect(200, DECK_Y - 38, 36, 6);
  if (g.catches.length) {
    const last = g.catches[g.catches.length - 1];
    drawFish(ctx, 218, DECK_Y - 40, 17, last.species, 1, g.time * 6);
  }
  ctx.fillStyle = '#8a6a48';
  ctx.fillRect(118, DECK_Y - 30, 52, 30);
  ctx.strokeStyle = '#6b5136'; ctx.lineWidth = 2;
  ctx.strokeRect(118, DECK_Y - 30, 52, 30);
  ctx.beginPath(); ctx.moveTo(118, DECK_Y - 30); ctx.lineTo(170, DECK_Y); ctx.moveTo(170, DECK_Y - 30); ctx.lineTo(118, DECK_Y); ctx.stroke();

  drawAngler(ctx, g);
}

function rodTip(g) {
  const bend = g.mode === 'reeling' && g.fish ? g.fish.tension * 46 : g.mode === 'charging' ? -g.aim * 18 : 6;
  const sway = Math.sin(g.time * 1.6) * 3;
  return { x: ANGLER_X + 128, y: DECK_Y - 168 + bend + sway, bend };
}

function drawAngler(ctx, g) {
  const x = ANGLER_X, deck = DECK_Y;
  const bob = Math.sin(g.time * 1.8) * 1.6;
  const lean = g.mode === 'charging' ? -g.aim * 7 : g.mode === 'reeling' ? -8 : 0;
  ctx.save();
  ctx.translate(x + lean, deck + bob * 0.3);
  // Legs + boots
  ctx.fillStyle = '#3d4a5c';
  ctx.fillRect(-13, -52, 11, 52);
  ctx.fillRect(3, -52, 11, 52);
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-15, -7, 17, 7);
  ctx.fillRect(2, -7, 17, 7);
  // Coat
  const coat = ctx.createLinearGradient(0, -118, 0, -46);
  coat.addColorStop(0, '#d97b4a');
  coat.addColorStop(1, '#b45a30');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -48);
  ctx.quadraticCurveTo(-20, -104, -8, -116);
  ctx.lineTo(12, -116);
  ctx.quadraticCurveTo(22, -100, 18, -48);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.fillRect(-3, -116, 7, 62);
  // Scarf
  ctx.fillStyle = '#3e7a8f';
  roundRect(ctx, -11, -122, 26, 11, 5); ctx.fill();
  ctx.fillRect(8, -114, 8, 26 + Math.sin(g.time * 3) * 3);
  // Head + hat
  ctx.fillStyle = '#f0c39a';
  ctx.beginPath(); ctx.arc(2, -134, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(9, -136, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b47a52'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(8, -128, 4.5, 0.2, 1.6); ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.ellipse(2, -146, 25, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(2, -148, 14, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c2503e';
  ctx.fillRect(-12, -152, 28, 5);
  // Arms to the rod grip
  ctx.strokeStyle = '#c96a3c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -104); ctx.lineTo(38, -88); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -92); ctx.lineTo(30, -76); ctx.stroke();
  ctx.fillStyle = '#f0c39a';
  ctx.beginPath(); ctx.arc(39, -88, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(31, -75, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod
  const tip = rodTip(g);
  const gripX = x + lean + 34, gripY = deck - 84;
  ctx.strokeStyle = '#5d4430';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gripX - 14, gripY + 12); ctx.lineTo(gripX + 8, gripY - 6); ctx.stroke();
  ctx.strokeStyle = ['#8a6a48', '#a87f52', '#4a5568', '#d9a441'][g.rod];
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(gripX + 78, gripY - 74, tip.x, tip.y);
  ctx.stroke();
  // Reel
  ctx.fillStyle = '#c9d4dc';
  ctx.beginPath(); ctx.arc(gripX + 4, gripY + 6, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d8a96';
  ctx.beginPath(); ctx.arc(gripX + 4, gripY + 6, 3.4, 0, Math.PI * 2); ctx.fill();
}

function drawLineAndBobber(ctx, g) {
  const tip = rodTip(g);
  let target = null;
  if (g.mode === 'reeling' && g.fish) target = { x: g.fish.x + 26, y: g.fish.y - 6 };
  else if (g.bobber) target = { x: g.bobber.x, y: g.bobber.y };
  if (!target) return;
  const tension = g.mode === 'reeling' && g.fish ? g.fish.tension : 0;
  const sag = lerp(56, 4, clamp(tension + (g.mode === 'casting' ? 0.5 : 0), 0, 1));
  ctx.strokeStyle = tension > 0.82 ? 'rgba(255,120,100,0.95)' : 'rgba(240,248,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();

  if (g.bobber && g.mode !== 'reeling') {
    const b = g.bobber;
    const dip = g.mode === 'bite' ? 7 : g.mode === 'waiting' && g.nibbleAt < 0 ? Math.max(0, Math.sin(g.time * 6)) * 2.4 : 0;
    const bobY = b.landed ? WATER_Y + 4 + Math.sin(g.time * 2.6 + b.x) * 2.2 + dip : b.y;
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath(); ctx.arc(b.x, bobY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d95436';
    ctx.beginPath(); ctx.arc(b.x, bobY, 7, Math.PI, 0); ctx.fill();
    ctx.fillRect(b.x - 1.4, bobY - 15, 2.8, 9);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(b.x, bobY - 16, 3, 0, Math.PI * 2); ctx.fill();
    if (g.mode === 'bite') {
      const pulse = 1 + Math.sin(g.time * 14) * 0.18;
      ctx.fillStyle = '#ffd94a';
      ctx.font = `900 ${44 * pulse}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(90,40,0,0.8)'; ctx.lineWidth = 6;
      ctx.strokeText('!', b.x, bobY - 52);
      ctx.fillText('!', b.x, bobY - 52);
    }
  }
}

function drawHookedFish(ctx, g) {
  if (g.mode !== 'reeling' || !g.fish) return;
  const f = g.fish;
  const size = 26 + Math.min(46, f.kg * 7);
  drawFish(ctx, f.x, f.y, size, f.species, -1, f.phase * 2.2, 0.96);
  if (f.surging > 0) {
    text(ctx, 'SURGE!', f.x, f.y - size - 34, 21, '#ff9a7a', 'center', 900);
  }
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(10,20,34,0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 30, 10); ctx.fill();
  text(ctx, label, x, y - 16 + 6, 14, '#cfe0ee', 'left', 700);
  if (valueText) text(ctx, valueText, x + w, y - 10, 14, '#ffe9a8', 'right', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 8, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { roundRect(ctx, x, y + 8, w * clamp(frac, 0, 1), h, h / 2); ctx.fill(); }
}

function drawHud(ctx, g) {
  panel(ctx, 18, 16, 430, 64, 0.72);
  text(ctx, `Day ${g.day}`, 38, 38, 24, '#ffe9a8', 'left', 800);
  const clock = 6 + g.dayT * 13;
  const hh = Math.floor(clock), mm = Math.floor((clock - hh) * 60);
  text(ctx, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, 128, 38, 20, '#cfe0ee');
  // Sun progress
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, 38, 58, 250, 8, 4); ctx.fill();
  ctx.fillStyle = '#f0c75e';
  roundRect(ctx, 38, 58, 250 * clamp(g.dayT, 0, 1), 8, 4); ctx.fill();
  text(ctx, g.dayT > 0.85 ? 'dusk soon' : '', 298, 62, 14, '#ffb37a');

  panel(ctx, W - 448, 16, 430, 64, 0.72);
  text(ctx, `🪙 ${g.coins}`, W - 428, 38, 22, '#ffd94a', 'left', 800);
  text(ctx, `🐟 ${g.catches.length} caught · ${dayValue(g)} coins in the bucket`, W - 428, 64, 16, '#cfe0ee');
  if (g.combo > 0) text(ctx, `combo x${g.combo + 1}`, W - 38, 38, 19, '#8fd18b', 'right', 800);

  if (g.messageT > 0 && g.message) {
    ctx.font = `700 23px ${FONT}`;
    const w = ctx.measureText(g.message).width + 44;
    panel(ctx, (W - w) / 2, 96, w, 46, 0.8);
    text(ctx, g.message, W / 2, 120, 23, '#fff3da', 'center', 700);
  }

  // Footer help
  ctx.fillStyle = 'rgba(10,20,34,0.55)';
  ctx.fillRect(0, H - 34, W, 34);
  const help = g.mode === 'idle' ? 'Hold Space / mouse to charge a cast — further casts reach rarer fish'
    : g.mode === 'charging' ? 'Release to cast!'
    : g.mode === 'waiting' ? 'Wait for the bite… watch the bobber'
    : g.mode === 'bite' ? 'Hook it now!'
    : g.mode === 'reeling' ? 'Hold to reel · release while it surges or the line snaps'
    : 'Space / click to continue';
  text(ctx, help, 22, H - 17, 16, '#e8f2fa');
  text(ctx, 'B shop · L log · P pause · M mute', W - 22, H - 17, 15, '#9fb8cc', 'right');

  if (g.mode === 'charging') {
    const frac = g.aim * RODS[g.rod].cast;
    bar(ctx, ANGLER_X + 90, DECK_Y - 238, 340, 16, clamp(frac, 0, 1),
      frac > 0.92 ? '#ff9a7a' : '#8fd18b', 'Cast power', frac >= 1 ? 'MAX REACH' : '');
    // Landing marker on the water
    const mx = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X) * clamp(frac, 0, 1);
    ctx.strokeStyle = 'rgba(255,233,168,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(mx, WATER_Y + 10, 34, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  if (g.mode === 'reeling' && g.fish) {
    const f = g.fish;
    panel(ctx, W / 2 - 270, 146, 540, 118, 0.78);
    text(ctx, `${f.species.name} · ${f.kg.toFixed(2)} kg`, W / 2, 170, 21, RARITY_COLORS[f.species.rarity], 'center', 800);
    bar(ctx, W / 2 - 240, 198, 480, 13, f.progress, '#6ab4e8', 'Reeled in', `${Math.round(f.progress * 100)}%`);
    const tColor = f.tension > 0.82 ? '#ff6a55' : f.tension > 0.6 ? '#f0c75e' : '#8fd18b';
    bar(ctx, W / 2 - 240, 234, 480, 13, f.tension, tColor, 'Line tension', f.tension > 0.82 ? 'EASE OFF!' : '');
  }

  if (g.paused) {
    ctx.fillStyle = 'rgba(8,14,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'Paused', W / 2, H / 2 - 20, 52, '#fff3da', 'center', 900);
    text(ctx, 'Press P to keep fishing', W / 2, H / 2 + 30, 20, '#cfe0ee', 'center');
  }
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,18,32,0.34)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 120, 720, 380, 0.86);
  text(ctx, 'DAWNLIGHT PIER', W / 2, 196, 64, '#ffe9a8', 'center', 900);
  text(ctx, 'One pier, one rod, and whatever the water gives you before dusk.', W / 2, 246, 19, '#cfe0ee', 'center');
  const lines = [
    'Hold Space or the mouse to charge a cast, release to throw.',
    'Further casts reach deeper, rarer, harder-fighting fish.',
    'Hook the bite fast for a perfect-hook combo bonus.',
    'Reel with holds — release during a surge or the line snaps.',
    'Sell the bucket in the shop (B) and upgrade rod, bait and line.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 300 + i * 32, 18, '#e8f2fa', 'center', 500));
  const pulse = 0.75 + Math.sin(g.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Space to start Day 1', W / 2, 478, 24, '#8fd18b', 'center', 800);
  ctx.globalAlpha = 1;
  if (g.bestDayValue > 0) text(ctx, `Best day so far: ${g.bestDayValue} coins`, W / 2, 540, 17, '#9fb8cc', 'center');
}

function drawCaught(ctx, g) {
  const c = g.caughtCard;
  if (!c) return;
  ctx.fillStyle = 'rgba(8,14,24,0.42)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 280, 170, 560, 330, 0.94);
  text(ctx, c.trophy ? '★ TROPHY CATCH ★' : 'Caught!', W / 2, 216, 30, c.trophy ? '#ffd94a' : '#fff3da', 'center', 900);
  drawFish(ctx, W / 2, 300, 74, c.species, 1, g.time * 5);
  text(ctx, c.species.name, W / 2, 386, 34, RARITY_COLORS[c.species.rarity], 'center', 900);
  text(ctx, `${RARITY_NAMES[c.species.rarity]} · ${c.kg.toFixed(2)} kg${c.perfect ? ' · perfect hook' : ''}`, W / 2, 424, 19, '#cfe0ee', 'center');
  text(ctx, `worth ${c.value} coins`, W / 2, 456, 22, '#ffd94a', 'center', 800);
  text(ctx, `Bucket: ${g.catches.length} fish · ${dayValue(g)} coins — click to cast again`, W / 2, 486, 16, '#9fb8cc', 'center');
}

function drawShop(ctx, g) {
  ctx.fillStyle = 'rgba(8,14,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, 108, 800, 520, 0.95);
  text(ctx, 'Pier Shop', W / 2, 152, 38, '#ffe9a8', 'center', 900);
  text(ctx, `🪙 ${g.coins} coins · bucket worth ${dayValue(g)}`, W / 2, 192, 19, '#cfe0ee', 'center');
  const rows = shopRows(g);
  const descs = [
    (t) => `cast x${t.cast.toFixed(2)} · reel x${t.reel.toFixed(2)}`,
    (t) => `bites x${t.bite.toFixed(2)} · luck +${Math.round(t.luck * 100)}%`,
    (t) => `tension slack x${t.slack.toFixed(2)}`,
  ];
  rows.forEach((row, i) => {
    const y = 246 + i * 92;
    const sel = g.shopSel === i;
    ctx.fillStyle = sel ? 'rgba(240,199,94,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, W / 2 - 360, y - 38, 720, 80, 12); ctx.fill();
    if (sel) { ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 2; ctx.stroke(); }
    const cur = row.tiers[row.owned];
    const next = row.tiers[row.owned + 1];
    text(ctx, `${row.label}: ${cur.name}`, W / 2 - 336, y - 14, 22, '#fff3da', 'left', 800);
    text(ctx, descs[i](cur), W / 2 - 336, y + 16, 16, '#9fb8cc');
    if (next) {
      text(ctx, `→ ${next.name}`, W / 2 + 60, y - 14, 20, '#8fd18b', 'left', 700);
      text(ctx, descs[i](next), W / 2 + 60, y + 16, 16, '#9fb8cc');
      text(ctx, `${next.cost} 🪙`, W / 2 + 336, y, 22, g.coins >= next.cost ? '#ffd94a' : '#ff9a7a', 'right', 800);
    } else {
      text(ctx, 'best in the shop', W / 2 + 336, y, 18, '#8fd18b', 'right', 700);
    }
  });
  const sellY = 246 + 3 * 92;
  const selSell = g.shopSel === 3;
  ctx.fillStyle = selSell ? 'rgba(143,209,139,0.2)' : 'rgba(255,255,255,0.05)';
  roundRect(ctx, W / 2 - 360, sellY - 38, 720, 80, 12); ctx.fill();
  if (selSell) { ctx.strokeStyle = '#8fd18b'; ctx.lineWidth = 2; ctx.stroke(); }
  text(ctx, `Sell the bucket (${g.catches.length} fish)`, W / 2 - 336, sellY, 22, '#fff3da', 'left', 800);
  text(ctx, `+${dayValue(g)} 🪙`, W / 2 + 336, sellY, 24, '#ffd94a', 'right', 900);
  text(ctx, '↑↓ choose · Enter / click buy · B or Esc close', W / 2, 600, 16, '#9fb8cc', 'center');
}

function drawLog(ctx, g) {
  ctx.fillStyle = 'rgba(8,14,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 96, 720, 560, 0.95);
  text(ctx, `Day ${g.day} — Catch Log`, W / 2, 142, 34, '#ffe9a8', 'center', 900);
  if (!g.catches.length) {
    text(ctx, 'Nothing in the bucket yet. The water is waiting.', W / 2, 300, 20, '#cfe0ee', 'center');
  }
  const shown = g.catches.slice(-9);
  shown.forEach((c, i) => {
    const y = 196 + i * 46;
    drawFish(ctx, W / 2 - 268, y, 20, c.species, 1, i * 1.7);
    text(ctx, `${c.trophy ? '★ ' : ''}${c.species.name}`, W / 2 - 216, y, 20, RARITY_COLORS[c.species.rarity], 'left', 700);
    text(ctx, `${c.kg.toFixed(2)} kg`, W / 2 + 130, y, 18, '#cfe0ee', 'right');
    text(ctx, `${c.value} 🪙`, W / 2 + 300, y, 19, '#ffd94a', 'right', 800);
  });
  const totalKg = g.catches.reduce((s, c) => s + c.kg, 0);
  text(ctx, `Day total: ${g.catches.length} fish · ${totalKg.toFixed(2)} kg · ${dayValue(g)} coins`, W / 2, 606, 20, '#fff3da', 'center', 800);
  text(ctx, 'L or Esc to close', W / 2, 636, 15, '#9fb8cc', 'center');
}

function drawDayEnd(ctx, g) {
  ctx.fillStyle = 'rgba(8,14,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 340, 150, 680, 440, 0.95);
  text(ctx, `Dusk on Day ${g.day}`, W / 2, 208, 42, '#ffb37a', 'center', 900);
  const best = g.catches.reduce((a, c) => (c.value > (a?.value || 0) ? c : a), null);
  const lines = [
    `Fish caught today: ${g.catches.length}`,
    `Bucket value: ${dayValue(g)} coins (sell it in the shop)`,
    best ? `Best catch: ${best.species.name}, ${best.kg.toFixed(2)} kg, ${best.value} coins` : 'Best catch: the one that got away',
    `Coins in purse: ${g.coins}`,
    `Best day ever: ${Math.max(g.bestDayValue, dayValue(g))} coins`,
    `All-time catches: ${g.totalCatches}`,
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 272 + i * 38, 20, '#e8f2fa', 'center', 600));
  if (best) drawFish(ctx, W / 2, 512, 40, best.species, 1, g.time * 4);
  const pulse = 0.75 + Math.sin(g.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, `Click or press Space for Day ${g.day + 1}`, W / 2, 562, 22, '#8fd18b', 'center', 800);
  ctx.globalAlpha = 1;
}

export function render(ctx, g) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawScene(ctx, g);
  drawHookedFish(ctx, g);
  drawLineAndBobber(ctx, g);
  for (const p of g.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (g.mode === 'title') { drawTitle(ctx, g); return; }
  drawHud(ctx, g);
  if (g.mode === 'caught') drawCaught(ctx, g);
  if (g.mode === 'shop') drawShop(ctx, g);
  if (g.mode === 'log') drawLog(ctx, g);
  if (g.mode === 'dayend') drawDayEnd(ctx, g);
}
