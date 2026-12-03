// Player physics and collision. DOM-free.

import type { PlayerState, Track, TrackEntity, Gap } from './types.ts';

export interface PhysicsConfig {
  gravity: number;      // px/s^2
  walkSpeed: number;    // px/s
  jumpVel: number;      // px/s (negative = up)
  highJumpVel: number;  // px/s
  dt: number;           // fixed timestep seconds
  fallLimit: number;    // how far below ground before the player is lost
  tokenRadius: number;  // collect radius
  bugRadius: number;    // hit radius
}

export const DEFAULT_PHYSICS: PhysicsConfig = {
  gravity: 2000,
  walkSpeed: 120,
  jumpVel: -1100,
  highJumpVel: -1500,
  dt: 1 / 60,
  fallLimit: 160,
  tokenRadius: 30,
  bugRadius: 22,
};

export type PhysicsEvent =
  | { type: 'token-collected'; entity: TrackEntity }
  | { type: 'bug-hit'; entity: TrackEntity }
  | { type: 'fell' }
  | { type: 'goal'; entity: TrackEntity };

export function createPlayer(x: number, groundY: number): PlayerState {
  return { x, y: groundY, vx: 0, vy: 0, onGround: true, facing: 1, alive: true };
}

export function gapAt(track: Track, x: number): Gap | null {
  for (const g of track.gaps) {
    if (x >= g.x && x <= g.x + g.width) return g;
  }
  return null;
}

export function groundYAt(track: Track, x: number): number | null {
  return gapAt(track, x) ? null : track.groundY;
}

/** Apply a movement intent (walk/wait) — jump is applied via jump(). */
export function setWalk(player: PlayerState, speed: number): void {
  player.vx = speed;
}

export function jump(player: PlayerState, high: boolean, cfg: PhysicsConfig = DEFAULT_PHYSICS): boolean {
  if (!player.onGround) return false;
  player.vy = high ? cfg.highJumpVel : cfg.jumpVel;
  player.onGround = false;
  return true;
}

/**
 * Advance the player one fixed timestep. Returns events fired this step.
 * Mutates `player` in place.
 */
export function stepPhysics(
  player: PlayerState,
  track: Track,
  cfg: PhysicsConfig = DEFAULT_PHYSICS,
): PhysicsEvent[] {
  const events: PhysicsEvent[] = [];
  if (!player.alive) return events;

  const dt = cfg.dt;

  // Gravity + integrate
  player.vy += cfg.gravity * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Ground collision
  const groundY = groundYAt(track, player.x);
  if (groundY !== null) {
    if (player.y >= groundY && player.vy >= 0) {
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }
  } else {
    player.onGround = false;
  }

  // Falling into a gap
  if (player.y > track.groundY + cfg.fallLimit) {
    player.alive = false;
    events.push({ type: 'fell' });
    return events;
  }

  // Collisions with entities
  for (const e of track.entities) {
    if (e.kind === 'goal') {
      if (Math.abs(player.x - e.x) < 24) {
        events.push({ type: 'goal', entity: e });
        return events;
      }
      continue;
    }
    if (e.kind === 'token') {
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      if (dx * dx + dy * dy <= cfg.tokenRadius * cfg.tokenRadius) {
        events.push({ type: 'token-collected', entity: e });
      }
      continue;
    }
    if (e.kind === 'bug') {
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      if (Math.abs(dx) < cfg.bugRadius && Math.abs(dy) < 34) {
        player.alive = false;
        events.push({ type: 'bug-hit', entity: e });
        return events;
      }
    }
  }

  return events;
}
