import { IsUUID } from 'class-validator';

export class AdminPathParams {
  /**
   * 회원 id
   * @example "3f1c2b7e-8a4d-4e2b-9c1a-5d6e7f8a9b0c"
   */
  @IsUUID() userId!: string;
}
