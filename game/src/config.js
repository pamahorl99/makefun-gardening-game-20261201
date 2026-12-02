// Every tuning number, colour and name in one place. The garden is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Moonpetal Garden: tend a moonlit garden through four seasons. Plant seeds, keep the beds
// watered, shoo the aphids, and harvest before the year ends.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of real time in one garden day; the day also ends early on the End Day button. */
export const DAY_SECONDS = 45;

/** Garden layout: 4 columns by 3 rows of beds. */
export const BEDS = { cols: 4, rows: 3, x: 155, y: 148, w: 220, h: 98, gapX: 30, gapY: 26 };

export const START_COINS = 30;
export const MAX_ENERGY = 20;
export const MAX_HEARTS = 3;

/** A pest left alone eats its crop after this many seconds. */
export const PEST_EAT_SECONDS = 10;
/** A bed left dry this many days in a row withers and its crop dies. */
export const DRY_DAYS_TO_WITHER = 2;
/** Harvests closer together than this keep the combo alive; combo caps at x3. */
export const COMBO_WINDOW = 4;
export const COMBO_MAX = 3;

/** Days in each season; a year is four seasons, then the game ends. */
export const DAYS_PER_SEASON = 5;

export const SEASONS = [
  { name: 'Spring', short: 'SPR', favourite: 'moonpetal', sky: '#2c4a6e', accent: '#8fd6a0' },
  { name: 'Summer', short: 'SUM', favourite: 'sunberry', sky: '#3a5a7a', accent: '#ffd166' },
  { name: 'Autumn', short: 'AUT', favourite: 'starmelon', sky: '#4a3a52', accent: '#ff9f5a' },
  { name: 'Winter', short: 'WIN', favourite: 'moonpetal', sky: '#232c4e', accent: '#b8c8ff' },
];

/**
 * The three crops. days: watered days to mature. cost: coins to plant one seed.
 * value: coins a harvest pays (doubled when the crop is the season's favourite).
 */
export const CROPS = {
  moonpetal: {
    name: 'Moonpetal', key: '1', days: 1, cost: 2, value: 6,
    petal: '#cfe4ff', core: '#fff3b0', leaf: '#5da864', stem: '#3f8f4f',
    blurb: 'Fast and cheap — blooms by tomorrow.',
  },
  sunberry: {
    name: 'Sunberry', key: '2', days: 2, cost: 5, value: 15,
    petal: '#ffb347', core: '#ff7847', leaf: '#4f9e57', stem: '#2f7d3d',
    blurb: 'Two days of sun for a fat berry.',
  },
  starmelon: {
    name: 'Starmelon', key: '3', days: 3, cost: 10, value: 35,
    petal: '#8be0a4', core: '#ffd166', leaf: '#3e8f5a', stem: '#2a6e42',
    blurb: 'Slow, thirsty, worth a fortune.',
  },
};

export const CROP_ORDER = ['moonpetal', 'sunberry', 'starmelon'];

export const PALETTE = {
  skyTop: '#1b2440',
  skyBottom: '#2c3a5e',
  moon: '#f6ead2',
  ground: '#20301f',
  grass: '#2c4a2e',
  soilDry: '#8a6b4a',
  soilWet: '#5d4128',
  soilEdge: '#4a3421',
  bedReady: '#ffd166',
  panel: '#1c2438',
  panelEdge: '#3a4a6e',
  text: '#f2ead8',
  muted: '#a8b2c8',
  gold: '#ffd166',
  heart: '#ff6b81',
  energy: '#6ec6ff',
  pest: '#2b2b33',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'moonpetal-garden.best';
