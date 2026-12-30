import { Err } from '$lib/domain/errors.js';
import { localPath, signInUrl } from '$lib/server/exodus';
import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The invite link makes its visitor a voter. A visitor who is not signed in goes to exodus.ing first and comes back
// to this same link.
export const load: PageServerLoad = async ({ url, locals }) => {
  const inviteKey = url.searchParams.get('key');
  if (!locals.service.isInviteCodeValid(inviteKey)) {
    throw Err.Invalid('invite key', inviteKey);
  }
  const user = await locals.getUser();
  if (!user) {
    redirect(302, signInUrl(locals.exodusUrl, url));
  }
  await locals.service.admitVoter(user);
  redirect(302, localPath(url.searchParams.get('redirect')));
};
