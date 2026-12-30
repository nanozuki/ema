import { describe, expect, test, vi } from 'vitest';
import { fetchExodusUser, localPath, signInUrl } from './exodus';

const exodusUrl = 'https://exodus.test';

function respond(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe('fetchExodusUser', () => {
  test('returns null without asking exodus.ing when there is no token', async () => {
    const fetch = respond({ user: null });
    expect(await fetchExodusUser({ fetch, exodusUrl }, undefined)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('forwards only the session cookie and returns the user', async () => {
    const user = { id: 'u1', username: 'alice', name: 'Alice' };
    const fetch = respond({ user });
    expect(await fetchExodusUser({ fetch, exodusUrl }, 'id.se cret')).toEqual(user);
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://exodus.test/auth/session');
    expect(new Headers(init?.headers).get('cookie')).toBe('auth_session=id.se%20cret');
    expect(init?.redirect).toBe('manual');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  test('returns null when exodus.ing does not accept the token', async () => {
    expect(await fetchExodusUser({ fetch: respond({ user: null }), exodusUrl }, 'id.secret')).toBeNull();
  });

  test.each([
    ['an error status', respond({ user: null }, 502)],
    ['a redirect', respond({ user: null }, 308)],
    ['a body without a user field', respond({})],
    ['a user without an id', respond({ user: { id: '', username: 'a', name: 'A' } })],
  ])('throws on %s', async (_name, fetch) => {
    await expect(fetchExodusUser({ fetch, exodusUrl }, 'id.secret')).rejects.toThrow();
  });

  test('throws when exodus.ing cannot be reached', async () => {
    const unreachable = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(fetchExodusUser({ fetch: unreachable, exodusUrl }, 'id.secret')).rejects.toThrow('fetch failed');
  });
});

test('signInUrl sends the absolute return URL as next', () => {
  const url = new URL(signInUrl(exodusUrl, new URL('https://ema.exodus.test/invite?key=k&redirect=%2F2026')));
  expect(url.origin + url.pathname).toBe('https://exodus.test/auth');
  expect(url.searchParams.get('next')).toBe('https://ema.exodus.test/invite?key=k&redirect=%2F2026');
});

test.each([
  [null, '/'],
  ['', '/'],
  ['/2026/nominations/anime', '/2026/nominations/anime'],
  ['/2026?tab=1#top', '/2026?tab=1#top'],
  ['//evil.example', '/'],
  ['/\\evil.example', '/'],
  ['https://evil.example', '/'],
  ['evil.example', '/'],
])('localPath turns %j into %j', (target, expected) => {
  expect(localPath(target)).toBe(expected);
});
