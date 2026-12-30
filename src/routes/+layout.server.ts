import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
  const { service } = locals;
  const [ceremonies, user, voter] = await Promise.all([service.getCeremonies(), locals.getUser(), locals.getVoter()]);
  return {
    now: new Date(),
    ceremonies,
    user,
    voter,
  };
};
