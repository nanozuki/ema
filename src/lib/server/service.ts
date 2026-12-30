import { env } from '$env/dynamic/private';
import type { AwardRank, Ceremony, Voter, Work } from '$lib/domain/entity';
import { newAwardRank, parseDepartment } from '$lib/domain/entity';
import type { Department } from '$lib/domain/value';
import type {
  CeremonyRepository,
  RankCalculator,
  VoteRepository,
  VoterRepository,
  WorkRepository,
} from '$lib/server/adapter';
import type { ExodusUser } from '$lib/server/exodus';
import { getBangumiSubject } from './bangumi';

export class Service {
  constructor(
    private ceremonyRepository: CeremonyRepository,
    private workRepository: WorkRepository,
    private voterRepository: VoterRepository,
    private voteRepository: VoteRepository,
    private calculator: RankCalculator,
  ) {}

  async getCeremonies(): Promise<Ceremony[]> {
    return await this.ceremonyRepository.getCeremonies();
  }

  async getWorksInDept(year: number, department: Department): Promise<Work[]> {
    return await this.workRepository.getWorksInDept(year, department);
  }

  async addNominationByWorkName(year: string, dept: string, workName: string): Promise<void> {
    const ceremony = await this.ceremonyRepository.getByYear(parseInt(year));
    const department = parseDepartment(ceremony, dept);
    return await this.workRepository.addNomination(ceremony.year, department, workName);
  }

  async addNominationByBangumiId(year: string, dept: string, bangumiId: number): Promise<void> {
    const ceremony = await this.ceremonyRepository.getByYear(parseInt(year));
    const department = parseDepartment(ceremony, dept);
    const subject = await getBangumiSubject(bangumiId);
    return await this.workRepository.addNominationBySubject(ceremony.year, department, subject);
  }

  async getBestWorks(): Promise<Map<number, Work[]>> {
    return await this.workRepository.getAllWinners();
  }

  async getWinningWorks(year: number): Promise<Map<Department, AwardRank[]>> {
    const winnings = await this.workRepository.getAwardsByYear(year);
    const rankedWinnings = new Map<Department, AwardRank[]>();
    for (const [department, works] of winnings.entries()) {
      rankedWinnings.set(department, newAwardRank(works));
    }
    return rankedWinnings;
  }

  isInviteCodeValid(code: string | null): boolean {
    const inviteKey = env.EMA_INVITE_KEY;
    return !!inviteKey && code === inviteKey;
  }

  // Returns the voter an exodus.ing user is, or undefined when the user has not come in through an invite link.
  async findVoter(user: ExodusUser): Promise<Voter | undefined> {
    const id = await this.voterRepository.findVoterIdByExodusUser(user.id);
    return id === undefined ? undefined : { id, name: user.name };
  }

  // Makes an exodus.ing user a voter. The caller checks the invite code first.
  async admitVoter(user: ExodusUser): Promise<Voter> {
    const id = await this.voterRepository.ensureVoterForExodusUser(user.id);
    return { id, name: user.name };
  }

  async getVote(year: number, department: Department, voter: Voter): Promise<Work[]> {
    const vote = await this.voteRepository.getVote(year, department, voter.id);
    if (!vote) {
      return [];
    }
    return vote.rankings;
  }

  async setVote(voter: Voter, year: string, dept: string, rankingIds: Map<number, number>): Promise<void> {
    const ceremony = await this.ceremonyRepository.getByYear(parseInt(year));
    const department = parseDepartment(ceremony, dept);
    const rankings = await Promise.all(
      Array.from(rankingIds.entries(), async ([workId, ranking]) => ({
        ...(await this.workRepository.getById(workId))!,
        ranking,
      })),
    );
    return await this.voteRepository.setVote(ceremony.year, department as Department, voter.id, rankings);
  }

  async calculate(year: number): Promise<CalculatedResult> {
    const ceremony = await this.ceremonyRepository.getByYear(year);
    const results: CalculatedResult = new Map();
    for (const dept of ceremony.departments) {
      const works = await this.workRepository.getWorksInDept(year, dept);
      if (works.find((work) => work.ranking)) {
        results.set(dept, 'calculated');
      } else {
        const voteItems = await this.voteRepository.getVotes(year, dept);
        const result = await this.calculator.calculate(voteItems);
        await this.workRepository.setWorkRanking(result);
        results.set(dept, 'ok');
      }
    }
    return results;
  }
}

type CalculatedResult = Map<Department, 'ok' | 'calculated'>;
