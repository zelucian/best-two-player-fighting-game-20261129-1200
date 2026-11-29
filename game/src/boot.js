// Ember Clash — boot: the screens, the game loop, input routing and sound
// triggers. The bout engine does the fighting; this file decides which screen
// is showing, turns menu keys and clicks into mode/fighter picks, steps the
// bout at a fixed 60 Hz, and plays one sound per bout event. With ?shot= in
// the URL it draws one deterministic staged frame instead and stops.
import { createRng } from './rng.js';
import { createSfx } from './sfx.js';
import { newBout, advanceBout, PHASE } from './bout.js';
import { createBrain, cpuDecide } from './cpu.js';
import { createControls } from './controls.js';
import { drawScene } from './painter.js';
import { composeShot } from './stage.js';
import { FIGHTER_ORDER, SHOT_SEED } from './settings.js';
import { spawnCombatant } from './combatant.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const sfx = createSfx();
const controls = createControls(canvas);
controls.attach();

const app = {
  screen: 'title',
  mode: 'cpu',
  paused: false,
  clock: 0,
  bout: null,
  brain: null,
  select: { p1Index: 0, p2Index: 1, p1Locked: false, p2Locked: false },
  titleFighters: [spawnCombatant('kael', 1, 470), spawnCombatant('sable', 2, 810)],
};

function playEventSound(event) {
  switch (event.type) {
    case 'hit':
      if (event.damage >= 12) sfx.kick();
      else sfx.punch();
      sfx.hit();
      break;
    case 'block':
      sfx.block();
      break;
    case 'ko':
      sfx.ko();
      break;
    case 'fireball':
      sfx.fireball();
      break;
    case 'special':
      if (event.kind === 'lunge') sfx.lunge();
      break;
    case 'fight':
      sfx.bell();
      break;
    case 'jump':
      sfx.jump();
      break;
    case 'dash':
      sfx.dash();
      break;
    case 'whiff':
      sfx.whiff();
      break;
    default:
      break;
  }
}

function beginMatch(p1Id, p2Id) {
  app.bout = newBout(p1Id, p2Id, createRng((Date.now() % 2147483647) >>> 0));
  app.brain = createBrain(createRng((Date.now() % 2147483647) >>> 0));
  app.screen = 'fight';
  app.paused = false;
  sfx.unlock();
  sfx.startMusic();
}

function goSelect(mode) {
  app.mode = mode;
  app.select = { p1Index: 0, p2Index: 1, p1Locked: false, p2Locked: false };
  app.screen = 'select';
  sfx.unlock();
  sfx.select();
}

function finishSelect() {
  const p1Id = FIGHTER_ORDER[app.select.p1Index];
  const p2Id = app.mode === 'cpu'
    ? FIGHTER_ORDER[1 - app.select.p1Index]
    : FIGHTER_ORDER[app.select.p2Index];
  sfx.confirm();
  beginMatch(p1Id, p2Id);
}

function quitToTitle() {
  app.screen = 'title';
  app.bout = null;
  app.paused = false;
  sfx.stopMusic();
}

function stepTitle() {
  const clicks = controls.consumeClicks();
  if (controls.wasPressed('Digit1')) goSelect('cpu');
  else if (controls.wasPressed('Digit2')) goSelect('versus');
  else if (clicks.length > 0) {
    // Left half of the mode line picks VS CPU, right half picks two players.
    goSelect(clicks[0].x < 640 ? 'cpu' : 'versus');
  }
}

function stepSelect() {
  const sel = app.select;
  if (!sel.p1Locked) {
    if (controls.wasPressed('KeyA')) {
      sel.p1Index = (sel.p1Index + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
      sfx.select();
    }
    if (controls.wasPressed('KeyD')) {
      sel.p1Index = (sel.p1Index + 1) % FIGHTER_ORDER.length;
      sfx.select();
    }
    if (controls.wasPressed('KeyF')) {
      sel.p1Locked = true;
      sfx.confirm();
    }
  }
  if (app.mode === 'versus' && !sel.p2Locked) {
    if (controls.wasPressed('ArrowLeft')) {
      sel.p2Index = (sel.p2Index + FIGHTER_ORDER.length - 1) % FIGHTER_ORDER.length;
      sfx.select();
    }
    if (controls.wasPressed('ArrowRight')) {
      sel.p2Index = (sel.p2Index + 1) % FIGHTER_ORDER.length;
      sfx.select();
    }
    if (controls.wasPressed('Comma')) {
      sel.p2Locked = true;
      sfx.confirm();
    }
  }
  // Clicking a card locks the next free player into that fighter.
  for (const click of controls.consumeClicks()) {
    if (click.y < 120 || click.y > 610) continue;
    const index = click.x < 640 ? 0 : 1;
    if (!sel.p1Locked) {
      sel.p1Index = index;
      sel.p1Locked = true;
      sfx.confirm();
    } else if (app.mode === 'versus' && !sel.p2Locked) {
      sel.p2Index = index;
      sel.p2Locked = true;
      sfx.confirm();
    }
  }
  const ready = app.mode === 'cpu' ? sel.p1Locked : sel.p1Locked && sel.p2Locked;
  if (ready) finishSelect();
  if (controls.wasPressed('Escape')) quitToTitle();
}

function stepFight() {
  if (controls.wasPressed('KeyP')) {
    app.paused = !app.paused;
    return;
  }
  if (controls.wasPressed('Escape')) {
    if (app.paused) quitToTitle();
    else app.paused = true;
    return;
  }
  if (controls.wasPressed('KeyM')) {
    sfx.setMuted(!sfx.isMuted());
    return;
  }
  if (app.paused) return;
  const bout = app.bout;
  if (controls.wasPressed('KeyR')) {
    beginMatch(bout.fighter1.id, bout.fighter2.id);
    return;
  }
  const { p1, p2 } = controls.readInputs();
  const p2Input = app.mode === 'cpu' ? cpuDecide(app.brain, bout, bout.fighter2, bout.fighter1) : p2;
  const events = advanceBout(bout, p1, p2Input);
  for (const event of events) playEventSound(event);
  if (bout.phase === PHASE.MATCH_END && bout.phaseClock === 0) {
    // The match-end screen takes over one step after the last round ends.
    app.screen = 'end';
  }
}

function stepEnd() {
  if (controls.wasPressed('KeyR')) {
    const bout = app.bout;
    beginMatch(bout.fighter1.id, bout.fighter2.id);
  } else if (controls.wasPressed('Escape')) {
    quitToTitle();
  }
  controls.consumeClicks();
}

function stepApp() {
  if (app.screen === 'title') stepTitle();
  else if (app.screen === 'select') stepSelect();
  else if (app.screen === 'fight') stepFight();
  else if (app.screen === 'end') stepEnd();
  // A tap counts on exactly one step: clear whatever this step did not use.
  controls.clearPressed();
}

// --- Staged screenshot mode -----------------------------------------------

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const seed = Number(params.get('seed') ?? SHOT_SEED) || SHOT_SEED;
  const staged = composeShot(shotName, seed);
  app.screen = staged.screen;
  app.bout = staged.bout;
  app.select = { p1Index: 0, p2Index: 1, p1Locked: false, p2Locked: false };
  app.mode = 'versus';
  drawScene(ctx, app);
  window.__shotReady = true;
  window.__app = {
    get screen() {
      return app.screen;
    },
    get match() {
      return app.bout;
    },
    get paused() {
      return app.paused;
    },
  };
} else {
  // --- Live game: fixed-step loop, at most 4 steps a frame. ----------------
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(100, now - last);
    last = now;
    accumulator += elapsed;
    const stepMs = 1000 / 60;
    let steps = 0;
    while (accumulator >= stepMs && steps < 4) {
      accumulator -= stepMs;
      steps += 1;
      app.clock += 1;
      stepApp();
    }
    if (steps === 4) accumulator = 0;
    drawScene(ctx, app);
    requestAnimationFrame(frame);
  }
  window.__app = {
    get screen() {
      return app.screen;
    },
    get match() {
      return app.bout;
    },
    get paused() {
      return app.paused;
    },
  };
  window.__game = app;
  requestAnimationFrame(frame);
}
