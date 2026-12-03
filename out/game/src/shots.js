// Deterministic screenshot staging for ?shot=start|play|end&seed=N.
// Uses the real race simulation so screenshots match gameplay.

import { RACE, CARS, AI } from './config.js';
import { createRandom } from './random.js';
import { track } from './track.js';
import { createCar } from './physics.js';
import { createAIController } from './ai.js';
import { createRace, updateRace, STATE_COUNTDOWN, STATE_RACING, STATE_FINISHED } from './race.js';

const STEP = 1 / 60;

function build(seed) {
  const rng = createRandom(seed);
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

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function playerAuto(race) {
  const car = race.cars.find((c) => c.isPlayer);
  if (!car || car.finished) return { steer: 0, throttle: 0 };
  const speed = Math.abs(car.speed);
  const look = 90 + speed * 0.25;
  const farLook = 175 + speed * 0.35;
  const target = track.pointAtProgress(car.progress + look);
  const far = track.pointAtProgress(car.progress + farLook);

  let steer = normalizeAngle(Math.atan2(target.y - car.y, target.x - car.x) - car.angle) * 2.35;
  steer = Math.max(-1, Math.min(1, steer));

  const corner = Math.abs(normalizeAngle(Math.atan2(far.y - car.y, far.x - car.x) - car.angle));
  let throttle = 1;
  if (corner > 0.72) throttle = speed > 300 ? -0.85 : 0.15;
  else if (corner > 0.40) throttle = speed > 360 ? 0.05 : 0.65;
  else throttle = speed < 440 ? 1 : 0.52;
  if (!car.onRoad) throttle = 0.35;
  return { steer, throttle };
}

function simulate(race, world, seconds, inputFn) {
  const steps = Math.max(0, Math.round(seconds / STEP));
  for (let i = 0; i < steps; i++) {
    const inp = inputFn ? inputFn(i * STEP, race) : { steer: 0, throttle: 0 };
    updateRace(race, STEP, inp, world);
  }
}

export function stageShot(name, seed) {
  const s = Number.isFinite(seed) ? seed : 1;
  const { race, world } = build(s);

  if (name === 'start') {
    // Grid with countdown "3" visible
    race.state = STATE_COUNTDOWN;
    race.countdownTimer = RACE.countdownSteps.length * RACE.countdownInterval - 0.05;
    race.countdownLabel = '3';
    race.countdownIndex = 0;
    simulate(race, world, 0.01, () => ({ steer: 0, throttle: 0 }));
    race.state = STATE_COUNTDOWN;
    race.countdownLabel = '3';
    race.countdownIndex = 0;
    return { race, world };
  }

  if (name === 'play') {
    const countdownTime = RACE.countdownSteps.length * RACE.countdownInterval + RACE.goHold + 0.05;
    simulate(race, world, countdownTime, () => ({ steer: 0, throttle: 0 }));
    race.state = STATE_RACING;
    // Drive into mid-race with deliberate drift moments for visible skid marks
    simulate(race, world, 31, (t, r) => {
      const base = playerAuto(r);
      if (t > 16.5 && t < 18.4) return { steer: 0.95, throttle: 0.72 };
      if (t > 23.2 && t < 24.6) return { steer: -0.88, throttle: 0.78 };
      return base;
    });
    if (race.state === STATE_FINISHED) {
      race.state = STATE_RACING;
      const p = race.cars.find((c) => c.isPlayer);
      if (p) { p.finished = false; p.place = 0; }
    }
    const player = race.cars.find((c) => c.isPlayer);
    if (player) {
      if (player.lap < 2) player.lap = 2;
      if (player.lap >= RACE.totalLaps) player.lap = 2;
      player.finished = false;
      if (Math.abs(player.speed) < 50) player.speed = 210;
    }
    race.state = STATE_RACING;
    const ranked = race.cars.slice().sort((a,b)=> (b.lap-a.lap)||(b.progress-a.progress));
    ranked.forEach((c,i)=> c.position=i+1);
    return { race, world };
  }

  if (name === 'end') {
    const countdownTime = RACE.countdownSteps.length * RACE.countdownInterval + RACE.goHold + 0.05;
    simulate(race, world, countdownTime, () => ({ steer: 0, throttle: 0 }));
    race.state = STATE_RACING;
    for (let i = 0; i < 60 * 240; i++) {
      updateRace(race, STEP, playerAuto(race), world);
      if (race.state === STATE_FINISHED) break;
    }
    if (race.state !== STATE_FINISHED) {
      race.state = STATE_FINISHED;
      const unfinished = race.cars
        .filter((c) => !c.finished)
        .sort((a, b) => (a.lap !== b.lap ? b.lap - a.lap : b.progress - a.progress));
      for (const c of unfinished) {
        c.finished = true;
        c.finishTime = race.raceTime;
        c.place = race.finishOrder.length + 1;
        race.finishOrder.push(c);
      }
      for (const c of race.cars) c.position = c.place || c.position;
    }
    // Calm cars for a clean results screen, keep results visible
    for (const c of race.cars) { c.speed = 0; c.vx = 0; c.vy = 0; c.drifting = false; }
    return { race, world };
  }

  return { race, world };
}
