import type { OpenAPIObject } from '@nestjs/swagger';
import { wrapInEnvelope } from './swagger';

it('에러 응답마다 설명에 적힌 code의 실제 문구로 예시를 만든다', () => {
  const doc = {
    paths: {
      '/auth/login': {
        post: {
          requestBody: {},
          responses: {
            '200': { description: '' },
            '403': {
              description: 'user_banned: 정지 / account_withdrawn: 탈퇴',
            },
          },
        },
      },
    },
  } as unknown as OpenAPIObject;
  const messages = {
    user_banned: '이용이 정지된 계정이에요',
    account_withdrawn: '탈퇴한 회원입니다',
    validation_failed: 'v',
    bad_request: 'b',
  };

  const res = wrapInEnvelope(doc, messages).paths['/auth/login'].post!
    .responses as Record<
    string,
    { content: Record<string, { examples: object }> }
  >;

  expect(res['403'].content['application/json'].examples).toMatchObject({
    user_banned: {
      value: {
        error: { code: 'user_banned', message: '이용이 정지된 계정이에요' },
      },
    },
    account_withdrawn: {
      value: {
        error: { code: 'account_withdrawn', message: '탈퇴한 회원입니다' },
      },
    },
  });
  expect(Object.keys(res['400'].content['application/json'].examples)).toEqual([
    'validation_failed',
    'bad_request',
  ]);
});
