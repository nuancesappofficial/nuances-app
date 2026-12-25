type FetchLike = (input: any, init?: any) => Promise<Response>;

/**
 * When the Supabase project is over quota, every endpoint answers 402. auth-js
 * treats 402 on a token refresh as a dead session and deletes it, which signs
 * the user out. Report it as 503 so auth-js keeps the session and retries.
 */
export function createRestrictionSafeFetch(baseFetch: FetchLike): FetchLike {
  return async (input, init) => {
    const response = await baseFetch(input, init);
    if (response.status !== 402) return response;
    const url = typeof input === 'string' ? input : String(input?.url ?? input);
    if (!url.includes('/auth/v1/token?grant_type=refresh_token')) return response;
    return new Response(await response.text(), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}
