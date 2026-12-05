import { Profile } from './profile.entity';

export interface ProfileChanges {
  name?: string;
  nickname?: string;
}

export type ProfileUpdateResult =
  | { ok: true; profile: Profile }
  | { ok: false; reason: 'not_found' | 'nickname_taken' };

export abstract class ProfileRepository {
  abstract findById(userId: string): Promise<Profile | null>;
  /** 보낸 필드만 바꾸고, 바뀐 프로필을 돌려준다 */
  abstract update(
    userId: string,
    changes: ProfileChanges,
  ): Promise<ProfileUpdateResult>;
}
