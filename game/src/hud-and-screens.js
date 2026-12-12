// HUD and screens: the big timed-and-counted numerals across the top, the
// keeper's supplies and clickable buttons in the side panel, and the title,
// floor-complete, tide-out and pause screens in the same visual language.

import { formatClock, exploredPercent } from './archive-state.js';
import { PANEL_RECT } from './lantern-rendering.js';

export const KEEPER_BUTTONS = [
  { id: 'flare', label: '✦ Flare (Space)', x: 898, y: 656, w: 164, h: 46 },
  { id: 'pause', label: '❚❚ Pause (P)', x: 1072, y: 656, w: 162, h: 46 },
  { id: 'map', label: '▦ Map (M)', x: 898, y: 712, w: 164, h: 46 },
  { id: 'restart', label: '↺ Restart (R)', x: 1072, y: 712, w: 162, h: 46 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hudStat(ctx, x, label, value, color, sub) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fbdb4';
  ctx.font = 'bold 14px Verdana, sans-serif';
  ctx.fillText(label, x, 34);
  ctx.fillStyle = color;
  ctx.font = 'bold 46px Verdana, sans-serif';
  ctx.fillText(value, x, 82);
  if (sub) {
    ctx.fillStyle = '#cfe8e2';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(sub, x, 104);
  }
}

export function drawTimedCountedHud(ctx, state, now) {
  const palette = state.design.palette;
  ctx.fillStyle = '#08222a';
  ctx.fillRect(0, 0, 1280, 112);
  ctx.fillStyle = palette.wallEdge;
  ctx.fillRect(0, 110, 1280, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('Tideglass Archive', 24, 40);
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillText('Floor ' + state.floorNumber + '/5 · ' + state.design.name, 24, 68);
  ctx.fillStyle = '#8fbdb4';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('seed ' + state.run.seed, 24, 92);

  const tideDanger = state.tideLeft <= 30;
  const tideColor = tideDanger && Math.floor(now * 2) % 2 === 0 ? '#ff4455' : '#ffb347';
  hudStat(ctx, 330, 'TIME', formatClock(state.elapsed), '#ffffff');
  hudStat(ctx, 510, 'STEPS', String(state.steps), '#ffffff');
  hudStat(ctx, 690, 'SEALS', state.sealsHeld + '/' + state.seals.length, '#ff5560',
    state.exitUnlocked ? 'EXIT OPEN →' : 'gate sealed');
  hudStat(ctx, 880, 'TIDE CLOCK', formatClock(state.tideLeft), tideColor,
    tideDanger ? 'TIDE RISING!' : 'before the flood');
  hudStat(ctx, 1100, 'MAP', exploredPercent(state) + '%', palette.accent, 'explored');
}

function supplyBar(ctx, x, y, w, label, fraction, color, valueText) {
  ctx.fillStyle = '#cfe8e2';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 7, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = color;
  if (fraction > 0) {
    roundRect(ctx, x, y + 7, Math.max(13, w * Math.min(1, fraction)), 13, 6);
    ctx.fill();
  }
}

export function drawKeeperSuppliesAndButtons(ctx, state, muted) {
  const x = PANEL_RECT.x + 22;
  const w = PANEL_RECT.w - 44;
  supplyBar(ctx, x, 566, w, 'Stamina (Shift sprint)', state.stamina, '#7be495',
    Math.round(state.stamina * 100) + '%');
  supplyBar(ctx, x, 606, w, 'Lantern oil (Space flare)', state.oilLeft / 4, '#19e3d2',
    '× ' + state.oilLeft);
  ctx.fillStyle = '#cfe8e2';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Chalk marks (right-click)', x, 644);
  ctx.textAlign = 'right';
  ctx.fillText('× ' + state.chalkLeft, x + w, 644);

  for (const button of KEEPER_BUTTONS) {
    const label = button.id === 'pause' && state.run.screen === 'paused'
      ? '▶ Resume (P)' : button.label;
    ctx.fillStyle = '#0e3d47';
    roundRect(ctx, button.x, button.y, button.w, button.h, 11);
    ctx.fill();
    ctx.strokeStyle = state.design.palette.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eafffa';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }
  if (muted) {
    ctx.fillStyle = '#8fbdb4';
    ctx.font = '14px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('sound off (Q)', PANEL_RECT.x + PANEL_RECT.w - 22, PANEL_RECT.y + 24);
  }
}

export function drawKeeperMessage(ctx, state, now) {
  if (!state.run.message || now > state.run.messageUntil) return;
  ctx.font = 'bold 24px Verdana, sans-serif';
  const w = ctx.measureText(state.run.message).width + 44;
  const x = 438 - w / 2;
  ctx.fillStyle = 'rgba(4, 24, 30, 0.88)';
  roundRect(ctx, x, 126, w, 46, 23);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.run.message, 438, 150);
  ctx.textBaseline = 'alphabetic';
}

function dimStage(ctx) {
  ctx.fillStyle = 'rgba(4, 18, 24, 0.82)';
  ctx.fillRect(0, 0, 1280, 800);
}

function centreCard(ctx, w, h) {
  const x = (1280 - w) / 2;
  const y = (800 - h) / 2;
  ctx.fillStyle = '#0a2e36';
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y, w, h };
}

export function drawTitleScreen(ctx, run, now) {
  dimStage(ctx);
  const card = centreCard(ctx, 760, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#19e3d2';
  ctx.font = 'bold 21px Verdana, sans-serif';
  ctx.fillText('✦  A LANTERN MAZE  ✦', 640, card.y + 58);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillText('Tideglass Archive', 640, card.y + 132);
  ctx.fillStyle = '#e8f4f0';
  ctx.font = '23px Georgia, serif';
  ctx.fillText('Collect the brass seals, unseal the gold gate,', 640, card.y + 190);
  ctx.fillText('and escape each flooded floor before the tide clock runs out.', 640, card.y + 224);
  ctx.font = 'bold 21px Verdana, sans-serif';
  ctx.fillStyle = '#cfe8e2';
  ctx.fillText('Arrows / WASD move · Shift sprint · Space flare', 640, card.y + 282);
  ctx.fillText('Click explored corridors to walk · right-click chalk', 640, card.y + 316);
  ctx.fillText('M map · P pause · R restart · 5 floors, wardens below', 640, card.y + 350);
  const pulse = 1 + 0.03 * Math.sin(now * 4);
  ctx.save();
  ctx.translate(640, card.y + 424);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd34d';
  roundRect(ctx, -170, -32, 340, 64, 16);
  ctx.fill();
  ctx.fillStyle = '#4d3400';
  ctx.font = 'bold 28px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  Start keeping', 0, 2);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8fbdb4';
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillText('Press Enter or click · seed ' + run.seed, 640, card.y + 486);
}

export function drawFloorCompleteScreen(ctx, state) {
  dimStage(ctx);
  const done = state.finished;
  const card = centreCard(ctx, 680, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7be495';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText(done.gameComplete ? '✦ THE ARCHIVE IS KEPT ✦' : '✦ FLOOR ' + state.floorNumber + ' COMPLETE ✦',
    640, card.y + 62);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(done.gameComplete ? 'You outran the tide' : 'Through the gold gate', 640, card.y + 124);
  // Rank medallion.
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.arc(640, card.y + 212, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5f00';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#4d3400';
  ctx.font = 'bold 62px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(done.rank, 640, card.y + 216);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#e8f4f0';
  ctx.font = 'bold 27px Verdana, sans-serif';
  ctx.fillText('Time ' + formatClock(state.elapsed) + '   ·   Steps ' + state.steps +
    '   ·   Seals ' + state.sealsHeld + '/' + state.seals.length, 640, card.y + 312);
  ctx.fillStyle = '#19e3d2';
  ctx.font = 'bold 34px Verdana, sans-serif';
  ctx.fillText('Score ' + done.score.toLocaleString('en-US') +
    '   ·   Tide left ' + formatClock(state.tideLeft), 640, card.y + 362);
  ctx.fillStyle = '#cfe8e2';
  ctx.font = '20px Verdana, sans-serif';
  ctx.fillText('Best time on this floor: ' + formatClock(done.bestTime) +
    '   ·   Map ' + exploredPercent(state) + '% explored', 640, card.y + 402);
  ctx.fillStyle = '#ffd34d';
  roundRect(ctx, 470, card.y + 424, 340, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#4d3400';
  ctx.font = 'bold 25px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(done.gameComplete ? '▶  Keep again (Enter)' : '▶  Next floor (Enter)', 640, card.y + 453);
  ctx.textBaseline = 'alphabetic';
}

export function drawTideOutScreen(ctx, state) {
  dimStage(ctx);
  const card = centreCard(ctx, 640, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5560';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText('🌊  THE TIDE TOOK FLOOR ' + state.floorNumber, 640, card.y + 66);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('The stacks are flooded', 640, card.y + 130);
  ctx.fillStyle = '#e8f4f0';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText('Time ' + formatClock(state.elapsed) + '   ·   Steps ' + state.steps +
    '   ·   Seals ' + state.sealsHeld + '/' + state.seals.length, 640, card.y + 196);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#cfe8e2';
  ctx.fillText('Sprint the straights, flare at crossroads, and chalk the turns', 640, card.y + 244);
  ctx.fillText('you have already tried — the map remembers the rest.', 640, card.y + 276);
  ctx.fillStyle = '#ffd34d';
  roundRect(ctx, 470, card.y + 312, 340, 56, 14);
  ctx.fill();
  ctx.fillStyle = '#4d3400';
  ctx.font = 'bold 25px Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('↺  Retry floor (Enter)', 640, card.y + 341);
  ctx.textBaseline = 'alphabetic';
}

export function drawPauseOverlay(ctx, state) {
  dimStage(ctx);
  const card = centreCard(ctx, 520, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('Paused', 640, card.y + 92);
  ctx.fillStyle = '#e8f4f0';
  ctx.font = 'bold 23px Verdana, sans-serif';
  ctx.fillText('Floor ' + state.floorNumber + ' · ' + state.design.name, 640, card.y + 142);
  ctx.fillText('Time ' + formatClock(state.elapsed) + ' · Steps ' + state.steps +
    ' · Tide ' + formatClock(state.tideLeft), 640, card.y + 182);
  ctx.fillStyle = '#cfe8e2';
  ctx.font = '20px Verdana, sans-serif';
  ctx.fillText('Press P or click Resume to keep going', 640, card.y + 238);
  ctx.fillText('Q sound on/off · R restart floor', 640, card.y + 272);
}
