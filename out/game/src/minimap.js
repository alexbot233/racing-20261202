// Minimap overlay: track outline with player dot (white) and AI dots (their colours).

import { VIEW, PALETTE, FONT } from './config.js';
import { track } from './track.js';

const MAP = { x: VIEW.width - 224, y: VIEW.height - 272, w: 202, h: 150, pad: 12 };

function computeBounds() {
  const pts = track.center;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const margin = 80;
  minX -= margin; minY -= margin; maxX += margin; maxY += margin;
  const bw = maxX - minX;
  const bh = maxY - minY;
  const innerW = MAP.w - MAP.pad * 2;
  const innerH = MAP.h - MAP.pad * 2 - 14;
  const scale = Math.min(innerW / bw, innerH / bh);
  const ox = MAP.x + MAP.pad + (innerW - bw * scale) / 2;
  const oy = MAP.y + MAP.pad + 14 + (innerH - bh * scale) / 2;
  return { minX, minY, scale, ox, oy };
}

let bounds = null;
function getBounds() {
  if (!bounds) bounds = computeBounds();
  return bounds;
}

function toMap(x, y) {
  const b = getBounds();
  return { x: b.ox + (x - b.minX) * b.scale, y: b.oy + (y - b.minY) * b.scale };
}

export function drawMinimap(ctx, cars) {
  ctx.save();
  ctx.fillStyle = PALETTE.minimapBg;
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.w, MAP.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('TRACK MAP', MAP.x + 10, MAP.y + 16);

  // Track outline
  const pts = track.center;
  ctx.strokeStyle = PALETTE.minimapRoad;
  ctx.lineWidth = Math.max(3, track.roadWidth * getBounds().scale * 0.85);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  const p0 = toMap(pts[0].x, pts[0].y);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < pts.length; i++) {
    const p = toMap(pts[i].x, pts[i].y);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();

  // Start/finish marker
  const s = track.finishLine;
  const a = toMap(s.x - s.nx * 24, s.y - s.ny * 24);
  const b = toMap(s.x + s.nx * 24, s.y + s.ny * 24);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // AI dots in their colours, player on top in white
  for (const car of cars) {
    if (car.isPlayer) continue;
    const p = toMap(car.x, car.y);
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  const player = cars.find((c) => c.isPlayer);
  if (player) {
    const p = toMap(player.x, player.y);
    ctx.fillStyle = PALETTE.minimapPlayer || '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}
