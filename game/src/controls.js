// Ember Clash — keyboard and mouse for both players on one keyboard. The
// module turns raw key events into per-player input frames: held directions
// plus edge-triggered presses (jump/punch/kick/special/dash) that the bout
// consumes exactly once. Double-tapping a direction also dashes. Clicks are
// reported in the canvas's 1280x720 logical coordinates for the menus.
const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  punch: 'KeyF',
  kick: 'KeyG',
  special: 'KeyH',
  dash: 'KeyE',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  punch: 'Comma',
  kick: 'Period',
  special: 'Slash',
  dash: 'ShiftLeft',
  dashAlt: 'ShiftRight',
};

const DOUBLE_TAP_MS = 230;

function emptyFrame() {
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

export function createControls(canvas) {
  const down = new Set();
  const pressed = new Set();
  const lastTap = new Map();
  let clickQueue = [];
  let attached = false;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(event) {
    const gameKeys = [
      'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyE',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period',
      'Slash', 'ShiftLeft', 'ShiftRight', 'Digit1', 'Digit2', 'KeyP', 'KeyM',
      'KeyR', 'Enter', 'Escape', 'Space',
    ];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    // Double-tap a move direction to dash that way.
    const dashDirs = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'];
    if (dashDirs.includes(event.code)) {
      const now = performance.now();
      const prev = lastTap.get(event.code) ?? -9999;
      if (now - prev < DOUBLE_TAP_MS) pressed.add(`dash:${event.code}`);
      lastTap.set(event.code, now);
    }
  }

  function onKeyUp(event) {
    down.delete(event.code);
  }

  function onMouseDown(event) {
    clickQueue.push(toLogical(event.clientX, event.clientY));
  }

  function onBlur() {
    down.clear();
    pressed.clear();
  }

  function frameFor(keys) {
    const frame = emptyFrame();
    frame.left = down.has(keys.left);
    frame.right = down.has(keys.right);
    frame.jump = down.has(keys.jump);
    frame.block = down.has(keys.block);
    frame.punch = down.has(keys.punch);
    frame.kick = down.has(keys.kick);
    frame.special = down.has(keys.special);
    frame.dash = down.has(keys.dash) || (keys.dashAlt ? down.has(keys.dashAlt) : false);
    frame.jumpPressed = pressed.has(keys.jump);
    frame.punchPressed = pressed.has(keys.punch);
    frame.kickPressed = pressed.has(keys.kick);
    frame.specialPressed = pressed.has(keys.special);
    frame.dashPressed =
      pressed.has(keys.dash) ||
      (keys.dashAlt ? pressed.has(keys.dashAlt) : false) ||
      pressed.has(`dash:${keys.left}`) ||
      pressed.has(`dash:${keys.right}`);
    return frame;
  }

  return {
    attach() {
      if (attached) return;
      attached = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousedown', onMouseDown);
      window.addEventListener('blur', onBlur);
    },
    // One input frame per player. Reading a frame consumes that frame's edge
    // presses, so a tap fires on exactly one bout step.
    readInputs() {
      const p1 = frameFor(P1_KEYS);
      const p2 = frameFor(P2_KEYS);
      pressed.clear();
      return { p1, p2 };
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    // Drop every edge press not yet consumed, so a tap on one screen can
    // never leak into the next screen's input.
    clearPressed() {
      pressed.clear();
    },
    consumeClicks() {
      const clicks = clickQueue;
      clickQueue = [];
      return clicks;
    },
    isDown(code) {
      return down.has(code);
    },
  };
}
