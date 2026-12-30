import type { Ceremony, Vote, Work } from '$lib/domain/entity';
import { Err } from '$lib/domain/errors';
import type { Department } from '$lib/domain/value';
import type {
  CeremonyRepository,
  RankResultItem,
  VoteItem,
  VoteRepository,
  VoterRepository,
  WorkRepository,
} from '$lib/server/adapter';
import { and, desc, eq, gte, or, sql } from 'drizzle-orm';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { ceremony, rankingInVote, vote, voter, work } from './schema';
import type { BangumiSubject } from '../bangumi';

export class CeremonyRepositoryImpl implements CeremonyRepository {
  constructor(private db: DrizzleD1Database) {}

  async getCeremonies(): Promise<Ceremony[]> {
    return Err.catch(
      async () => await this.db.select().from(ceremony).orderBy(desc(ceremony.year)),
      (err) => Err.Database('ceremony.getCeremonies', err),
    );
  }

  async getByYear(year: number): Promise<Ceremony> {
    const results = await Err.catch(
      async () => await this.db.select().from(ceremony).where(eq(ceremony.year, year)),
      (err) => Err.Database(`ceremony.getByYear(${year})`, err),
    );
    if (results.length == 0) {
      throw Err.NotFound('ceremony', year);
    }
    return results[0];
  }
}

function modelToWork({
  id,
  year,
  department,
  name,
  originName,
  aliases,
  ranking,
  bangumiId,
  youtubeId,
}: typeof work.$inferSelect): Work {
  return {
    id,
    year,
    department,
    name,
    originName: originName || name,
    aliases: aliases || [],
    ranking: ranking || undefined,
    bangumiId: bangumiId || undefined,
    youtubeId: youtubeId || undefined,
  };
}

export class WorkRepositoryImpl implements WorkRepository {
  constructor(private db: DrizzleD1Database) {}

  async getAllWinners(): Promise<Map<number, Work[]>> {
    const results = await Err.catch(
      async () => await this.db.select().from(work).where(eq(work.ranking, 1)),
      (err) => Err.Database('work.getAllWinners', err),
    );
    const works = new Map<number, Work[]>();
    for (const result of results) {
      const year = result.year;
      if (!works.has(year)) {
        works.set(year, []);
      }
      works.get(year)?.push(modelToWork(result));
    }
    return works;
  }

  async getAwardsByYear(year: number): Promise<Map<Department, Work[]>> {
    const results = await Err.catch(
      async () =>
        await this.db
          .select()
          .from(work)
          .where(and(eq(work.year, year), gte(work.ranking, 1)))
          .orderBy(work.department, work.ranking),
      (err) => Err.Database(`work.getAwardsByYear(${year})`, err),
    );
    const awards = new Map<Department, Work[]>();
    for (const result of results) {
      const department = result.department;
      awards.get(department) || awards.set(department, []);
      awards.get(department)?.push(modelToWork(result));
    }
    return awards;
  }

  async getWorksInDept(year: number, department: Department): Promise<Work[]> {
    const results = await Err.catch(
      async () =>
        await this.db
          .select()
          .from(work)
          .where(and(eq(work.year, year), eq(work.department, department)))
          .orderBy(work.id),
      (err) => Err.Database(`work.getWorksInDept(${year}, ${department})`, err),
    );
    return results.map(modelToWork);
  }

  async addNomination(year: number, department: Department, workName: string): Promise<void> {
    const operation = async () => {
      const works = await this.db
        .select()
        .from(work)
        .where(
          and(
            eq(work.year, year),
            eq(work.department, department),
            or(
              eq(work.name, workName),
              eq(work.originName, workName),
              sql`EXISTS (SELECT 1 FROM json_each(work.aliases) WHERE json_each.value = ${workName})`,
            ),
          ),
        );
      if (works.length === 0) {
        await this.db.insert(work).values({ year, department, name: workName, originName: null });
      }
    };
    await Err.catch(operation, (err) => Err.Database(`work.addNomination(${year}, ${department}, ${workName})`, err));
  }

  async addNominationBySubject(year: number, department: Department, subject: BangumiSubject): Promise<void> {
    const operation = async () => {
      const works = await this.db
        .select()
        .from(work)
        .where(
          and(
            eq(work.year, year),
            eq(work.department, department),
            or(
              eq(work.name, subject.name),
              eq(work.originName, subject.name),
              sql`EXISTS (SELECT 1 FROM json_each(work.aliases) WHERE json_each.value = ${subject.name})`,
            ),
          ),
        );
      if (works.length === 0) {
        await this.db.insert(work).values({
          year,
          department,
          name: subject.name,
          originName: subject.originName,
          bangumiId: subject.bangumiId,
        });
      }
    };
    await Err.catch(operation, (err) => {
      console.error(err);
      return Err.Database(`work.addNominationBySubject(${year}, ${JSON.stringify(subject)})`, err);
    });
  }

  async getById(id: number): Promise<Work> {
    const results = await Err.catch(
      async () => await this.db.select().from(work).where(eq(work.id, id)),
      (err) => Err.Database(`work.getById(${id})`, err),
    );
    if (results.length === 0) {
      throw Err.NotFound('work', id);
    }
    return modelToWork(results[0]);
  }

  async setWorkRanking(ranks: RankResultItem[]): Promise<void> {
    const op = async () => {
      for (const { workId, ranking } of ranks) {
        await this.db.update(work).set({ ranking }).where(eq(work.id, workId));
      }
    };
    await Err.catch(op, (err) => Err.Database(`work.setWorkRanking(${ranks})`, err));
  }
}

export class VoterRepositoryImpl implements VoterRepository {
  constructor(private db: DrizzleD1Database) {}

  async findVoterIdByExodusUser(exodusUserId: string): Promise<number | undefined> {
    const results = await Err.catch(
      async () => await this.db.select({ id: voter.id }).from(voter).where(eq(voter.exodusUserId, exodusUserId)),
      (err) => Err.Database(`voter.findVoterIdByExodusUser(${exodusUserId})`, err),
    );
    return results[0]?.id;
  }

  async ensureVoterForExodusUser(exodusUserId: string): Promise<number> {
    return await Err.catch(
      async () => {
        // `name` is unique and still holds the login names of voters from before exodus.ing sign-in, so a new voter
        // gets a placeholder no login name can equal. Two requests at once insert one row: the second conflicts.
        await this.db
          .insert(voter)
          .values({ name: `exodus:${exodusUserId}`, exodusUserId })
          .onConflictDoNothing();
        const rows = await this.db.select({ id: voter.id }).from(voter).where(eq(voter.exodusUserId, exodusUserId));
        return rows[0].id;
      },
      (err) => Err.Database(`voter.ensureVoterForExodusUser(${exodusUserId})`, err),
    );
  }
}

export class VoteRepositoryImpl implements VoteRepository {
  constructor(private db: DrizzleD1Database) {}

  async getVote(year: number, department: Department, voterId: number): Promise<Vote | undefined> {
    return await Err.catch(
      async () => {
        const voteRows = await this.db
          .select()
          .from(vote)
          .where(and(eq(vote.year, year), eq(vote.department, department), eq(vote.voterId, voterId)));
        if (voteRows.length == 0) {
          return undefined;
        }
        const v = voteRows[0];
        const rankingsRows = await this.db
          .select()
          .from(rankingInVote)
          .leftJoin(work, eq(rankingInVote.workId, work.id))
          .where(eq(rankingInVote.voteId, v.id))
          .orderBy(rankingInVote.ranking, rankingInVote.workId);
        const rankings = rankingsRows.map((r) => {
          const work = modelToWork(r.work!);
          work.ranking = r.ranking_in_vote.ranking;
          return work;
        });
        return { ...v, rankings };
      },
      (err) => Err.Database(`vote.getVote(${year}, ${department}, ${voterId})`, err),
    );
  }

  async setVote(year: number, department: Department, voterId: number, works: Work[]): Promise<void> {
    return await Err.catch(
      async () => {
        await this.db.insert(vote).values({ year, department, voterId }).onConflictDoNothing();
        const idRow = await this.db
          .select()
          .from(vote)
          .where(and(eq(vote.year, year), eq(vote.department, department), eq(vote.voterId, voterId)));
        const id = idRow[0].id;
        const rankingsRows = works.map((r) => ({ voteId: id, ranking: r.ranking!, workId: r.id }));
        await this.db.delete(rankingInVote).where(eq(rankingInVote.voteId, id));
        await this.db.insert(rankingInVote).values(rankingsRows);
      },
      (err) => Err.Database(`vote.setVote(${year}, ${department}, ${voterId}, ${works})`, err),
    );
  }

  async getVotes(year: number, department: Department): Promise<VoteItem[]> {
    return await Err.catch(
      async () => {
        const rows = await this.db
          .select({ id: vote.id, workId: rankingInVote.workId, ranking: rankingInVote.ranking })
          .from(vote)
          .leftJoin(rankingInVote, eq(vote.id, rankingInVote.voteId))
          .where(and(eq(vote.year, year), eq(vote.department, department)));
        return rows
          .filter((r) => r.workId && r.ranking)
          .map((r) => ({ voteId: r.id, workId: r.workId!, ranking: r.ranking! }));
      },
      (err) => Err.Database(`vote.getVotes(${year}, ${department})`, err),
    );
  }
}
