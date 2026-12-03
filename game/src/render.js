// Main canvas renderer: grass, road, persistent skid marks, car shadows, and cars.
// HUD/minimap are drawn by their modules in view space.

import { VIEW, CAR, PALETTE } from './config.js';
import { track } from './track.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, width: VIEW.width, height: VIEW.height, dpr: 1 };

  function resize() {
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.scale = scale;
    view.width = canvas.width;
    view.height = canvas.height;
    view.x = (canvas.width - VIEW.width * scale) / 2;
    view.y = (canvas.height - VIEW.height * scale) / 2;
    view.dpr = dpr;
  }

  function beginFrame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();
  }

  function endFrame() {
    ctx.restore();
  }

  function drawSkids(skids) {
    if (!skids || skids.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.8;
    for (let i = skids.length - 1; i >= 0; i--) {
      const s = skids[i];
      const life = Math.max(0, 1 - (s.age || 0) / 14); // long persistence layer
      const a = Math.max(0, Math.min(0.32, (s.alpha || 0.2) * (0.35 + life * 0.65)));
      if (a <= 0.003) { if ((s.age || 0) > 18) skids.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(28,20,14,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x1 + 0.01, s.y1 + 0.01);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(s.x2 + 0.01, s.y2 + 0.01);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBodyShape(shape, L, W) {
    const hl = L / 2;
    const hw = W / 2;
    ctx.beginPath();
    if (shape === 'player') {
      ctx.moveTo(hl, 0);
      ctx.lineTo(hl - 8, -hw);
      ctx.lineTo(-hl + 3, -hw);
      ctx.quadraticCurveTo(-hl, -hw, -hl, -hw + 3);
      ctx.lineTo(-hl, hw - 3);
      ctx.quadraticCurveTo(-hl, hw, -hl + 3, hw);
      ctx.lineTo(hl - 8, hw);
      ctx.closePath();
    } else if (shape === 'wedge') {
      ctx.moveTo(hl, -2);
      ctx.lineTo(hl, 2);
      ctx.lineTo(hl - 6, hw);
      ctx.lineTo(-hl + 2, hw);
      ctx.lineTo(-hl, hw - 3);
      ctx.lineTo(-hl, -hw + 3);
      ctx.lineTo(-hl + 2, -hw);
      ctx.lineTo(hl - 6, -hw);
      ctx.closePath();
    } else if (shape === 'rounded') {
      ctx.roundRect(-hl, -hw, L, W, 8);
    } else if (shape === 'square') {
      ctx.roundRect(-hl, -hw, L, W, 2);
    } else if (shape === 'tail') {
      ctx.moveTo(hl - 4, -hw);
      ctx.lineTo(-hl + 5, -hw);
      ctx.lineTo(-hl, -hw + 5);
      ctx.lineTo(-hl, hw - 5);
      ctx.lineTo(-hl + 5, hw);
      ctx.lineTo(hl - 4, hw);
      ctx.lineTo(hl, hw - 4);
      ctx.lineTo(hl, -hw + 4);
      ctx.closePath();
    } else {
      ctx.roundRect(-hl, -hw, L, W, 4);
    }
  }

  function drawCar(car) {
    const L = CAR.length;
    const W = CAR.width;
    const hl = L / 2;
    const hw = W / 2;

    // Car shadow on ground (offset for depth)
    ctx.save();
    ctx.translate(car.x + 4, car.y + 5);
    ctx.rotate(car.angle);
    ctx.fillStyle = PALETTE.shadow;
    drawBodyShape(car.def.shape, L, W);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    ctx.fillStyle = car.def.color;
    drawBodyShape(car.def.shape, L, W);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Windscreen
    ctx.fillStyle = 'rgba(170,220,255,0.88)';
    ctx.beginPath();
    ctx.roundRect(-hl + 10, -hw + 3, 10, W - 6, 2);
    ctx.fill();

    // Accent stripe
    ctx.fillStyle = car.def.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.roundRect(-hl + 13, -hw + 4, L - 20, W - 8, 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Headlights and taillights
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(hl - 5, -hw + 2, 4, 4);
    ctx.fillRect(hl - 5, hw - 6, 4, 4);
    ctx.fillStyle = '#ff5252';
    ctx.fillRect(-hl + 1, -hw + 2, 3, 4);
    ctx.fillRect(-hl + 1, hw - 6, 3, 4);

    if (car.isPlayer) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(hl + 10, 0);
      ctx.lineTo(hl + 2, -5);
      ctx.lineTo(hl + 2, 5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawScene(world) {
    beginFrame();
    track.drawGrass(ctx, VIEW.width, VIEW.height);
    track.drawRoad(ctx);
    drawSkids(world.skids); // persistent tyre marks layer on road
    const cars = world.cars.slice().sort((a, b) => a.y - b.y);
    for (const car of cars) drawCar(car);
    endFrame();
  }

  resize();
  window.addEventListener('resize', resize);

  return { ctx, view, resize, drawScene, beginFrame, endFrame, VIEW };
}
