import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const user = await locals.getUser();
  if (!user || (await locals.getVoter())) {
    redirect(302, '/');
  }
  return { name: user.name };
};
