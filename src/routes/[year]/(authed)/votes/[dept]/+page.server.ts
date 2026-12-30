import type { Actions, PageServerLoad } from './$types';
import { error, fail } from '@sveltejs/kit';
import { parseDepartment } from '$lib/domain/entity';

export const load: PageServerLoad = async ({ params, parent, locals }) => {
  const pd = await parent();
  const department = parseDepartment(pd.ceremony, params.dept);
  const { service } = locals;
  const works = await service.getVote(pd.ceremony.year, department, pd.voter);
  console.log('vote works', works);
  works.sort((a, b) => (a.ranking || Infinity) - (b.ranking || Infinity));
  const votedWorkIds = new Set(works.map((w) => w.id));
  const allWorks = await service.getWorksInDept(pd.ceremony.year, department);
  for (const work of allWorks) {
    if (!votedWorkIds.has(work.id)) {
      works.push({ ...work });
    }
  }
  console.log('all works', works);
  return {
    department,
    works: works,
  };
};

type VoteForm =
  | { rankings: Map<number, number> }
  | { rankings: Map<number, number>; error?: string; errors: Map<number, string> };

function parseForm(data: FormData): VoteForm {
  const rankings = new Map<number, number>();
  const errors = new Map<number, string>();
  let error: string | undefined;
  data.forEach((value: FormDataEntryValue, key: string) => {
    // entry format: <workId:number>=<ranking:number>?
    const workId = parseInt(key);
    if (isNaN(workId)) {
      error = '页面错误，请刷新重试';
      return;
    }
    if (typeof value !== 'string') {
      errors.set(workId, '排名必须是大于0的数字');
      return;
    }
    if (value === '') {
      return;
    }
    const ranking = parseInt(value);
    if (isNaN(ranking)) {
      errors.set(workId, '排名必须是大于0的数字');
      return;
    }
    rankings.set(workId, ranking);
  });
  if (error || errors.size > 0) {
    return { rankings, error, errors };
  }
  return { rankings };
}

export const actions = {
  default: async ({ request, params, locals }) => {
    const voter = await locals.getVoter();
    if (!voter) {
      error(403, { title: '没有权限', message: '请先登录，并从邀请链接进入后再投票' });
    }
    const data = await request.formData();
    const form = parseForm(data);
    if ('errors' in form) {
      return fail(400, form);
    }

    const { year, dept } = params;
    const { service } = locals;
    await service.setVote(voter, year, dept, form.rankings);
    return;
  },
} satisfies Actions;
