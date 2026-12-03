// HUD overlay: lap counter top-left, position top-right, speed bottom-right,
// big centered countdown, and results panel with all 5 positions and times.

import { VIEW, RACE, PALETTE, FONT } from './config.js';
import { STATE_COUNTDOWN, STATE_FINISHED } from './race.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawPanel(ctx, x, y, w, h, alpha = 0.58) {
  ctx.save();
  ctx.fillStyle = `rgba(8,14,24,${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudPanelBorder || 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '--.-s';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec * 10) % 10);
  if (m > 0) return `${m}:${String(s).padStart(2, '0')}.${t}`;
  return `${s}.${t}s`;
}

export function drawHUD(ctx, race, player) {
  const lap = Math.min(Math.max(1, player.lap || 1), RACE.totalLaps);
  const speed = Math.max(0, Math.round(Math.abs(player.speed) * 0.22));
  const pos = player.position || 1;
  const total = race.cars.length;

  drawPanel(ctx, 22, 20, 220, 72);
  text(ctx, 'LAP', 38, 44, 14, PALETTE.hudMuted, 'left', 700);
  text(ctx, `${lap}/${RACE.totalLaps}`, 38, 76, 40, PALETTE.hudText, 'left', 800);

  drawPanel(ctx, VIEW.width - 242, 20, 220, 72);
  text(ctx, 'POS', VIEW.width - 226, 44, 14, PALETTE.hudMuted, 'left', 700);
  text(ctx, `${pos}/${total}`, VIEW.width - 226, 76, 40, PALETTE.hudText, 'left', 800);

  drawPanel(ctx, VIEW.width - 272, VIEW.height - 116, 250, 94);
  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `800 62px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(speed), VIEW.width - 52, VIEW.height - 56);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('km/h', VIEW.width - 52, VIEW.height - 30);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = 'rgba(10,14,20,0.32)';
  roundRect(ctx, VIEW.width / 2 - 108, 16, 216, 28, 8);
  ctx.fill();
  text(ctx, 'APEX CIRCUIT', VIEW.width / 2, 36, 14, 'rgba(255,255,255,0.72)', 'center', 700);
  ctx.restore();

  if (race.state === STATE_COUNTDOWN) drawCountdown(ctx, race);
  if (race.state === STATE_FINISHED) drawResults(ctx, race, player);
}

function drawCountdown(ctx, race) {
  const label = race.countdownLabel;
  if (!label) return;
  const isGo = label === 'GO';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, VIEW.height * 0.5 - 130, VIEW.width, 260);

  const size = isGo ? 150 : 170;
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText(label, VIEW.width / 2 + 4, VIEW.height / 2 + 8);
  ctx.fillStyle = isGo ? '#4ade80' : '#ff4d5a';
  ctx.fillText(label, VIEW.width / 2, VIEW.height / 2);

  ctx.font = `700 28px ${FONT}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(isGo ? '' : 'Get ready to race', VIEW.width / 2, VIEW.height / 2 + 96);
  ctx.restore();
}

function drawResults(ctx, race, player) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,14,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const panelW = 580;
  const panelH = 440;
  const px = (VIEW.width - panelW) / 2;
  const py = (VIEW.height - panelH) / 2;
  drawPanel(ctx, px, py, panelW, panelH, 0.94);

  text(ctx, 'RACE RESULTS', VIEW.width / 2, py + 58, 44, '#ffffff', 'center', 900);

  const standings = race.cars.slice().sort((a, b) => (a.position || 99) - (b.position || 99));
  const startY = py + 114;
  for (let i = 0; i < standings.length; i++) {
    const c = standings[i];
    const y = startY + i * 54;
    const isPlayer = c.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(74,222,128,0.14)';
      roundRect(ctx, px + 30, y - 30, panelW - 60, 44, 8);
      ctx.fill();
    }
    text(ctx, `${c.position}`, px + 54, y, 26, isPlayer ? PALETTE.hudAccent : '#e2e8f0', 'left', 800);
    ctx.fillStyle = c.def.color;
    roundRect(ctx, px + 90, y - 22, 28, 18, 4);
    ctx.fill();
    text(ctx, c.def.name, px + 132, y, 24, isPlayer ? '#ffffff' : '#dbe4ee', 'left', isPlayer ? 800 : 600);
    const timeStr = c.finished ? formatTime(c.finishTime) : 'DNF';
    text(ctx, timeStr, px + panelW - 52, y, 22, '#94a3b8', 'right', 600);
  }

  const playerPos = player.position;
  const msg = playerPos === 1 ? 'Victory! You take the crown.' :
              playerPos <= 3 ? 'Podium finish! Great driving.' :
              'Keep pushing - brake early, exit fast.';
  text(ctx, msg, VIEW.width / 2, py + panelH - 74, 20, '#cbd5e1', 'center', 600);
  text(ctx, 'Press R to restart', VIEW.width / 2, py + panelH - 36, 22, PALETTE.hudAccent, 'center', 700);
  ctx.restore();
}
