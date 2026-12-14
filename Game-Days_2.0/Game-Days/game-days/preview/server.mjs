import { setupArcade, handleArcade } from './arcade.mjs';
// Local preview API. Production API lives in backend/ and uses Symfony + MySQL.
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dir = path.dirname(fileURLToPath(import.meta.url));
const runtime = path.join(dir, '.runtime');
mkdirSync(runtime, { recursive: true });
const credentials = path.join(runtime, 'credentials.json');
const access = existsSync(credentials)
  ? JSON.parse(readFileSync(credentials, 'utf8'))
  : { email: 'equipe@gamedays.local', password: randomBytes(12).toString('base64url') };
if (!existsSync(credentials)) writeFileSync(credentials, JSON.stringify(access));
writeFileSync(
  path.join(dir, 'ACCES-ADMIN-LOCAL.txt'),
  `Aperçu local uniquement\nPage : http://127.0.0.1:5173/#/admin\nEmail : ${access.email}\nMot de passe : ${access.password}\nNe pas utiliser ces accès en production.\n`,
);
const salt = randomBytes(16),
  hash = scryptSync(access.password, salt, 64);
const db = new DatabaseSync(process.env.GD_DB || path.join(runtime, 'preview.sqlite'));
db.exec(
  `CREATE TABLE IF NOT EXISTS registrations(id TEXT PRIMARY KEY, reference TEXT NOT NULL, firstName TEXT NOT NULL,lastName TEXT NOT NULL,nickname TEXT NOT NULL,email TEXT NOT NULL, category TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',imageConsent INTEGER NOT NULL,createdAt TEXT NOT NULL,UNIQUE(email,category));`,
);
setupArcade(db);
const caps = { 'mario-kart': 8, smash: 8, fifa: 8, chill: 20 };
const sessions = new Map(),
  attempts = new Map();
const reply = (res, status, data) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
};
const userFor = (req) => {
  const token = (req.headers.cookie || '')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('gd_session='))
    ?.slice(11);
  const found = sessions.get(token);
  if (found && found.expires > Date.now()) return found;
  return null;
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1:8787');
    if (!url.pathname.startsWith('/api/')) return reply(res, 404, { error: 'Page introuvable.' });
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (!req.headers['content-type']?.startsWith('application/json'))
        return reply(res, 415, { error: 'Format JSON requis.' });
      if (
        req.headers.origin &&
        ![
          'http://127.0.0.1:' + (process.env.GD_FRONT_PORT || 5173),
          'http://127.0.0.1:' + (process.env.GD_PORT || 8787),
        ].includes(req.headers.origin)
      )
        return reply(res, 403, { error: 'Origine refusée.' });
    }
    let body = {};
    if (!['GET', 'HEAD'].includes(req.method)) {
      let text = '';
      for await (const chunk of req) {
        text += chunk;
        if (text.length > (url.pathname === '/api/arcade/finish' ? 300000 : 12000))
          return reply(res, 413, { error: 'Demande trop volumineuse.' });
      }
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        return reply(res, 400, { error: 'Demande invalide.' });
      }
    }
    if (handleArcade({ url, req, res, body, db, user: userFor(req), reply })) return;
    if (url.pathname === '/api/availability' && req.method === 'GET') {
      const result = {};
      for (const [category, capacity] of Object.entries(caps)) {
        const count = db
          .prepare("SELECT COUNT(*) n FROM registrations WHERE category=? AND status='accepted'")
          .get(category).n;
        result[category] = { capacity, accepted: count, remaining: capacity - count };
      }
      return reply(res, 200, result);
    }
    if (url.pathname === '/api/tournament' && req.method === 'GET')
      return reply(res, 200, {
        name: 'Game Day',
        date: null,
        location: 'IUT · salle à confirmer',
        capacities: caps,
      });
    if (url.pathname === '/api/registrations' && req.method === 'POST') {
      const clean = {};
      for (const [k, max] of Object.entries({ firstName: 80, lastName: 80, nickname: 40, email: 180 })) {
        if (typeof body[k] !== 'string' || !body[k].trim() || body[k].length > max)
          return reply(res, 422, { error: 'Merci de compléter correctement tous les champs.' });
        clean[k] = body[k].trim();
      }
      clean.email = clean.email.toLowerCase();
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) ||
        !Object.hasOwn(caps, body.category) ||
        body.rules !== true ||
        typeof body.imageConsent !== 'boolean'
      )
        return reply(res, 422, { error: 'Vérifie ton email, ta session et l’acceptation du règlement.' });
      const reference = 'GD-' + randomBytes(4).toString('hex').toUpperCase();
      try {
        db.prepare('INSERT INTO registrations VALUES(?,?,?,?,?,?,?,?,?,?)').run(
          randomUUID(),
          reference,
          clean.firstName,
          clean.lastName,
          clean.nickname,
          clean.email,
          body.category,
          'pending',
          body.imageConsent ? 1 : 0,
          new Date().toISOString(),
        );
      } catch (e) {
        if (e.message.includes('UNIQUE'))
          return reply(res, 409, { error: 'Une demande existe déjà pour cet email et cette session.' });
        throw e;
      }
      return reply(res, 201, { reference, status: 'pending' });
    }
    if (url.pathname === '/api/admin/session' && req.method === 'GET')
      return reply(res, 200, { user: userFor(req)?.user || null });
    if (url.pathname === '/api/admin/login' && req.method === 'POST') {
      const ip = req.socket.remoteAddress;
      const attempt = attempts.get(ip) || { count: 0, until: Date.now() + 900000 };
      if (attempt.until < Date.now()) {
        attempt.count = 0;
        attempt.until = Date.now() + 900000;
      }
      if (attempt.count >= 10)
        return reply(res, 429, { error: 'Trop de tentatives. Réessaie dans quinze minutes.' });
      const candidate = scryptSync(
        typeof body.password === 'string' ? body.password.slice(0, 256) : '',
        salt,
        64,
      );
      if (body.email !== access.email || !timingSafeEqual(candidate, hash)) {
        attempt.count++;
        attempts.set(ip, attempt);
        return reply(res, 401, { error: 'Email ou mot de passe incorrect.' });
      }
      attempts.delete(ip);
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { user: { email: access.email }, expires: Date.now() + 8 * 3600000 });
      res.setHeader('Set-Cookie', `gd_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);
      return reply(res, 200, { user: { email: access.email } });
    }
    if (url.pathname.startsWith('/api/admin/')) {
      const session = userFor(req);
      if (!session) return reply(res, 401, { error: 'Connecte-toi à l’espace organisateur.' });
      if (url.pathname === '/api/admin/logout' && req.method === 'POST') {
        for (const [token, value] of sessions) if (value === session) sessions.delete(token);
        res.setHeader('Set-Cookie', 'gd_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return reply(res, 200, { ok: true });
      }
      if (url.pathname === '/api/admin/registrations' && req.method === 'GET')
        return reply(res, 200, {
          registrations: db
            .prepare('SELECT * FROM registrations ORDER BY createdAt DESC')
            .all()
            .map((r) => ({ ...r, imageConsent: !!r.imageConsent })),
        });
      const match = url.pathname.match(/^\/api\/admin\/registrations\/([a-f0-9-]+)$/);
      if (match && req.method === 'PATCH') {
        if (!['pending', 'accepted', 'rejected'].includes(body.status))
          return reply(res, 422, { error: 'Statut invalide.' });
        db.exec('BEGIN IMMEDIATE');
        try {
          const row = db.prepare('SELECT * FROM registrations WHERE id=?').get(match[1]);
          if (!row) {
            db.exec('ROLLBACK');
            return reply(res, 404, { error: 'Inscription introuvable.' });
          }
          if (body.status === 'accepted' && row.status !== 'accepted') {
            const count = db
              .prepare("SELECT COUNT(*) n FROM registrations WHERE category=? AND status='accepted'")
              .get(row.category).n;
            if (count >= caps[row.category]) {
              db.exec('ROLLBACK');
              return reply(res, 409, {
                error: 'Cette session est complète. Impossible d’accepter une place supplémentaire.',
              });
            }
          }
          db.prepare('UPDATE registrations SET status=? WHERE id=?').run(body.status, row.id);
          db.exec('COMMIT');
          return reply(res, 200, { ok: true });
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      }
    }
    reply(res, 404, { error: 'Route introuvable.' });
  } catch (e) {
    console.error(e.message);
    reply(res, 500, { error: 'Le service est momentanément indisponible.' });
  }
});
server.listen(Number(process.env.GD_PORT) || 8787, '127.0.0.1', () =>
  console.log('API locale prête sur http://127.0.0.1:' + (process.env.GD_PORT || 8787)),
);
