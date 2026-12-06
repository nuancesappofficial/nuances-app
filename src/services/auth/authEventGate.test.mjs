import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { isAuthEventForCurrentUser } from './authEventGate.ts';

const USER_ID = '11111111-2222-4333-8444-555555555555';
const STORAGE_KEY = 'sb-example-auth-token';

// Cold start with a persisted, still-valid session: the app restores the user
// from storage, shows the deck, and only then does auth-js finish initializing
// and fire its own events at the listener App.tsx subscribed.
function makeClient() {
  const session = {
    access_token: 'valid.jwt.token',
    refresh_token: 'refresh-1',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: USER_ID, aud: 'authenticated' },
  };
  const store = new Map([[STORAGE_KEY, JSON.stringify(session)]]);
  return createClient('https://example.supabase.co', 'anon', {
    auth: {
      storageKey: STORAGE_KEY,
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
      storage: {
        getItem: async (k) => store.get(k) ?? null,
        setItem: async (k, v) => void store.set(k, v),
        removeItem: async (k) => void store.delete(k),
      },
    },
    global: { fetch: () => new Promise(() => {}) },
  });
}

test('cold start: every auth event for the user already on screen is ignored (no blank-splash flicker)', async () => {
  const client = makeClient();
  const events = [];
  const { data } = client.auth.onAuthStateChange((event, session) => {
    events.push({ event, userId: session?.user?.id });
  });
  await new Promise((r) => setTimeout(r, 300));
  data.subscription.unsubscribe();

  const withSession = events.filter((e) => e.userId);
  assert.ok(withSession.length > 0, 'auth-js should announce the restored session');
  for (const { event, userId } of withSession) {
    assert.equal(
      isAuthEventForCurrentUser({
        event,
        incomingUserId: userId,
        activeUserId: USER_ID, // startup already restored this user and showed the deck
        inFlightUserId: null,
      }),
      true,
      `${event} for the active user must not re-run the bootstrap`
    );
  }
});

test('a different user is never treated as the current one', () => {
  assert.equal(
    isAuthEventForCurrentUser({ event: 'INITIAL_SESSION', incomingUserId: 'other', activeUserId: USER_ID, inFlightUserId: null }),
    false
  );
});

test('first sign-in (nobody active) still runs the bootstrap', () => {
  assert.equal(
    isAuthEventForCurrentUser({ event: 'SIGNED_IN', incomingUserId: USER_ID, activeUserId: null, inFlightUserId: null }),
    false
  );
});
