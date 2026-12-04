// Deterministic demo states for screenshots (?shot=start|play|scan|end).
// Each one arranges the same game the player plays — a real state of the
// simulation, never a mock picture — so the screenshots are honest renders
// of the game's own code.

import { logDiscovery } from './scan.js';
import { bodyById } from './world.js';

/**
 * Applies a screenshot state to a fresh game. Returns true when a shot was
 * applied. `params` is the page's URLSearchParams.
 */
export function applyShot(game, params) {
  const shot = params.get('shot');
  if (shot === null) return false;
  const { world, ship, scan } = game;
  if (shot === 'start') {
    game.phase = 'title';
    return true;
  }
  if (shot === 'play') {
    // Mid-voyage: two relics in the hold, fuel spent, the log already telling
    // the story, Tideglass scanned and waiting ahead.
    const tideglass = bodyById(world, 'tideglass');
    const emberfall = bodyById(world, 'emberfall');
    const quietmoon = bodyById(world, 'quietmoon');
    emberfall.scanned = true;
    emberfall.salvaged = true;
    quietmoon.scanned = true;
    quietmoon.salvaged = true;
    tideglass.scanned = true;
    ship.x = 3180;
    ship.y = 880;
    ship.vx = 170;
    ship.vy = 60;
    ship.angle = Math.atan2(60, 170);
    ship.fuel = 62;
    ship.hull = 84;
    ship.credits = 270;
    ship.relics = 2;
    game.navTarget = tideglass;
    game.timeLeft = 342;
    game.clock = 138;
    logDiscovery(scan, game.clock - 96, 'Scanned Emberfall — A volcanic world, still warm.');
    logDiscovery(scan, game.clock - 71, 'Recovered a Beacon Relic on Emberfall (+150 cr)');
    logDiscovery(scan, game.clock - 34, 'Salvaged Quietmoon (+120 cr)');
    logDiscovery(scan, game.clock, 'Scanned Tideglass — An ocean world, calm on the surface.');
    game.phase = 'playing';
    game.scanTarget = tideglass;
    return true;
  }
  if (shot === 'scan') {
    // The scan moment: the Kestrel hangs off Emberfall, the scan ring is up
    // and the readout names the relic waiting below.
    const emberfall = bodyById(world, 'emberfall');
    emberfall.scanned = true;
    ship.x = emberfall.x + 260;
    ship.y = emberfall.y - 180;
    ship.vx = 40;
    ship.vy = -20;
    ship.angle = Math.atan2(-180, 260);
    ship.fuel = 74;
    ship.hull = 96;
    ship.credits = 150;
    ship.relics = 1;
    game.timeLeft = 401;
    game.clock = 79;
    logDiscovery(scan, game.clock - 40, 'Scanned Emberfall — A volcanic world, still warm.');
    logDiscovery(scan, game.clock, 'Recovered a Beacon Relic on Emberfall (+150 cr)');
    scan.readout = {
      title: 'SCAN: EMBERFALL',
      body: 'Emberfall — lava plains under a thin sky. The scanner picks up a Beacon Relic in the caldera ruins.',
    };
    scan.readoutTime = 999;
    game.scanTarget = emberfall;
    game.phase = 'playing';
    return true;
  }
  if (shot === 'end') {
    // The victory screen: all five relics home, the final numbers on display.
    for (const body of world.bodies) {
      if (body.kind === 'relic') {
        body.scanned = true;
        body.salvaged = true;
      }
    }
    const haven = bodyById(world, 'haven');
    ship.x = haven.x;
    ship.y = haven.y + haven.radius + 30;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 31;
    ship.hull = 78;
    ship.credits = 1010;
    ship.relics = 5;
    game.timeLeft = 96;
    game.clock = 384;
    logDiscovery(scan, game.clock - 120, 'Recovered a Beacon Relic on Duskspire (+150 cr)');
    logDiscovery(scan, game.clock - 45, 'Docked at Haven Ring — all relics home!');
    game.phase = 'won';
    game.loseReason = null;
    return true;
  }
  return false;
}
