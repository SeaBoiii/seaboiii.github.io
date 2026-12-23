/**
 * Three short battles for the portfolio, written in the game's own level format.
 * The game's engine runs them unchanged (public/showcase-assets/ridgefront/engine.js).
 * qa/site.mjs plays each one several ways: whatever visitors train, attacking has to win.
 */
export const units = [
  { id: 'blade', name: 'Swordsman', short: 'Sword', cost: 120, use: 'Fast and cheap' },
  { id: 'archer', name: 'Archer', short: 'Archer', cost: 160, use: 'Long reach' },
  { id: 'shield', name: 'Spearman', short: 'Spear', cost: 230, use: 'Stops riders and beasts' },
  { id: 'lancer', name: 'Camel rider', short: 'Rider', cost: 280, use: 'Rides down archers' },
];

interface Spawn { t: number; spawn: string[]; stance: 'attack'; msg: string; boss?: boolean }
export interface Battle {
  id: string;
  name: string;
  foe: string;
  walls: string;
  alt: string;
  map: string;
  faction: string;
  level: object;
}

const level = (map: string, faction: string, script: Spawn[], relief: { t: number; hero: string; band: string[]; msg: string }, walls = 700) => ({
  id: `portfolio-${map}`, name: map, map, width: 1700, units: units.map(unit => unit.id),
  player: { gold: 700, miners: 4, fortressHp: 1600, start: ['blade', 'blade', 'blade', 'archer', 'archer', 'shield'] },
  enemy: {
    faction, difficulty: 'recruit', units: ['miner', 'blade', 'archer', 'shield'], fortressHp: walls, turret: .6,
    gold: 80, miners: 2, maxMiners: 2, incomeMult: .5, attackRatio: 1.7, minArmy: 5, style: 'none',
    start: ['blade', 'blade', 'blade', 'archer'], script,
  },
  // Help rides in on the hour, or sooner if your walls are failing.
  allies: [{ t: relief.t, playerHp: .45, spawn: [relief.hero, ...relief.band], hero: relief.hero, msg: relief.msg }],
});

export const battles: Battle[] = [
  {
    id: 'ctesiphon', name: 'Plain of Ctesiphon', foe: 'Persians, and a war elephant', walls: 'Persian fortress',
    alt: 'Blue swordsmen, archers and spearmen meet a Persian army and its war elephant at sunset, below the great arch of Ctesiphon',
    map: 'ctesiphon', faction: 'persian',
    level: level('ctesiphon', 'persian',
      [{ t: 28, spawn: ['elephant', 'blade'], stance: 'attack', msg: 'A war elephant! Spearmen hold it, and arrows bring it down.' }],
      { t: 70, hero: 'qaqa', band: ['lancer', 'lancer'], msg: 'Al-Qa’qa’ ibn Amr rides in to help you.' }),
  },
  {
    id: 'embers', name: 'Harrat of Embers', foe: 'Outlaws, and a fire djinn', walls: 'Outlaw stronghold',
    alt: 'Blue soldiers face the Ifrit, a horned fire djinn with a great blade, on black lava fields under a burning crater',
    map: 'cinder', faction: 'ember',
    level: level('cinder', 'ember',
      [
        { t: 16, spawn: ['storm'], stance: 'attack', msg: 'A kahin joins them. His lightning leaps from man to man.' },
        { t: 30, spawn: ['warlord'], stance: 'attack', msg: 'The Ifrit takes the field! Shoot it before it reaches your line.', boss: true },
      ],
      { t: 56, hero: 'khalid', band: ['lancer', 'lancer', 'archer', 'archer'], msg: 'Khalid ibn al-Walid rides in to help you.' }, 600),
  },
  {
    id: 'snows', name: 'Taurus Snows', foe: 'Romans, and armoured riders', walls: 'Roman fortress',
    alt: 'Blue soldiers hold a snowy mountain pass against Roman spearmen and riders in full armour',
    map: 'frostmere', faction: 'byzantine',
    level: level('frostmere', 'byzantine',
      [
        { t: 26, spawn: ['lancer', 'lancer', 'lancer'], stance: 'attack', msg: 'Cataphracts, out of the snow! Spearmen break a charge.' },
        { t: 52, spawn: ['lancer', 'lancer'], stance: 'attack', msg: 'More riders are coming down the pass.' },
      ],
      { t: 74, hero: 'khawlah', band: ['lancer', 'lancer'], msg: 'Khawlah bint al-Azwar rides in to help you.' }),
  },
];
