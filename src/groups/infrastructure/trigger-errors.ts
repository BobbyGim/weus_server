import { GroupError, GroupErrorCode } from '../domain/group-error';

/** DB 트리거의 `raise exception '<코드>'`를 도메인 에러로. 해당 없으면 그대로 */
export function toTriggerError(e: unknown, codes: GroupErrorCode[]) {
  const message = e instanceof Error ? e.message : '';
  const code = codes.find((c) => message.includes(c));
  return code ? new GroupError(code) : e;
}

/** groups_check_categories 트리거 */
export const CATEGORY_ERRORS: GroupErrorCode[] = [
  'invalid_category',
  'duplicate_category',
];
