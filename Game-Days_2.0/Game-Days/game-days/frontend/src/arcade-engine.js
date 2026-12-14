// Neon Dodge's simulation step. This file is mirrored by backend/src/ArcadeReplay.php
// (and by the preview server's versioned copies under preview/*-arcade-engine.mjs):
// the browser plays the game locally, then the server replays the same inputs through
// this exact logic to compute the score itself. Keep both sides in lockstep on purpose.

export const MAX_TICKS = 18000; // 300s at 60 ticks/s: the hard cap on a run's length

export function createGame(seed) {
  return {
    seed: seed >>> 0,
    tick: 0,
    spawn: 0,
    yellowSpawn: 0,
    blueSpawn: 0,
    redSpawn: 0,
    invincibleUntil: 0,
    items: [],
    score: 0,
    x: 500,
    finished: false,
  };
}

// Small LCG so the exact same seed always produces the exact same obstacle pattern,
// in the browser and in the server's replay.
function random(game) {
  game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  return game.seed / 4294967296;
}

export function stepGame(game, x) {
  if (game.finished) return;
  game.x = Math.max(30, Math.min(970, Math.round(x)));

  const elapsed = game.tick / 60;
  const density = game.tick >= 7200 ? Math.max(0.48, 0.58 - (elapsed - 120) * 0.001) : 1;

  // Purple obstacles: present from the start, slowly thinning out after 2 minutes.
  game.spawn++;
  if (game.tick === 9000 || game.spawn >= Math.round((0.40 - Math.min(elapsed * 0.0035, 0.19)) * 60 * density)) {
    game.spawn = 0;
    game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: random(game) < 0.28, color: 'purple' });
    if (game.tick >= 9000) game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'purple' });
  }

  // Yellow wave kicks in at 30s (tick 1800).
  if (game.tick >= 1800) {
    game.yellowSpawn++;
    if (game.tick === 1800 || game.tick === 9000 || game.yellowSpawn >= Math.round(Math.max(0.6, 0.9 - (elapsed - 30) * 0.003) * 60 * density)) {
      game.yellowSpawn = 0;
      game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'yellow' });
      if (game.tick >= 9000) game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'yellow' });
    }
  }

  // Blue wave kicks in at 1min (tick 3600).
  if (game.tick >= 3600) {
    game.blueSpawn++;
    if (game.tick === 3600 || game.tick === 9000 || game.blueSpawn >= Math.round(Math.max(0.7, 1.1 - (elapsed - 60) * 0.003) * 60 * density)) {
      game.blueSpawn = 0;
      game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'blue' });
      if (game.tick >= 9000) game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'blue' });
    }
  }

  // Red wave kicks in at 1min30 (tick 5400); these bounce sideways instead of falling straight.
  if (game.tick >= 5400) {
    game.redSpawn++;
    if (game.tick === 5400 || game.tick === 9000 || game.redSpawn >= Math.round(Math.max(1.25, 1.8 - (elapsed - 90) * 0.003) * 60 * density)) {
      game.redSpawn = 0;
      game.items.push({ x: random(game) * 720 + 40, y: -30, bonus: false, color: 'red', vx: (random(game) < 0.5 ? -1 : 1) * (180 + random(game) * 60) });
      if (game.tick >= 9000) game.items.push({ x: random(game) * 720 + 40, y: -30, bonus: false, color: 'red', vx: (random(game) < 0.5 ? -1 : 1) * (180 + random(game) * 60) });
    }
  }

  // Rainbow invincibility ball, every 30s on the dot (tick multiple of 1800).
  if (game.tick > 0 && game.tick % 1800 === 0) {
    game.items.push({ x: random(game) * 680 + 60, y: -30, bonus: false, power: true, color: 'rainbow' });
  }

  // Power-ups are checked for collision before anything else, so invincibility
  // from this same frame already protects against obstacles spawned alongside it.
  game.items = [
    ...game.items.filter(item => item.power),
    ...game.items.filter(item => !item.power),
  ];

  for (const item of game.items) {
    if (item.color === 'red') {
      item.x += item.vx / 60;
      if (item.x < 28) {
        item.x = 56 - item.x;
        item.vx = Math.abs(item.vx);
      } else if (item.x > 772) {
        item.x = 1544 - item.x;
        item.vx = -Math.abs(item.vx);
      }
    }

    const multiplier = item.color === 'yellow' ? 1.06
      : item.color === 'blue' ? 1.12
      : item.color === 'red' ? 0.9
      : item.power ? 0.8
      : 1;
    item.y += (170 + Math.min(elapsed * 6, 300)) * multiplier / 60;

    const hitRadius = item.power ? 32 : item.color === 'red' ? 22 : 28;
    if (Math.abs(item.x - game.x * 0.8) < hitRadius && Math.abs(item.y - 419) < 25) {
      item.y = 600;
      if (item.power) game.invincibleUntil = game.tick + 300;
      else if (item.bonus) game.score += 100;
      else if (game.tick >= game.invincibleUntil) {
        game.finished = true;
        break;
      }
    }
  }

  game.items = game.items.filter(item => item.y < 530);
  if (!game.finished) game.score += 10 / 60;
  game.tick++;
  if (game.tick >= MAX_TICKS) game.finished = true;
}

// Re-simulates a finished run frame by frame from its recorded inputs, so the
// server never has to trust a score the browser sends it directly.
export function verifyReplay(seed, inputs, ticks) {
  if (
    !Number.isInteger(ticks) || ticks < 1 || ticks > MAX_TICKS ||
    !Array.isArray(inputs) || inputs.length < 1 || inputs.length > MAX_TICKS
  ) throw Error('Replay invalide');

  let previous = -1;
  for (const entry of inputs) {
    if (
      !Array.isArray(entry) || entry.length !== 2 ||
      !Number.isInteger(entry[0]) || entry[0] <= previous || entry[0] >= ticks ||
      !Number.isInteger(entry[1]) || entry[1] < 30 || entry[1] > 970
    ) throw Error('Replay invalide');
    previous = entry[0];
  }
  if (inputs[0][0] !== 0) throw Error('Replay invalide');

  const game = createGame(seed);
  let index = 0;
  let x = 500;
  for (let tick = 0; tick < ticks; tick++) {
    if (inputs[index]?.[0] === tick) x = inputs[index++][1];
    stepGame(game, x);
    if (game.finished && tick !== ticks - 1) throw Error('Replay terminé trop tôt');
  }
  if (!game.finished) throw Error('Partie non terminée');
  return Math.floor(game.score);
}
