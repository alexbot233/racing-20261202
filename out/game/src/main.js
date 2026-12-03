// Game bootstrap: wires input, race, rendering, HUD, minimap, shots, and the main loop.

import { CARS, VIEW, STEP, MAX_FRAME, AI } from './config.js';
import { createRandom } from './random.js';
import { track } from './track.js';
import { createCar } from './physics.js';
import { createAIController } from './ai.js';
import { createInput } from './input.js';
import { createRace, updateRace, STATE_COUNTDOWN, STATE_RACING, STATE_FINISHED } from './race.js';
import { createRenderer } from './render.js';
import { drawHUD } from './hud.js';
import { drawMinimap } from './minimap.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1337;

function buildWorld(seedVal) {
  const rng = createRandom(seedVal);
  const poses = track.spawnPoses(CARS.length);
  const cars = CARS.map((def, i) => createCar(def, poses[i], i === 0));
  const aiControllers = cars.map((c, i) => {
    if (i === 0) return null;
    const style = AI.styles && AI.styles[i] ? AI.styles[i] : null;
    return createAIController(rng, style ? style.skill : 0.96, style);
  });
  const race = createRace(cars, aiControllers);
  const world = { cars, skids: [] };
  return { race, world };
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function drawOverlay(race) {
  const ctx = renderer.ctx;
  const view = renderer.view;
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.width, VIEW.height);
  ctx.clip();
  const player = race.cars.find((c) => c.isPlayer) || race.cars[0];
  drawHUD(ctx, race, player);
  drawMinimap(ctx, race.cars);
  ctx.restore();
}

function runShotMode(name, shotSeed) {
  const staged = stageShot(name, shotSeed);
  const world = staged.world;
  const race = staged.race;

  let frames = 0;
  function paint() {
    renderer.drawScene(world);
    drawOverlay(race);
    frames++;
    if (frames < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
      window.__shotName = name;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let { race, world } = buildWorld(seed);
  let last = performance.now();
  let accumulator = 0;
  let lastAnnouncedState = '';

  function restart() {
    const fresh = buildWorld((Math.random() * 1e9) | 0);
    race = fresh.race;
    world = fresh.world;
    accumulator = 0;
    lastAnnouncedState = '';
    announce('New race. Get ready.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += dt;

    if (input.consumeRestart()) restart();

    const pInput = {
      steer: input.steer(),
      throttle: input.throttle(),
    };

    while (accumulator >= STEP) {
      updateRace(race, STEP, pInput, world);
      accumulator -= STEP;
    }

    if (race.state !== lastAnnouncedState) {
      if (race.state === STATE_COUNTDOWN) announce('Countdown started.');
      if (race.state === STATE_RACING) announce('Go! Race started.');
      if (race.state === STATE_FINISHED) {
        const p = race.cars.find((c) => c.isPlayer);
        announce(`Race finished. Position ${p ? p.position : ''}. Press R to restart.`);
      }
      lastAnnouncedState = race.state;
    }

    renderer.drawScene(world);
    drawOverlay(race);
  }

  announce('Apex Circuit. Use arrow keys or WASD to drive. Press R to restart.');
  requestAnimationFrame(frame);
}

if (shotName) {
  runShotMode(shotName, seed);
} else {
  runGame();
}
