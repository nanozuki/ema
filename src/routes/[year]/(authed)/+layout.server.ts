import type { LayoutServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';
import { signInUrl } from '$lib/server/exodus';

export const load: LayoutServerLoad = async ({ locals, url }) => {
  if (!(await locals.getUser())) {
    redirect(302, signInUrl(locals.exodusUrl, url));
  }
  const voter = await locals.getVoter();
  if (!voter) {
    redirect(302, '/uninvited');
  }
  return { voter };
};
