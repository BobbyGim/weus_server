import { Admin, AdminDetail, AdminRequest } from './admin.entity';

export abstract class AdminRepository {
  abstract isAdmin(userId: string): Promise<boolean>;
  /** 관리자가 된 순 */
  abstract list(): Promise<Admin[]>;
  /** 관리자가 아니면 null */
  abstract find(userId: string): Promise<AdminDetail | null>;
  /** 행은 남기고 뺀 시각·사람을 적는다. 관리자가 아니었으면 false */
  abstract revoke(userId: string, revokedBy: string): Promise<boolean>;

  /** 권한 요청을 남긴다 (대기 중 요청이 있으면 그대로). 이미 관리자면 남기지 않고 alreadyAdmin: true */
  abstract request(userId: string): Promise<{ alreadyAdmin: boolean }>;
  /** 대기 중 요청, 오래된 순 */
  abstract pendingRequests(): Promise<AdminRequest[]>;
  /**
   * 대기 중 요청을 승인하고 그 회원을 관리자로: 예전에 권한을 뺀 행이 있으면 뺀 기록을 비우고, 없으면 새로 넣는다.
   * 대기 중 요청이 없으면 false
   */
  abstract approve(requestId: number, approvedBy: string): Promise<boolean>;
}
