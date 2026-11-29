// Ember Clash — staged screenshots: deterministic scenes for the entry's
// screenshots. Each one builds a real bout from a fixed seed, steps it forward
// with a scripted input schedule until the exact moment the shot wants, and
// freezes it there — so the frame is what a short real game looks like, and
// the same seed always gives the same frame.
import { SHOT_SEED, ARENA } from './settings.js';
import { createRng } from './rng.js';
import { newBout, advanceBout, PHASE } from './bout.js';
import { POSE } from './combatant.js';

function blankInput() {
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

function stepUntil(bout, schedule, maxSteps) {
  for (let step = 0; step < maxSteps; step += 1) {
    const { p1, p2, stop } = schedule(bout, step);
    const events = advanceBout(bout, p1, p2);
    if (stop && stop(bout, events)) return { stopped: true, step, events };
  }
  return { stopped: false, step: maxSteps, events: [] };
}

// Mid-fight: the two fighters close the distance and Kael's kick lands on
// Sable — sparks flying, hitstop freezing the blow. The action is staged
// near the centre of the arena, and the kick is frozen at full extension so
// the strike reads in a still frame.
function composeFight(seed) {
  const bout = newBout('kael', 'sable', createRng(seed));
  bout.fighter2.x = 720;
  const result = stepUntil(
    bout,
    (b, step) => {
      const p1 = blankInput();
      const p2 = blankInput();
      if (b.phase === PHASE.FIGHT) {
        const gap = Math.abs(b.fighter2.x - b.fighter1.x);
        if (gap > 100) p1.right = true;
        else if (step % 3 === 0) p1.kickPressed = true;
        // Sable holds her ground and guards sometimes, so the hit reads.
        if (step % 5 === 0) p2.block = true;
      }
      return {
        p1,
        p2,
        stop: (bb, events) => events.some((e) => e.type === 'hit' && e.attacker === 1),
      };
    },
    60 * 20,
  );
  if (!result.stopped) {
    // Fallback: force the exact frame by hand so the shot never comes out empty.
    bout.fighter1.x = bout.fighter2.x - 100;
    bout.fighter1.pose = POSE.KICK;
    bout.fighter1.moveKind = 'kick';
    bout.fighter1.moveClock = 11;
  }
  // The hit lands on the kick's first active frame, when the leg is barely
  // out; freeze it three frames later, at full extension, with the spark
  // burst still in the air.
  if (bout.fighter1.moveKind === 'kick') bout.fighter1.moveClock = 13;
  const impactX = bout.fighter2.x - 20;
  const impactY = ARENA.groundY - 110;
  for (let i = 0; i < 8; i += 1) {
    const angle = bout.rng.range(0, Math.PI * 2);
    const v = bout.rng.range(140, 420);
    bout.sparks.push({
      x: impactX,
      y: impactY,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 120,
      life: bout.rng.range(14, 22),
      maxLife: 22,
      size: bout.rng.range(5, 9),
      color: '#ffe066',
    });
  }
  return bout;
}

// Character select: the select screen itself, with P1 hovering Kael.
function composeSelect() {
  return null; // the boot draws the select screen from its select state.
}

// The special: Kael's Ember Bolt is mid-flight while Sable holds her guard.
function composeSpecial(seed) {
  const bout = newBout('kael', 'sable', createRng(seed));
  bout.fighter1.meter = 100;
  bout.fighter2.x = 900;
  let castDone = false;
  const result = stepUntil(
    bout,
    (b) => {
      const p1 = blankInput();
      const p2 = blankInput();
      if (b.phase === PHASE.FIGHT) {
        if (!castDone) {
          p1.specialPressed = true;
          castDone = true;
        }
        p2.block = true;
      }
      return {
        p1,
        p2,
        // Stop just after the bolt leaves Kael's hand, while he is still in
        // the cast pose — a frame later he is standing again and the moment
        // is lost.
        stop: (bb) => bb.projectiles.length > 0 && bb.projectiles[0].x > 560,
      };
    },
    60 * 10,
  );
  if (!result.stopped) {
    bout.projectiles.push({
      x: 700,
      y: 492,
      vx: 560,
      owner: 1,
      damage: 12,
      kind: 'bolt',
      radius: 16,
    });
    bout.fighter2.pose = POSE.BLOCK;
    bout.fighter2.blocking = true;
  }
  return bout;
}

// The round's end: Sable is down, the K.O. banner is up, Kael stands victorious.
function composeKo(seed) {
  const bout = newBout('kael', 'sable', createRng(seed));
  bout.fighter2.hp = 8;
  const result = stepUntil(
    bout,
    (b) => {
      const p1 = blankInput();
      const p2 = blankInput();
      if (b.phase === PHASE.FIGHT) {
        const gap = Math.abs(b.fighter2.x - b.fighter1.x);
        if (gap > 100) p1.right = true;
        else p1.kickPressed = true;
      }
      return {
        p1,
        p2,
        stop: (bb, events) => events.some((e) => e.type === 'ko'),
      };
    },
    60 * 20,
  );
  if (!result.stopped) {
    bout.fighter2.hp = 0;
    bout.fighter2.pose = POSE.DOWN;
    bout.phase = PHASE.ROUND_END;
    bout.banner = 'K.O.';
    bout.bannerSub = 'KAEL takes the round';
  }
  // Let the round-end banner settle for a few frames so the K.O. text is up.
  for (let i = 0; i < 12; i += 1) advanceBout(bout, blankInput(), blankInput());
  return bout;
}

// Build the named shot. Returns { screen, bout } for the boot to draw once.
export function composeShot(name, seed = SHOT_SEED) {
  if (name === 'fight') return { screen: 'fight', bout: composeFight(seed) };
  if (name === 'special') return { screen: 'fight', bout: composeSpecial(seed) };
  if (name === 'ko') return { screen: 'fight', bout: composeKo(seed) };
  return { screen: 'select', bout: composeSelect() };
}
