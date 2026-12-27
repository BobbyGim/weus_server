import { ADMIN_ERRORS } from './admins/presentation/admins.controller';
import { AUTH_ERRORS } from './auth/presentation/auth-error.filter';
import { BANNER_ERRORS } from './banners/presentation/banner-error.filter';
import { BIBLE_ERRORS } from './bible/presentation/bible.controller';
import { DEVOTION_ERRORS } from './devotions/presentation/devotion-error.filter';
import { COMMON_ERRORS } from './common/api-response';
import { GROUP_ERRORS } from './groups/presentation/group-error.filter';
import { PBS_WEEK_ERRORS } from './pbs-weeks/presentation/pbs-week-error.filter';
import { PRAYER_ERRORS } from './prayers/presentation/prayers.controller';
import { PROFILE_ERRORS } from './profiles/presentation/profiles.controller';

const messages = (table: Record<string, readonly [unknown, string]>) =>
  Object.fromEntries(Object.entries(table).map(([code, [, m]]) => [code, m]));

/** 에러 code → 앱에 나가는 message. Swagger가 응답마다 이 값으로 예시를 만든다 */
export const ERROR_MESSAGES: Record<string, string> = {
  ...COMMON_ERRORS,
  ...ADMIN_ERRORS,
  ...messages(AUTH_ERRORS),
  ...messages(GROUP_ERRORS),
  ...messages(DEVOTION_ERRORS),
  ...messages(PBS_WEEK_ERRORS),
  ...messages(BANNER_ERRORS),
  ...PROFILE_ERRORS,
  ...PRAYER_ERRORS,
  ...BIBLE_ERRORS,
  // 요청마다 문구가 달라지는 것은 실제로 나가는 모양의 예시
  validation_failed: 'limit must not be greater than 50',
  bad_request: 'Validation failed (uuid is expected)',
};
