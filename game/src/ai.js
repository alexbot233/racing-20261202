// AI steering: follow track look-ahead points, brake for sharp corners, avoid crowding.
// Four distinct driving styles keep the field close for a whole race.

import { AI } from './config.js';
import { track } from './track.js';
import { randRange } from './random.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createAIController(rng, skill, style) {
  const s = style || {};
  return {
    skill: skill ?? s.skill ?? 0.97,
    name: s.name || 'default',
    brakeBias: s.brakeBias ?? randRange(rng, 0.96, 1.04),
    cornerThrottle: s.cornerThrottle ?? 0.55,
    lookScale: s.lookScale ?? 1.0,
    rubberBand: s.rubberBand ?? 0.0,
    wobble: randRange(rng, -0.015, 0.015),
  };
}

function getRaceGap(car, cars) {
  const player = cars.find((c) => c.isPlayer);
  if (!player) return 0;
  const total = track.totalLength;
  const carScore = (car.lap - 1) * total + car.progress;
  const playerScore = (player.lap - 1) * total + player.progress;
  return (playerScore - carScore) / total; // >0 means player ahead in laps-ish
}

export function aiInput(car, controller, cars) {
  if (car.finished) return { steer: 0, throttle: 0 };

  const speed = Math.abs(car.speed);
  const lookScale = controller.lookScale || 1.0;
  const look = (AI.lookAhead + speed * 0.25) * lookScale;
  const farLook = (AI.lookAheadFar + speed * 0.35) * lookScale;

  const target = track.pointAtProgress(car.progress + look);
  const farTarget = track.pointAtProgress(car.progress + farLook);

  const desiredAngle = Math.atan2(target.y - car.y, target.x - car.x);
  let steer = normalizeAngle(desiredAngle - car.angle) * AI.steerGain;
  steer += controller.wobble * Math.min(1, speed / 220);

  const farAngle = Math.atan2(farTarget.y - car.y, farTarget.x - car.x);
  const cornerSeverity = Math.abs(normalizeAngle(farAngle - car.angle));
  const pNow = track.pointAtProgress(car.progress);
  const pAhead = track.pointAtProgress(car.progress + 120);
  const trackTurn = Math.abs(normalizeAngle(pAhead.angle - pNow.angle));

  // Rubber-band: closer style gets a small boost when behind, slight restraint when far ahead
  const gap = getRaceGap(car, cars);
  const rb = controller.rubberBand || 0;
  const speedBoost = 1 + Math.max(-0.03, Math.min(0.06, gap * rb * 40));
  const skill = (controller.skill || 0.97) * speedBoost;

  let throttle = 1;
  const brakeThreshold = AI.brakeAngle * controller.brakeBias;
  const cautionThreshold = AI.cautionAngle * controller.brakeBias;

  if (cornerSeverity > brakeThreshold || trackTurn > 0.72) {
    if (speed > AI.brakeSpeed * skill) throttle = -0.9;
    else throttle = Math.min(0.25, controller.cornerThrottle);
  } else if (cornerSeverity > cautionThreshold || trackTurn > 0.36) {
    if (speed > AI.cautionSpeed * skill) throttle = 0.05;
    else throttle = controller.cornerThrottle;
  } else {
    if (speed < AI.targetSpeed * skill) throttle = 1;
    else throttle = 0.45;
  }

  // Aggressive style brakes later but commits harder on exit
  if (controller.name === 'aggressive' && cornerSeverity < 0.45 && speed < AI.targetSpeed * 0.98) {
    throttle = Math.max(throttle, 0.95);
  }
  // Smooth style avoids hard braking spikes
  if (controller.name === 'smooth' && throttle < -0.5) throttle = -0.35;

  if (!car.onRoad) {
    throttle = Math.min(throttle, 0.45);
    const nearest = track.nearestOnTrack(car.x, car.y);
    if (nearest && nearest.point) {
      const toCenter = Math.atan2(nearest.point.y - car.y, nearest.point.x - car.x);
      steer = normalizeAngle(toCenter - car.angle) * 3.2;
    }
  }

  // Separation to prevent pileups while keeping pack tight
  for (const other of cars) {
    if (other === car) continue;
    const ox = other.x - car.x;
    const oy = other.y - car.y;
    const dist = Math.hypot(ox, oy);
    if (dist < AI.separation) {
      const ahead = ox * Math.cos(car.angle) + oy * Math.sin(car.angle);
      if (ahead > 0) {
        throttle = Math.min(throttle, -0.15);
        const side = ox * (-Math.sin(car.angle)) + oy * Math.cos(car.angle);
        steer += side > 0 ? -0.7 : 0.7;
      }
    }
  }

  steer = Math.max(-1, Math.min(1, steer));
  throttle = Math.max(-1, Math.min(1, throttle));
  return { steer, throttle };
}
