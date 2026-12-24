import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AccountService } from '../../auth/application/account.service';
import { AuthGateway } from '../../auth/domain/auth.gateway';
import { AdminRepository } from '../domain/admin.repository';
import { AdminAuthController } from './admin-auth.controller';

const session = {
  accessToken: 'at',
  refreshToken: 'rt',
  expiresIn: 3600,
  expiresAt: new Date(0),
  user: { id: 'u1', email: 'a@b.c' },
};
const login = { email: 'a@b.c', password: 'p' };

function setup(isAdmin: boolean) {
  const signOut = jest.fn().mockResolvedValue(undefined);
  const request = jest.fn().mockResolvedValue({ alreadyAdmin: isAdmin });
  const controller = new AdminAuthController(
    { signIn: () => Promise.resolve(session) } as unknown as AccountService,
    { signOut } as unknown as AuthGateway,
    {
      isAdmin: () => Promise.resolve(isAdmin),
      request,
    } as unknown as AdminRepository,
  );
  return { controller, signOut, request };
}

describe('AdminAuthController', () => {
  describe('로그인', () => {
    it('관리자면 세션을 준다', async () => {
      const { controller, signOut } = setup(true);
      await expect(controller.signIn(login, 'ip')).resolves.toBe(session);
      expect(signOut).not.toHaveBeenCalled();
    });

    it('관리자가 아니면 세션을 끝내고 403', async () => {
      const { controller, signOut } = setup(false);
      await expect(controller.signIn(login, 'ip')).rejects.toThrow(
        ForbiddenException,
      );
      expect(signOut).toHaveBeenCalledWith('at', { ip: 'ip' });
    });
  });

  describe('권한 요청', () => {
    it('본인 확인 뒤 세션을 끝내고 요청을 남긴다', async () => {
      const { controller, signOut, request } = setup(false);
      await expect(controller.request(login, 'ip')).resolves.toBeNull();
      expect(signOut).toHaveBeenCalledWith('at', { ip: 'ip' });
      expect(request).toHaveBeenCalledWith('u1');
    });

    it('이미 관리자면 409', async () => {
      const { controller } = setup(true);
      await expect(controller.request(login, 'ip')).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
