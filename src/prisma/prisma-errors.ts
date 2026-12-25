import { Prisma } from '../generated/prisma/client';

/** 유니크 제약 충돌 (P2002) */
export const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** 외래 키 제약 위반 (P2003) */
export const isForeignKeyViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003';

/** update·delete할 행이 없음 (P2025) */
export const isRecordNotFound = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025';

/**
 * Postgres 에러 코드와 제약 이름 (예: 23P01 exclusion, 23514 check).
 * Prisma가 따로 분류하지 않는 제약 위반은 P2039 등으로 오고 원래 코드는 드라이버 어댑터 에러 안에 있다
 */
export function pgErrorOf(e: unknown) {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  const cause = (
    e.meta as
      | {
          driverAdapterError?: {
            cause?: { originalCode?: string; originalMessage?: string };
          };
        }
      | undefined
  )?.driverAdapterError?.cause;
  if (!cause?.originalCode) return undefined;
  return {
    code: cause.originalCode,
    constraint: /constraint "([^"]+)"/.exec(cause.originalMessage ?? '')?.[1],
  };
}
