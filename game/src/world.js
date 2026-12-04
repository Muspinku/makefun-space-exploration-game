// The Veyra Reach: the planets, the station, the drifting asteroid belt and
// the background stars, all built once from a seed. The planets' places are
// fixed (see config.js) so the map is learnable; the belt and the stars are
// seeded, so a seed always rebuilds the same Reach.

import { ASTEROIDS, BODIES, STARS, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

/**
 * Builds the world for a seed: the bodies (planets + station, each with a
 * scan state), the asteroids, and three layers of background stars.
 */
export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = BODIES.map((def) => ({
    ...def,
    scanned: false,
    salvaged: false,
    /** Craters / surface marks, seeded per body, for the renderer. */
    marks: Array.from({ length: 7 }, () => ({
      angle: rng() * Math.PI * 2,
      dist: 0.25 + rng() * 0.6,
      size: 0.08 + rng() * 0.16,
    })),
    /** A ring for the two ringed worlds. */
    ring: def.id === 'tideglass' || def.id === 'duskspire',
  }));
  const asteroids = Array.from({ length: ASTEROIDS.count }, () => {
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng());
    return {
      x: ASTEROIDS.cx + Math.cos(angle) * dist * ASTEROIDS.rx,
      y: ASTEROIDS.cy + Math.sin(angle) * dist * ASTEROIDS.ry,
      radius: range(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: range(rng, -ASTEROIDS.maxSpeed, ASTEROIDS.maxSpeed),
      vy: range(rng, -ASTEROIDS.maxSpeed, ASTEROIDS.maxSpeed),
      spin: range(rng, -0.6, 0.6),
      angle: rng() * Math.PI * 2,
      crags: Array.from({ length: 5 }, () => range(rng, 0.7, 1.25)),
    };
  });
  const starLayers = [
    { depth: 0.25, stars: makeStars(rng, STARS.far, 1.0) },
    { depth: 0.5, stars: makeStars(rng, STARS.mid, 1.6) },
    { depth: 0.8, stars: makeStars(rng, STARS.near, 2.4) },
  ];
  return { bodies, asteroids, starLayers, width: WORLD.width, height: WORLD.height };
}

/** Stars scattered over the world, each with a position, size and twinkle phase. */
function makeStars(rng, count, maxSize) {
  return Array.from({ length: count }, () => ({
    x: rng() * WORLD.width,
    y: rng() * WORLD.height,
    size: 0.6 + rng() * maxSize,
    phase: rng() * Math.PI * 2,
    warm: rng() < 0.25,
  }));
}

/** The body with this id, or undefined. */
export function bodyById(world, id) {
  return world.bodies.find((b) => b.id === id);
}

/** The nearest body to a point, with its distance, or null when the world is empty. */
export function nearestBody(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const body of world.bodies) {
    const dist = Math.hypot(body.x - x, body.y - y) - body.radius;
    if (dist < bestDist) {
      bestDist = dist;
      best = body;
    }
  }
  return best === null ? null : { body: best, edgeDist: bestDist };
}

/** Moves the asteroids one step, bouncing them softly off the world's edge. */
export function stepAsteroids(world, dt) {
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 40 || rock.x > world.width - 40) rock.vx *= -1;
    if (rock.y < 40 || rock.y > world.height - 40) rock.vy *= -1;
  }
}
