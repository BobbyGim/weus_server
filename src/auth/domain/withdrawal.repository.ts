/**
 * 회원 탈퇴. 계정(auth.users)·프로필·쓴 글은 지우지 않고 남긴다 (소프트 삭제).
 * 원래 이메일은 탈퇴 기록으로 남기고, 계정 이메일은 비워 같은 이메일로 다시 가입할 수 있게 한다.
 */
export abstract class WithdrawalRepository {
  /** 탈퇴 처리: 로그인 막기 + 세션 끊기 + 이메일 비우기. 이미 탈퇴했으면 아무것도 하지 않는다 */
  abstract withdraw(userId: string): Promise<void>;
  /** 이 이메일로 since 이후에 탈퇴한 계정이 있는지 */
  abstract withdrewSince(email: string, since: Date): Promise<boolean>;
  /** before 이전에 탈퇴한 계정의 개인정보(원래 이메일·이름·닉네임·전화)를 지운다. 지운 계정 수를 준다 */
  abstract anonymizeWithdrawnBefore(before: Date): Promise<number>;
}
