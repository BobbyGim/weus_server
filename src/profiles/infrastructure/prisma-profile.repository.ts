import { Injectable } from '@nestjs/common';
import {
  isRecordNotFound,
  isUniqueViolation,
} from '../../prisma/prisma-errors';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ProfileChanges,
  ProfileRepository,
  ProfileUpdateResult,
} from '../domain/profile.repository';

const select = { name: true, email: true, nickname: true } as const;

/**
 * 캐시하지 않는다: id 한 줄 조회라 가볍고, 서버가 여러 대면 수정 직후 다른 서버가 예전 값을 줄 수 있다.
 */
@Injectable()
export class PrismaProfileRepository extends ProfileRepository {
  constructor(private readonly db: PrismaService) {
    super();
  }

  findById(userId: string) {
    return this.db.profiles.findUnique({ where: { id: userId }, select });
  }

  async update(
    userId: string,
    changes: ProfileChanges,
  ): Promise<ProfileUpdateResult> {
    try {
      const profile = await this.db.profiles.update({
        where: { id: userId },
        data: { name: changes.name, nickname: changes.nickname },
        select,
      });
      return { ok: true, profile };
    } catch (e) {
      if (isUniqueViolation(e)) return { ok: false, reason: 'nickname_taken' };
      if (isRecordNotFound(e)) return { ok: false, reason: 'not_found' };
      throw e;
    }
  }
}
