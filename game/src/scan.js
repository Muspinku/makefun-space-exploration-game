// Scanning, landing and the discovery log. A scan answers: it names the
// nearest unscanned body in range and tells the captain what waits there.
// Landing on a scanned body collects what the scan promised. Every find is
// written to the log the HUD shows — the record of the voyage.

import { RELIC_CREDITS, SALVAGE, SCAN } from './config.js';
import { nearestBody } from './world.js';

/** A fresh scan state: cooldown, the last scan's readout, and the log. */
export function createScan() {
  return {
    cooldown: 0,
    /** The body the last scan revealed, with its text, or null. */
    readout: null,
    /** Seconds the readout stays on screen. */
    readoutTime: 0,
    /** The discovery log: { time, text } entries, newest last. */
    log: [],
  };
}

/** Adds a line to the discovery log, stamped with the mission clock. */
export function logDiscovery(scan, clock, text) {
  const mm = String(Math.floor(clock / 60)).padStart(2, '0');
  const ss = String(Math.floor(clock % 60)).padStart(2, '0');
  scan.log.push({ time: `${mm}:${ss}`, text });
  if (scan.log.length > 8) scan.log.shift();
}

/**
 * Fires a scan from the ship: finds the nearest unscanned body in range and
 * reveals it. Returns 'scanned', 'nothing' (nothing in range), 'cooldown' or
 * 'no-fuel'. The scan costs a little fuel, so spamming it is a bad route.
 */
export function fireScan(scan, world, ship, clock) {
  if (scan.cooldown > 0) return 'cooldown';
  if (ship.fuel < SCAN.fuelCost) return 'no-fuel';
  const found = nearestBody(world, ship.x, ship.y);
  if (found === null || found.edgeDist > SCAN.range) {
    scan.cooldown = SCAN.cooldown;
    ship.fuel = Math.max(0, ship.fuel - SCAN.fuelCost);
    scan.readout = { title: 'SCAN: EMPTY SPACE', body: 'Nothing in range. Fly closer to a world — the scanner reaches 560 units.' };
    scan.readoutTime = 5;
    return 'nothing';
  }
  const body = found.body;
  ship.fuel = Math.max(0, ship.fuel - SCAN.fuelCost);
  scan.cooldown = SCAN.cooldown;
  body.scanned = true;
  scan.readout = { title: `SCAN: ${body.name.toUpperCase()}`, body: body.detail };
  scan.readoutTime = 7;
  logDiscovery(scan, clock, `Scanned ${body.name} — ${body.blurb}`);
  return 'scanned';
}

/**
 * Lands on a scanned body in range and collects what it holds. Returns an
 * object describing the haul, or null when there is nothing to land on.
 * Landing on an unscanned body does nothing: scan first, then land.
 */
export function landAndSalvage(scan, world, ship, clock) {
  const found = nearestBody(world, ship.x, ship.y);
  if (found === null) return null;
  const body = found.body;
  const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
  if (dist > body.radius + SALVAGE.landGap) return null;
  if (body.kind === 'station') return { kind: 'station', body };
  if (!body.scanned) {
    scan.readout = { title: `${body.name.toUpperCase()} — UNKNOWN`, body: 'This world is unscanned. Press E to scan it first — landing blind finds nothing.' };
    scan.readoutTime = 5;
    return { kind: 'unscanned', body };
  }
  if (body.salvaged) {
    scan.readout = { title: `${body.name.toUpperCase()} — STRIPPED`, body: 'You already took everything worth taking here.' };
    scan.readoutTime = 4;
    return { kind: 'empty', body };
  }
  body.salvaged = true;
  if (body.kind === 'relic') {
    ship.relics += 1;
    ship.credits += RELIC_CREDITS;
    logDiscovery(scan, clock, `Recovered a Beacon Relic on ${body.name} (+${RELIC_CREDITS} cr)`);
    scan.readout = { title: '★ BEACON RELIC RECOVERED', body: `${body.name} gave up its relic. ${ship.relics} of 5 found — bring them all home to Haven Ring.` };
    scan.readoutTime = 7;
    return { kind: 'relic', body, credits: RELIC_CREDITS };
  }
  if (body.kind === 'fuel') {
    ship.fuel = Math.min(100, ship.fuel + SALVAGE.fuelCache);
    logDiscovery(scan, clock, `Topped up ${SALVAGE.fuelCache} fuel at ${body.name}`);
    scan.readout = { title: 'FUEL CACHE SECURED', body: `${body.name}'s tanker cache restored ${SALVAGE.fuelCache} fuel. The far worlds are in reach again.` };
    scan.readoutTime = 6;
    return { kind: 'fuel', body, fuel: SALVAGE.fuelCache };
  }
  const credits = body.kind === 'rich' ? SALVAGE.richCredits : SALVAGE.cacheCredits;
  ship.credits += credits;
  logDiscovery(scan, clock, `Salvaged ${body.name} (+${credits} cr)`);
  scan.readout = { title: 'SALVAGE SECURED', body: `${body.name} paid ${credits} credits. Spend them on fuel and repairs at Haven Ring.` };
  scan.readoutTime = 6;
  return { kind: 'salvage', body, credits };
}

/** Ticks the scan cooldown and the readout timer down. */
export function stepScan(scan, dt) {
  if (scan.cooldown > 0) scan.cooldown -= dt;
  if (scan.readoutTime > 0) scan.readoutTime -= dt;
}
