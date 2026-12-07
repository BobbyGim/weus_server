import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Length,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class SignUpDto {
  /**
   * 로그인 이메일 (대소문자 무시)
   * @example "user@example.com"
   */
  @Transform(trimLower) @IsEmail() email!: string;
  /** 비밀번호 (6자 이상) */
  @IsString() @MinLength(6) password!: string;
  /**
   * 이름 (1~50자, 프로필에 들어간다)
   * @example "김정현"
   */
  @Transform(trim) @IsString() @Length(1, 50) name!: string;
}

export class SignInDto {
  /**
   * 로그인 이메일 (예시는 테스트 계정)
   * @example "tester@naver.com"
   */
  @Transform(trimLower) @IsEmail() email!: string;
  /**
   * 비밀번호
   * @example "124312"
   */
  @IsString() @IsNotEmpty() password!: string;
}

export class RefreshDto {
  /** 로그인·갱신 응답에서 받은 refreshToken (한 번 쓰면 새 값으로 바뀐다) */
  @IsString() @IsNotEmpty() refreshToken!: string;
}
