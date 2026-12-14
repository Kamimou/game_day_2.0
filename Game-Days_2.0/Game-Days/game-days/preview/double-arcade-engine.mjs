export const MAX_TICKS = 18000;
export function createGame(seed) {
  return {
    seed: seed >>> 0,
    tick: 0,
    spawn: 0,
    yellowSpawn: 0,
    blueSpawn: 0,
    redSpawn: 0,
    items: [],
    score: 0,
    x: 500,
    finished: false,
  };
}
function random(game) {
  game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  return game.seed / 4294967296;
}
export function stepGame(game, x) {
  if (game.finished) return;
  game.x = Math.max(30, Math.min(970, Math.round(x)));
  const elapsed = game.tick / 60,
    density = game.tick >= 7200 ? Math.max(0.48, 0.58 - (elapsed - 120) * 0.001) : 1;
  game.spawn++;
  if (
    game.tick === 9000 ||
    game.spawn >= Math.round((0.4 - Math.min(elapsed * 0.0035, 0.19)) * 60 * density)
  ) {
    game.spawn = 0;
    game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: random(game) < 0.28, color: 'purple' });
    if (game.tick >= 9000)
      game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'purple' });
  }
  if (game.tick >= 1800) {
    game.yellowSpawn++;
    if (
      game.tick === 1800 ||
      game.tick === 9000 ||
      game.yellowSpawn >= Math.round(Math.max(0.6, 0.9 - (elapsed - 30) * 0.003) * 60 * density)
    ) {
      game.yellowSpawn = 0;
      game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'yellow' });
      if (game.tick >= 9000)
        game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'yellow' });
    }
  }
  if (game.tick >= 3600) {
    game.blueSpawn++;
    if (
      game.tick === 3600 ||
      game.tick === 9000 ||
      game.blueSpawn >= Math.round(Math.max(0.7, 1.1 - (elapsed - 60) * 0.003) * 60 * density)
    ) {
      game.blueSpawn = 0;
      game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'blue' });
      if (game.tick >= 9000)
        game.items.push({ x: random(game) * 740 + 30, y: -30, bonus: false, color: 'blue' });
    }
  }
  if (game.tick >= 5400) {
    game.redSpawn++;
    if (
      game.tick === 5400 ||
      game.tick === 9000 ||
      game.redSpawn >= Math.round(Math.max(1.25, 1.8 - (elapsed - 90) * 0.003) * 60 * density)
    ) {
      game.redSpawn = 0;
      game.items.push({
        x: random(game) * 720 + 40,
        y: -30,
        bonus: false,
        color: 'red',
        vx: (random(game) < 0.5 ? -1 : 1) * (180 + random(game) * 60),
      });
      if (game.tick >= 9000)
        game.items.push({
          x: random(game) * 720 + 40,
          y: -30,
          bonus: false,
          color: 'red',
          vx: (random(game) < 0.5 ? -1 : 1) * (180 + random(game) * 60),
        });
    }
  }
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
    const multiplier =
      item.color === 'yellow' ? 1.06 : item.color === 'blue' ? 1.12 : item.color === 'red' ? 0.9 : 1;
    item.y += ((170 + Math.min(elapsed * 6, 300)) * multiplier) / 60;
    if (Math.abs(item.x - game.x * 0.8) < (item.color === 'red' ? 22 : 28) && Math.abs(item.y - 419) < 25) {
      item.y = 600;
      if (item.bonus) game.score += 100;
      else {
        game.finished = true;
        break;
      }
    }
  }
  game.items = game.items.filter((item) => item.y < 530);
  if (!game.finished) game.score += 10 / 60;
  game.tick++;
  if (game.tick >= MAX_TICKS) game.finished = true;
}
export function verifyReplay(seed, inputs, ticks) {
  if (
    !Number.isInteger(ticks) ||
    ticks < 1 ||
    ticks > MAX_TICKS ||
    !Array.isArray(inputs) ||
    inputs.length < 1 ||
    inputs.length > MAX_TICKS
  )
    throw Error('Replay invalide');
  let previous = -1;
  for (const entry of inputs) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      !Number.isInteger(entry[0]) ||
      entry[0] <= previous ||
      entry[0] >= ticks ||
      !Number.isInteger(entry[1]) ||
      entry[1] < 30 ||
      entry[1] > 970
    )
      throw Error('Replay invalide');
    previous = entry[0];
  }
  if (inputs[0][0] !== 0) throw Error('Replay invalide');
  const game = createGame(seed);
  let index = 0,
    x = 500;
  for (let tick = 0; tick < ticks; tick++) {
    if (inputs[index]?.[0] === tick) x = inputs[index++][1];
    stepGame(game, x);
    if (game.finished && tick !== ticks - 1) throw Error('Replay terminé trop tôt');
  }
  if (!game.finished) throw Error('Partie non terminée');
  return Math.floor(game.score);
}
