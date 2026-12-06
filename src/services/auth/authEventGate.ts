// Dependency-free so it can be unit-tested in plain Node.

export type AuthEventGateInput = {
  event: string;
  incomingUserId: string;
  activeUserId: string | null;
  inFlightUserId: string | null;
};

// INITIAL_SESSION: auth-js fires it once per subscription after it finishes
// initializing, which on a cold start lands after the deck is already showing.
const SAME_USER_EVENTS = new Set(['INITIAL_SESSION', 'TOKEN_REFRESHED', 'USER_UPDATED', 'SIGNED_IN']);

/**
 * True when an auth event only re-announces the user the app already shows,
 * so the auth listener must not re-run the account bootstrap (which resets the
 * startup gates and swaps the deck for a blank splash).
 */
export function isAuthEventForCurrentUser({
  event,
  incomingUserId,
  activeUserId,
  inFlightUserId,
}: AuthEventGateInput): boolean {
  const isCurrentUser = activeUserId === incomingUserId || inFlightUserId === incomingUserId;
  return isCurrentUser && SAME_USER_EVENTS.has(event);
}
