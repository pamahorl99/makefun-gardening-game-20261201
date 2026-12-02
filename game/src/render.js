// Every pixel the game paints: the moonlit sky, the beds and their crops at four growth
// stages, the gardener with their watering can, the HUD (score, hearts, energy, the season
// calendar) and the toolbar. Nothing here changes the rules; it only reads the garden state.

import {
  BEDS, CROP_ORDER, CROPS, DAY_SECONDS, DAYS_PER_SEASON, FONT, MAX_ENERGY, MAX_HEARTS,
  PALETTE, SEASONS,
} from './config.js';
import { TOOL_HARVEST, TOOL_WATER, bedIndexAt, growthStage, isFavourite, isMature } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const W = 1280;
const H = 720;
const TOP = 100;
const DAYBAR_Y = 106;
const MESSAGE_Y = 512;
const TOOLBAR_Y = 530;
const TOOLBAR_H = 76;
const BOTTOM_Y = 622;

/** Toolbar button rectangles, in logical coordinates: five tools, then the End Day button. */
function toolbarButtons() {
  const buttons = [];
  let x = 155;
  for (const cropId of CROP_ORDER) {
    buttons.push({ id: `seed-${cropId}`, x, y: TOOLBAR_Y, w: 150, h: TOOLBAR_H });
    x += 164;
  }
  buttons.push({ id: TOOL_WATER, x, y: TOOLBAR_Y, w: 150, h: TOOLBAR_H });
  x += 164;
  buttons.push({ id: TOOL_HARVEST, x, y: TOOLBAR_Y, w: 150, h: TOOLBAR_H });
  return buttons;
}

function endDayButton() {
  return { x: 1090, y: BOTTOM_Y, w: 166, h: 58 };
}

function bedRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.w + BEDS.gapX),
    y: BEDS.y + row * (BEDS.h + BEDS.gapY),
    w: BEDS.w,
    h: BEDS.h,
  };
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

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -5);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = PALETTE.heart;
    ctx.fill();
  } else {
    ctx.strokeStyle = '#5a6a8a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCoin(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#b8860b';
  ctx.stroke();
  ctx.fillStyle = '#8a6408';
  ctx.font = `bold ${Math.round(r * 1.1)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('C', x, y + 1);
  ctx.restore();
}

function drawDroplet(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 12, size / 12);
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.bezierCurveTo(5, 1, 6, 4, 0, 7);
  ctx.bezierCurveTo(-6, 4, -5, 1, 0, -7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawSeedIcon(ctx, cropId, x, y, size) {
  const crop = CROPS[cropId];
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.42, size * 0.55, 0, 0, Math.PI * 2);
  ctx.fillStyle = crop.petal;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.1, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fillStyle = crop.core;
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    scale = Math.min(canvas.width / W, canvas.height / H);
    offsetX = (canvas.width - W * scale) / 2;
    offsetY = (canvas.height - H * scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function frame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e1424';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  }

  function drawSky(state, elapsed) {
    const season = SEASONS[state.season];
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, season.sky);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let index = 0; index < 70; index += 1) {
      const sx = ((index * 173.3) % W);
      const sy = ((index * 97.7) % 300);
      const twinkle = 0.35 + 0.35 * Math.sin(elapsed * 1.7 + index * 2.3);
      ctx.globalAlpha = twinkle;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    // The moon, between the score and the season calendar.
    ctx.beginPath();
    ctx.arc(856, 56, 27, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.moon;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(847, 49, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(190,170,130,0.5)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(866, 66, 4, 0, Math.PI * 2);
    ctx.fill();
    // Fireflies drifting over the grass.
    for (let index = 0; index < 14; index += 1) {
      const fx = 120 + ((index * 211 + Math.sin(elapsed * 0.4 + index) * 40) % 1040);
      const fy = 500 + ((index * 53 + Math.cos(elapsed * 0.3 + index * 1.7) * 26) % 160);
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(elapsed * 2 + index * 1.3);
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe98a';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Grass strip the beds sit on.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 128, W, 396);
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, 128, W, 6);
  }

  function drawHud(state, elapsed) {
    // Top panel.
    ctx.fillStyle = 'rgba(16,22,40,0.72)';
    ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOP, W, 2);
    // Hearts, top left.
    for (let index = 0; index < MAX_HEARTS; index += 1) {
      drawHeart(ctx, 40 + index * 36, 34, 26, index < state.hearts);
    }
    // Energy bar under the hearts.
    ctx.fillStyle = '#101828';
    roundRect(ctx, 24, 56, 210, 18, 9);
    ctx.fill();
    const energyFraction = state.energy / MAX_ENERGY;
    ctx.fillStyle = PALETTE.energy;
    roundRect(ctx, 24, 56, Math.max(18, 210 * energyFraction), 18, 9);
    ctx.fill();
    drawDroplet(ctx, 246, 65, 16, PALETTE.energy);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${state.energy}/${MAX_ENERGY}`, 260, 65);
    // Score, dead centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('S C O R E', W / 2, 22);
    drawCoin(ctx, W / 2 - 78, 56, 15);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(String(state.coins), W / 2 + 6, 56);
    if (state.combo >= 2 && state.comboTimeLeft > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(`COMBO x${Math.min(state.combo, 3)}`, W / 2, 88);
    }
    // Season calendar, top right: four chips, five day-dots each.
    let chipX = 952;
    for (let index = 0; index < SEASONS.length; index += 1) {
      const season = SEASONS[index];
      const current = index === state.season;
      ctx.fillStyle = current ? season.accent : 'rgba(255,255,255,0.07)';
      roundRect(ctx, chipX, 16, 66, 46, 8);
      ctx.fill();
      if (current) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        roundRect(ctx, chipX, 16, 66, 46, 8);
        ctx.stroke();
      }
      ctx.fillStyle = current ? '#1c2438' : PALETTE.text;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(season.short, chipX + 33, 32);
      for (let day = 0; day < DAYS_PER_SEASON; day += 1) {
        const done = index < state.season || (current && day < state.day);
        ctx.beginPath();
        ctx.arc(chipX + 13 + day * 10, 50, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = done ? PALETTE.gold : 'rgba(255,255,255,0.25)';
        ctx.fill();
      }
      chipX += 74;
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${SEASONS[state.season].name} · Day ${state.day} of ${DAYS_PER_SEASON}`, 1256, 84);
    // Day clock: a thin bar draining as the day runs out.
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 155, DAYBAR_Y, 970, 8, 4);
    ctx.fill();
    const dayFraction = Math.max(0, state.dayTimeLeft / DAY_SECONDS);
    ctx.fillStyle = dayFraction < 0.25 ? '#ff8a7a' : PALETTE.gold;
    roundRect(ctx, 155, DAYBAR_Y, Math.max(8, 970 * dayFraction), 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Day ends in ${Math.ceil(state.dayTimeLeft)}s — press N to end it early`, 155, 132);
  }

  function drawCrop(ctx2, bed, rect, elapsed) {
    const cx = rect.x + rect.w / 2;
    const baseY = rect.y + rect.h - 16;
    if (bed.withered) {
      ctx2.strokeStyle = '#6a6a72';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.moveTo(cx - 12, baseY);
      ctx2.quadraticCurveTo(cx - 16, baseY - 22, cx - 22, baseY - 26);
      ctx2.moveTo(cx + 10, baseY);
      ctx2.quadraticCurveTo(cx + 14, baseY - 18, cx + 20, baseY - 20);
      ctx2.stroke();
      return;
    }
    if (bed.crop === null) return;
    const crop = CROPS[bed.crop];
    const stage = growthStage(bed);
    if (stage === 0) {
      ctx2.fillStyle = crop.petal;
      for (const dx of [-14, 0, 14]) {
        ctx2.beginPath();
        ctx2.arc(cx + dx, baseY - 6, 3.5, 0, Math.PI * 2);
        ctx2.fill();
      }
      return;
    }
    // Stem and leaves.
    const sway = Math.sin(elapsed * 1.4 + rect.x) * 2;
    const height = stage === 1 ? 16 : stage === 2 ? 30 : 40;
    ctx2.strokeStyle = crop.stem;
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(cx, baseY);
    ctx2.quadraticCurveTo(cx + sway, baseY - height / 2, cx + sway * 1.5, baseY - height);
    ctx2.stroke();
    const leafY = baseY - height * 0.55;
    ctx2.fillStyle = crop.leaf;
    for (const side of [-1, 1]) {
      ctx2.beginPath();
      ctx2.ellipse(cx + side * 12, leafY, 12, 5, side * 0.5, 0, Math.PI * 2);
      ctx2.fill();
    }
    if (stage === 1) return;
    const topX = cx + sway * 1.5;
    const topY = baseY - height;
    if (stage === 2) {
      ctx2.beginPath();
      ctx2.arc(topX, topY, 6, 0, Math.PI * 2);
      ctx2.fillStyle = crop.petal;
      ctx2.fill();
      return;
    }
    // Mature: each crop's own recognisable fruit or flower.
    if (bed.crop === 'moonpetal') {
      const glow = 0.5 + 0.3 * Math.sin(elapsed * 2 + rect.x);
      ctx2.save();
      ctx2.globalAlpha = glow;
      ctx2.beginPath();
      ctx2.arc(topX, topY, 20, 0, Math.PI * 2);
      ctx2.fillStyle = 'rgba(207,228,255,0.25)';
      ctx2.fill();
      ctx2.restore();
      ctx2.fillStyle = crop.petal;
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = (petal / 5) * Math.PI * 2 - Math.PI / 2;
        ctx2.beginPath();
        ctx2.ellipse(topX + Math.cos(angle) * 11, topY + Math.sin(angle) * 11, 8, 5, angle, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.beginPath();
      ctx2.arc(topX, topY, 6, 0, Math.PI * 2);
      ctx2.fillStyle = crop.core;
      ctx2.fill();
    } else if (bed.crop === 'sunberry') {
      ctx2.fillStyle = crop.leaf;
      ctx2.beginPath();
      ctx2.arc(topX - 12, topY + 4, 12, 0, Math.PI * 2);
      ctx2.arc(topX + 12, topY + 4, 12, 0, Math.PI * 2);
      ctx2.fill();
      for (const [dx, dy] of [[-10, -2], [8, -6], [0, 6]]) {
        ctx2.beginPath();
        ctx2.arc(topX + dx, topY + dy, 7, 0, Math.PI * 2);
        ctx2.fillStyle = crop.petal;
        ctx2.fill();
        ctx2.beginPath();
        ctx2.arc(topX + dx - 2, topY + dy - 2, 2, 0, Math.PI * 2);
        ctx2.fillStyle = '#ffe1a8';
        ctx2.fill();
      }
    } else {
      // Starmelon: a big striped melon with a star on top.
      ctx2.beginPath();
      ctx2.ellipse(topX, topY + 6, 20, 15, 0, 0, Math.PI * 2);
      ctx2.fillStyle = crop.petal;
      ctx2.fill();
      ctx2.strokeStyle = '#2a6e42';
      ctx2.lineWidth = 2;
      for (const dx of [-9, 0, 9]) {
        ctx2.beginPath();
        ctx2.moveTo(topX + dx, topY - 8);
        ctx2.quadraticCurveTo(topX + dx * 1.4, topY + 6, topX + dx, topY + 20);
        ctx2.stroke();
      }
      ctx2.fillStyle = crop.core;
      ctx2.font = `bold 13px ${FONT}`;
      ctx2.textAlign = 'center';
      ctx2.textBaseline = 'middle';
      ctx2.fillText('★', topX, topY + 5);
    }
  }

  function drawBeds(state, elapsed) {
    for (let index = 0; index < state.beds.length; index += 1) {
      const bed = state.beds[index];
      const rect = bedRect(index);
      const hovered = state.hoveredBed === index;
      const selected = state.selectedBed === index;
      // Soil: dark when watered, pale when dry.
      ctx.fillStyle = bed.watered ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PALETTE.soilEdge;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.stroke();
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (const fy of [rect.y + 30, rect.y + 62]) {
        ctx.beginPath();
        ctx.moveTo(rect.x + 12, fy);
        ctx.lineTo(rect.x + rect.w - 12, fy);
        ctx.stroke();
      }
      if (bed.watered) {
        ctx.fillStyle = '#7fc4ff';
        for (const [dx, dy] of [[30, 18], [120, 12], [190, 22], [70, 76], [160, 80]]) {
          ctx.beginPath();
          ctx.arc(rect.x + dx, rect.y + dy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // A ripe crop glows so it is easy to spot.
      if (isMature(bed)) {
        const pulse = 0.25 + 0.15 * Math.sin(elapsed * 3 + index);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 4;
        ctx.strokeStyle = PALETTE.bedReady;
        roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 14);
        ctx.stroke();
        ctx.restore();
      }
      drawCrop(ctx, bed, rect, elapsed);
      // Growth pips: one per watered day the crop still needs.
      if (bed.crop !== null && !bed.withered) {
        const crop = CROPS[bed.crop];
        for (let pip = 0; pip < crop.days; pip += 1) {
          ctx.beginPath();
          ctx.arc(rect.x + 16 + pip * 12, rect.y + rect.h - 8, 4, 0, Math.PI * 2);
          ctx.fillStyle = pip < bed.progress ? PALETTE.gold : 'rgba(255,255,255,0.3)';
          ctx.fill();
        }
        if (isFavourite(state.season, bed.crop)) {
          ctx.fillStyle = PALETTE.gold;
          ctx.font = `bold 12px ${FONT}`;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText('★ favourite', rect.x + rect.w - 8, rect.y + 14);
        }
      }
      // Aphid: a dark bug with a red warning mark.
      if (bed.pest !== null) {
        const wiggle = Math.sin(elapsed * 10 + index) * 3;
        const px = rect.x + rect.w / 2 + wiggle;
        const py = rect.y + 26;
        ctx.strokeStyle = PALETTE.pest;
        ctx.lineWidth = 2;
        for (const leg of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.moveTo(px + leg * 0.6, py + 4);
          ctx2Line(ctx, px + leg, py + 12);
        }
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.pest;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 3, py - 3, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#ff5a5a';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px + 11, py - 14, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#ff5a5a';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', px + 11, py - 13);
      }
      // Hover and keyboard selection outlines.
      if (hovered || selected) {
        ctx.lineWidth = selected ? 3.5 : 2;
        ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.55)';
        roundRect(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 14);
        ctx.stroke();
      }
    }
  }

  function ctx2Line(c, x, y) {
    c.lineTo(x, y);
    c.stroke();
  }

  function drawGardener(state, elapsed) {
    const bed = bedRect(state.selectedBed);
    const gx = 1176;
    const gy = Math.min(bed.y + bed.h / 2 + 30, 452);
    const bob = Math.sin(elapsed * 2) * 1.5;
    ctx.save();
    ctx.translate(gx, gy + bob);
    ctx.scale(1.2, 1.2);
    // Legs and boots.
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-14, 18, 10, 20);
    ctx.fillRect(4, 18, 10, 20);
    // Apron body.
    ctx.fillStyle = '#3f7d4e';
    roundRect(ctx, -18, -12, 36, 34, 10);
    ctx.fill();
    // Arms reaching toward the bed, one holding the can.
    ctx.strokeStyle = '#e8b98a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-30, 8);
    ctx.stroke();
    // Head and straw hat.
    ctx.beginPath();
    ctx.arc(0, -24, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c89b';
    ctx.fill();
    ctx.fillStyle = '#e0b34a';
    ctx.beginPath();
    ctx.ellipse(0, -32, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-11, -44, 22, 12);
    // The watering can, in hand.
    const watering = state.tool === TOOL_WATER;
    ctx.save();
    ctx.translate(-34, 2);
    ctx.rotate(watering ? -0.5 : -0.15);
    ctx.fillStyle = '#4a90c2';
    roundRect(ctx, -12, -8, 24, 18, 5);
    ctx.fill();
    ctx.strokeStyle = '#4a90c2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(12, -2);
    ctx.lineTo(26, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(27, -13, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#7fb8dd';
    ctx.fill();
    ctx.restore();
    // Water droplets while the can is tipped.
    if (watering) {
      ctx.fillStyle = '#7fc4ff';
      const drop = (elapsed * 90) % 34;
      for (const dx of [0, 6, -4]) {
        ctx.beginPath();
        ctx.arc(-34 + 30 + dx, 2 + drop + Math.abs(dx) * 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Name tag.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Pip the gardener', gx, gy + 56);
  }

  function drawToolbar(state) {
    ctx.fillStyle = 'rgba(16,22,40,0.72)';
    ctx.fillRect(0, TOOLBAR_Y - 12, W, H - TOOLBAR_Y + 12);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR_Y - 12, W, 2);
    const buttons = toolbarButtons();
    for (const button of buttons) {
      const active = state.tool === button.id;
      ctx.fillStyle = active ? '#2c4a6e' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 10);
      ctx.fill();
      ctx.lineWidth = active ? 2.5 : 1;
      ctx.strokeStyle = active ? PALETTE.gold : 'rgba(255,255,255,0.2)';
      roundRect(ctx, button.x, button.y, button.w, button.h, 10);
      ctx.stroke();
      if (button.id.startsWith('seed-')) {
        const cropId = button.id.slice(5);
        const crop = CROPS[cropId];
        drawSeedIcon(ctx, cropId, button.x + 26, button.y + 26, 30);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(crop.name, button.x + 48, button.y + 18);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `13px ${FONT}`;
        ctx.fillText(`${crop.cost} coins · ${crop.days}d · +${crop.value}`, button.x + 48, button.y + 40);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `bold 12px ${FONT}`;
        ctx.fillText(`[${crop.key}]`, button.x + 48, button.y + 60);
      } else if (button.id === TOOL_WATER) {
        drawDroplet(ctx, button.x + 26, button.y + 26, 26, PALETTE.energy);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Watering Can', button.x + 48, button.y + 18);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `13px ${FONT}`;
        ctx.fillText('1 energy · grow', button.x + 48, button.y + 40);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `bold 12px ${FONT}`;
        ctx.fillText('[4 / W]', button.x + 48, button.y + 60);
      } else {
        ctx.font = `bold 22px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('✋', button.x + 14, button.y + 26);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `bold 15px ${FONT}`;
        ctx.fillText('Harvest', button.x + 48, button.y + 18);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `13px ${FONT}`;
        ctx.fillText('Free · ripe crops', button.x + 48, button.y + 40);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `bold 12px ${FONT}`;
        ctx.fillText('[5 / H]', button.x + 48, button.y + 60);
      }
    }
    // Harvest inventory: what the season has yielded so far.
    let ix = 1000;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('HARVESTED', ix, TOOLBAR_Y + 16);
    for (const cropId of CROP_ORDER) {
      drawSeedIcon(ctx, cropId, ix + 12, TOOLBAR_Y + 46, 22);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(String(state.harvested[cropId]), ix + 30, TOOLBAR_Y + 46);
      ix += 84;
    }
    // Bottom row: controls hint on the left, End Day on the right.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Click a bed to use the tool · Arrows move · Enter applies · 1-5 pick tools · N ends the day · P pauses', 155, BOTTOM_Y + 29);
    const end = endDayButton();
    ctx.fillStyle = '#3a2c4a';
    roundRect(ctx, end.x, end.y, end.w, end.h, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8a6fc0';
    roundRect(ctx, end.x, end.y, end.w, end.h, 10);
    ctx.stroke();
    ctx.fillStyle = '#e8dcff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('🌙 End Day [N]', end.x + end.w / 2, end.y + end.h / 2 + 1);
  }

  function drawMessage(state) {
    if (state.messageTimer <= 0 || state.message === '') return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.messageTimer);
    ctx.font = `bold 16px ${FONT}`;
    const width = ctx.measureText(state.message).width + 36;
    ctx.fillStyle = 'rgba(16,22,40,0.85)';
    roundRect(ctx, W / 2 - width / 2, MESSAGE_Y - 18, width, 34, 17);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, W / 2, MESSAGE_Y);
    ctx.restore();
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(10,14,28,0.72)';
    ctx.fillRect(0, 0, W, H);
    const pw = 640;
    const ph = 150 + lines.length * 30;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, W / 2, py + 48);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, W / 2, py + 96 + index * 30);
    });
    return { px, py, pw, ph };
  }

  function drawTitle(state, best) {
    overlayPanel('MOONPETAL GARDEN', [
      'Tend a moonlit garden through four seasons.',
      'Plant seeds, water them daily, shoo the aphids, harvest at the peak.',
      'The season’s favourite crop pays double — plant with the calendar!',
      '',
      'Press Space or click to start',
    ], PALETTE.gold);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`Best harvest yet: ${best} coins`, W / 2, H / 2 + 168);
    }
  }

  function drawPaused() {
    overlayPanel('PAUSED', ['The garden waits for you.', '', 'Press P or click to keep gardening'], PALETTE.energy);
  }

  function drawOver(state, best) {
    const won = state.yearOver;
    ctx.fillStyle = 'rgba(10,14,28,0.72)';
    ctx.fillRect(0, 0, W, H);
    const pw = 680;
    const ph = 400;
    const px = (W - pw) / 2;
    const py = (H - ph) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = won ? PALETTE.gold : PALETTE.heart;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.stroke();
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.heart;
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(won ? 'A YEAR WELL GROWN' : 'GAME OVER', W / 2, py + 46);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText('FINAL SCORE', W / 2, py + 96);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText(String(state.coins), W / 2, py + 142);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best: ${best} coins`, W / 2, py + 184);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(won ? 'You gardened all four seasons — the year is done!' : 'The garden faded… but the harvest is counted.', W / 2, py + 228);
    ctx.fillText(`Harvested: ${state.harvested.moonpetal} Moonpetal · ${state.harvested.sunberry} Sunberry · ${state.harvested.starmelon} Starmelon`, W / 2, py + 262);
    ctx.fillText(`Best combo: x${Math.max(1, state.bestCombo)}`, W / 2, py + 296);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('Press Space or click to plant again', W / 2, py + 348);
  }

  function draw(state, screen, best, elapsed) {
    frame();
    drawSky(state, elapsed);
    drawHud(state, elapsed);
    drawBeds(state, elapsed);
    drawGardener(state, elapsed);
    drawToolbar(state);
    drawMessage(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  /** The toolbar button under a logical point, or null. */
  function toolButtonAt(x, y) {
    for (const button of toolbarButtons()) {
      if (x >= button.x && x < button.x + button.w && y >= button.y && y < button.y + button.h) return button.id;
    }
    return null;
  }

  function endDayButtonAt(x, y) {
    const end = endDayButton();
    return x >= end.x && x < end.x + end.w && y >= end.y && y < end.y + end.h;
  }

  window.addEventListener('resize', resize);
  resize();

  return { draw, toLogical, toolButtonAt, endDayButtonAt, bedIndexAt };
}
