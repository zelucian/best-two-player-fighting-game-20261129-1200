// Ember Clash — combatants: one fighter's live state. A combatant is plain
// data plus a few helpers; the bout engine owns all the rules, so the same
// fighter object can be stepped by the live game, the CPU autopilot, the
// staged screenshots and the headless sim test without any DOM.
import { ARENA, FIGHTERS } from './settings.js';

export const POSE = {
  STAND: 'stand',
  WALK: 'walk',
  JUMP: 'jump',
  BLOCK: 'block',
  PUNCH: 'punch',
  KICK: 'kick',
  SPECIAL: 'special',
  HURT: 'hurt',
  BLOCKSTUN: 'blockstun',
  DOWN: 'down',
  WIN: 'win',
};

export function spawnCombatant(fighterId, side, startX) {
  const def = FIGHTERS[fighterId];
  return {
    def,
    id: fighterId,
    side, // 1 = left player, 2 = right player
    x: startX,
    y: 0, // height above the ground; 0 = standing on it
    vx: 0,
    vy: 0,
    facing: side === 1 ? 1 : -1,
    hp: 100,
    meter: 0,
    wins: 0,
    pose: POSE.STAND,
    poseClock: 0, // frames spent in the current pose
    moveClock: 0, // frames spent in the current attack
    moveKind: null, // 'punch' | 'kick' | 'special' | null
    moveHitDone: false,
    hitstun: 0,
    blockstun: 0,
    dashClock: 0,
    dashCooldown: 0,
    specialCooldown: 0,
    airborne: false,
    blocking: false,
    walkPhase: 0, // walk-cycle angle, advanced by movement
    combo: 0,
    comboClock: 0,
    lastHitAt: -999,
    dashDir: 0,
    lungeVx: 0,
  };
}

// The body's axis-aligned box, used for hit tests and for keeping fighters
// inside the arena. Blocking crouches the fighter a little.
export function bodyBox(c) {
  const crouch = c.pose === POSE.BLOCK ? 14 : 0;
  return {
    left: c.x - c.def.width / 2,
    right: c.x + c.def.width / 2,
    top: ARENA.groundY - c.def.height - c.y + crouch,
    bottom: ARENA.groundY - c.y,
  };
}

export function isBusy(c) {
  return (
    c.pose === POSE.PUNCH ||
    c.pose === POSE.KICK ||
    c.pose === POSE.SPECIAL ||
    c.pose === POSE.HURT ||
    c.pose === POSE.BLOCKSTUN ||
    c.pose === POSE.DOWN ||
    c.pose === POSE.WIN
  );
}

export function setPose(c, pose) {
  if (c.pose === pose) return;
  c.pose = pose;
  c.poseClock = 0;
  if (pose === POSE.PUNCH || pose === POSE.KICK || pose === POSE.SPECIAL) {
    c.moveClock = 0;
    c.moveHitDone = false;
  }
}

export function resetForRound(c, startX) {
  c.x = startX;
  c.y = 0;
  c.vx = 0;
  c.vy = 0;
  c.hp = 100;
  c.meter = 0;
  c.facing = c.side === 1 ? 1 : -1;
  c.pose = POSE.STAND;
  c.poseClock = 0;
  c.moveClock = 0;
  c.moveKind = null;
  c.moveHitDone = false;
  c.hitstun = 0;
  c.blockstun = 0;
  c.dashClock = 0;
  c.dashCooldown = 0;
  c.specialCooldown = 0;
  c.airborne = false;
  c.blocking = false;
  c.combo = 0;
  c.comboClock = 0;
  c.lungeVx = 0;
}
