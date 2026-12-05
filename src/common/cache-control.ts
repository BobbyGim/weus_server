import { Header } from '@nestjs/common';

/**
 * 성공 응답에 HTTP 캐시 헤더를 붙인다 (에러 응답에는 붙지 않는다).
 * 앱·브라우저·CDN이 이 시간 동안 같은 요청을 다시 보내지 않아도 된다는 뜻.
 *   private — 로그인한 사람별 응답 (중간 서버는 저장하지 않는다)
 *   public  — 누구에게나 같은 응답 (CDN도 저장할 수 있다)
 * 서버 메모리 캐시(MemoryCache)와는 별개다.
 */
export const CacheFor = (seconds: number, scope: 'private' | 'public') =>
  Header('Cache-Control', `${scope}, max-age=${seconds}`);
