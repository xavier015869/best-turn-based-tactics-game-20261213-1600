// Unit classes: four heroes with distinct tactical roles, four enemy kinds
// and a boss. Stats are tuned so positioning (cover, height, range bands)
// matters more than raw numbers: a Ranger outranges a Brute but folds if
// caught, the Vanguard trades blows, the Arcanist deletes clusters, and the
// Warden keeps the line alive.

export const CLASSES = {
  vanguard: {
    name: 'Vanguard', role: 'Melee tank', side: 'hero',
    hp: 38, move: 4, range: [1, 1], atk: 12, def: 4, init: 6,
    color: '#e8a33c', trim: '#7a4a16', cloak: '#8e2438', skin: '#e8b48a', hair: '#4a2c14',
    weapon: 'sword', shield: true,
    ability: {
      id: 'bash', name: 'Shield Bash', icon: '◈', cooldown: 3, range: [1, 1],
      desc: 'Heavy blow (+4 dmg) that knocks the target back one tile.',
    },
    blurb: 'Front line. Holds chokepoints, shoves brutes off cliffs of position.',
  },
  ranger: {
    name: 'Ranger', role: 'Longbow skirmisher', side: 'hero',
    hp: 25, move: 5, range: [2, 3], atk: 10, def: 2, init: 9,
    color: '#4ab86a', trim: '#1f5c36', cloak: '#2c6e46', skin: '#c98a5a', hair: '#1c1426',
    weapon: 'bow', shield: false,
    ability: {
      id: 'pierce', name: 'Piercing Shot', icon: '➶', cooldown: 3, range: [2, 4],
      desc: 'Range 4 shot that ignores cover and half of defence.',
    },
    blurb: 'Strikes from high ground. Deadly at range 3, helpless up close.',
  },
  arcanist: {
    name: 'Arcanist', role: 'Ember mage', side: 'hero',
    hp: 23, move: 4, range: [1, 2], atk: 13, def: 1, init: 5,
    color: '#9a5ae8', trim: '#4a2c7a', cloak: '#3c2470', skin: '#f0c8a0', hair: '#e8e0f0',
    weapon: 'staff', shield: false,
    ability: {
      id: 'meteor', name: 'Cinder Meteor', icon: '✦', cooldown: 3, range: [1, 3],
      desc: 'Meteor on a tile: 11 dmg in a plus, sets survivors burning.',
    },
    blurb: 'Area denial. Punishes enemies who cluster behind cover.',
  },
  warden: {
    name: 'Warden', role: 'Dawn healer', side: 'hero',
    hp: 27, move: 4, range: [1, 2], atk: 7, def: 3, init: 7,
    color: '#e8e0c8', trim: '#b8862c', cloak: '#c63d22', skin: '#8a5a3c', hair: '#1c1426',
    weapon: 'mace', shield: true,
    ability: {
      id: 'mend', name: 'Dawn Mend', icon: '✚', cooldown: 2, range: [0, 3],
      desc: 'Heal an ally for 14 and grant a 6-point ward shield.',
    },
    blurb: 'Keeps heroes standing and wards the Vanguard before the charge.',
  },
  brute: {
    name: 'Cinder Brute', role: 'Shock infantry', side: 'foe',
    hp: 28, move: 4, range: [1, 1], atk: 9, def: 3, init: 4,
    color: '#8e4a3c', trim: '#4a241c', cloak: '#5c2c22', skin: '#b87a5a', hair: '#2c1a12',
    weapon: 'axe', shield: false, ability: null,
    blurb: 'Slow, thick, hits like a falling gate.',
  },
  skirmisher: {
    name: 'Ash Skirmisher', role: 'Fast raider', side: 'foe',
    hp: 18, move: 6, range: [1, 1], atk: 7, def: 1, init: 10,
    color: '#5a5a6e', trim: '#2c2c3c', cloak: '#3c3c4e', skin: '#c98a5a', hair: '#0f0f16',
    weapon: 'dagger', shield: false, ability: null,
    blurb: 'Runs around your line to stab the mage.',
  },
  hexer: {
    name: 'Gloam Hexer', role: 'Frost caster', side: 'foe',
    hp: 18, move: 4, range: [2, 3], atk: 9, def: 1, init: 6,
    color: '#3c6e8e', trim: '#1c3c4e', cloak: '#24465c', skin: '#d8c8b0', hair: '#b0d8e8',
    weapon: 'staff', shield: false,
    ability: {
      id: 'frost', name: 'Rime Hex', icon: '❄', cooldown: 3, range: [2, 3],
      desc: 'Frost bolt: damage and -2 movement next turn.',
    },
    blurb: 'Freezes your advance from behind the rocks.',
  },
  boss: {
    name: 'Vesskar, Ash Tyrant', role: 'Boss', side: 'foe',
    hp: 46, move: 4, range: [1, 2], atk: 12, def: 4, init: 8,
    color: '#c63d22', trim: '#5c1a0e', cloak: '#2c1016', skin: '#d89a6a', hair: '#ff7a3c',
    weapon: 'greatsword', shield: true, boss: true,
    ability: {
      id: 'slam', name: 'Cinder Slam', icon: '✹', cooldown: 3, range: [0, 1],
      desc: 'Slams the ground: 8 dmg to every adjacent hero.',
    },
    blurb: 'The tyrant who shattered the sky-isles. End him.',
  },
};

let nextId = 1;

export function makeUnit(cls, name, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side: c.side, x, y,
    hp: c.hp, maxHp: c.hp, shieldPts: 0,
    moved: false, acted: false, guarding: false,
    cooldown: 0, burn: 0, frost: 0,
    px: x, py: y, // fractional render position (animation)
    face: c.side === 'hero' ? 1 : -1,
    lunge: 0, lungeDir: [0, 0], flash: 0, dead: false, deathT: 0,
    bobSeed: (nextId * 1.37) % 6.28,
  };
}

export const clsOf = (u) => CLASSES[u.cls];
export const alive = (u) => !u.dead && u.hp > 0;
export const movePoints = (u) => Math.max(1, clsOf(u).move - (u.frost > 0 ? 2 : 0));
