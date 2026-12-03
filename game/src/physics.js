// Car physics: acceleration, braking, steering, grip, grass slowdown, and skid detection.
// Mutates car objects in place. No rendering.

import { CAR } from './config.js';
import { track } from './track.js';

export function createCar(def, pose, isPlayer) {
  return {
    def,
    isPlayer,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    speed: 0,
    vx: 0,
    vy: 0,
    steer: 0,
    throttle: 0,
    lateralSlip: 0,
    drifting: false,
    onRoad: true,
    progress: track.normalizeProgress(pose.progress || 0),
    checkpointProgress: track.normalizeProgress(pose.progress || 0),
    crossedMid: false,
    lap: 1,
    finished: false,
    finishTime: 0,
    place: 0,
    position: 0,
    progressDelta: 0,
  };
}

function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }

export function updateCar(car, input, dt, world) {
  if (car.finished) {
    car.speed *= Math.pow(0.02, dt);
    car.vx = Math.cos(car.angle) * car.speed;
    car.vy = Math.sin(car.angle) * car.speed;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.drifting = false;
    car.lateralSlip = 0;
    return;
  }

  const throttle = clamp(input.throttle, -1, 1);
  const steerInput = clamp(input.steer, -1, 1);

  if (throttle > 0) {
    car.speed += CAR.accel * throttle * dt;
  } else if (throttle < 0) {
    if (car.speed > 20) car.speed += CAR.brake * throttle * dt;
    else {
      car.speed += CAR.accel * throttle * 0.5 * dt;
      car.speed = Math.max(car.speed, -80);
    }
  } else {
    const sign = car.speed >= 0 ? 1 : -1;
    car.speed -= sign * CAR.friction * dt;
    if (Math.sign(car.speed) !== sign) car.speed = 0;
  }

  const onRoad = track.isOnRoad(car.x, car.y);
  car.onRoad = onRoad;
  const maxSpeed = onRoad ? CAR.maxSpeed : CAR.maxSpeed * CAR.offroadFactor;
  car.speed = clamp(car.speed, -80, maxSpeed);

  const speedFactor = Math.min(1, Math.abs(car.speed) / 120);
  const steerRate = CAR.turnRate * (0.45 + 0.55 * speedFactor);
  if (Math.abs(car.speed) > 5) {
    car.angle += steerInput * steerRate * dt * Math.sign(car.speed);
  }

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const targetVx = forwardX * car.speed;
  const targetVy = forwardY * car.speed;
  const grip = onRoad ? CAR.grip : CAR.grip * 0.55;
  const blend = 1 - Math.exp(-grip * dt);
  car.vx += (targetVx - car.vx) * blend;
  car.vy += (targetVy - car.vy) * blend;

  const rightX = -forwardY;
  const rightY = forwardX;
  const lateral = car.vx * rightX + car.vy * rightY;
  car.lateralSlip = Math.abs(lateral);
  car.drifting = car.lateralSlip > 70 && Math.abs(car.speed) > 140 && onRoad;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  const near = track.nearestOnTrack(car.x, car.y);
  const newProgress = near ? near.progress : car.progress;
  const total = track.totalLength;
  let nd = newProgress - car.progress;
  if (nd > total / 2) nd -= total;
  if (nd < -total / 2) nd += total;
  car.progress = track.normalizeProgress(newProgress);
  car.progressDelta = nd;

  if (world && world.skids && car.drifting) {
    const backX = car.x - forwardX * CAR.length * 0.35;
    const backY = car.y - forwardY * CAR.length * 0.35;
    world.skids.push({
      x1: backX + rightX * 7, y1: backY + rightY * 7,
      x2: backX - rightX * 7, y2: backY - rightY * 7,
      alpha: Math.min(0.35, car.lateralSlip / 500),
      age: 0,
    });
    if (world.skids.length > 1200) world.skids.splice(0, world.skids.length - 1200);
  }
}
