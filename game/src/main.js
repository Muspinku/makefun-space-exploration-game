// Starlight Salvage — the game loop and its states. Title, flight, pause,
// victory and defeat, all on one canvas, at a fixed 60 Hz simulation step.
// The game is also the test hook: window.__starlight exposes the live state
// so an automated play-test can drive it and read it back.

import { BEST_KEY, MISSION_TIME, RELIC_COUNT, STEP, WIN_BONUS } from './config.js';
import { createInput, takeActions, takeClick, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN } from './input.js';
import { createScan, fireScan, landAndSalvage, logDiscovery, stepScan } from './scan.js';
import { createShip, canDock, canLand, refuel, repair, stepShip } from './ship.js';
import { bodyById, buildWorld, nearestBody, stepAsteroids } from './world.js';
import { applyShot } from './shots.js';
import { seedFromUrl } from './random.js';
import { createCamera, followCamera, finalScore, render, screenToWorld } from './render.js';
import { ensureAudio, playDock, playHit, playRelic, playSalvage, playScan, playWin } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  world: buildWorld(7),
  ship: createShip(),
  scan: createScan(),
  camera: createCamera(),
  input: createInput(canvas),
  phase: 'title',
  time: 0,
  clock: 0,
  timeLeft: MISSION_TIME,
  navTarget: null,
  scanTarget: null,
  loseReason: null,
  best: loadBest(),
  view: { width: 1280, height: 720 },
};

/** The best score kept in this browser, or null. */
function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}

/** Saves a new best score in this browser. */
function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // A browser without storage still plays fine.
  }
}

/** Resizes the canvas to the window, keeping the game readable at any size. */
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  game.view.width = window.innerWidth;
  game.view.height = window.innerHeight;
  canvas.width = Math.floor(game.view.width * dpr);
  canvas.height = Math.floor(game.view.height * dpr);
  canvas.style.width = `${game.view.width}px`;
  canvas.style.height = `${game.view.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

/** Starts a fresh voyage from the title screen. */
function startGame() {
  const seed = seedFromUrl();
  game.world = buildWorld(seed);
  game.ship = createShip();
  game.scan = createScan();
  game.clock = 0;
  game.timeLeft = MISSION_TIME;
  game.navTarget = null;
  game.scanTarget = null;
  game.loseReason = null;
  game.phase = 'playing';
  ensureAudio();
  setStatus('Flying. Scan worlds with E, land to salvage, bring all five relics home.');
}

/** Ends the voyage in victory: all relics home at Haven Ring. */
function winGame() {
  game.phase = 'won';
  game.ship.credits += WIN_BONUS;
  const score = finalScore(game);
  if (game.best === null || score > game.best) {
    game.best = score;
    saveBest(score);
  }
  playWin();
  setStatus(`Mission complete. Score ${score}.`);
}

/** Ends the voyage in defeat, for the given reason. */
function loseGame(reason) {
  game.phase = 'lost';
  game.loseReason = reason;
  const score = finalScore(game);
  if (game.best === null || score > game.best) {
    game.best = score;
    saveBest(score);
  }
  setStatus(`Mission lost: ${reason}. Score ${score}. Press R to fly again.`);
}

/** Announces a line to screen readers. */
function setStatus(text) {
  statusEl.textContent = text;
}

/** What pressing E does right now: scan, land, dock, or nothing. */
function pressAction() {
  if (game.phase !== 'playing') return;
  ensureAudio();
  const ship = game.ship;
  const haven = bodyById(game.world, 'haven');
  // Docking at Haven Ring comes first: refuel, repair, or win.
  if (canDock(ship, haven)) {
    if (ship.relics >= RELIC_COUNT) {
      logDiscovery(game.scan, game.clock, 'Docked at Haven Ring — all relics home!');
      playDock();
      winGame();
      return;
    }
    const fuelCost = refuel(ship);
    const repairCost = repair(ship);
    if (fuelCost > 0 || repairCost > 0) {
      logDiscovery(game.scan, game.clock, `Docked at Haven Ring — refuel ${fuelCost} cr, repairs ${repairCost} cr`);
      playDock();
    } else {
      game.scan.readout = {
        title: 'HAVEN RING',
        body: ship.credits < 40
          ? 'Tanks full and hull sound — or too broke to buy more. Salvage pays for fuel: scan a world and land on it.'
          : 'Tanks full and hull sound. The relics are still out there — scan the Reach.',
      };
      game.scan.readoutTime = 6;
    }
    return;
  }
  // Landing on a world in range.
  const near = nearestBody(game.world, ship.x, ship.y);
  if (near !== null && canLand(ship, near.body)) {
    const haul = landAndSalvage(game.scan, game.world, ship, game.clock);
    if (haul !== null && haul.kind === 'relic') playRelic();
    else if (haul !== null && (haul.kind === 'salvage' || haul.kind === 'fuel')) playSalvage();
    return;
  }
  // Otherwise, scan.
  const result = fireScan(game.scan, game.world, ship, game.clock);
  if (result === 'scanned') {
    playScan();
    const found = nearestBody(game.world, ship.x, ship.y);
    if (found !== null) game.scanTarget = found.body;
  }
}

/** Handles a mouse click: sets a nav target, or launches from the title. */
function handleClick(click) {
  if (game.phase === 'title') {
    startGame();
    return;
  }
  if (game.phase !== 'playing') return;
  const worldPoint = screenToWorld(game.camera, game.view.width, game.view.height, click.x, click.y);
  let best = null;
  let bestDist = Infinity;
  for (const body of game.world.bodies) {
    const dist = Math.hypot(body.x - worldPoint.x, body.y - worldPoint.y);
    if (dist < body.radius + 30 && dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  game.navTarget = best;
  if (best !== null) setStatus(`Course set for ${best.name}.`);
}

/** One fixed simulation step. */
function step(dt) {
  game.time += dt;
  if (game.phase === 'playing') {
    game.clock += dt;
    game.timeLeft -= dt;
    stepShip(game.ship, game.input, dt);
    stepAsteroids(game.world, dt);
    stepScan(game.scan, dt);
    checkAsteroidHits();
    // Stranded: the tanks are dry and the drift has died. A ship still
    // gliding on momentum gets its chance to coast onto a world and live.
    if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 8) {
      loseGame('fuel');
      return;
    }
    if (game.ship.hull <= 0) {
      loseGame('hull');
      return;
    }
    if (game.timeLeft <= 0) {
      game.timeLeft = 0;
      loseGame('time');
      return;
    }
  }
  followCamera(game.camera, game.ship, game.view.width, game.view.height);
}

/** Asteroid collisions: a hit costs hull and knocks the ship away. */
function checkAsteroidHits() {
  const ship = game.ship;
  if (ship.invulnerable > 0) return;
  for (const rock of game.world.asteroids) {
    const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (dist < rock.radius + 14) {
      ship.hull -= 18;
      ship.invulnerable = 1.2;
      // Knock the ship away from the rock.
      const dx = (ship.x - rock.x) / (dist || 1);
      const dy = (ship.y - rock.y) / (dist || 1);
      ship.vx += dx * 260;
      ship.vy += dy * 260;
      playHit();
      logDiscovery(game.scan, game.clock, 'Asteroid strike! Hull -18.');
      setStatus('Asteroid strike! Hull damaged.');
      return;
    }
  }
}

/** The main loop: fixed steps, then one render. */
let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  // One-shot actions, taken once per frame.
  const actions = takeActions(game.input);
  if ((actions & ACTION_CONFIRM) !== 0) {
    if (game.phase === 'title') startGame();
    else if (game.phase === 'won' || game.phase === 'lost') startGame();
  }
  if ((actions & ACTION_PAUSE) !== 0) {
    if (game.phase === 'playing') {
      game.phase = 'paused';
      setStatus('Paused.');
    } else if (game.phase === 'paused') {
      game.phase = 'playing';
      setStatus('Flying.');
    }
  }
  if ((actions & ACTION_SCAN) !== 0) pressAction();
  const click = takeClick(game.input);
  if (click !== null) handleClick(click);
  render(ctx, game);
}

// Restart with R, anywhere.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR' && (game.phase === 'won' || game.phase === 'lost' || game.phase === 'paused')) {
    startGame();
  }
});

// A screenshot state (?shot=...) arranges a real state of the game.
const params = new URLSearchParams(window.location.search);
applyShot(game, params);
followCamera(game.camera, game.ship, game.view.width, game.view.height);

// The play-test hook: the live game state, for automated driving and checks.
window.__starlight = game;

requestAnimationFrame(frame);
