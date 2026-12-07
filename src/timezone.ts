// 한국 전용 서비스라 서버 시간대를 KST로 고정한다 (로그·JS 날짜 계산). 배포 환경변수와 상관없이.
// main.ts에서 맨 먼저 import한다: Nest 로거 등이 불러올 때 시간대를 잡아 두기 때문.
// DB 세션은 UTC로 둔다: KST면 Prisma 어댑터가 시각을 9시간 잘못 읽고 쓴다
process.env.TZ = 'Asia/Seoul';
