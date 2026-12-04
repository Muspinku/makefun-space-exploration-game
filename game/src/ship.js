// The salvage ship Kestrel: Newtonian thrust and drift, fuel, hull, and the
// docking rules. The ship never stops dead — cut the thrust and it keeps
// gliding, which is what makes every route a fuel decision.

import { FUEL, SALVAGE, SHIP, WORLD } from './config.js';

/** A fresh ship, parked just off Haven Ring with a full tank. */
export function createShip() {
  return {
    x: 2100,
    y: 1330,
    vx: 0,
    vy: 0,
    /** The direction the nose points, in radians. */
    angle: -Math.PI / 2,
    fuel: FUEL.start,
    hull: 100,
    credits: 0,
    relics: 0,
    /** Seconds of post-hit invulnerability left. */
    invulnerable: 0,
    /** Whether a thrust key is held this frame (for the flame). */
    thrusting: false,
    /** Exhaust particles trailing the ship. */
    exhaust: [],
  };
}

/**
 * One fixed step of flight: thrust accelerates, drag bleeds speed, the ship
 * bounces softly off the Reach's edge, and thrust burns fuel. Returns true
 * while the ship is thrusting.
 */
export function stepShip(ship, input, dt) {
  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  ship.thrusting = false;
  if ((ax !== 0 || ay !== 0) && ship.fuel > 0) {
    const len = Math.hypot(ax, ay);
    const boost = input.boost ? 1.5 : 1;
    ship.vx += (ax / len) * SHIP.thrust * boost * dt;
    ship.vy += (ay / len) * SHIP.thrust * boost * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * (input.boost ? 1.6 : 1) * dt);
    ship.thrusting = true;
    ship.angle = Math.atan2(ay, ax);
    spawnExhaust(ship, ax / len, ay / len);
  }
  // Brake: Space kills velocity fast, at a small fuel cost.
  if (input.brake && ship.fuel > 0) {
    ship.vx *= Math.pow(0.02, dt);
    ship.vy *= Math.pow(0.02, dt);
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * 0.4 * dt);
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  // Drift: without thrust the ship keeps most of its speed.
  ship.vx *= Math.pow(SHIP.drag, dt * 60);
  ship.vy *= Math.pow(SHIP.drag, dt * 60);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft bounce off the Reach's edge.
  if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > WORLD.width - 30) { ship.x = WORLD.width - 30; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > WORLD.height - 30) { ship.y = WORLD.height - 30; ship.vy = -Math.abs(ship.vy) * 0.6; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  stepExhaust(ship, dt);
  return ship.thrusting;
}

/** Adds a few exhaust puffs behind the ship's nozzle. */
function spawnExhaust(ship, dx, dy) {
  for (let i = 0; i < 2; i++) {
    ship.exhaust.push({
      x: ship.x - Math.cos(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y - Math.sin(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      vx: -dx * 90 + (Math.random() - 0.5) * 40,
      vy: -dy * 90 + (Math.random() - 0.5) * 40,
      life: 0.45,
      maxLife: 0.45,
    });
  }
  if (ship.exhaust.length > 120) ship.exhaust.splice(0, ship.exhaust.length - 120);
}

/** Fades and moves the exhaust particles. */
function stepExhaust(ship, dt) {
  for (const p of ship.exhaust) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  ship.exhaust = ship.exhaust.filter((p) => p.life > 0);
}

/** The ship's speed in px/s. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Whether the ship is close enough to a body to land on it. */
export function canLand(ship, body) {
  return Math.hypot(body.x - ship.x, body.y - ship.y) <= body.radius + SALVAGE.landGap;
}

/** Whether the ship is docked close enough to Haven Ring to use the station. */
export function canDock(ship, haven) {
  return Math.hypot(haven.x - ship.x, haven.y - ship.y) <= haven.radius + SALVAGE.landGap;
}

/** Refuels the ship at Haven Ring. Returns the credits actually spent. */
export function refuel(ship) {
  const missing = FUEL.max - ship.fuel;
  if (missing <= 0.5) return 0;
  const cost = Math.min(ship.credits, Math.ceil((missing / FUEL.max) * FUEL.refuelCost));
  const gained = (cost / FUEL.refuelCost) * FUEL.max;
  ship.credits -= cost;
  ship.fuel = Math.min(FUEL.max, ship.fuel + gained);
  return cost;
}

/** Patches the hull at Haven Ring. Returns the credits actually spent. */
export function repair(ship) {
  const missing = 100 - ship.hull;
  if (missing <= 0.5) return 0;
  const cost = Math.min(ship.credits, Math.ceil((missing / 100) * FUEL.repairCost));
  ship.hull = Math.min(100, ship.hull + (cost / FUEL.repairCost) * 100);
  return cost;
}
