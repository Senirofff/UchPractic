import express from 'express';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const hashPassword = promisify(scrypt);
const sessionDuration = 7 * 24 * 60 * 60 * 1000;
const publicUser = ({ id, name, email }) => ({ id, name, email });

export function createAuthRouter(dataDirectory) {
  mkdirSync(dataDirectory, { recursive: true });
  const usersFile = path.join(dataDirectory, 'users.json');
  const users = existsSync(usersFile) ? JSON.parse(readFileSync(usersFile, 'utf8')) : [];
  const sessions = new Map();
  const attempts = new Map();
  const router = express.Router();
  const token = (req) => req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('neko_session='))?.slice(13);
  const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/', maxAge: sessionDuration });
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, session] of sessions) if (session.expires <= now) sessions.delete(key);
    for (const [key, attempt] of attempts) if (attempt.reset <= now) attempts.delete(key);
  }, 60_000);
  cleanup.unref();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      // Requests with an Origin must come from this application.
      if (req.headers.origin) {
        let origin;
        try { origin = new URL(req.headers.origin); } catch { return res.status(403).json({ error: 'Недопустимый источник запроса.' }); }
        if (origin.host !== req.get('host') || origin.protocol !== `${req.protocol}:`) return res.status(403).json({ error: 'Недопустимый источник запроса.' });
      }
      if (req.get('content-type')?.split(';')[0] !== 'application/json') return res.status(415).json({ error: 'Ожидается JSON.' });
      if (['/login', '/register'].includes(req.path)) {
        let attempt = attempts.get(req.ip);
        if (!attempt || attempt.reset <= Date.now()) { attempt = { count: 0, reset: Date.now() + 15 * 60_000 }; attempts.set(req.ip, attempt); }
        if (++attempt.count > 30) return res.status(429).json({ error: 'Слишком много попыток. Попробуйте через 15 минут.' });
      }
    }
    next();
  });
  router.use(express.json({ limit: '8kb' }));

  function startSession(req, res, user) {
    sessions.delete(token(req));
    const id = randomBytes(32).toString('hex');
    sessions.set(id, { userId: user.id, expires: Date.now() + sessionDuration });
    res.cookie('neko_session', id, cookieOptions(req));
  }

  router.get('/me', (req, res) => {
    const session = sessions.get(token(req));
    const user = session && session.expires > Date.now() && users.find((entry) => entry.id === session.userId);
    res.json({ user: user ? publicUser(user) : null });
  });

  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60 ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Укажите имя (2–60 символов), корректную почту и пароль (8–128 символов).' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const salt = randomBytes(16).toString('hex');
    const hash = (await hashPassword(password, salt, 64)).toString('hex');
    // Check after hashing too, so simultaneous requests cannot create duplicates.
    if (users.some((user) => user.email === normalizedEmail)) return res.status(409).json({ error: 'Эта почта уже зарегистрирована. Войдите в аккаунт.' });
    const user = { id: randomUUID(), name: name.trim(), email: normalizedEmail, salt, hash };
    writeFileSync(`${usersFile}.tmp`, JSON.stringify([...users, user], null, 2), { mode: 0o600 });
    renameSync(`${usersFile}.tmp`, usersFile);
    users.push(user);
    startSession(req, res, user);
    res.status(201).json({ user: publicUser(user) });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || email.length > 254 || typeof password !== 'string' || !password.length || password.length > 128) return res.status(400).json({ error: 'Укажите почту и пароль.' });
    const user = users.find((entry) => entry.email === email.trim().toLowerCase());
    const hash = await hashPassword(password, user?.salt || '00000000000000000000000000000000', 64);
    if (!user || !timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) return res.status(401).json({ error: 'Неверная почта или пароль.' });
    startSession(req, res, user);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    sessions.delete(token(req));
    const { maxAge, ...options } = cookieOptions(req);
    res.clearCookie('neko_session', options);
    res.json({ ok: true });
  });
  router.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Запрос слишком большой.' });
    console.error(error);
    res.status(500).json({ error: 'Ошибка сервера. Попробуйте ещё раз.' });
  });
  return router;
}
