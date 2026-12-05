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
    if (!profile) throw new NotFoundException();
    return profile;
  }

  /**
   * 내 프로필 수정 (이름·닉네임)
   *
   * @remarks 보낸 필드만 바뀌고, 바뀐 프로필을 돌려준다. 앞뒤 공백은 빼고 저장한다.
   * 이메일은 로그인 계정을 따라가서 여기서 바꿀 수 없다.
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
        message: '이미 쓰는 닉네임이에요',
      });
    }
    throw new NotFoundException();
  }
}
