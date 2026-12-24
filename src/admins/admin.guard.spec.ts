import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { AdminRepository } from './domain/admin.repository';

const ctx = (req: object) =>
  ({
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('AdminGuard', () => {
  const guard = new AdminGuard({
    isAdmin: (id: string) => Promise.resolve(id === 'admin'),
  } as AdminRepository);

  it('admins에 있으면 통과', async () => {
    await expect(guard.canActivate(ctx({ userId: 'admin' }))).resolves.toBe(
      true,
    );
  });

  it.each([{ userId: 'user' }, {}])('아니면 403 (%o)', async (req) => {
    await expect(guard.canActivate(ctx(req))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
