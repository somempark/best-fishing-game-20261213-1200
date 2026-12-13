// Dawnlight Pier entry point: canvas scaling, input, and the frame loop.
import { Sound } from './audio.js';
import { render } from './render.js';
import { makeRng, seedFromUrl } from './random.js';
import { H, W, createGame, openOverlay, press, release, shopAction, stageShot, update } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const rng = makeRng(seedFromUrl());
const sound = new Sound();
const game = createGame(rng, sound);
if (shot) stageShot(game, shot);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

function announce() {
  const names = {
    title: 'Dawnlight Pier title screen',
    idle: 'On the pier. Hold to charge a cast.',
    waiting: 'Line in the water, waiting for a bite.',
    bite: 'A fish is biting. Hook it now.',
    reeling: 'Reeling a fish in.',
    caught: game.caughtCard ? `Caught a ${game.caughtCard.species.name}.` : 'Caught a fish.',
    shop: 'Pier shop open.',
    log: 'Catch log open.',
    dayend: 'Dusk. The day is over.',
  };
  const label = names[game.mode];
  if (label && status.textContent !== label) status.textContent = label;
}

let lastMode = '';
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(game, dt);
  else game.time += dt; // staged scenes still shimmer, but never advance rules
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render(ctx, game);
  if (game.mode !== lastMode) { lastMode = game.mode; announce(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function shopRowAt(clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const y = (clientY - rect.top - (rect.height - H * scale) / 2) / scale;
  for (let i = 0; i < 4; i++) {
    const rowY = 246 + i * 92;
    if (y > rowY - 42 && y < rowY + 42) return i;
  }
  return -1;
}

canvas.addEventListener('pointerdown', (event) => {
  sound.ensure();
  if (game.mode === 'shop') {
    const row = shopRowAt(event.clientY);
    if (row >= 0) { game.shopSel = row; shopAction(game, row); }
    return;
  }
  press(game);
});
addEventListener('pointerup', () => release(game));
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  sound.ensure();
  if (key === ' ' || key === 'enter') {
    event.preventDefault();
    if (game.mode === 'shop') shopAction(game, game.shopSel);
    else press(game);
  } else if (key === 'b') openOverlay(game, 'shop');
  else if (key === 'l') openOverlay(game, 'log');
  else if (key === 'escape') {
    if (game.mode === 'shop' || game.mode === 'log') openOverlay(game, game.mode);
  } else if (key === 'p') game.paused = !game.paused;
  else if (key === 'm') sound.toggleMute();
  else if (game.mode === 'shop' && (key === 'arrowdown' || key === 's')) {
    game.shopSel = Math.min(3, game.shopSel + 1);
  } else if (game.mode === 'shop' && (key === 'arrowup' || key === 'w')) {
    game.shopSel = Math.max(0, game.shopSel - 1);
  }
});
addEventListener('keyup', (event) => {
  if (event.key === ' ') release(game);
});
