import type { LayoutServerLoad } from './$types';

// Public pages load from here alone, so this asks nothing about the visitor: who they are comes from exodus.ing, and
// only the pages that need it wait for that.
export const load: LayoutServerLoad = async ({ locals }) => {
  return {
    now: new Date(),
    ceremonies: await locals.service.getCeremonies(),
  };
};
