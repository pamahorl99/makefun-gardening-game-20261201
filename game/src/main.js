// Boot and the one loop: input is read every frame, the garden advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the aphid pattern. ?shot=start|cover|harvest|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_DAY, EVENT_DENIED, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SHOO, EVENT_WATER, EVENT_WITHER } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, scene.best, garden.state.elapsed + 2.4);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_HARVEST) audio.harvest(Math.min(garden.state.combo, 3));
    else if (events & EVENT_SHOO) audio.shoo();
    if (events & EVENT_WITHER) audio.wither();
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_DENIED) audio.denied();
  }

  function startGame() {
    garden.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, and harvest before the year ends.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (garden.state.coins > best) {
      best = garden.state.coins;
      saveBest(best);
    }
    announce(`Game over. Final score ${garden.state.coins} coins. Best ${best}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        return;
      }
      const tool = renderer.toolButtonAt(click.x, click.y);
      if (tool !== null) {
        garden.state.tool = tool;
        audio.click();
        return;
      }
      if (renderer.endDayButtonAt(click.x, click.y)) {
        playEvents(garden.endDay());
        if (garden.state.yearOver || garden.state.hearts === 0) endGame();
        else announce(`${garden.seasonName()}, day ${garden.state.day}.`);
        return;
      }
      const bed = garden.bedIndexAt(click.x, click.y);
      if (bed >= 0) {
        const events = garden.applyToBed(bed);
        playEvents(events);
        if (events & EVENT_OVER) endGame();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolPick = input.takeToolPick();
    if (toolPick !== null && screen === SCREEN_PLAY) {
      garden.state.tool = toolPick;
      audio.click();
    }
    const move = input.takeSelectionMove();
    if (screen === SCREEN_PLAY && (move.dx !== 0 || move.dy !== 0)) {
      const cols = 4;
      let selected = garden.state.selectedBed + move.dx + move.dy * cols;
      selected = Math.max(0, Math.min(11, selected));
      garden.state.selectedBed = selected;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        const events = garden.applyToBed(garden.state.selectedBed);
        playEvents(events);
        if (events & EVENT_OVER) endGame();
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      playEvents(garden.endDay());
      if (garden.state.yearOver || garden.state.hearts === 0) endGame();
      else announce(`${garden.seasonName()}, day ${garden.state.day}.`);
    }
  }

  function step() {
    const events = garden.step(STEP);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Actions first, so a tool key pressed in the same frame as a click is already the
    // tool the click uses; clicks then act on the fresh state.
    handleActions();
    handleClicks();
    // Hover follows the pointer; the keyboard selection follows the arrows.
    const pointer = input.pointer();
    garden.state.hoveredBed = pointer.inside ? garden.bedIndexAt(pointer.x, pointer.y) : -1;
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_TITLE) {
      garden.state.elapsed += Math.min(accumulator, MAX_FRAME);
      accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(garden.state, screen, best, garden.state.elapsed);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Moonpetal Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
