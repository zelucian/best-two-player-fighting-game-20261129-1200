// Ember Clash — settings: arena geometry, palette, fighter definitions and move data.
// Every number the bout engine and the painter share lives here, so tuning the
// match-up means editing one table, not hunting through the engine.
export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 600,
  leftWall: 60,
  rightWall: 1220,
  gravity: 2100,
  jumpSpeed: 800,
  roundSeconds: 60,
  roundsToWin: 2,
  stepSeconds: 1 / 60,
};

export const PALETTE = {
  skyTop: '#1b1035',
  skyMid: '#3d1a3e',
  skyLow: '#7a2d1e',
  emberGlow: '#ff7a2a',
  emberHot: '#ffc23d',
  emberDeep: '#c33d12',
  stoneDark: '#241d2e',
  stoneMid: '#3a2f47',
  stoneLight: '#5a4a68',
  floorTop: '#4a3648',
  floorLow: '#241a26',
  torchFlame: '#ffb347',
  hudBack: 'rgba(12, 8, 18, 0.72)',
  hudEdge: '#ffb347',
  textMain: '#fff3e0',
  textDim: '#c9b8d6',
  kaelSkin: '#e8a06a',
  kaelCloth: '#ff6b2c',
  kaelClothDark: '#a83212',
  kaelHair: '#ffd23d',
  sableSkin: '#d9c2e8',
  sableCloth: '#8b5cf6',
  sableClothDark: '#4c2a9e',
  sableHair: '#e9e4ff',
  spark: '#ffe066',
  chip: '#9fb7ff',
};

// A move is one row of the fighting-game frame table: how long before it can
// hit, how long the hitbox lives, how long you are stuck afterwards, and what
// it does when it lands. Punch is quick and short; kick is slow, long, heavy.
export const MOVE_TABLE = {
  punch: { startup: 6, active: 4, recover: 10, reach: 82, height: 34, damage: 0, stun: 14, push: 130, hitstop: 4, lunge: 26 },
  kick: { startup: 10, active: 5, recover: 16, reach: 112, height: 40, damage: 0, stun: 20, push: 280, hitstop: 6, lunge: 34 },
  lungeSlash: { startup: 4, active: 10, recover: 14, reach: 96, height: 46, damage: 14, stun: 24, push: 320, hitstop: 7, lunge: 0 },
};

export const FIGHTERS = {
  kael: {
    id: 'kael',
    name: 'KAEL',
    epithet: 'The Ember Brawler',
    blurb: 'A forge-born brawler who answers every blow with fire.',
    speed: 268,
    punchDamage: 6,
    kickDamage: 10,
    specialName: 'EMBER BOLT',
    specialBlurb: 'A fireball that crosses the whole arena.',
    specialCost: 40,
    specialCooldown: 1.5,
    projectileSpeed: 560,
    projectileDamage: 12,
    skin: PALETTE.kaelSkin,
    cloth: PALETTE.kaelCloth,
    clothDark: PALETTE.kaelClothDark,
    hair: PALETTE.kaelHair,
    accent: '#ff9a3d',
    height: 172,
    width: 62,
    weight: 1.0,
    statSpeed: 4,
    statPower: 3,
    statReach: 3,
  },
  sable: {
    id: 'sable',
    name: 'SABLE',
    epithet: 'The Dusk Duelist',
    blurb: 'A patient duelist whose blade only moves when it will land.',
    speed: 242,
    punchDamage: 8,
    kickDamage: 13,
    specialName: 'DUSK LUNGE',
    specialBlurb: 'A shadow dash that slashes straight through the foe.',
    specialCost: 40,
    specialCooldown: 1.5,
    projectileSpeed: 0,
    projectileDamage: 14,
    skin: PALETTE.sableSkin,
    cloth: PALETTE.sableCloth,
    clothDark: PALETTE.sableClothDark,
    hair: PALETTE.sableHair,
    accent: '#b79cff',
    height: 178,
    width: 56,
    weight: 0.92,
    statSpeed: 3,
    statPower: 5,
    statReach: 4,
  },
};

export const FIGHTER_ORDER = ['kael', 'sable'];

// How much meter a hit is worth, and the chip a blocked blow still deals.
export const METER = { onDeal: 9, onTake: 5, onBlock: 3, specialCost: 40 };
export const CHIP_RATE = 0.15;

export const SHOT_SEED = 7;
