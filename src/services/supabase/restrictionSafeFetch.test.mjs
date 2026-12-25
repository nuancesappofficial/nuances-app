import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { createRestrictionSafeFetch } from './restrictionSafeFetch.ts';

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

async function refreshExpiredSession(status, wrap) {
  const expiresAt = Math.floor(Date.now() / 1000) - 60;
  const store = {
    session: JSON.stringify({
      access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u', exp: expiresAt })}.c2ln`,
      refresh_token: 'fake',
      expires_at: expiresAt,
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: 'u' },
    }),
  };
  let calls = 0;
  let recovered = false;
  const baseFetch = async () => {
    calls += 1;
    // Service comes back on the third call, so the retry loop ends quickly.
    if (status === 402 && calls >= 3) {
      recovered = true;
      const exp = Math.floor(Date.now() / 1000) + 3600;
      return Response.json({
        access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u', exp })}.c2ln`,
        refresh_token: 'fresh',
        expires_in: 3600,
        expires_at: exp,
        token_type: 'bearer',
        user: { id: 'u' },
      });
    }
    return Response.json({ message: 'restricted' }, { status });
  };
  const events = [];
  const client = createClient('http://fake.test', 'anon', {
    auth: {
      storageKey: 'session',
      autoRefreshToken: false,
      storage: {
        getItem: (key) => store[key] ?? null,
        setItem: (key, value) => { store[key] = value; },
        removeItem: (key) => { delete store[key]; },
      },
    },
    global: { fetch: wrap ? createRestrictionSafeFetch(baseFetch) : baseFetch },
  });
  client.auth.onAuthStateChange((event) => { events.push(event); });
  await client.auth.getSession();
  return { kept: Boolean(store.session), signedOut: events.includes('SIGNED_OUT'), recovered };
}

test('without the wrapper a 402 refresh signs the user out', async () => {
  assert.deepEqual(await refreshExpiredSession(402, false), { kept: false, signedOut: true, recovered: false });
});

test('with the wrapper the session survives a 402 and recovers', async () => {
  assert.deepEqual(await refreshExpiredSession(402, true), { kept: true, signedOut: false, recovered: true });
});

test('a genuinely invalid refresh token still signs out', async () => {
  const result = await refreshExpiredSession(400, true);
  assert.equal(result.kept, false);
  assert.equal(result.signedOut, true);
});

test('402 on sign-in keeps its original status and message', async () => {
  const wrapped = createRestrictionSafeFetch(async () => Response.json({ message: 'restricted' }, { status: 402 }));
  assert.equal((await wrapped('http://fake.test/auth/v1/token?grant_type=id_token')).status, 402);
});

test('the app client uses the wrapper', () => {
  const source = readFileSync(new URL('./client.ts', import.meta.url), 'utf8');
  assert.match(source, /global: \{ fetch: createRestrictionSafeFetch\(/);
});
