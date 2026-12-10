import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { codesIn } from './common/swagger';
import { ERROR_MESSAGES } from './error-messages';

/** src 아래 모든 .ts (spec 제외) */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'generated' ? [] : sources(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

describe('ERROR_MESSAGES', () => {
  it('@throws에 적은 모든 code에 앱 문구가 있다 (Swagger 예시가 빠지지 않게)', () => {
    const codes = sources(__dirname).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/@throws \{\d+\} (.+)/g)].flatMap(
        ([, text]) => codesIn(text),
      ),
    );
    expect(codes.length).toBeGreaterThan(20);
    expect(codes.filter((code) => !ERROR_MESSAGES[code])).toEqual([]);
  });
});

describe('codesIn', () => {
  it.each([
    ['not_owner: 그룹장이 아님', ['not_owner']],
    [
      'email_not_confirmed: 이메일 인증 전 / user_banned: 정지된 계정',
      ['email_not_confirmed', 'user_banned'],
    ],
    [
      'validation_failed / bad_request: 요청 값 형식이 틀림 (message에 사유)',
      ['validation_failed', 'bad_request'],
    ],
    ['a: 사유\n\nunauthorized: 토큰이 없음', ['a', 'unauthorized']],
    ['그룹이 없거나 / 내가 멤버가 아님', []],
  ])('%s', (text, codes) => {
    expect(codesIn(text)).toEqual(codes);
  });
});
