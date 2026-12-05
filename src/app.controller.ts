import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * 서버 상태 확인
   *
   * @remarks 서버가 떠 있으면 "Hello World!"를 준다.
   */
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
