// Ember Clash — the CPU opponent's brain. It re-decides every few frames what
// it wants (approach, strike, guard, jump a fireball, spend meter, dash in),
// with a reaction delay and a little randomness so it reads like a player,
// not a frame-perfect machine. It only ever returns an input frame — the bout
// engine still owns the rules.
import { ARENA } from './settings.js';
import { POSE, isBusy } from './combatant.js';

export function createBrain(rng) {
  return {
    rng,
    rethinkIn: 0,
    plan: 'approach',
    planClock: 0,
    attackCooldown: 0,
  };
}

function blankCpuInput() {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    punch: false,
    kick: false,
    special: false,
    dash: false,
    jumpPressed: false,
    punchPressed: false,
    kickPressed: false,
    specialPressed: false,
    dashPressed: false,
  };
}

// Pick a fresh plan from the situation, then turn the plan into held keys.
export function cpuDecide(brain, bout, me, foe) {
  const input = blankCpuInput();
  if (bout.phase !== 'fight') return input;
  if (isBusy(me) || me.pose === POSE.DOWN || me.pose === POSE.WIN) return input;

  const gap = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const foeAttacking =
    foe.pose === POSE.PUNCH || foe.pose === POSE.KICK || foe.pose === POSE.SPECIAL;
  const fireballComing = bout.projectiles.some((p) => p.owner !== me.side);

  brain.rethinkIn -= 1;
  brain.planClock += 1;
  if (brain.attackCooldown > 0) brain.attackCooldown -= 1;

  if (brain.rethinkIn <= 0) {
    brain.rethinkIn = brain.rng.int(8, 18); // a human-ish reaction delay
    const roll = brain.rng.next();
    if (fireballComing && gap < 420 && roll < 0.55) brain.plan = 'jump';
    else if (foeAttacking && gap < 150 && roll < 0.45) brain.plan = 'guard';
    else if (gap > 150) brain.plan = roll < 0.12 ? 'dashIn' : 'approach';
    else if (me.meter >= 40 && roll < 0.3) brain.plan = 'special';
    else if (roll < 0.55) brain.plan = 'strike';
    else if (roll < 0.7) brain.plan = 'guard';
    else brain.plan = 'approach';
    brain.planClock = 0;
  }

  switch (brain.plan) {
    case 'approach':
      input[toward] = true;
      break;
    case 'dashIn':
      if (brain.planClock === 1) input.dashPressed = true;
      input[toward] = true;
      break;
    case 'strike': {
      if (brain.attackCooldown === 0 && gap < 120) {
        const useKick = gap > 70 || brain.rng.chance(0.45);
        if (useKick) input.kickPressed = true;
        else input.punchPressed = true;
        brain.attackCooldown = brain.rng.int(18, 42);
      } else {
        input[toward] = true;
      }
      break;
    }
    case 'guard':
      input.block = true;
      if (brain.planClock > 45) brain.plan = 'approach';
      break;
    case 'jump':
      if (brain.planClock === 1 && !me.airborne) input.jumpPressed = true;
      input[toward] = true;
      break;
    case 'special':
      if (me.meter >= 40) input.specialPressed = true;
      else brain.plan = 'approach';
      break;
    default:
      input[toward] = true;
  }

  // A little patience: after whiffing, the CPU backs off instead of mashing.
  if (me.pose === POSE.PUNCH || me.pose === POSE.KICK) {
    input.left = false;
    input.right = false;
  }
  return input;
}

// Keep the arena floor inside the brain's world model: the CPU never walks
// past the walls because the bout clamps it, and never jumps off the stage
// because there is nowhere to fall.
export function cpuArena() {
  return { left: ARENA.leftWall, right: ARENA.rightWall };
}
