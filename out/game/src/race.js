// Race state machine: countdown, running, finished. Tracks laps via start-line crossing,
// and final position ordering by finish time.

import { RACE } from './config.js';
import { track } from './track.js';
import { updateCar } from './physics.js';
import { aiInput } from './ai.js';

export const STATE_COUNTDOWN = 'countdown';
export const STATE_RACING = 'racing';
export const STATE_FINISHED = 'finished';

export function createRace(cars, aiControllers) {
  return {
    state: STATE_COUNTDOWN,
    countdownTimer: RACE.countdownSteps.length * RACE.countdownInterval,
    countdownIndex: 0,
    countdownLabel: RACE.countdownSteps[0],
    raceTime: 0,
    finishOrder: [],
    cars,
    aiControllers,
  };
}

function updateCountdown(race, dt) {
  race.countdownTimer -= dt;
  const steps = RACE.countdownSteps;
  const total = steps.length * RACE.countdownInterval;
  const elapsed = total - race.countdownTimer;
  const idx = Math.min(steps.length - 1, Math.max(0, Math.floor(elapsed / RACE.countdownInterval)));
  race.countdownIndex = idx;
  race.countdownLabel = steps[idx];
  if (race.countdownTimer <= -RACE.goHold) {
    race.state = STATE_RACING;
    race.countdownLabel = '';
  }
}

function updateLaps(car, race) {
  if (car.finished) return;
  const total = track.totalLength;
  const prev = car.checkpointProgress ?? car.progress;
  const curr = track.normalizeProgress(car.progress);
  let delta = curr - prev;
  if (delta > total / 2) delta -= total;
  if (delta < -total / 2) delta += total;

  // Arm lap counting only after the car has passed mid-track, preventing a
  // false lap increment when spawning behind the start line.
  if (curr > total * 0.35 && curr < total * 0.65) car.crossedMid = true;

  // Crossed start/finish line forward after reaching mid-track.
  if (car.crossedMid && delta > 0 && prev > total * 0.8 && curr < total * 0.2) {
    car.lap += 1;
    car.crossedMid = false;
    if (car.lap > RACE.totalLaps) {
      car.finished = true;
      car.finishTime = race.raceTime;
      car.lap = RACE.totalLaps;
      car.place = race.finishOrder.length + 1;
      race.finishOrder.push(car);
    }
  }
  car.checkpointProgress = curr;
}

function computePositions(cars) {
  const ranked = cars.slice().sort((a, b) => {
    if (a.finished && b.finished) {
      if (a.finishTime !== b.finishTime) return a.finishTime - b.finishTime;
      return (a.place || 999) - (b.place || 999);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.lap !== b.lap) return b.lap - a.lap;
    return b.progress - a.progress;
  });
  for (let i = 0; i < ranked.length; i++) ranked[i].position = i + 1;
  return ranked;
}

export function updateRace(race, dt, playerInput, world) {
  if (race.state === STATE_COUNTDOWN) {
    updateCountdown(race, dt);
    if (race.countdownTimer > 0) {
      computePositions(race.cars);
      return;
    }
  }

  if (race.state === STATE_RACING || (race.state === STATE_COUNTDOWN && race.countdownTimer <= 0)) {
    if (race.state !== STATE_FINISHED) race.raceTime += dt;
    const cars = race.cars;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      let input;
      if (car.isPlayer) {
        input = race.state === STATE_FINISHED ? { steer: 0, throttle: 0 } : playerInput;
      } else {
        input = race.state === STATE_FINISHED
          ? { steer: 0, throttle: 0 }
          : aiInput(car, race.aiControllers[i], cars);
      }
      updateCar(car, input, dt, world);
      updateLaps(car, race);
    }
    computePositions(cars);

    const player = cars.find((c) => c.isPlayer);
    const allFinished = cars.every((c) => c.finished);
    if ((allFinished || (player && player.finished)) && race.state !== STATE_FINISHED) {
      race.state = STATE_FINISHED;
      const remaining = cars
        .filter((c) => !c.finished)
        .sort((a, b) => (a.lap !== b.lap ? b.lap - a.lap : b.progress - a.progress));
      // Spread remaining finishers with realistic gaps based on current race time.
      const gaps = [1.3, 2.8, 4.6, 6.9];
      for (let i = 0; i < remaining.length; i++) {
        const c = remaining[i];
        c.finished = true;
        const gap = gaps[i] !== undefined ? gaps[i] : gaps[gaps.length - 1] + (i - gaps.length + 1) * 1.8;
        c.finishTime = race.raceTime + gap;
        c.place = race.finishOrder.length + 1;
        race.finishOrder.push(c);
      }
      computePositions(cars);
    }
  }
}

export function getStandings(race) {
  return race.cars.slice().sort((a, b) => (a.position || 99) - (b.position || 99));
}
