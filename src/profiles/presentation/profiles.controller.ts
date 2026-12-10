import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Patch,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Authenticated, CurrentUserId } from '../../auth/supabase-auth.guard';
import { Profile } from '../domain/profile.entity';
import { ProfileRepository } from '../domain/profile.repository';
import { UpdateProfileDto } from './profile.dto';

export const PROFILE_ERRORS = {
  nickname_taken: '이미 쓰는 닉네임이에요',
  not_found: '프로필을 찾을 수 없어요',
};

const profileNotFound = () =>
  new NotFoundException({
    code: 'not_found',
    message: PROFILE_ERRORS.not_found,
  });

@ApiTags('profiles')
@Controller('me')
@Authenticated()
export class ProfilesController {
  constructor(private readonly profiles: ProfileRepository) {}

  /**
   * 내 프로필
   *
   * @remarks 로그인한 사용자의 이름·이메일·닉네임. 항상 DB의 최신 값을 준다.
   * @throws {404} not_found: 프로필이 아직 없음
   */
  @Get('profile')
  async mine(@CurrentUserId() userId: string): Promise<Profile> {
    const profile = await this.profiles.findById(userId);
    if (!profile) throw profileNotFound();
    return profile;
  }

  /**
   * 내 닉네임 수정
   *
   * @remarks 닉네임만 바꾸고, 바뀐 프로필을 돌려준다. 앞뒤 공백은 빼고 저장한다.
   * 이름은 가입할 때 정한 그대로라 바꿀 수 없고(보내도 무시한다), 이메일은 로그인 계정을 따라간다.
   * @throws {409} nickname_taken: 다른 사람이 쓰는 닉네임
   * @throws {404} not_found: 프로필이 아직 없음
   */
  @Patch('profile')
  async update(
    @CurrentUserId() userId: string,
    @Body() body: UpdateProfileDto,
  ): Promise<Profile> {
    const result = await this.profiles.update(userId, body);
    if (result.ok) return result.profile;

    if (result.reason === 'nickname_taken') {
      throw new ConflictException({
        code: 'nickname_taken',
        message: PROFILE_ERRORS.nickname_taken,
      });
    }
    throw profileNotFound();
  }
}
