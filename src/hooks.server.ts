import type { Handle } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import type { Voter } from '$lib/domain/entity';
import { getLocalService } from '$lib/server';
import { fetchExodusUser, sessionCookieName, type ExodusUser } from '$lib/server/exodus';
import type { RequestEvent } from '@sveltejs/kit';

async function getPlatform(event: RequestEvent): Promise<App.Platform> {
  if (dev) {
    const { getPlatformProxy } = await import('wrangler');
    const platform: unknown = await getPlatformProxy();
    return platform as App.Platform;
  }
  if (!event.platform) {
    throw new Error('Platform not found');
  }
  return event.platform;
}

export const handle: Handle = async ({ event, resolve }) => {
  const platform = await getPlatform(event);
  const service = getLocalService(platform);
  const exodusUrl = env.EXODUS_URL;
  if (!exodusUrl) {
    throw new Error('EXODUS_URL is not set');
  }

  // Both lookups run at most once per request, and only when something asks for them.
  let user: Promise<ExodusUser | null> | undefined;
  let voter: Promise<Voter | undefined> | undefined;
  const getUser = () => (user ??= fetchExodusUser({ fetch, exodusUrl }, event.cookies.get(sessionCookieName)));
  const getVoter = () => (voter ??= getUser().then((u) => (u ? service.findVoter(u) : undefined)));

  event.locals = { service, exodusUrl, getUser, getVoter };
  return resolve(event);
};
