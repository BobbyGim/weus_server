/** 관리자 (회원 계정에 관리자 권한이 붙은 것) */
export class Admin {
  /**
   * 회원 id
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  userId: string;
  /** 이름 */
  name: string;
  /** 로그인 이메일 */
  email: string;
  /**
   * 관리자가 된 시각
   * @example "2026-12-22T03:07:35.938Z"
   */
  createdAt: Date;
}

/** 권한을 승인한 관리자 */
export class AdminApprover {
  /** 회원 id */
  userId: string;
  /** 이름 */
  name: string;
}

/** 관리자 상세 */
export class AdminDetail extends Admin {
  /**
   * 닉네임
   * @example "기쁜양123"
   */
  nickname: string;
  /** 권한을 승인한 관리자. 첫 관리자(DB에서 직접 넣음)나 승인한 관리자가 탈퇴했으면 null */
  approvedBy: AdminApprover | null;
  /**
   * 권한을 요청한 시각. 요청 없이 DB에서 직접 넣었으면 null
   * @example "2026-12-22T02:50:00.000Z"
   */
  requestedAt: Date | null;
}

/** 대기 중인 관리자 권한 요청 */
export class AdminRequest {
  /** 요청 id (승인할 때 쓴다) */
  id: number;
  /**
   * 요청한 회원 id
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  userId: string;
  /** 이름 */
  name: string;
  /** 로그인 이메일 */
  email: string;
  /**
   * 요청한 시각
   * @example "2026-12-22T03:07:35.938Z"
   */
  createdAt: Date;
}
