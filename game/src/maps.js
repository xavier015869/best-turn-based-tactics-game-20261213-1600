// The three-map campaign. Each isle is a 12x10 grid of terrain characters
// (see TERRAIN in config.js) floating over open sky. Objectives differ:
// rout, seize the banner, and slay the Ash Tyrant on his throne isle.

export const MAPS = [
  {
    id: 'landing',
    title: 'I. Emberfall Landing',
    objective: 'Rout the Ashen raiders — defeat every enemy.',
    kind: 'rout',
    briefing:
      'Raiders of the Ashen Court hold the landing isle. ' +
      'Take the plateau for high ground, keep Sera the Ranger at range 3, ' +
      'and let Bram\'s shield meet their brutes first.',
    rows: [
      '~~~....f.~~~',
      '~~..ff...#~~',
      '~...^^..f..~',
      '..f.^^..rr..',
      '..p.p...r.f.',
      '.fp.p.s.....',
      '..p.p..f..#.',
      '~..p...^^..~',
      '~~....f^^.~~',
      '~~~......~~~',
    ],
    heroes: [
      ['vanguard', 'Bram', 1, 5],
      ['ranger', 'Sera', 1, 7],
      ['arcanist', 'Ilia', 0, 4],
      ['warden', 'Noor', 2, 6],
    ],
    foes: [
      ['brute', 'Raider Brute', 9, 3],
      ['brute', 'Raider Brute', 10, 5],
      ['skirmisher', 'Ash Runner', 8, 7],
      ['skirmisher', 'Ash Runner', 8, 1],
      ['hexer', 'Gloam Hexer', 10, 3],
    ],
  },
  {
    id: 'banner',
    title: 'II. The Banner of Cinders',
    objective: 'Seize the Ember Banner on the high isle (stand on it, choose Seize).',
    kind: 'seize',
    briefing:
      'The Ember Banner still flies over the shrine isle. Cross the broken ' +
      'causeway under hexer fire, use the ruins for cover, and raise the ' +
      'banner before the Court burns it.',
    rows: [
      '~~~..f..B~~~',
      '~~..f.^^^F~~',
      '~..r..^^s..~',
      '..f...p....~',
      '.r..~~p..f..',
      '....~~p..r..',
      '..f...p.....',
      '~..r..p..f.~',
      '~~...pp...~~',
      '~~~......~~~',
    ],
    heroes: [
      ['vanguard', 'Bram', 1, 6],
      ['ranger', 'Sera', 2, 8],
      ['arcanist', 'Ilia', 0, 5],
      ['warden', 'Noor', 2, 7],
    ],
    foes: [
      ['brute', 'Banner Guard', 8, 2],
      ['brute', 'Banner Guard', 9, 5],
      ['skirmisher', 'Ash Runner', 7, 7],
      ['skirmisher', 'Ash Runner', 10, 3],
      ['hexer', 'Gloam Hexer', 9, 1],
      ['hexer', 'Gloam Hexer', 7, 4],
    ],
  },
  {
    id: 'throne',
    title: 'III. Throne of the Ash Tyrant',
    objective: 'Defeat Vesskar, the Ash Tyrant, and his court.',
    kind: 'boss',
    briefing:
      'Vesskar waits on his throne isle, ringed by basalt and loyal blades. ' +
      'Do not cluster — his Cinder Slam punishes a tight formation. ' +
      'Burn him down with Ilia, finish him with everyone.',
    rows: [
      '~~~..#^#..~~',
      '~~..f^^^f..~',
      '~...r^B^r..~',
      '..f...p...f.',
      '.r..f.p.f.r.',
      '....#.p.#...',
      '..f...s...f.',
      '~..r.....r.~',
      '~~....f...~~',
      '~~~......~~~',
    ],
    heroes: [
      ['vanguard', 'Bram', 4, 8],
      ['ranger', 'Sera', 2, 8],
      ['arcanist', 'Ilia', 8, 8],
      ['warden', 'Noor', 6, 8],
    ],
    foes: [
      ['boss', 'Vesskar', 6, 2],
      ['brute', 'Throne Guard', 4, 3],
      ['brute', 'Throne Guard', 8, 3],
      ['skirmisher', 'Ash Runner', 2, 5],
      ['skirmisher', 'Ash Runner', 10, 5],
      ['hexer', 'Gloam Hexer', 6, 1],
    ],
  },
];
