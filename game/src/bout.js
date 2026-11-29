// Ember Clash — the bout engine: a fixed-step (60 Hz) fighting-game simulation
// with no DOM in it. It owns the rules — movement, jumps, dashes, blocks,
// frame-table attacks, specials, projectiles, hitstun, knockback, hitstop,
// meter, rounds, timer and match end — and reports everything that happened
// as events, so the live game, the CPU autopilot, the staged screenshots and
// the headless sim test all step the same code.
import { ARENA, MOVE_TABLE, METER, CHIP_RATE } from './settings.js';
import { spawnCombatant, resetForRound, bodyBox, setPose, POSE, isBusy } from './combatant.js';

export const PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

const DT = ARENA.stepSeconds;
const INTRO_FRAMES = 72;
const FIGHT_CALL_FRAMES = 42;
const ROUND_END_FRAMES = 132;
const COMBO_WINDOW = 72;
const P1_START_X = 420;
const P2_START_X = 860;

export function newBout(p1Id, p2Id, rng) {
  const bout = {
    rng,
    fighter1: spawnCombatant(p1Id, 1, P1_START_X),
    fighter2: spawnCombatant(p2Id, 2, P2_START_X),
    phase: PHASE.INTRO,
    phaseClock: 0,
    round: 1,
    timer: ARENA.roundSeconds,
    winner: 0,
    roundWinner: 0,
    roundReason: null,
    projectiles: [],
    sparks: [],
    floaters: [],
    hitstop: 0,
    shake: 0,
    clock: 0,
    banner: 'ROUND 1',
    bannerSub: '',
  };
  return bout;
}

export function startRound(bout) {
  resetForRound(bout.fighter1, P1_START_X);
  resetForRound(bout.fighter2, P2_START_X);
  bout.projectiles = [];
  bout.sparks = [];
  bout.floaters = [];
  bout.hitstop = 0;
  bout.shake = 0;
  bout.phase = PHASE.INTRO;
  bout.phaseClock = 0;
  bout.timer = ARENA.roundSeconds;
  bout.roundWinner = 0;
  bout.roundReason = null;
  bout.banner = `ROUND ${bout.round}`;
  bout.bannerSub = '';
}

function blankEvents() {
  return [];
}

// The striking limb's box while an attack is in its active frames, else null.
export function attackBox(c) {
  if (!c.moveKind) return null;
  // Kael's special is a projectile, not a melee swing: it has no strike box.
  if (c.moveKind === 'special' && c.def.id === 'kael') return null;
  const table = c.moveKind === 'special' ? MOVE_TABLE.lungeSlash : MOVE_TABLE[c.moveKind];
  if (!table) return null;
  const activeStart = table.startup;
  const activeEnd = table.startup + table.active;
  if (c.moveClock < activeStart || c.moveClock >= activeEnd) return null;
  const front = c.x + c.facing * (c.def.width / 2);
  const reach = table.reach;
  const top = ARENA.groundY - c.y - (table.height + 56);
  const bottom = ARENA.groundY - c.y - 6;
  return {
    left: Math.min(front, front + c.facing * reach),
    right: Math.max(front, front + c.facing * reach),
    top,
    bottom,
  };
}

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function burstSparks(bout, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = bout.rng.range(0, Math.PI * 2);
    const v = bout.rng.range(speed * 0.3, speed);
    bout.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 120,
      life: bout.rng.range(10, 22),
      maxLife: 22,
      size: bout.rng.range(4, 9),
      color,
    });
  }
}

function addFloater(bout, x, y, text, color) {
  bout.floaters.push({ x, y, text, life: 42, color });
}

function applyHit(bout, attacker, defender, table, damage, events) {
  const defBox = bodyBox(defender);
  const facingAttacker = defender.facing === Math.sign(attacker.x - defender.x) || defender.x === attacker.x;
  const blocked = defender.blocking && defender.pose === POSE.BLOCK && facingAttacker && !defender.airborne;
  const midX = (defBox.left + defBox.right) / 2;
  const midY = (defBox.top + defBox.bottom) / 2;
  if (blocked) {
    const chip = Math.max(1, Math.round(damage * CHIP_RATE));
    defender.hp = Math.max(0, defender.hp - chip);
    defender.blockstun = 10;
    setPose(defender, POSE.BLOCKSTUN);
    defender.vx = attacker.facing * table.push * 0.45;
    defender.meter = Math.min(100, defender.meter + METER.onBlock);
    burstSparks(bout, midX, midY, 6, '#9fb7ff', 260);
    addFloater(bout, midX, defBox.top - 8, `BLOCK ${chip}`, '#9fb7ff');
    events.push({ type: 'block', attacker: attacker.side, defender: defender.side, damage: chip });
    return chip;
  }
  defender.hp = Math.max(0, defender.hp - damage);
  defender.hitstun = table.stun;
  setPose(defender, POSE.HURT);
  defender.vx = attacker.facing * table.push;
  if (defender.airborne) defender.vy = 260;
  defender.moveKind = null;
  attacker.meter = Math.min(100, attacker.meter + METER.onDeal);
  defender.meter = Math.min(100, defender.meter + METER.onTake);
  if (bout.clock - attacker.lastHitAt < COMBO_WINDOW) attacker.combo += 1;
  else attacker.combo = 1;
  attacker.lastHitAt = bout.clock;
  attacker.comboClock = COMBO_WINDOW;
  bout.hitstop = table.hitstop;
  bout.shake = Math.min(14, 4 + damage * 0.6);
  burstSparks(bout, midX, midY, damage >= 12 ? 18 : 14, '#ffe066', 460);
  addFloater(bout, midX, defBox.top - 8, `${damage}`, '#ffe066');
  events.push({ type: 'hit', attacker: attacker.side, defender: defender.side, damage, combo: attacker.combo });
  return damage;
}

function startAttack(c, kind, table, events) {
  setPose(c, kind === 'punch' ? POSE.PUNCH : POSE.KICK);
  c.moveKind = kind;
  c.vx = c.facing * table.lunge;
  events.push({ type: 'whiff', side: c.side });
}

function startSpecial(bout, c, events) {
  const def = c.def;
  c.meter -= METER.specialCost;
  c.specialCooldown = Math.round(def.specialCooldown * 60);
  setPose(c, POSE.SPECIAL);
  c.moveKind = 'special';
  if (def.id === 'kael') {
    events.push({ type: 'special', side: c.side, kind: 'bolt' });
  } else {
    c.lungeVx = c.facing * 620;
    events.push({ type: 'special', side: c.side, kind: 'lunge' });
  }
}

function stepFighter(bout, c, foe, input, events) {
  c.poseClock += 1;
  if (c.moveKind) c.moveClock += 1;
  if (c.dashCooldown > 0) c.dashCooldown -= 1;
  if (c.specialCooldown > 0) c.specialCooldown -= 1;
  if (c.comboClock > 0) c.comboClock -= 1;
  if (c.comboClock === 0) c.combo = 0;

  // Stun states: ride out the clock, sliding with knockback. An airborne
  // fighter still falls: without gravity here a juggled fighter would float.
  if (c.pose === POSE.HURT) {
    c.hitstun -= 1;
    c.x += c.vx * DT;
    c.vx *= 0.86;
    if (c.airborne) {
      c.vy -= ARENA.gravity * DT;
      c.y += c.vy * DT;
      if (c.y <= 0) {
        c.y = 0;
        c.vy = 0;
        c.airborne = false;
      }
    }
    if (c.hitstun <= 0 && !c.airborne) setPose(c, POSE.STAND);
    return;
  }
  if (c.pose === POSE.BLOCKSTUN) {
    c.blockstun -= 1;
    c.x += c.vx * DT;
    c.vx *= 0.86;
    if (c.blockstun <= 0) setPose(c, POSE.BLOCK);
    return;
  }
  if (c.pose === POSE.DOWN || c.pose === POSE.WIN) return;

  // Face the foe whenever free.
  if (!isBusy(c)) {
    c.facing = foe.x >= c.x ? 1 : -1;
  }

  // An attack in progress: step forward during startup, check its active
  // frames, then recover.
  if (c.moveKind === 'punch' || c.moveKind === 'kick') {
    const table = MOVE_TABLE[c.moveKind];
    if (c.moveClock <= table.startup) c.x += c.vx * DT;
    const box = attackBox(c);
    if (box && !c.moveHitDone) {
      const foeBox = bodyBox(foe);
      if (boxesOverlap(box, foeBox)) {
        const damage = c.moveKind === 'punch' ? c.def.punchDamage : c.def.kickDamage;
        applyHit(bout, c, foe, table, damage, events);
        c.moveHitDone = true;
      }
    }
    if (c.moveClock >= table.startup + table.active + table.recover) {
      c.moveKind = null;
      c.vx = 0;
      setPose(c, POSE.STAND);
    }
    return;
  }

  // A special in progress.
  if (c.moveKind === 'special') {
    if (c.def.id === 'kael') {
      // The bolt leaves the hand part-way through the cast.
      if (c.moveClock === 10) {
        const fromX = c.x + c.facing * (c.def.width / 2 + 14);
        bout.projectiles.push({
          x: fromX,
          y: ARENA.groundY - c.y - 108,
          vx: c.facing * c.def.projectileSpeed,
          owner: c.side,
          damage: c.def.projectileDamage,
          kind: 'bolt',
          radius: 16,
        });
        events.push({ type: 'fireball', side: c.side });
      }
      if (c.moveClock >= 26) {
        c.moveKind = null;
        setPose(c, POSE.STAND);
      }
    } else {
      // Dusk Lunge: a fast shadow dash with a live slash box.
      c.x += c.lungeVx * DT;
      c.lungeVx *= 0.94;
      const box = attackBox(c);
      if (box && !c.moveHitDone) {
        const foeBox = bodyBox(foe);
        if (boxesOverlap(box, foeBox)) {
          applyHit(bout, c, foe, MOVE_TABLE.lungeSlash, c.def.projectileDamage, events);
          c.moveHitDone = true;
        }
      }
      if (c.moveClock >= 30) {
        c.moveKind = null;
        c.lungeVx = 0;
        setPose(c, POSE.STAND);
      }
    }
    return;
  }

  // Dash: a short burst, then a cooldown.
  if (c.dashClock > 0) {
    c.dashClock -= 1;
    c.x += c.dashDir * 640 * DT;
    if (c.dashClock === 0) c.vx = 0;
    return;
  }

  // Fresh inputs.
  if (input.specialPressed && c.meter >= METER.specialCost && c.specialCooldown <= 0 && !c.airborne) {
    startSpecial(bout, c, events);
    return;
  }
  if (input.punchPressed && !c.airborne) {
    startAttack(c, 'punch', MOVE_TABLE.punch, events);
    return;
  }
  if (input.kickPressed && !c.airborne) {
    startAttack(c, 'kick', MOVE_TABLE.kick, events);
    return;
  }
  if (input.dashPressed && c.dashCooldown <= 0 && !c.airborne) {
    const dir = input.left ? -1 : input.right ? 1 : c.facing;
    c.dashDir = dir;
    c.dashClock = 10;
    c.dashCooldown = 48;
    events.push({ type: 'dash', side: c.side });
    return;
  }

  // Blocking: hold the guard key, grounded and facing the foe.
  c.blocking = Boolean(input.block) && !c.airborne;
  if (c.blocking) {
    setPose(c, POSE.BLOCK);
    c.vx = 0;
    return;
  }

  // Jump.
  if (input.jumpPressed && !c.airborne) {
    c.vy = ARENA.jumpSpeed;
    c.airborne = true;
    setPose(c, POSE.JUMP);
    events.push({ type: 'jump', side: c.side });
  }

  // Walk.
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0 && !c.airborne) {
    c.x += dir * c.def.speed * DT;
    c.walkPhase += DT * 11;
    setPose(c, POSE.WALK);
  } else if (!c.airborne) {
    setPose(c, POSE.STAND);
  } else if (c.airborne) {
    c.x += dir * c.def.speed * 0.8 * DT;
  }

  // Gravity and landing.
  if (c.airborne) {
    c.vy -= ARENA.gravity * DT;
    c.y += c.vy * DT;
    if (c.y <= 0) {
      c.y = 0;
      c.vy = 0;
      c.airborne = false;
      setPose(c, POSE.STAND);
    }
  }
}

function stepProjectiles(bout, events) {
  for (let i = bout.projectiles.length - 1; i >= 0; i -= 1) {
    const p = bout.projectiles[i];
    p.x += p.vx * DT;
    if (p.x < ARENA.leftWall - 40 || p.x > ARENA.rightWall + 40) {
      bout.projectiles.splice(i, 1);
      continue;
    }
    const foe = p.owner === 1 ? bout.fighter2 : bout.fighter1;
    const owner = p.owner === 1 ? bout.fighter1 : bout.fighter2;
    const box = bodyBox(foe);
    const hit = p.x + p.radius > box.left && p.x - p.radius < box.right && p.y > box.top && p.y < box.bottom;
    if (hit) {
      const table = MOVE_TABLE.punch;
      applyHit(bout, owner, foe, { ...table, stun: 16, push: 200, hitstop: 5 }, p.damage, events);
      bout.projectiles.splice(i, 1);
    }
  }
}

function separateBodies(bout) {
  const a = bout.fighter1;
  const b = bout.fighter2;
  const boxA = bodyBox(a);
  const boxB = bodyBox(b);
  const overlap = Math.min(boxA.right, boxB.right) - Math.max(boxA.left, boxB.left);
  if (overlap <= 0) return;
  const aOnGround = !a.airborne;
  const bOnGround = !b.airborne;
  if (!aOnGround && !bOnGround) return;
  const push = overlap / 2 + 1;
  if (a.x < b.x) {
    if (aOnGround) a.x -= push;
    if (bOnGround) b.x += push;
  } else {
    if (aOnGround) a.x += push;
    if (bOnGround) b.x -= push;
  }
}

function clampToArena(c) {
  const half = c.def.width / 2;
  if (c.x < ARENA.leftWall + half) c.x = ARENA.leftWall + half;
  if (c.x > ARENA.rightWall - half) c.x = ARENA.rightWall - half;
}

function endRound(bout, winner, reason, events) {
  bout.roundWinner = winner;
  bout.roundReason = reason;
  bout.phase = PHASE.ROUND_END;
  bout.phaseClock = 0;
  if (winner === 0) {
    bout.banner = 'DRAW';
    bout.bannerSub = 'Neither fighter yields — the round is replayed.';
    events.push({ type: 'roundEnd', winner, reason });
  } else {
    const victor = winner === 1 ? bout.fighter1 : bout.fighter2;
    const loser = winner === 1 ? bout.fighter2 : bout.fighter1;
    victor.wins += 1;
    setPose(victor, POSE.WIN);
    victor.moveKind = null;
    if (reason === 'ko') {
      setPose(loser, POSE.DOWN);
      loser.moveKind = null;
      bout.banner = 'K.O.';
      bout.bannerSub = `${victor.def.name} takes the round`;
    } else {
      bout.banner = 'TIME UP';
      bout.bannerSub = `${victor.def.name} takes the round on health`;
    }
    events.push({ type: 'roundEnd', winner, reason });
    if (victor.wins >= ARENA.roundsToWin) {
      bout.winner = winner;
      events.push({ type: 'matchEnd', winner });
    }
  }
}

function stepParticles(bout) {
  for (let i = bout.sparks.length - 1; i >= 0; i -= 1) {
    const s = bout.sparks[i];
    s.x += s.vx * DT;
    s.y += s.vy * DT;
    s.vy += 900 * DT;
    s.life -= 1;
    if (s.life <= 0) bout.sparks.splice(i, 1);
  }
  for (let i = bout.floaters.length - 1; i >= 0; i -= 1) {
    const f = bout.floaters[i];
    f.y -= 42 * DT;
    f.life -= 1;
    if (f.life <= 0) bout.floaters.splice(i, 1);
  }
  if (bout.shake > 0) bout.shake = Math.max(0, bout.shake - 0.9);
}

// One fixed step of the bout. Returns the events this step produced.
export function advanceBout(bout, input1, input2) {
  const events = blankEvents();
  bout.clock += 1;

  if (bout.hitstop > 0) {
    bout.hitstop -= 1;
    return events;
  }

  if (bout.phase === PHASE.INTRO) {
    bout.phaseClock += 1;
    if (bout.phaseClock === FIGHT_CALL_FRAMES) {
      bout.banner = 'FIGHT!';
      bout.bannerSub = '';
      events.push({ type: 'fight' });
    }
    if (bout.phaseClock >= INTRO_FRAMES) {
      bout.phase = PHASE.FIGHT;
      bout.phaseClock = 0;
      bout.banner = '';
    }
    stepParticles(bout);
    return events;
  }

  if (bout.phase === PHASE.FIGHT) {
    bout.timer -= DT;
    stepFighter(bout, bout.fighter1, bout.fighter2, input1, events);
    stepFighter(bout, bout.fighter2, bout.fighter1, input2, events);
    stepProjectiles(bout, events);
    separateBodies(bout);
    clampToArena(bout.fighter1);
    clampToArena(bout.fighter2);
    stepParticles(bout);

    // A KO lands the moment a health bar empties.
    if (bout.fighter1.hp <= 0 || bout.fighter2.hp <= 0) {
      const winner = bout.fighter1.hp <= 0 ? 2 : 1;
      bout.shake = 16;
      events.push({ type: 'ko', winner });
      endRound(bout, winner, 'ko', events);
      return events;
    }
    if (bout.timer <= 0) {
      bout.timer = 0;
      const a = bout.fighter1.hp;
      const b = bout.fighter2.hp;
      if (a === b) endRound(bout, 0, 'draw', events);
      else endRound(bout, a > b ? 1 : 2, 'time', events);
      return events;
    }
    return events;
  }

  if (bout.phase === PHASE.ROUND_END) {
    bout.phaseClock += 1;
    stepParticles(bout);
    if (bout.phaseClock >= ROUND_END_FRAMES) {
      if (bout.winner !== 0) {
        bout.phase = PHASE.MATCH_END;
        bout.phaseClock = 0;
        const victor = bout.winner === 1 ? bout.fighter1 : bout.fighter2;
        bout.banner = `${victor.def.name} WINS`;
        bout.bannerSub = 'Press R for a rematch';
      } else if (bout.roundWinner === 0) {
        // A draw replays the same round number.
        startRound(bout);
      } else {
        bout.round += 1;
        startRound(bout);
      }
    }
    return events;
  }

  // MATCH_END: the victor holds the pose; nothing more to simulate.
  stepParticles(bout);
  return events;
}
