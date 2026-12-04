// Everything the eye sees: the starfield, the Reach's planets, the ship with
// its thrust flame, the asteroids, and the whole HUD — fuel, credits, hull,
// the mission clock, the relic count, the discovery log, the scan readout,
// the minimap and the nav line. All drawing is canvas 2D, no images.

import { PALETTE, RELIC_COUNT, SCAN, WIN_BONUS } from './config.js';

/** The camera: the world point at the screen's centre, and the zoom. */
export function createCamera() {
  return { x: 2100, y: 1500, zoom: 1 };
}

/** Keeps the camera on the ship, clamped inside the world. */
export function followCamera(camera, ship, viewWidth, viewHeight) {
  camera.x = ship.x;
  camera.y = ship.y;
  const halfW = viewWidth / 2 / camera.zoom;
  const halfH = viewHeight / 2 / camera.zoom;
  camera.x = Math.max(halfW, Math.min(4200 - halfW, camera.x));
  camera.y = Math.max(halfH, Math.min(3000 - halfH, camera.y));
}

/** Converts a world point to screen pixels. */
export function worldToScreen(camera, viewWidth, viewHeight, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + viewWidth / 2,
    y: (y - camera.y) * camera.zoom + viewHeight / 2,
  };
}

/** Converts screen pixels back to a world point. */
export function screenToWorld(camera, viewWidth, viewHeight, x, y) {
  return {
    x: (x - viewWidth / 2) / camera.zoom + camera.x,
    y: (y - viewHeight / 2) / camera.zoom + camera.y,
  };
}

/**
 * Draws one frame. `game` carries the world, the ship, the scan state, the
 * camera, the phase ('title' | 'playing' | 'paused' | 'won' | 'lost'), the
 * mission clock, the nav target, the hovered body and the view size.
 */
export function render(ctx, game) {
  const { width, height } = game.view;
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, width, height);
  drawNebula(ctx, game);
  drawStars(ctx, game);
  drawBodies(ctx, game);
  drawAsteroids(ctx, game);
  if (game.phase === 'playing' || game.phase === 'paused') {
    drawNavLine(ctx, game);
    drawShip(ctx, game);
  }
  drawHud(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'paused') drawPaused(ctx, game);
  if (game.phase === 'won') drawEndScreen(ctx, game, true);
  if (game.phase === 'lost') drawEndScreen(ctx, game, false);
}

/** Two soft nebula glows, fixed in world space. */
function drawNebula(ctx, game) {
  const { camera, view } = game;
  const blobs = [
    { x: 900, y: 800, r: 900, color: 'rgba(27, 42, 82, 0.55)' },
    { x: 3300, y: 2200, r: 1000, color: 'rgba(58, 31, 77, 0.5)' },
    { x: 2100, y: 2600, r: 700, color: 'rgba(20, 60, 70, 0.4)' },
  ];
  for (const blob of blobs) {
    const p = worldToScreen(camera, view.width, view.height, blob.x, blob.y);
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, blob.r * camera.zoom);
    grad.addColorStop(0, blob.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(p.x - blob.r * camera.zoom, p.y - blob.r * camera.zoom, blob.r * 2 * camera.zoom, blob.r * 2 * camera.zoom);
  }
}

/** The parallax starfield, three layers drifting at different depths. */
function drawStars(ctx, game) {
  const { camera, view, time } = game;
  for (const layer of game.world.starLayers) {
    for (const star of layer.stars) {
      const px = (star.x - camera.x * layer.depth) * camera.zoom + view.width / 2;
      const py = (star.y - camera.y * layer.depth) * camera.zoom + view.height / 2;
      if (px < -4 || px > view.width + 4 || py < -4 || py > view.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.warm ? '#ffd9a0' : PALETTE.star;
      ctx.beginPath();
      ctx.arc(px, py, star.size * camera.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Every planet and the station, with surface marks, rings and scan state. */
function drawBodies(ctx, game) {
  const { camera, view } = game;
  const offscreen = [];
  for (const body of game.world.bodies) {
    const p = worldToScreen(camera, view.width, view.height, body.x, body.y);
    const r = body.radius * camera.zoom;
    if (p.x < -r - 80 || p.x > view.width + r + 80 || p.y < -r - 80 || p.y > view.height + r + 80) {
      offscreen.push(body);
      continue;
    }
    if (body.ring) drawRing(ctx, p, r, body.color);
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, lighten(body.color));
    grad.addColorStop(0.55, body.color);
    grad.addColorStop(1, darken(body.color));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: craters and seas.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (const mark of body.marks) {
      const mx = p.x + Math.cos(mark.angle) * mark.dist * r;
      const my = p.y + Math.sin(mark.angle) * mark.dist * r;
      ctx.beginPath();
      ctx.arc(mx, my, mark.size * r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'station') drawStation(ctx, p, r);
    // A scanned body wears its name; an unscanned one only a question mark.
    drawBodyLabel(ctx, game, body, p, r);
    // The scan range, faintly, around the ship's nearest world.
    if (game.scanTarget === body) {
      ctx.strokeStyle = 'rgba(111, 211, 255, 0.5)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  drawOffscreenMarkers(ctx, game, offscreen);
}

/** A ringed world's tilted ring. */
function drawRing(ctx, p, r, color) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.35);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(3, r * 0.1);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.7, r * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Haven Ring's docking arms and lights. */
function drawStation(ctx, p, r) {
  ctx.strokeStyle = '#dfe9ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r * 0.72, p.y + Math.sin(a) * r * 0.72, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8eef7';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAVEN', p.x, p.y + 5);
}

/** A body's name tag, or a "?" for a world the captain has not scanned yet. */
function drawBodyLabel(ctx, game, body, p, r) {
  const label = body.scanned || body.kind === 'station' ? body.name : '?';
  const y = p.y + r + 18;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(5, 8, 16, 0.7)';
  roundRect(ctx, p.x - w / 2, y - 11, w, 18, 9);
  ctx.fill();
  ctx.fillStyle = body.scanned ? PALETTE.text : PALETTE.muted;
  ctx.fillText(label, p.x, y + 2);
  if (body.kind === 'relic' && body.scanned && !body.salvaged) {
    ctx.fillStyle = PALETTE.relic;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('★ RELIC HERE', p.x, y + 18);
  }
  if (body.salvaged) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('✓ SALVAGED', p.x, y + 18);
  }
}

/**
 * The edge arrows for every body off screen. Markers are clamped onto the
 * screen's edge, inside the HUD's margins, and then nudged apart along the
 * edge, so two worlds in the same direction never stack on one another.
 * No markers on the title or end screens: they would clutter the text.
 */
function drawOffscreenMarkers(ctx, game, bodies) {
  if (game.phase === 'title' || game.phase === 'won' || game.phase === 'lost') return;
  const { view, ship } = game;
  const margin = { left: 34, right: 34, top: 72, bottom: 116 };
  const placed = [];
  for (const body of bodies) {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    let cx = view.width / 2 + Math.cos(angle) * (view.width / 2);
    let cy = view.height / 2 + Math.sin(angle) * (view.height / 2);
    cx = Math.max(margin.left, Math.min(view.width - margin.right, cx));
    cy = Math.max(margin.top, Math.min(view.height - margin.bottom, cy));
    // Nudge along the edge until clear of every marker already placed.
    const onSideEdge = cx === margin.left || cx === view.width - margin.right;
    for (let tries = 0; tries < 12; tries++) {
      const clash = placed.some((p) => Math.abs(p.x - cx) < 46 && Math.abs(p.y - cy) < 46);
      if (!clash) break;
      if (onSideEdge) cy += 46;
      else cx += 46;
      cx = Math.max(margin.left, Math.min(view.width - margin.right, cx));
      cy = Math.max(margin.top, Math.min(view.height - margin.bottom, cy));
    }
    placed.push({ x: cx, y: cy });
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = body.scanned ? body.color : PALETTE.dim;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(body.scanned ? body.name : '?', cx, cy + 20);
    ctx.fillText(`${Math.round(dist)}`, cx, cy + 32);
  }
}

/** The drifting rocks of the Cinder Belt. */
function drawAsteroids(ctx, game) {
  const { camera, view } = game;
  ctx.fillStyle = '#8a7f74';
  for (const rock of game.world.asteroids) {
    const p = worldToScreen(camera, view.width, view.height, rock.x, rock.y);
    const r = rock.radius * camera.zoom;
    if (p.x < -r - 10 || p.x > view.width + r + 10 || p.y < -r - 10 || p.y > view.height + r + 10) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    for (let i = 0; i < rock.crags.length; i++) {
      const a = (i / rock.crags.length) * Math.PI * 2;
      const rr = r * rock.crags[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#7d7468';
    ctx.fill();
    ctx.strokeStyle = '#5d554c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

/** The dashed nav line to the clicked target, with distance and fuel estimate. */
function drawNavLine(ctx, game) {
  const target = game.navTarget;
  if (target === null) return;
  const { camera, view, ship } = game;
  const from = worldToScreen(camera, view.width, view.height, ship.x, ship.y);
  const to = worldToScreen(camera, view.width, view.height, target.x, target.y);
  ctx.strokeStyle = PALETTE.nav;
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const fuelEst = Math.min(99, Math.round(dist / 90));
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.nav;
  const label = `NAV → ${target.name} · ${Math.round(dist)} units · ≈${fuelEst} fuel`;
  ctx.fillText(label, 16, view.height - 52);
}

/** The Kestrel: a white-and-gold dart with a thrust flame and exhaust trail. */
function drawShip(ctx, game) {
  const { camera, view, ship, time } = game;
  const p = worldToScreen(camera, view.width, view.height, ship.x, ship.y);
  // Exhaust trail.
  for (const puff of ship.exhaust) {
    const pp = worldToScreen(camera, view.width, view.height, puff.x, puff.y);
    ctx.globalAlpha = (puff.life / puff.maxLife) * 0.6;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 3.5 * (puff.life / puff.maxLife) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Blink while invulnerable after a hit.
  if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, '#ffd94d');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f2f5fa';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(2, -5);
  ctx.lineTo(2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6fd3ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The whole HUD: top bar, discovery log, scan readout, minimap, hints. */
function drawHud(ctx, game) {
  const { view, ship, timeLeft, phase } = game;
  const w = view.width;
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, w, 56);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.moveTo(0, 56.5);
  ctx.lineTo(w, 56.5);
  ctx.stroke();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('★ STARLIGHT SALVAGE', 16, 23);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('THE VEYRA REACH', 16, 40);
  drawGauge(ctx, 250, 16, 170, 'FUEL', ship.fuel, 100, ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel);
  drawGauge(ctx, 450, 16, 130, 'HULL', ship.hull, 100, PALETTE.hull);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.credits;
  ctx.fillText(`◈ ${Math.floor(ship.credits)} cr`, 610, 30);
  ctx.fillStyle = PALETTE.relic;
  ctx.fillText(`★ ${ship.relics}/${RELIC_COUNT}`, 730, 30);
  const mm = String(Math.floor(Math.max(0, timeLeft) / 60)).padStart(2, '0');
  const ss = String(Math.floor(Math.max(0, timeLeft) % 60)).padStart(2, '0');
  ctx.fillStyle = timeLeft < 60 ? PALETTE.danger : PALETTE.text;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${mm}:${ss}`, w - 16, 31);
  ctx.textAlign = 'left';
  // The log, minimap, hints and scan readout belong to live flight only:
  // the title and end screens speak for themselves.
  if (phase === 'playing' || phase === 'paused') {
    drawLog(ctx, game);
    drawMinimap(ctx, game);
    drawHints(ctx, game);
    drawScanReadout(ctx, game);
  }
}

/** A labelled bar gauge (fuel, hull). */
function drawGauge(ctx, x, y, width, label, value, max, color) {
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, x, y + 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, x, y + 8, width, 10, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y + 8, Math.max(0, (value / max) * width), 10, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(value)}`, x + width + 8, y + 17);
}

/** The discovery log panel, bottom-right. */
function drawLog(ctx, game) {
  const { view, scan } = game;
  const x = view.width - 300;
  const y = view.height - 34 - scan.log.length * 18 - 26;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, 284, scan.log.length * 18 + 34, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  roundRect(ctx, x, y, 284, scan.log.length * 18 + 34, 10);
  ctx.stroke();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText('▤ DISCOVERY LOG', x + 12, y + 16);
  ctx.font = '12px system-ui, sans-serif';
  scan.log.forEach((entry, i) => {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(entry.time, x + 12, y + 36 + i * 18);
    ctx.fillStyle = PALETTE.text;
    // Log lines are cut to the panel, with an ellipsis, never over its edge.
    ctx.fillText(fitText(ctx, entry.text, 216), x + 56, y + 36 + i * 18);
  });
  if (scan.log.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No discoveries yet — scan a world (E).', x + 12, y + 36);
  }
}

/** The minimap: the whole Reach in the top-right corner, under the clock. */
function drawMinimap(ctx, game) {
  const { view, world, ship } = game;
  const mw = 150;
  const mh = 107;
  const x = view.width - mw - 16;
  const y = 66;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.stroke();
  const sx = mw / world.width;
  const sy = mh / world.height;
  for (const body of world.bodies) {
    ctx.fillStyle = body.scanned ? body.color : PALETTE.dim;
    ctx.beginPath();
    ctx.arc(x + body.x * sx, y + body.y * sy, body.kind === 'station' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('MAP OF THE REACH', x + 8, y + mh - 8);
}

/** The controls hint bar, bottom-left. */
function drawHints(ctx, game) {
  const { view, ship, scan } = game;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  const speed = Math.round(Math.hypot(ship.vx, ship.vy));
  ctx.fillText(`WASD / arrows — thrust · SHIFT — boost · SPACE — brake · E — scan (${scan.cooldown > 0 ? `${scan.cooldown.toFixed(1)}s` : 'ready'}) · click a world — set course · P — pause`, 16, view.height - 16);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`SPEED ${speed}`, 16, view.height - 34);
  // Context prompt: what E does right now.
  const prompt = contextPrompt(game);
  if (prompt !== null) {
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.scan;
    ctx.textAlign = 'center';
    ctx.fillText(prompt, view.width / 2, view.height - 84);
    ctx.textAlign = 'left';
  }
}

/** What pressing E would do where the ship is now. */
function contextPrompt(game) {
  if (game.phase !== 'playing') return null;
  const { ship, world } = game;
  let best = null;
  let bestDist = Infinity;
  for (const body of world.bodies) {
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  if (best === null) return null;
  if (bestDist <= 46) {
    if (best.kind === 'station') return `Press E — DOCK at ${best.name}`;
    if (!best.scanned) return `Press E — SCAN ${best.name} first`;
    if (best.salvaged) return `${best.name} is stripped — nothing left here`;
    return `Press E — LAND on ${best.name}`;
  }
  if (bestDist <= SCAN.range && !best.scanned) return `Press E — SCAN ${best.name} (${Math.round(bestDist)} away)`;
  return null;
}

/** The scan readout panel, centre-bottom, while a scan's answer is fresh. */
function drawScanReadout(ctx, game) {
  const { view, scan } = game;
  if (scan.readout === null || scan.readoutTime <= 0) return;
  const w = 560;
  const x = (view.width - w) / 2;
  const y = view.height - 210;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, 92, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.scan;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 92, 10);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText(scan.readout.title, x + 16, y + 24);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  wrapText(ctx, scan.readout.body, x + 16, y + 46, w - 32, 18);
}

/** The title screen: name, fiction, goal and controls. */
function drawTitle(ctx, game) {
  const { view } = game;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.relic;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A  S P A C E   E X P L O R A T I O N   G A M E', view.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('STARLIGHT SALVAGE', view.width / 2, 220);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Five Beacon Relics are lost across the Veyra Reach. You are the salvage', view.width / 2, 262);
  ctx.fillText('captain of the Kestrel — and the only ship that can bring them home.', view.width / 2, 286);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Scan worlds to learn what they hide · Land to salvage · Watch your fuel', view.width / 2, 336);
  ctx.fillText(`Recover all ${RELIC_COUNT} relics and dock at Haven Ring before the clock runs out.`, view.width / 2, 362);
  ctx.fillStyle = PALETTE.scan;
  ctx.font = '700 18px system-ui, sans-serif';
  const pulse = 0.7 + 0.3 * Math.sin(game.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('— Press ENTER or click to launch —', view.width / 2, 430);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · SHIFT boost · SPACE brake · E scan & land · click a world to set course · P pause', view.width / 2, 480);
  ctx.fillText('Fuel is life: thrust burns it, scans cost a little, and only Haven Ring sells more.', view.width / 2, 504);
  ctx.textAlign = 'left';
}

/** The pause veil. */
function drawPaused(ctx, game) {
  const { view } = game;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', view.width / 2, view.height / 2 - 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', view.width / 2, view.height / 2 + 24);
  ctx.textAlign = 'left';
}

/** The victory / defeat screen with the voyage's final numbers. */
function drawEndScreen(ctx, game, won) {
  const { view, ship, timeLeft } = game;
  ctx.fillStyle = 'rgba(3, 5, 12, 0.78)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.relic : PALETTE.danger;
  ctx.font = '700 52px system-ui, sans-serif';
  ctx.fillText(won ? '★ MISSION COMPLETE ★' : 'MISSION LOST', view.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '18px system-ui, sans-serif';
  if (won) {
    ctx.fillText('All five Beacon Relics are home. The Reach remembers the Kestrel.', view.width / 2, 268);
  } else if (game.loseReason === 'fuel') {
    ctx.fillText('The tanks ran dry. The Kestrel drifts, silent, among the stars.', view.width / 2, 268);
  } else if (game.loseReason === 'hull') {
    ctx.fillText('The hull gave out in the Cinder Belt. The Reach keeps its relics.', view.width / 2, 268);
  } else {
    ctx.fillText('The mission clock ran out with relics still out there.', view.width / 2, 268);
  }
  const score = finalScore(game);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.credits;
  ctx.fillText(`SCORE  ${score}`, view.width / 2, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Relics ${ship.relics}/${RELIC_COUNT}   ·   Credits ${Math.floor(ship.credits)}   ·   Fuel ${Math.ceil(ship.fuel)}   ·   Time left ${Math.max(0, Math.floor(timeLeft))}s`, view.width / 2, 366);
  if (game.best !== null && score >= game.best) {
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText('— New best voyage! —', view.width / 2, 402);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', view.width / 2, 452);
  ctx.textAlign = 'left';
}

/** The voyage's score: credits, relics and the time bonus. */
export function finalScore(game) {
  const { ship, timeLeft } = game;
  return Math.floor(ship.credits) + ship.relics * 100 + Math.max(0, Math.floor(timeLeft)) * 2 + (game.phase === 'won' ? WIN_BONUS : 0);
}

/** Shortens text with an ellipsis until it fits maxWidth pixels. */
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let short = text;
  while (short.length > 1 && ctx.measureText(`${short}…`).width > maxWidth) {
    short = short.slice(0, -1);
  }
  return `${short}…`;
}

/** A rounded rectangle path, filled or stroked by the caller. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Wraps text inside a panel, up to three lines. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= 2) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') ctx.fillText(line, x, y + lines * lineHeight);
}

/** Lightens a hex colour toward white. */
function lighten(hex) {
  return mix(hex, '#ffffff', 0.45);
}

/** Darkens a hex colour toward black. */
function darken(hex) {
  return mix(hex, '#000000', 0.45);
}

/** Mixes two hex colours by a factor. */
function mix(a, b, f) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * f));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
