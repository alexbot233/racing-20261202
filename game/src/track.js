// Track geometry and rendering. Builds a memorable closed circuit with a long straight,
// a tight hairpin, and an S-chicane. Provides progress queries, off-track detection,
// spawn poses, and world drawing.

import { TRACK, PALETTE, CAR } from './config.js';

const CONTROL_POINTS = [
  // Long main straight along the top
  { x: 220, y: 145 },
  { x: 520, y: 132 },
  { x: 820, y: 138 },
  { x: 1030, y: 165 },
  // Fast sweep into hairpin approach
  { x: 1145, y: 245 },
  { x: 1170, y: 345 },
  // Tight hairpin turn
  { x: 1145, y: 435 },
  { x: 1060, y: 460 },
  { x: 1115, y: 385 },
  // Exit hairpin into S-chicane
  { x: 1015, y: 330 },
  { x: 900, y: 345 },
  // S-chicane: left-right flick
  { x: 805, y: 405 },
  { x: 855, y: 490 },
  { x: 760, y: 545 },
  { x: 660, y: 490 },
  // Lower flowing return
  { x: 555, y: 565 },
  { x: 410, y: 605 },
  { x: 265, y: 575 },
  { x: 165, y: 495 },
  { x: 130, y: 385 },
  { x: 150, y: 275 },
  { x: 175, y: 205 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function buildCenterline(points, samplesPerSeg) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      out.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
      });
    }
  }
  return out;
}

function computeDerived(pts) {
  const n = pts.length;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    a.angle = Math.atan2(dy, dx);
    a.nx = -Math.sin(a.angle);
    a.ny = Math.cos(a.angle);
    a.len = len;
    a.cum = total;
    total += len;
  }
  for (let i = 0; i < n; i++) pts[i].progress = pts[i].cum / total;
  pts.totalLength = total;
  return pts;
}

const center = computeDerived(buildCenterline(CONTROL_POINTS, 20));

function normalizeProgress(p) {
  const total = center.totalLength;
  p = p % total;
  if (p < 0) p += total;
  return p;
}

function pointAtProgress(p) {
  p = normalizeProgress(p);
  const n = center.length;
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (center[mid].cum <= p) lo = mid; else hi = mid - 1;
  }
  const i = lo;
  const a = center[i];
  const b = center[(i + 1) % n];
  const t = (p - a.cum) / (a.len || 1);
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return { x, y, angle, nx: -Math.sin(angle), ny: Math.cos(angle), progress: p };
}

function nearestOnTrack(x, y) {
  let bestDist = Infinity;
  let best = null;
  const n = center.length;
  for (let i = 0; i < n; i++) {
    const a = center[i];
    const b = center[(i + 1) % n];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    let t = ((x - a.x) * vx + (y - a.y) * vy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + vx * t;
    const py = a.y + vy * t;
    const dx = x - px;
    const dy = y - py;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist) {
      bestDist = d2;
      const prog = normalizeProgress(a.cum + a.len * t);
      best = { point: { x: px, y: py, angle: Math.atan2(vy, vx) }, dist: Math.sqrt(d2), progress: prog };
    }
  }
  return best;
}

function isOnRoad(x, y) {
  const n = nearestOnTrack(x, y);
  return n ? n.dist <= TRACK.roadWidth / 2 : false;
}

function spawnPoses(count) {
  const poses = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -1 : 1;
    const back = 105 + row * 50;
    // Keep cars fully on asphalt: two columns inside the road with margin for car width.
    const sideMag = Math.max(8, (TRACK.roadWidth / 2) - (CAR.width / 2) - 14);
    const side = col * sideMag;
    // Place along track centerline behind start/finish, then offset laterally by road normal.
    const base = pointAtProgress(normalizeProgress(-back));
    const x = base.x + base.nx * side;
    const y = base.y + base.ny * side;
    poses.push({
      x,
      y,
      angle: base.angle,
      progress: normalizeProgress(-back),
    });
  }
  return poses;
}

const finishLine = (() => {
  const p = pointAtProgress(0);
  return { x: p.x, y: p.y, angle: p.angle, nx: p.nx, ny: p.ny };
})();

function curvatureAt(i) {
  const n = center.length;
  const a = center[(i - 2 + n) % n];
  const b = center[i];
  const c = center[(i + 2) % n];
  const a1 = Math.atan2(b.y - a.y, b.x - a.x);
  const a2 = Math.atan2(c.y - b.y, c.x - b.x);
  let d = a2 - a1;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function drawGrass(ctx, width, height) {
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(0, 0, width, height);
  const stripe = TRACK.stripeWidth || 90;
  ctx.fillStyle = PALETTE.grassLight;
  for (let y = 0; y < height; y += stripe * 2) {
    ctx.fillRect(0, y, width, stripe);
  }
  // Grass texture strips for visual depth
  ctx.strokeStyle = PALETTE.grassStripe || 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawRoad(ctx) {
  const n = center.length;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Road border/shadow
  ctx.strokeStyle = PALETTE.roadEdge || '#23272e';
  ctx.lineWidth = TRACK.roadWidth + TRACK.kerbWidth * 2 + 8;
  strokeLoop(ctx, center);

  // Kerbs: widen at tight corners for readability
  const segLen = 8;
  for (let i = 0; i < n; i += segLen) {
    const isRed = (Math.floor(i / segLen) % 2) === 0;
    const curve = curvatureAt(i);
    const extra = Math.min(TRACK.cornerKerbWiden || 6, curve * 18);
    ctx.strokeStyle = isRed ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.lineWidth = TRACK.roadWidth + (TRACK.kerbWidth + extra) * 2;
    ctx.beginPath();
    for (let j = 0; j <= segLen + 1; j++) {
      const idx = (i + j) % n;
      const p = center[idx];
      if (j === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // Asphalt
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = TRACK.roadWidth;
  strokeLoop(ctx, center);

  // Subtle lane sheen
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = TRACK.roadWidth - 22;
  strokeLoop(ctx, center);

  // Center dashed line
  ctx.strokeStyle = PALETTE.centerLine || 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([20, 22]);
  strokeLoop(ctx, center);
  ctx.setLineDash([]);

  drawFinishLine(ctx);
  ctx.restore();
}

function strokeLoop(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.stroke();
}

function drawFinishLine(ctx) {
  const p = finishLine;
  const hw = TRACK.roadWidth / 2 - 2;
  const nx = p.nx, ny = p.ny;
  const tx = Math.cos(p.angle), ty = Math.sin(p.angle);
  const rows = 3;
  const cols = 14;
  const tileW = 9;
  const tileH = (hw * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const on = (r + c) % 2 === 0;
      ctx.fillStyle = on ? (PALETTE.finishWhite || '#f5f5f5') : (PALETTE.finishDark || '#1f2937');
      const along = (r - rows / 2) * tileW;
      const across = -hw + c * tileH;
      const cx = p.x + tx * along + nx * across;
      const cy = p.y + ty * along + ny * across;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.fillRect(0, 0, tileW + 0.5, tileH + 0.5);
      ctx.restore();
    }
  }
  // Small posts for finish visibility
  for (const side of [-1, 1]) {
    const px = p.x + nx * (hw + 3) * side;
    const py = p.y + ny * (hw + 3) * side;
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const track = {
  center,
  totalLength: center.totalLength,
  roadWidth: TRACK.roadWidth,
  pointAtProgress,
  nearestOnTrack,
  isOnRoad,
  normalizeProgress,
  spawnPoses,
  finishLine,
  drawGrass,
  drawRoad,
};
