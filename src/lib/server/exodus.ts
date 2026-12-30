// exodus.ts asks exodus.ing who the visitor is. EMA has no accounts of its own: exodus.ing scopes its session cookie
// to the shared parent domain, so this site receives it and forwards it to exodus.ing's `GET /auth/session`.

import * as z from 'zod';

/** The exodus.ing session cookie. This site only forwards its value. */
export const sessionCookieName = 'auth_session';

const sessionResponseSchema = z.object({
  user: z.object({ id: z.string().min(1), username: z.string(), name: z.string() }).nullable(),
});

/** How long exodus.ing may take to answer. It suspends when idle and needs a few seconds to wake. */
export const sessionTimeoutMs = 10_000;

/** An exodus.ing account, as exodus.ing reports it. */
export type ExodusUser = NonNullable<z.infer<typeof sessionResponseSchema>['user']>;

/**
 * Returns the exodus.ing user a session token belongs to, or null when there is no token or exodus.ing does not
 * accept it. Throws when exodus.ing cannot be reached, takes longer than `sessionTimeoutMs`, or answers with anything
 * but the expected body, so an outage shows as an error instead of signing everyone out. A redirect counts as such an
 * answer: it means `exodusUrl` is not exodus.ing's canonical origin.
 */
export async function fetchExodusUser(
  deps: { fetch: typeof fetch; exodusUrl: string },
  token: string | undefined,
): Promise<ExodusUser | null> {
  if (!token) return null;
  const response = await deps.fetch(new URL('/auth/session', deps.exodusUrl), {
    headers: { cookie: `${sessionCookieName}=${encodeURIComponent(token)}`, accept: 'application/json' },
    redirect: 'manual',
    signal: AbortSignal.timeout(sessionTimeoutMs),
  });
  if (!response.ok) {
    throw new Error(`exodus.ing answered ${response.status} to the session request`);
  }
  return sessionResponseSchema.parse(await response.json()).user;
}

/** The exodus.ing sign-in page that returns to `returnTo`, an absolute URL on this site, after signing in. */
export function signInUrl(exodusUrl: string, returnTo: URL): string {
  const url = new URL('/auth', exodusUrl);
  url.searchParams.set('next', returnTo.href);
  return url.href;
}

/**
 * Returns `target` when it is a path on this site, and `/` otherwise. Use for every redirect to a user-supplied
 * target, so an invite link cannot send its visitor to another site.
 */
export function localPath(target: string | null): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return '/';
  return target;
}
