/** 내 프로필 */
export class Profile {
  /** 이름 (가입할 때 입력, 바꿀 수 없다) */
  name: string;
  /** 가입 이메일 */
  email: string;
  /**
   * 닉네임 (가입할 때 자동으로 정해진다)
   * @example "따뜻한올리브12"
   */
  nickname: string;
}
