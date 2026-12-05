import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './api-response';
import { InvalidCursorError } from './pagination';

function run(error: unknown) {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = {
    switchToHttp: () => ({ getResponse: () => res }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(error, host);
  const [[status]] = res.status.mock.calls as [[number]];
  const [[body]] = res.json.mock.calls as [
    [{ success: boolean; error: { code: string; message: string } }],
  ];
  return { status, ...body };
}

describe('AllExceptionsFilter', () => {
  it('입력값 오류는 validation_failed', () => {
    const r = run(new BadRequestException(['name should not be empty', 'x']));
    expect(r).toMatchObject({
      status: 400,
      success: false,
      error: {
        code: 'validation_failed',
        message: 'name should not be empty, x',
      },
    });
  });

  it('던질 때 code를 정했으면 그 code', () => {
    const r = run(
      new ConflictException({
        code: 'nickname_taken',
        message: '이미 쓰는 닉네임이에요',
      }),
    );
    expect(r).toMatchObject({
      status: 409,
      error: { code: 'nickname_taken', message: '이미 쓰는 닉네임이에요' },
    });
  });

  it('HTTP 예외는 상태 이름', () => {
    expect(run(new NotFoundException()).error.code).toBe('not_found');
  });

  it('잘못된 커서는 invalid_cursor', () => {
    expect(run(new InvalidCursorError())).toMatchObject({
      status: 400,
      error: { code: 'invalid_cursor' },
    });
  });

  it('모르는 에러는 500 internal_error (내부 메시지는 숨긴다)', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const r = run(new Error('db password leaked?'));
    expect(r.status).toBe(500);
    expect(r.error.code).toBe('internal_error');
    expect(r.error.message).not.toContain('password');
  });
});
