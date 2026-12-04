import { GroupError, shouldDecide } from './group-error';

describe('shouldDecide', () => {
  it('대기 중이면 바꾼다', () => {
    expect(shouldDecide('pending', 'approved')).toBe(true);
  });

  it('이미 같은 상태면 아무것도 안 한다 (재시도)', () => {
    expect(shouldDecide('approved', 'approved')).toBe(false);
  });

  it('다른 상태로 처리됐으면 request_already_decided', () => {
    expect(() => shouldDecide('cancelled', 'approved')).toThrow(
      new GroupError('request_already_decided'),
    );
  });
});
