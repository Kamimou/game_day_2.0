import { verifyReplay as verifyDoubleReplay } from './double-arcade-engine.mjs';
import { verifyReplay as verifyExtremeReplay } from './extreme-arcade-engine.mjs';
import { verifyReplay as verifyRedReplay } from './red-arcade-engine.mjs';
import { verifyReplay as verifyTieredReplay } from './tiered-arcade-engine.mjs';
import { verifyReplay as verifyLegacyReplay } from './legacy-arcade-engine.mjs';
import { randomBytes, createHash } from 'node:crypto';
import { verifyReplay } from '../frontend/src/arcade-engine.js';
export function setupArcade(db) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS arcade_runs(id TEXT PRIMARY KEY,firstName TEXT NOT NULL,lastName TEXT NOT NULL,seed INTEGER NOT NULL,startedAt INTEGER NOT NULL,finished INTEGER NOT NULL DEFAULT 0);CREATE TABLE IF NOT EXISTS arcade_scores(id INTEGER PRIMARY KEY AUTOINCREMENT,firstName TEXT NOT NULL,lastName TEXT NOT NULL,playerKey TEXT NOT NULL,score INTEGER NOT NULL,createdAt TEXT NOT NULL);`,
  );
}
const ensureVersion = (db) => {
  if (
    !db
      .prepare('PRAGMA table_info(arcade_runs)')
      .all()
      .some((column) => column.name === 'rulesVersion')
  )
    db.exec('ALTER TABLE arcade_runs ADD COLUMN rulesVersion INTEGER NOT NULL DEFAULT 1');
};
export const rankingSql =
  'SELECT s.* FROM arcade_scores s WHERE NOT EXISTS (SELECT 1 FROM arcade_scores other WHERE other.playerKey=s.playerKey AND (other.score>s.score OR (other.score=s.score AND other.id<s.id))) ORDER BY s.score DESC,s.id ASC';
export function handleArcade({ url, req, res, body, db, user, reply }) {
  ensureVersion(db);
  if (url.pathname === '/api/arcade/leader' && req.method === 'GET') {
    const row = db.prepare('SELECT score FROM arcade_scores ORDER BY score DESC,id ASC LIMIT 1').get();
    reply(res, 200, { score: row?.score ?? null });
    return true;
  }
  if (url.pathname === '/api/admin/arcade-scores' && req.method === 'GET') {
    if (!user) reply(res, 401, { error: 'Connecte-toi à l’espace organisateur.' });
    else reply(res, 200, { scores: db.prepare(rankingSql).all() });
    return true;
  }
  if (url.pathname === '/api/arcade/start' && req.method === 'POST') {
    if (body.rulesVersion !== 7) {
      reply(res, 409, { error: 'Le jeu a été mis à jour. Actualise la page avant de rejouer.' });
      return true;
    }
    for (const name of ['firstName', 'lastName'])
      if (typeof body[name] !== 'string' || !body[name].trim() || body[name].length > 80) {
        reply(res, 422, { error: 'Indique ton nom et ton prénom (80 caractères maximum).' });
        return true;
      }
    const runId = randomBytes(24).toString('hex'),
      seed = randomBytes(4).readUInt32LE();
    db.prepare(
      'INSERT INTO arcade_runs(id,firstName,lastName,seed,startedAt,finished,rulesVersion) VALUES(?,?,?,?,?,0,7)',
    ).run(runId, body.firstName.trim(), body.lastName.trim(), seed, Date.now());
    reply(res, 201, { runId, seed, rulesVersion: 7 });
    return true;
  }
  if (url.pathname === '/api/arcade/finish' && req.method === 'POST') {
    const run =
      typeof body.runId === 'string'
        ? db.prepare('SELECT * FROM arcade_runs WHERE id=?').get(body.runId)
        : null;
    if (!run || run.finished) {
      reply(res, 409, { error: 'Cette partie est introuvable ou déjà enregistrée.' });
      return true;
    }
    if (
      Date.now() - run.startedAt > 7200000 ||
      !Number.isInteger(body.ticks) ||
      body.ticks / 60 > (Date.now() - run.startedAt) / 1000 + 2
    ) {
      reply(res, 422, { error: 'La durée de cette partie est invalide.' });
      return true;
    }
    let score;
    try {
      score = verifyRunReplay(run, body.inputs, body.ticks);
    } catch {
      reply(res, 422, { error: 'Impossible de vérifier cette partie. Relance le jeu et réessaie.' });
      return true;
    }
    const playerKey = createHash('sha256')
      .update(run.firstName.toLowerCase() + '\n' + run.lastName.toLowerCase())
      .digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      const updated = db.prepare('UPDATE arcade_runs SET finished=1 WHERE id=? AND finished=0').run(run.id);
      if (updated.changes !== 1) {
        db.exec('ROLLBACK');
        reply(res, 409, { error: 'Cette partie est déjà enregistrée.' });
        return true;
      }
      db.prepare(
        'INSERT INTO arcade_scores(firstName,lastName,playerKey,score,createdAt) VALUES(?,?,?,?,?)',
      ).run(run.firstName, run.lastName, playerKey, score, new Date().toISOString());
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    reply(res, 201, { score });
    return true;
  }
  return false;
}

function verifyRunReplay(run, inputs, ticks) {
  if (run.rulesVersion < 2) return verifyLegacyReplay(run.seed, inputs, ticks);
  try {
    return (
      run.rulesVersion >= 7
        ? verifyReplay
        : run.rulesVersion === 6
          ? verifyDoubleReplay
          : run.rulesVersion === 5
            ? verifyExtremeReplay
            : run.rulesVersion === 4
              ? verifyRedReplay
              : verifyTieredReplay
    )(run.seed, inputs, ticks);
  } catch (error) {
    if (run.rulesVersion === 2) return verifyLegacyReplay(run.seed, inputs, ticks);
    throw error;
  }
}
