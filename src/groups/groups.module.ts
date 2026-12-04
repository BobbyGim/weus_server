import { Module } from '@nestjs/common';
import { GroupService } from './application/group.service';
import { JoinRequestService } from './application/join-request.service';
import { GroupRepository } from './domain/group.repository';
import { PrismaGroupRepository } from './infrastructure/prisma-group.repository';
import { GroupsController } from './presentation/groups.controller';
import { JoinRequestsController } from './presentation/join-requests.controller';

@Module({
  controllers: [GroupsController, JoinRequestsController],
  providers: [
    GroupService,
    JoinRequestService,
    // application은 domain 인터페이스만 알고, 구현체는 여기서 꽂는다
    { provide: GroupRepository, useClass: PrismaGroupRepository },
  ],
})
export class GroupsModule {}
