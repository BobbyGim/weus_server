import { MemberRole } from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';
import { GroupService } from './group.service';

const OWNER = 'owner-id';
const ADMIN = 'admin-id';
const MEMBER = 'member-id';
const OUTSIDER = 'outsider-id';

/** 그룹 1의 멤버 역할만 들고 있는 가짜 레포지토리 */
function fakeRepo() {
  const roles = new Map<string, MemberRole>([
    [OWNER, 'owner'],
    [ADMIN, 'admin'],
    [MEMBER, 'member'],
  ]);
  const repo = {
    roles,
    transaction: (fn: (r: unknown) => Promise<unknown>) => fn(repo),
    lockGroup: jest.fn(),
    findActiveRole: (_: number, u: string) =>
      Promise.resolve(roles.get(u) ?? null),
    isOwner: (_: number, u: string) =>
      Promise.resolve(roles.get(u) === 'owner'),
    setRole: (_: number, u: string, role: MemberRole) => {
      // DB의 "그룹장은 한 명" 유니크 인덱스 흉내
      if (role === 'owner' && [...roles.values()].includes('owner'))
        throw new Error('group_members_one_owner_idx');
      roles.set(u, role);
      return Promise.resolve();
    },
  };
  return repo;
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: unknown) => (e instanceof GroupError ? e.code : String(e)),
  );

describe('GroupService roles', () => {
  let repo: ReturnType<typeof fakeRepo>;
  let service: GroupService;

  beforeEach(() => {
    repo = fakeRepo();
    service = new GroupService(repo as unknown as GroupRepository);
  });

  it('그룹장은 멤버를 관리자로 올리고 다시 내린다', async () => {
    await service.changeRole(OWNER, 1, MEMBER, 'admin');
    expect(repo.roles.get(MEMBER)).toBe('admin');
    await service.changeRole(OWNER, 1, MEMBER, 'member');
    expect(repo.roles.get(MEMBER)).toBe('member');
  });

  it('역할 바꾸기는 그룹장만, 자기 자신·비멤버는 안 된다', async () => {
    expect(await code(service.changeRole(ADMIN, 1, MEMBER, 'admin'))).toBe(
      'not_owner',
    );
    expect(await code(service.changeRole(OWNER, 1, OWNER, 'member'))).toBe(
      'cannot_target_self',
    );
    expect(await code(service.changeRole(OWNER, 1, OUTSIDER, 'admin'))).toBe(
      'member_not_found',
    );
  });

  it('그룹장을 넘기면 넘긴 사람은 관리자가 된다', async () => {
    await service.transferOwnership(OWNER, 1, MEMBER);
    expect(repo.roles.get(MEMBER)).toBe('owner');
    expect(repo.roles.get(OWNER)).toBe('admin');
  });

  it('그룹장 넘기기는 그룹장만, 자기 자신·비멤버는 안 된다', async () => {
    expect(await code(service.transferOwnership(ADMIN, 1, MEMBER))).toBe(
      'not_owner',
    );
    expect(await code(service.transferOwnership(OWNER, 1, OWNER))).toBe(
      'cannot_target_self',
    );
    expect(await code(service.transferOwnership(OWNER, 1, OUTSIDER))).toBe(
      'member_not_found',
    );
    expect(repo.roles.get(OWNER)).toBe('owner');
  });
});
