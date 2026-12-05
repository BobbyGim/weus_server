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
