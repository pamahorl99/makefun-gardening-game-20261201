// The garden's rules and state, with no drawing and no browser in it: twelve beds, three
// crops, four seasons of five days, energy, hearts, aphids and combos. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens. Nothing here allocates after createGarden returns.

import {
  BEDS, COMBO_MAX, COMBO_WINDOW, CROPS, DAY_SECONDS, DAYS_PER_SEASON, DRY_DAYS_TO_WITHER,
  MAX_ENERGY, MAX_HEARTS, PEST_EAT_SECONDS, SEASONS, START_COINS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SHOO = 8;
export const EVENT_WITHER = 16;
export const EVENT_DAY = 32;
export const EVENT_OVER = 64;
export const EVENT_DENIED = 128;

export const TOOL_SEED_MOONPETAL = 'seed-moonpetal';
export const TOOL_SEED_SUNBERRY = 'seed-sunberry';
export const TOOL_SEED_STARMELON = 'seed-starmelon';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

export const TOOLS = [TOOL_SEED_MOONPETAL, TOOL_SEED_SUNBERRY, TOOL_SEED_STARMELON, TOOL_WATER, TOOL_HARVEST];

export function isMature(bed) {
  return bed.crop !== null && bed.progress >= CROPS[bed.crop].days;
}

/** Growth stage 0-3 for drawing: seed, sprout, growing, mature. */
export function growthStage(bed) {
  if (bed.crop === null) return 0;
  const crop = CROPS[bed.crop];
  if (bed.progress >= crop.days) return 3;
  return Math.min(2, Math.floor((bed.progress / crop.days) * 3));
}

export function isFavourite(season, cropId) {
  return SEASONS[season].favourite === cropId;
}

export function bedIndexAt(x, y) {
  for (let row = 0; row < BEDS.rows; row += 1) {
    for (let col = 0; col < BEDS.cols; col += 1) {
      const bx = BEDS.x + col * (BEDS.w + BEDS.gapX);
      const by = BEDS.y + row * (BEDS.h + BEDS.gapY);
      if (x >= bx && x < bx + BEDS.w && y >= by && y < by + BEDS.h) return row * BEDS.cols + col;
    }
  }
  return -1;
}

export function createGarden(random) {
  const beds = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    beds.push({ crop: null, progress: 0, watered: false, dryDays: 0, pest: null, withered: false });
  }
  const state = {
    beds,
    coins: START_COINS,
    energy: MAX_ENERGY,
    hearts: MAX_HEARTS,
    season: 0,
    day: 1,
    dayTimeLeft: DAY_SECONDS,
    elapsed: 0,
    tool: TOOL_SEED_MOONPETAL,
    hoveredBed: -1,
    selectedBed: 0,
    combo: 0,
    comboTimeLeft: 0,
    bestCombo: 0,
    harvested: { moonpetal: 0, sunberry: 0, starmelon: 0 },
    totalHarvested: 0,
    message: '',
    messageTimer: 0,
    yearOver: false,
    pestTimer: 12,
  };

  function reset() {
    for (const bed of beds) {
      bed.crop = null;
      bed.progress = 0;
      bed.watered = false;
      bed.dryDays = 0;
      bed.pest = null;
      bed.withered = false;
    }
    state.coins = START_COINS;
    state.energy = MAX_ENERGY;
    state.hearts = MAX_HEARTS;
    state.season = 0;
    state.day = 1;
    state.dayTimeLeft = DAY_SECONDS;
    state.elapsed = 0;
    state.tool = TOOL_SEED_MOONPETAL;
    state.hoveredBed = -1;
    state.selectedBed = 0;
    state.combo = 0;
    state.comboTimeLeft = 0;
    state.bestCombo = 0;
    state.harvested = { moonpetal: 0, sunberry: 0, starmelon: 0 };
    state.totalHarvested = 0;
    state.message = '';
    state.messageTimer = 0;
    state.yearOver = false;
    state.pestTimer = 12;
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 3;
  }

  function deny(text) {
    say(text);
    return EVENT_DENIED;
  }

  function seasonName() {
    return SEASONS[state.season].name;
  }

  function isFavouriteNow(cropId) {
    return isFavourite(state.season, cropId);
  }

  function loseHeart(reason) {
    state.hearts -= 1;
    let events = EVENT_WITHER;
    if (state.hearts <= 0) {
      state.hearts = 0;
      state.yearOver = false;
      events |= EVENT_OVER;
    }
    say(reason);
    return events;
  }

  /** Plant, water or harvest the bed under the selected tool. Returns event flags. */
  function applyToBed(index) {
    const bed = beds[index];
    if (index < 0 || bed === undefined) return 0;
    // An aphid on the bed is always shooed first, whatever tool is in hand.
    if (bed.pest !== null) return shooPest(index);
    if (state.tool === TOOL_WATER) {
      if (bed.crop === null) return deny('Nothing planted here — plant a seed first.');
      if (bed.withered) return deny('That crop has withered. Plant a fresh seed.');
      if (isMature(bed)) return deny('Already grown — harvest it instead!');
      if (bed.watered) return deny('Already watered today.');
      if (state.energy < 1) return deny('Out of energy — rest until tomorrow.');
      state.energy -= 1;
      bed.watered = true;
      say(`Watered the ${CROPS[bed.crop].name}.`);
      return EVENT_WATER;
    }
    if (state.tool === TOOL_HARVEST) {
      if (bed.crop === null) return deny('Nothing to harvest here.');
      if (!isMature(bed)) return deny(`Not ripe yet — ${CROPS[bed.crop].name} needs ${CROPS[bed.crop].days - bed.progress} more watered day${CROPS[bed.crop].days - bed.progress === 1 ? '' : 's'}.`);
      const crop = CROPS[bed.crop];
      const favourite = isFavouriteNow(bed.crop);
      state.combo = state.comboTimeLeft > 0 ? state.combo + 1 : 1;
      state.comboTimeLeft = COMBO_WINDOW;
      const multiplier = Math.min(state.combo, COMBO_MAX);
      if (multiplier > state.bestCombo) state.bestCombo = multiplier;
      const earned = crop.value * (favourite ? 2 : 1) * multiplier;
      state.coins += earned;
      state.harvested[bed.crop] += 1;
      state.totalHarvested += 1;
      const cropName = crop.name;
      bed.crop = null;
      bed.progress = 0;
      bed.watered = false;
      bed.dryDays = 0;
      bed.withered = false;
      say(`Harvested ${cropName} +${earned} coins${favourite ? ' — season favourite!' : ''}${multiplier > 1 ? ` (combo x${multiplier})` : ''}.`);
      return EVENT_HARVEST;
    }
    // A seed tool: plant on an empty bed.
    const cropId = state.tool.slice('seed-'.length);
    const crop = CROPS[cropId];
    if (bed.crop !== null) return deny('That bed is already planted.');
    if (state.coins < crop.cost) return deny(`A ${crop.name} seed costs ${crop.cost} coins.`);
    if (state.energy < 1) return deny('Out of energy — rest until tomorrow.');
    state.coins -= crop.cost;
    state.energy -= 1;
    bed.crop = cropId;
    bed.progress = 0;
    bed.watered = false;
    bed.dryDays = 0;
    bed.withered = false;
    say(`Planted ${crop.name} (-${crop.cost} coins). Water it to grow!`);
    return EVENT_PLANT;
  }

  /** Click an aphid to shoo it: +5 coins and the crop is saved. */
  function shooPest(index) {
    const bed = beds[index];
    if (bed === undefined || bed.pest === null) return 0;
    bed.pest = null;
    state.coins += 5;
    say('Shooed the aphid! +5 coins.');
    return EVENT_SHOO;
  }

  /** End the day: watered crops grow, dry ones suffer, the calendar turns. */
  function endDay() {
    let events = EVENT_DAY;
    for (const bed of beds) {
      bed.pest = null;
      if (bed.crop === null) continue;
      if (bed.withered) continue;
      if (bed.watered) {
        bed.progress += 1;
        bed.dryDays = 0;
      } else {
        bed.dryDays += 1;
        if (bed.dryDays >= DRY_DAYS_TO_WITHER) {
          const name = CROPS[bed.crop].name;
          bed.crop = null;
          bed.progress = 0;
          bed.withered = true;
          events |= loseHeart(`A ${name} withered from thirst!`);
          if (events & EVENT_OVER) return events;
        }
      }
      bed.watered = false;
    }
    state.combo = 0;
    state.comboTimeLeft = 0;
    state.energy = MAX_ENERGY;
    state.dayTimeLeft = DAY_SECONDS;
    state.pestTimer = 10 + random() * 6;
    if (state.season === SEASONS.length - 1 && state.day === DAYS_PER_SEASON) {
      state.yearOver = true;
      return events | EVENT_OVER;
    }
    if (state.day === DAYS_PER_SEASON) {
      state.day = 1;
      state.season += 1;
    } else {
      state.day += 1;
    }
    return events;
  }

  function spawnPest() {
    const planted = [];
    for (let index = 0; index < beds.length; index += 1) {
      const bed = beds[index];
      if (bed.crop !== null && !bed.withered && bed.pest === null) planted.push(index);
    }
    if (planted.length === 0) return;
    const bed = beds[planted[Math.floor(random() * planted.length)]];
    bed.pest = { t: PEST_EAT_SECONDS };
    say('Aphids! Click the bug to shoo it before it eats your crop.');
  }

  /**
   * One fixed step while playing. The day clock runs down, aphids arrive on a schedule that
   * quickens through the year, and an ignored aphid eats its crop. Returns event flags.
   */
  function step(dt) {
    let events = 0;
    state.elapsed += dt;
    if (state.messageTimer > 0) state.messageTimer = Math.max(0, state.messageTimer - dt);
    if (state.comboTimeLeft > 0) {
      state.comboTimeLeft -= dt;
      if (state.comboTimeLeft <= 0) state.combo = 0;
    }
    state.dayTimeLeft -= dt;
    if (state.dayTimeLeft <= 0) {
      events |= endDay();
      if (events & EVENT_OVER) return events;
    }
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      spawnPest();
      // Aphids come faster as the year wears on: spring is gentle, winter is hungry.
      state.pestTimer = Math.max(7, 16 - state.season * 3) + random() * 5;
    }
    for (const bed of beds) {
      if (bed.pest === null) continue;
      bed.pest.t -= dt;
      if (bed.pest.t <= 0) {
        const name = bed.crop !== null ? CROPS[bed.crop].name : 'crop';
        bed.pest = null;
        bed.crop = null;
        bed.progress = 0;
        bed.withered = true;
        events |= loseHeart(`Aphids ate the ${name}!`);
        if (events & EVENT_OVER) return events;
      }
    }
    return events;
  }

  // ---- staged scenes for screenshots: fixed states, so a shot is always the same frame ----

  function stageBed(index, cropId, progress, watered, pest) {
    const bed = beds[index];
    bed.crop = cropId;
    bed.progress = progress;
    bed.watered = watered;
    bed.dryDays = 0;
    bed.pest = pest ? { t: PEST_EAT_SECONDS } : null;
    bed.withered = false;
  }

  function stageScene(name) {
    reset();
    if (name === 'cover') {
      // A busy summer afternoon: beds at every stage, one aphid, the can in hand.
      state.season = 1;
      state.day = 3;
      state.coins = 342;
      state.energy = 11;
      state.hearts = 3;
      state.dayTimeLeft = 24;
      state.combo = 2;
      state.comboTimeLeft = 3;
      state.harvested = { moonpetal: 9, sunberry: 6, starmelon: 2 };
      state.totalHarvested = 17;
      state.tool = TOOL_WATER;
      state.selectedBed = 5;
      stageBed(0, 'moonpetal', 1, true, false);
      stageBed(1, 'sunberry', 1, true, false);
      stageBed(2, 'starmelon', 2, false, false);
      stageBed(3, 'moonpetal', 0, false, false);
      stageBed(4, 'sunberry', 2, true, false);
      stageBed(5, 'sunberry', 1, false, true);
      stageBed(6, 'starmelon', 1, true, false);
      stageBed(7, 'moonpetal', 1, true, false);
      stageBed(8, 'sunberry', 0, false, false);
      stageBed(9, 'starmelon', 3, true, false);
      stageBed(10, 'moonpetal', 1, false, false);
      stageBed(11, 'sunberry', 2, false, false);
      state.message = 'Summer loves Sunberry — harvests pay double!';
      state.messageTimer = 3;
    } else if (name === 'harvest') {
      // Late autumn, half the garden ripe at once, combo running hot.
      state.season = 2;
      state.day = 4;
      state.coins = 518;
      state.energy = 6;
      state.hearts = 2;
      state.dayTimeLeft = 12;
      state.combo = 3;
      state.comboTimeLeft = 3.5;
      state.harvested = { moonpetal: 14, sunberry: 11, starmelon: 5 };
      state.totalHarvested = 30;
      state.tool = TOOL_HARVEST;
      state.selectedBed = 9;
      stageBed(0, 'starmelon', 3, true, false);
      stageBed(1, 'sunberry', 2, true, false);
      stageBed(2, 'starmelon', 3, true, false);
      stageBed(3, 'moonpetal', 1, true, false);
      stageBed(4, 'sunberry', 2, true, false);
      stageBed(5, 'starmelon', 3, true, false);
      stageBed(6, 'moonpetal', 1, false, false);
      stageBed(7, 'sunberry', 2, true, false);
      stageBed(8, 'starmelon', 2, false, false);
      stageBed(9, 'starmelon', 3, true, false);
      stageBed(10, 'sunberry', 2, true, false);
      stageBed(11, 'moonpetal', 1, true, false);
      state.message = 'Combo x3! Keep harvesting while it lasts!';
      state.messageTimer = 3;
    } else if (name === 'end') {
      // The year is done: a full harvest tally for the game-over screen.
      state.season = 3;
      state.day = 5;
      state.coins = 764;
      state.energy = 4;
      state.hearts = 1;
      state.dayTimeLeft = 0;
      state.yearOver = true;
      state.harvested = { moonpetal: 21, sunberry: 16, starmelon: 8 };
      state.totalHarvested = 45;
      state.bestCombo = 3;
      stageBed(0, 'starmelon', 3, true, false);
      stageBed(1, 'sunberry', 2, true, false);
      stageBed(2, 'moonpetal', 1, true, false);
      stageBed(3, 'starmelon', 3, true, false);
      stageBed(4, 'sunberry', 2, false, false);
      stageBed(5, 'moonpetal', 1, true, false);
      stageBed(6, 'starmelon', 2, true, false);
      stageBed(7, 'sunberry', 2, true, false);
      stageBed(8, 'moonpetal', 1, false, false);
      stageBed(9, 'starmelon', 3, true, false);
      stageBed(10, 'sunberry', 2, true, false);
      stageBed(11, 'moonpetal', 1, true, false);
    }
    // Title shots keep the fresh reset garden behind the title card.
  }

  reset();
  return {
    state, reset, step, applyToBed, shooPest, endDay, bedIndexAt,
    growthStage, isMature, isFavourite, seasonName, stageScene,
  };
}
