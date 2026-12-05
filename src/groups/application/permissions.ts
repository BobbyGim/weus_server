import { Authored } from '../domain/group.entity';
import { GroupError } from '../domain/group-error';
import { GroupRepository } from '../domain/group.repository';

/** 그룹의 현재 멤버가 아니면 not_group_member (RLS is_group_member()와 같다) */
export async function requireMember(
  groups: GroupRepository,
  groupId: number,
  userId: string,
): Promise<void> {
  if (!(await groups.isMember(groupId, userId))) {
    throw new GroupError('not_group_member');
  }
}

/** 글·댓글·일정을 지울 수 있는지: 작성자이거나 그 그룹의 그룹장·관리자 */
export async function isAuthorOrManager(
  groups: GroupRepository,
  item: Authored,
  userId: string,
): Promise<boolean> {
  return (
    item.authorId === userId || (await groups.isManager(item.groupId, userId))
  );
}
