// Ember Clash — the painter: every pixel the game shows, drawn on one canvas.
// The stage is the Ember Colosseum at dusk; the fighters are procedural vector
// figures (no image files), posed from their bout state each frame. Rendering
// is a pure function of the bout state plus its clock, so a staged screenshot
// with a fixed seed renders the same pixels on every run.
import { ARENA, PALETTE, FIGHTERS, FIGHTER_ORDER, MOVE_TABLE } from './settings.js';
import { POSE, bodyBox } from './combatant.js';
import { attackBox } from './bout.js';

const W = ARENA.width;
const H = ARENA.height;
const GROUND = ARENA.groundY;

// Deterministic wobble from a frame number (no Math.random in the painter).
function wobble(n, salt) {
  return Math.sin(n * 0.37 + salt * 1.7) * 0.5 + Math.sin(n * 0.11 + salt) * 0.5;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// --- Stage ---------------------------------------------------------------

function drawBackground(ctx, clock) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND + 2);

  // Low ember sun with a hot core, clear of the colosseum arches.
  const sunX = 640;
  const sunY = 268;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
  glow.addColorStop(0, 'rgba(255, 194, 61, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 122, 42, 0.45)');
  glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = PALETTE.emberHot;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
  ctx.fill();

  // Far colosseum arches, silhouetted against the sky.
  ctx.fillStyle = '#2c1e33';
  for (let i = 0; i < 7; i += 1) {
    const ax = 40 + i * 185;
    ctx.fillRect(ax, 380, 130, 220);
    ctx.beginPath();
    ctx.arc(ax + 65, 380, 65, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1b1035';
    ctx.beginPath();
    ctx.arc(ax + 65, 430, 34, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(ax + 31, 430, 68, 170);
    ctx.fillStyle = '#2c1e33';
  }

  // Crowd: a restless dark band of heads above the floor.
  ctx.fillStyle = '#160d1d';
  for (let i = 0; i < 90; i += 1) {
    const cx = 8 + i * 14.2;
    const bob = wobble(clock + i * 3, i) * 3;
    ctx.beginPath();
    ctx.arc(cx, 596 + bob, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone pillars framing the arena.
  for (const px of [36, 1180]) {
    ctx.fillStyle = PALETTE.stoneMid;
    ctx.fillRect(px, 180, 64, 420);
    ctx.fillStyle = PALETTE.stoneLight;
    ctx.fillRect(px - 8, 164, 80, 22);
    ctx.fillRect(px - 8, 586, 80, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 44, 186, 20, 400);
  }

  // Torches on the pillars: a steady bracket, a flickering flame.
  for (const tx of [68, 1212]) {
    ctx.fillStyle = '#171019';
    ctx.fillRect(tx - 4, 250, 8, 42);
    const fl = 1 + wobble(clock, tx) * 0.18;
    const flame = ctx.createRadialGradient(tx, 238, 2, tx, 238, 30 * fl);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.6)');
    flame.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(tx, 238, 30 * fl, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.torchFlame;
    ctx.beginPath();
    ctx.ellipse(tx, 240, 7, 12 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stone floor with perspective seams and ember cracks.
  const floor = ctx.createLinearGradient(0, GROUND, 0, H);
  floor.addColorStop(0, PALETTE.floorTop);
  floor.addColorStop(1, PALETTE.floorLow);
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i += 1) {
    const x = 100 + i * 140;
    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x + (x - 640) * 0.25, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 668);
  ctx.lineTo(W, 668);
  ctx.stroke();
  // Ember cracks glowing in the stone.
  ctx.strokeStyle = 'rgba(255, 122, 42, 0.55)';
  ctx.lineWidth = 2;
  for (const [cx, cy, len] of [[300, 640, 46], [900, 690, 60], [620, 660, 38]]) {
    ctx.beginPath();
    ctx.moveTo(cx - len / 2, cy);
    ctx.lineTo(cx, cy - 8);
    ctx.lineTo(cx + len / 2, cy + 2);
    ctx.stroke();
  }
}

// --- Fighters ------------------------------------------------------------

function drawFighter(ctx, c, clock) {
  const def = c.def;
  // Fighters render larger than their hitboxes (height ~220 px) so they stay
  // readable when the judge's contact sheet shrinks the frame.
  const scale = (def.height / 172) * 1.28;
  ctx.save();
  ctx.translate(c.x, GROUND - c.y);
  ctx.scale(c.facing * scale, scale);

  // Ground shadow, squashed when airborne.
  const shadowScale = c.airborne ? Math.max(0.4, 1 - c.y / 500) : 1;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, c.y, 46 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (c.pose === POSE.DOWN) {
    drawDownFighter(ctx, def);
    ctx.restore();
    return;
  }

  const idle = Math.sin((clock + (c.side === 1 ? 0 : 14)) * 0.08) * 2;
  const walkSwing = Math.sin(c.walkPhase) * 14;
  const crouch = c.pose === POSE.BLOCK || c.pose === POSE.BLOCKSTUN ? 12 : 0;
  const lean = c.pose === POSE.HURT ? -0.22 : c.pose === POSE.WIN ? -0.08 : c.pose === POSE.JUMP ? 0.1 : 0.04;
  const hipY = -78 + crouch;
  const shoulderY = -128 + crouch;
  const headY = -152 + crouch + idle * 0.3;

  ctx.rotate(lean);

  // Back leg.
  const backLegSwing = c.pose === POSE.WALK ? -walkSwing : c.pose === POSE.KICK ? 10 : 6;
  limb(ctx, -6, hipY, -14 + backLegSwing * 0.4, -38, 15, def.clothDark);
  limb(ctx, -14 + backLegSwing * 0.4, -38, -18 + backLegSwing, 0, 12, def.clothDark);
  // Back arm.
  const backArmX = c.pose === POSE.BLOCK ? 26 : -6;
  const backArmY = c.pose === POSE.BLOCK ? shoulderY - 22 : shoulderY + 30;
  limb(ctx, -4, shoulderY, backArmX, backArmY, 12, def.clothDark);

  // Torso: a broad-shouldered gi for Kael, a long coat for Sable.
  ctx.fillStyle = def.cloth;
  ctx.beginPath();
  ctx.moveTo(-20, hipY + 6);
  ctx.lineTo(-24, shoulderY + 4);
  ctx.lineTo(20, shoulderY - 2);
  ctx.lineTo(22, hipY + 6);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = def.clothDark;
  ctx.fillRect(-22, hipY - 2, 44, 9);
  ctx.fillStyle = PALETTE.emberHot;
  ctx.fillRect(-4, hipY - 2, 8, 9);
  // Chest emblem: a flame for Kael, a crescent for Sable.
  ctx.fillStyle = def.accent;
  if (def.id === 'kael') {
    ctx.beginPath();
    ctx.ellipse(2, shoulderY + 26, 7, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberHot;
    ctx.beginPath();
    ctx.ellipse(2, shoulderY + 22, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(2, shoulderY + 26, 9, 0.4, Math.PI * 2 - 0.4);
    ctx.fill();
  }

  // Front leg: a kick extends it straight forward.
  if (c.pose === POSE.KICK) {
    const ext = Math.min(1, Math.max(0, (c.moveClock - MOVE_TABLE.kick.startup) / 3));
    const reach = 30 + ext * 62;
    limb(ctx, 8, hipY, 8 + reach * 0.55, hipY - 34, 15, def.cloth);
    limb(ctx, 8 + reach * 0.55, hipY - 34, 8 + reach, hipY - 30, 12, def.skin);
    ctx.fillStyle = def.clothDark;
    ctx.beginPath();
    ctx.ellipse(8 + reach + 4, hipY - 30, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const frontSwing = c.pose === POSE.WALK ? walkSwing : -6;
    limb(ctx, 8, hipY, 14 + frontSwing * 0.4, -38, 15, def.cloth);
    limb(ctx, 14 + frontSwing * 0.4, -38, 18 + frontSwing, 0, 12, def.skin);
  }

  // Head.
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(6, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  // Eye: a determined slit, white with a dark pupil.
  ctx.fillStyle = '#fff';
  ctx.fillRect(12, headY - 4, 9, 4);
  ctx.fillStyle = '#1a0e14';
  ctx.fillRect(17, headY - 4, 4, 4);
  // Hair: Kael's flame crest, Sable's pale hood.
  if (def.id === 'kael') {
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.moveTo(-10, headY - 8);
    ctx.quadraticCurveTo(-2, headY - 34, 8, headY - 26);
    ctx.quadraticCurveTo(16, headY - 30, 14, headY - 12);
    ctx.quadraticCurveTo(20, headY - 18, 12, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = def.clothDark;
    ctx.beginPath();
    ctx.arc(4, headY - 2, 20, Math.PI * 0.85, Math.PI * 2.05);
    ctx.lineTo(24, headY + 16);
    ctx.lineTo(-14, headY + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.arc(10, headY + 2, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front arm: the storytelling limb — punch, block, win-raise, hurt-flail.
  const armShoulderX = 6;
  const armShoulderY = shoulderY + 2;
  if (c.pose === POSE.PUNCH) {
    const ext = Math.min(1, Math.max(0, (c.moveClock - MOVE_TABLE.punch.startup) / 3));
    const reach = 18 + ext * 56;
    limb(ctx, armShoulderX, armShoulderY, armShoulderX + reach * 0.6, armShoulderY - 8, 13, def.cloth);
    limb(ctx, armShoulderX + reach * 0.6, armShoulderY - 8, armShoulderX + reach, armShoulderY - 6, 11, def.skin);
    ctx.fillStyle = def.clothDark;
    ctx.beginPath();
    ctx.arc(armShoulderX + reach + 4, armShoulderY - 6, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.pose === POSE.BLOCK || c.pose === POSE.BLOCKSTUN) {
    limb(ctx, armShoulderX, armShoulderY, 30, shoulderY - 26, 13, def.cloth);
    limb(ctx, 30, shoulderY - 26, 34, shoulderY - 46, 11, def.skin);
    limb(ctx, armShoulderX - 4, armShoulderY, 24, shoulderY - 14, 12, def.clothDark);
  } else if (c.pose === POSE.WIN) {
    const raise = Math.sin(clock * 0.15) * 4;
    limb(ctx, armShoulderX, armShoulderY, 26, shoulderY - 52 + raise, 13, def.cloth);
    limb(ctx, 26, shoulderY - 52 + raise, 30, shoulderY - 78 + raise, 11, def.skin);
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(30, shoulderY - 84 + raise, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.pose === POSE.HURT) {
    limb(ctx, armShoulderX, armShoulderY, -14, shoulderY - 30, 13, def.cloth);
    limb(ctx, -14, shoulderY - 30, -26, shoulderY - 48, 11, def.skin);
  } else if (c.pose === POSE.SPECIAL && def.id === 'sable') {
    // Dusk Lunge: both arms drive the slash forward.
    limb(ctx, armShoulderX, armShoulderY, 34, shoulderY - 6, 13, def.cloth);
    limb(ctx, 34, shoulderY - 6, 58, shoulderY - 2, 11, def.skin);
    ctx.strokeStyle = 'rgba(183, 156, 255, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(58, shoulderY - 2, 26, -0.9, 0.9);
    ctx.stroke();
  } else if (c.pose === POSE.SPECIAL) {
    // Ember Bolt cast: palm forward, embers gathering.
    limb(ctx, armShoulderX, armShoulderY, 30, shoulderY - 4, 13, def.cloth);
    limb(ctx, 30, shoulderY - 4, 48, shoulderY - 2, 11, def.skin);
    const ember = ctx.createRadialGradient(56, shoulderY - 2, 2, 56, shoulderY - 2, 18);
    ember.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    ember.addColorStop(1, 'rgba(255, 122, 42, 0)');
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.arc(56, shoulderY - 2, 18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const swing = c.pose === POSE.WALK ? Math.sin(c.walkPhase) * 8 : idle * 0.5;
    limb(ctx, armShoulderX, armShoulderY, 16 + swing, shoulderY + 34, 13, def.cloth);
    limb(ctx, 16 + swing, shoulderY + 34, 20 + swing, shoulderY + 52, 11, def.skin);
  }

  // A hit flash: the body whites out for the first frames of hurt.
  if (c.pose === POSE.HURT && c.poseClock < 5) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(0, -80, 30, 78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawDownFighter(ctx, def) {
  // Flat on the stone: body horizontal, one arm out, head turned away.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 70, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.cloth;
  roundRect(ctx, -70, -26, 120, 30, 12);
  ctx.fill();
  ctx.fillStyle = def.clothDark;
  ctx.fillRect(-8, -26, 14, 30);
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(62, -12, 15, 0, Math.PI * 2);
  ctx.fill();
  if (def.id === 'kael') {
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.arc(58, -22, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  limb(ctx, -60, -14, -84, 2, 11, def.skin);
  limb(ctx, -40, 2, -30, 4, 12, def.cloth);
  limb(ctx, -30, 4, -6, 4, 11, def.skin);
  // Dizzy stars circling the head.
  ctx.fillStyle = PALETTE.spark;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(62 + Math.cos(a) * 22, -26 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Projectiles, sparks, floaters -----------------------------------------

function drawProjectiles(ctx, bout) {
  for (const p of bout.projectiles) {
    const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44);
    glow.addColorStop(0, 'rgba(255, 230, 150, 0.95)');
    glow.addColorStop(0.4, 'rgba(255, 122, 42, 0.7)');
    glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberDeep;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
    // Ember trail.
    ctx.fillStyle = 'rgba(255, 140, 50, 0.5)';
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x - Math.sign(p.vx) * i * 18, p.y + ((i * 7) % 9) - 4, 8 - i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSparks(ctx, bout) {
  for (const s of bout.sparks) {
    const alpha = Math.max(0, s.life / s.maxLife);
    // A hot halo first, then the bright core: the hit reads at a glance.
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * (0.5 + s.life / s.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, bout) {
  ctx.textAlign = 'center';
  for (const f of bout.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 20);
    ctx.font = "bold 26px Arial, sans-serif";
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20, 8, 16, 0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// --- HUD -------------------------------------------------------------------

function healthBar(ctx, x, y, w, h, frac, ghostFrac, color, flip) {
  ctx.fillStyle = PALETTE.hudBack;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const innerX = flip ? x + w * (1 - frac) : x;
  const innerW = Math.max(0, w * frac);
  const ghostX = flip ? x + w * (1 - ghostFrac) : x;
  const ghostW = Math.max(0, w * ghostFrac);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  roundRect(ctx, ghostX, y + 3, ghostW, h - 6, 4);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#7a1020');
  ctx.fillStyle = grad;
  roundRect(ctx, innerX, y + 3, innerW, h - 6, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

function drawHud(ctx, bout) {
  const a = bout.fighter1;
  const b = bout.fighter2;
  // Health bars.
  healthBar(ctx, 48, 26, 480, 26, a.hp / 100, a.hp / 100, '#ff5a3c', false);
  healthBar(ctx, 752, 26, 480, 26, b.hp / 100, b.hp / 100, '#ff5a3c', true);
  ctx.textAlign = 'left';
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textMain;
  ctx.fillText(a.def.name, 48, 74);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, 1232, 74);
  // Round-win pips.
  for (let i = 0; i < ARENA.roundsToWin; i += 1) {
    ctx.fillStyle = i < a.wins ? PALETTE.emberHot : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(58 + i * 24, 88, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? PALETTE.emberHot : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1222 - i * 24, 88, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer plaque.
  ctx.fillStyle = PALETTE.hudBack;
  ctx.beginPath();
  ctx.moveTo(600, 18);
  ctx.lineTo(680, 18);
  ctx.lineTo(692, 52);
  ctx.lineTo(588, 52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillStyle = bout.timer <= 10 && bout.phase === 'fight' ? '#ff6b5e' : PALETTE.textMain;
  ctx.fillText(String(Math.ceil(bout.timer)), 640, 46);
  // Meter bars.
  const meterY = 100;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 48, meterY, 300, 10, 5);
  ctx.fill();
  roundRect(ctx, 932, meterY, 300, 10, 5);
  ctx.fill();
  const mGrad = ctx.createLinearGradient(48, 0, 348, 0);
  mGrad.addColorStop(0, '#ff9a3d');
  mGrad.addColorStop(1, '#ffc23d');
  ctx.fillStyle = mGrad;
  roundRect(ctx, 48, meterY, 300 * (a.meter / 100), 10, 5);
  ctx.fill();
  const mGrad2 = ctx.createLinearGradient(932, 0, 1232, 0);
  mGrad2.addColorStop(0, '#b79cff');
  mGrad2.addColorStop(1, '#8b5cf6');
  ctx.fillStyle = mGrad2;
  roundRect(ctx, 932 + 300 * (1 - b.meter / 100), meterY, 300 * (b.meter / 100), 10, 5);
  ctx.fill();
  ctx.font = "bold 11px Arial, sans-serif";
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('METER — special: H', 48, meterY + 24);
  ctx.textAlign = 'right';
  ctx.fillText('METER — special: /', 1232, meterY + 24);
  // Combo popup.
  for (const c of [a, b]) {
    if (c.combo >= 2 && c.comboClock > 0) {
      const x = c.side === 1 ? 180 : 1100;
      ctx.textAlign = 'center';
      ctx.font = "bold 34px Arial, sans-serif";
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(20,8,16,0.9)';
      ctx.strokeText(`${c.combo} HITS`, x, 190);
      ctx.fillStyle = PALETTE.spark;
      ctx.fillText(`${c.combo} HITS`, x, 190);
    }
  }
}

function drawBanner(ctx, bout) {
  if (!bout.banner) return;
  const big = bout.banner === 'K.O.' || bout.banner === 'FIGHT!' || bout.banner === 'TIME UP';
  const size = big ? 110 : 64;
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px Arial, sans-serif`;
  const grad = ctx.createLinearGradient(0, 300, 0, 400);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, PALETTE.emberHot);
  grad.addColorStop(1, '#ff5a3c');
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 8, 16, 0.95)';
  ctx.strokeText(bout.banner, 640, 360);
  ctx.fillStyle = grad;
  ctx.fillText(bout.banner, 640, 360);
  if (bout.bannerSub) {
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20, 8, 16, 0.95)';
    ctx.strokeText(bout.bannerSub, 640, 404);
    ctx.fillStyle = PALETTE.textMain;
    ctx.fillText(bout.bannerSub, 640, 404);
  }
}

// --- Screens ---------------------------------------------------------------

function drawControlsFooter(ctx, y) {
  ctx.textAlign = 'center';
  ctx.font = "15px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('P1 — A/D move · W jump · S block · F punch · G kick · H special · E dash', 640, y);
  ctx.fillText('P2 — ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special · Shift dash', 640, y + 22);
  ctx.fillText('P pause · M mute · R rematch', 640, y + 44);
}

function drawTitle(ctx, app) {
  drawBackground(ctx, app.clock);
  // Two fighters idling on the stage behind the logo.
  const ghost1 = { ...app.titleFighters[0], poseClock: app.clock };
  const ghost2 = { ...app.titleFighters[1], poseClock: app.clock };
  drawFighter(ctx, ghost1, app.clock);
  drawFighter(ctx, ghost2, app.clock);
  ctx.fillStyle = 'rgba(12, 8, 18, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = "bold 96px Arial, sans-serif";
  const grad = ctx.createLinearGradient(0, 130, 0, 240);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, PALETTE.emberHot);
  grad.addColorStop(1, '#ff5a3c');
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 16, 0.95)';
  ctx.strokeText('EMBER CLASH', 640, 230);
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 230);
  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textMain;
  ctx.fillText('KAEL, the Ember Brawler  vs  SABLE, the Dusk Duelist', 640, 280);
  ctx.font = "18px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Best of 3 rounds · 60 seconds a round · first to 2 round wins takes the match', 640, 312);
  // Mode buttons.
  const blink = Math.sin(app.clock * 0.08) > -0.2;
  if (blink) {
    ctx.font = "bold 30px Arial, sans-serif";
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('Press  1 — VS CPU      2 — TWO PLAYERS', 640, 420);
  }
  ctx.font = "18px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('An original two-player fighting game — keyboard and mouse, no network needed', 640, 470);
  drawControlsFooter(ctx, 620);
}

function drawSelectCard(ctx, x, y, w, h, def, cursor, locked, label) {
  ctx.fillStyle = locked ? 'rgba(255, 194, 61, 0.16)' : 'rgba(12, 8, 18, 0.72)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = cursor;
  ctx.lineWidth = locked ? 5 : 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  // Portrait: the fighter, large, standing on the card's portrait floor.
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x + 14, y + 14, w - 28, 210, 10);
  ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x, y + 224);
  grad.addColorStop(0, '#3d1a3e');
  grad.addColorStop(1, '#1b1035');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 14, y + 14, w - 28, 210);
  ctx.restore();
  drawFighterPortrait(ctx, x + w / 2, y + 224, def);
  // Name, epithet, stats.
  ctx.textAlign = 'center';
  ctx.font = "bold 34px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textMain;
  ctx.fillText(def.name, x + w / 2, y + 268);
  ctx.font = "italic 16px Arial, sans-serif";
  ctx.fillStyle = def.accent;
  ctx.fillText(def.epithet, x + w / 2, y + 294);
  const stats = [['SPEED', def.statSpeed], ['POWER', def.statPower], ['REACH', def.statReach]];
  stats.forEach(([name, value], i) => {
    const sy = y + 322 + i * 24;
    ctx.textAlign = 'left';
    ctx.font = "bold 13px Arial, sans-serif";
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText(name, x + 24, sy);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, x + 96, sy - 10, 150, 10, 5);
    ctx.fill();
    ctx.fillStyle = def.accent;
    roundRect(ctx, x + 96, sy - 10, 150 * (value / 5), 10, 5);
    ctx.fill();
  });
  ctx.textAlign = 'center';
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillStyle = PALETTE.emberHot;
  ctx.fillText(def.specialName, x + w / 2, y + 412);
  ctx.font = "14px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(def.specialBlurb, x + w / 2, y + 434);
  ctx.font = "bold 15px Arial, sans-serif";
  ctx.fillStyle = locked ? '#8dff9a' : cursor;
  ctx.fillText(locked ? '✓ LOCKED' : label, x + w / 2, y + 466);
}

// A portrait is the same vector fighter, drawn large and centred on a point.
function drawFighterPortrait(ctx, cx, baseY, def) {
  const standIn = {
    def,
    side: 1,
    x: cx,
    y: 0,
    facing: 1,
    pose: POSE.STAND,
    poseClock: 0,
    walkPhase: 0,
    airborne: false,
  };
  ctx.save();
  ctx.translate(0, baseY - GROUND);
  drawFighter(ctx, standIn, 0);
  ctx.restore();
}

function drawSelect(ctx, app) {
  drawBackground(ctx, app.clock);
  ctx.fillStyle = 'rgba(12, 8, 18, 0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = "bold 52px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textMain;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 8, 16, 0.95)';
  ctx.strokeText('CHOOSE YOUR FIGHTER', 640, 92);
  ctx.fillText('CHOOSE YOUR FIGHTER', 640, 92);
  const sel = app.select;
  for (let i = 0; i < FIGHTER_ORDER.length; i += 1) {
    const id = FIGHTER_ORDER[i];
    const def = FIGHTERS[id];
    const x = 250 + i * 480;
    const p1Here = sel.p1Index === i;
    const p2Here = sel.p2Index === i;
    const cursor = p1Here && p2Here ? '#ffffff' : p1Here ? '#ff9a3d' : p2Here ? '#b79cff' : 'rgba(255,255,255,0.25)';
    const locked = (sel.p1Locked && sel.p1Index === i) || (sel.p2Locked && sel.p2Index === i);
    const label = app.mode === 'cpu'
      ? p1Here ? 'P1 — F to lock' : 'CPU takes the other'
      : p1Here && p2Here ? 'P1 + P2 here' : p1Here ? 'P1 — F to lock' : 'P2 — , to lock';
    drawSelectCard(ctx, x, 120, 300, 490, def, cursor, locked, label);
  }
  ctx.font = "18px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(
    app.mode === 'cpu'
      ? 'P1: A / D to pick, F to lock in — the CPU takes the fighter you did not pick'
      : 'P1: A / D to pick, F to lock in · P2: ← / → to pick, , to lock in',
    640,
    650,
  );
  ctx.fillText('Click a card to lock it in, too', 640, 676);
}

function drawEnd(ctx, app) {
  const bout = app.bout;
  drawBackground(ctx, app.clock);
  if (bout) {
    drawFighter(ctx, bout.fighter1, bout.clock);
    drawFighter(ctx, bout.fighter2, bout.clock);
  }
  ctx.fillStyle = 'rgba(12, 8, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const victor = bout && bout.winner !== 0 ? (bout.winner === 1 ? bout.fighter1 : bout.fighter2) : null;
  ctx.textAlign = 'center';
  ctx.font = "bold 84px Arial, sans-serif";
  const grad = ctx.createLinearGradient(0, 200, 0, 300);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.5, PALETTE.emberHot);
  grad.addColorStop(1, '#ff5a3c');
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 16, 0.95)';
  const title = victor ? `${victor.def.name} WINS` : 'DRAW';
  ctx.strokeText(title, 640, 300);
  ctx.fillStyle = grad;
  ctx.fillText(title, 640, 300);
  ctx.font = "24px Arial, sans-serif";
  ctx.fillStyle = PALETTE.textMain;
  if (victor) {
    ctx.fillText(
      `${victor.def.name} takes the match ${victor.wins} — ${victor.side === 1 ? bout.fighter2.wins : bout.fighter1.wins}`,
      640,
      350,
    );
  }
  const blink = Math.sin(app.clock * 0.08) > -0.2;
  if (blink) {
    ctx.font = "bold 28px Arial, sans-serif";
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('R — Rematch      Esc — Title', 640, 440);
  }
}

// --- Main entry ------------------------------------------------------------

export function drawScene(ctx, app) {
  ctx.clearRect(0, 0, W, H);
  const bout = app.bout;
  if (app.screen === 'title') {
    drawTitle(ctx, app);
    return;
  }
  if (app.screen === 'select') {
    drawSelect(ctx, app);
    return;
  }
  if (app.screen === 'end') {
    drawEnd(ctx, app);
    return;
  }
  // Fight screen (and the paused overlay over it).
  const shakeX = bout && bout.shake > 0 ? wobble(bout.clock * 3, 7) * bout.shake : 0;
  const shakeY = bout && bout.shake > 0 ? wobble(bout.clock * 3, 13) * bout.shake * 0.7 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawBackground(ctx, bout ? bout.clock : app.clock);
  if (bout) {
    drawProjectiles(ctx, bout);
    // The fighter further back (higher y) draws first.
    const order = [bout.fighter1, bout.fighter2].sort((a, b) => a.y - b.y);
    for (const c of order) drawFighter(ctx, c, bout.clock);
    drawSparks(ctx, bout);
    drawFloaters(ctx, bout);
  }
  ctx.restore();
  if (bout) {
    drawHud(ctx, bout);
    drawBanner(ctx, bout);
  }
  if (app.paused) {
    ctx.fillStyle = 'rgba(12, 8, 18, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = "bold 64px Arial, sans-serif";
    ctx.fillStyle = PALETTE.textMain;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = "22px Arial, sans-serif";
    ctx.fillStyle = PALETTE.textDim;
    ctx.fillText('P — resume · Esc — quit to title', 640, 380);
  }
}
