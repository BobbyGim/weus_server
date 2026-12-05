/** 앱 전체 공동일정 (교회 행사 등, 관리자가 넣는다) */
export class SharedSchedule {
  /** 일정 id */
  id: number;
  /** 제목 */
  title: string;
  /** 내용 (없으면 빈 문자열) */
  description: string;
  /**
   * 시작일
   * @example "2026-12-05"
   */
  startDate: string;
  /**
   * 종료일 (시작일과 같으면 하루 일정)
   * @example "2026-12-06"
   */
  endDate: string;
  /** 작성 시각 */
  createdAt: Date;
  /** 마지막 수정 시각 */
  updatedAt: Date;
}
