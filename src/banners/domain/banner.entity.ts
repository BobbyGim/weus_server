/** 홈 배너 */
export class HomeBanner {
  /**
   * 배너 이미지 주소
   * @example "https://vbuvsjqozztjfbjfbiwk.supabase.co/storage/v1/object/public/banners/banner_1.png"
   */
  imageUrl: string;
  /**
   * 눌렀을 때 열 주소. /로 시작하면 앱 안 경로, 그 밖은 외부 URL. 없으면 null (누를 수 없는 배너)
   * @example "/group/explore"
   */
  linkUrl: string | null;
  /**
   * 순서. 작을수록 앞, 같으면 최근에 만든 배너가 앞 (목록은 이미 이 순서로 온다)
   * @example 9
   */
  sortOrder: number;
}

/** 관리자가 넣는 값. sortOrder를 빼면 DB 기본값 9 */
export interface BannerInput {
  imageUrl: string;
  linkUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  sortOrder?: number;
  /** 수정에서만: null을 보내면 삭제 취소 */
  deletedAt?: null;
}
