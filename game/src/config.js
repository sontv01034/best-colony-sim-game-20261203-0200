// Mossvale — colony sim configuration.
// One file, one job: every tunable number, building definition, colonist
// name and season lives here so the rest of the game reads like a rulebook.

export const TILE = 32;
export const COLS = 40;
export const ROWS = 25;
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;

// A game day lasts 75 real seconds at 1x speed. A season is 15 days.
export const DAY_SECONDS = 75;
export const DAYS_PER_SEASON = 15;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const WIN_DAY = 60;

// Starting stockpile and storage caps.
export const START_STOCK = { wood: 30, stone: 12, food: 40, planks: 0 };
export const BASE_CAP = { wood: 120, stone: 80, food: 120, planks: 60 };
export const STOREHOUSE_BONUS = { wood: 120, stone: 80, food: 120, planks: 60 };

// Terrain tile types.
export const TERRAIN = {
  GRASS: 'grass',
  FOREST: 'forest',
  ROCK: 'rock',
  WATER: 'water',
  FIELD: 'field', // fertile soil, good for farms
};

export const RESOURCE_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  food: 'Food',
  planks: 'Planks',
};

// Every building the player can raise, with its cost, footprint and job.
export const BUILDINGS = {
  cabin: {
    name: 'Cabin',
    key: 'cabin',
    cost: { wood: 10, stone: 4 },
    w: 2, h: 2,
    color: '#8a5a33',
    roof: '#a8442e',
    desc: 'Houses 2 colonists. Without a bed, colonists tire and slow down.',
    houses: 2,
  },
  farm: {
    name: 'Farm Plot',
    key: 'farm',
    cost: { wood: 4 },
    w: 3, h: 2,
    color: '#7a9a3a',
    roof: '#5d7a2c',
    desc: 'A farmer sows and harvests it. Each harvest yields 14 food.',
    yields: 14,
  },
  sawmill: {
    name: 'Sawmill',
    key: 'sawmill',
    cost: { wood: 12, stone: 6 },
    w: 2, h: 2,
    color: '#9c7a45',
    roof: '#6e5230',
    desc: 'Turns 3 wood into 2 planks. Planks raise cabins, halls and stalls.',
    converts: { from: 'wood', fromAmount: 3, to: 'planks', toAmount: 2 },
  },
  quarry: {
    name: 'Quarry',
    key: 'quarry',
    cost: { wood: 8, stone: 6 },
    w: 2, h: 2,
    color: '#8d8d94',
    roof: '#5f5f66',
    desc: 'A stonecutter digs stone here. Slow, steady, and always needed.',
    yields: 3,
  },
  storehouse: {
    name: 'Storehouse',
    key: 'storehouse',
    cost: { wood: 8, stone: 2 },
    w: 2, h: 2,
    color: '#7a6a4a',
    roof: '#54432c',
    desc: 'Doubles how much of everything the colony can keep.',
  },
  well: {
    name: 'Well',
    key: 'well',
    cost: { stone: 6 },
    w: 1, h: 1,
    color: '#5a7a8c',
    roof: '#3d5a6b',
    desc: 'Fresh water. Farms beside a well grow twice as fast.',
  },
  hall: {
    name: 'Hearth Hall',
    key: 'hall',
    cost: { wood: 16, planks: 8 },
    w: 3, h: 2,
    color: '#a8763e',
    roof: '#7d2e22',
    desc: 'A warm hall. In winter it burns wood so nobody freezes.',
    houses: 2,
  },
  market: {
    name: 'Market Stall',
    key: 'market',
    cost: { wood: 10, planks: 6 },
    w: 2, h: 1,
    color: '#b08a3e',
    roof: '#8a5f2a',
    desc: 'Traders pay for surplus. Sells 5 food or 4 wood for coin... in time.',
  },
};

// Build order shown in the menu.
export const BUILD_ORDER = [
  'cabin', 'farm', 'sawmill', 'quarry', 'storehouse', 'well', 'hall', 'market',
];

export const JOBS = ['Woodcutter', 'Stonecutter', 'Farmer', 'Builder', 'Cook', 'Forager'];

// Colonist names — original, no borrowed characters.
export const NAMES = [
  'Bram', 'Sella', 'Odo', 'Mira', 'Fen', 'Lark', 'Tessa', 'Ivo',
  'Pella', 'Corin', 'Wren', 'Hobb', 'Nessa', 'Tam', 'Jory', 'Alda',
];

export const JOB_COLORS = {
  Woodcutter: '#2e7d32',
  Stonecutter: '#616161',
  Farmer: '#8d6e00',
  Builder: '#6d4c41',
  Cook: '#c62828',
  Forager: '#558b2f',
  Idle: '#78909c',
};

export const JOB_TASK = {
  Woodcutter: 'fell',
  Stonecutter: 'mine',
  Farmer: 'farm',
  Builder: 'build',
  Cook: 'cook',
  Forager: 'forage',
};

// How fast needs decay, per game-day.
export const NEEDS = {
  hungerPerDay: 26, // food need; eating restores it
  energyPerDay: 30, // rest restores it
  warmthPerWinterDay: 34, // winter only; halls and firewood restore it
};

// A colonist walks this many tiles per game-second.
export const WALK_SPEED = 2.6;
export const WORK_TIME = 6; // game-seconds at a work site per job tick

export const START_COLONISTS = 6;
export const START_JOBS = ['Woodcutter', 'Woodcutter', 'Farmer', 'Stonecutter', 'Builder', 'Forager'];

// Seasonal event lines shown in the log.
export const SEASON_LINES = {
  Spring: 'Spring thaw. The fields wake up and the forest thickens.',
  Summer: 'High summer. Crops grow fast; keep the storehouse full.',
  Autumn: 'Autumn winds. Harvest now — winter eats what you did not store.',
  Winter: 'Winter has come. Halls burn wood to keep everyone warm.',
};
