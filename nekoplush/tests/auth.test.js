import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAuthRouter } from '../server/auth.js';

test('registration, password verification, sessions and persisted accounts', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'neko-auth-'));
  const servers = [];
  function serve() {
    const app = express();
    app.use('/api/auth', createAuthRouter(directory));
    const server = app.listen(0, '127.0.0.1');
    servers.push(server);
    return server;
  }
  async function client(server) {
    if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    return async (route, body, cookie, origin) => fetch(`${base}/api/auth/${route}`, {
      method: body ? 'POST' : 'GET',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...(origin && { Origin: origin }) },
      ...(body && { body: JSON.stringify(body) }),
    });
  }
  try {
    let request = await client(serve());
    const values = { name: 'Тест', email: 'test@example.com', password: 'correct-password-123' };
    assert.deepEqual(await (await request('me')).json(), { user: null });
    assert.equal((await request('register', { ...values, password: '123' })).status, 400);
    assert.equal((await request('register', values, null, 'https://other.example')).status, 403);
    const registered = await request('register', values);
    assert.equal(registered.status, 201);
    const cookie = registered.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    const sessionCookie = cookie.split(';')[0];
    const user = (await registered.json()).user;
    assert.equal(user.email, values.email);
    assert.equal(user.hash, undefined);
    assert.equal((await (await request('me', null, sessionCookie)).json()).user.id, user.id);
    assert.equal((await request('register', { ...values, email: 'TEST@EXAMPLE.COM' })).status, 409);
    assert.equal((await request('login', { ...values, password: 'wrong' })).status, 401);
    const login = await request('login', values);
    assert.equal(login.status, 200);
    const loginCookie = login.headers.get('set-cookie').split(';')[0];
    assert.equal((await request('logout', {}, loginCookie)).status, 200);
    assert.equal((await (await request('me', null, loginCookie)).json()).user, null);
    assert.equal((await (await request('me', null, 'neko_session=forged')).json()).user, null);
    const stored = readFileSync(path.join(directory, 'users.json'), 'utf8');
    assert.ok(!stored.includes(values.password));
    assert.equal(JSON.parse(stored)[0].hash.length, 128);
    request = await client(serve());
    assert.equal((await request('login', values)).status, 200);
    assert.equal((await (await request('me', null, sessionCookie)).json()).user, null);
    for (let i = 0; i < 31; i++) await request('login', { email: values.email, password: 'wrong' });
    assert.equal((await request('login', values)).status, 429);
  } finally {
    await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
    rmSync(directory, { recursive: true, force: true });
  }
});
