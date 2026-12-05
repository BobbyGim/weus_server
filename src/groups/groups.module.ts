import { Module } from '@nestjs/common';
import { GroupScheduleService } from './application/group-schedule.service';
import { GroupService } from './application/group.service';
import { JoinRequestService } from './application/join-request.service';
import { PostService } from './application/post.service';
import { GroupScheduleRepository } from './domain/group-schedule.repository';
import { GroupRepository } from './domain/group.repository';
import { PostRepository } from './domain/post.repository';
import { PrismaGroupScheduleRepository } from './infrastructure/prisma-group-schedule.repository';
import { PrismaGroupRepository } from './infrastructure/prisma-group.repository';
import { PrismaPostRepository } from './infrastructure/prisma-post.repository';
import { GroupSchedulesController } from './presentation/group-schedules.controller';
import { GroupsController } from './presentation/groups.controller';
import { JoinRequestsController } from './presentation/join-requests.controller';
import { PostsController } from './presentation/posts.controller';

@Module({
  controllers: [
    GroupsController,
    JoinRequestsController,
    PostsController,
    GroupSchedulesController,
  ],
  providers: [
    GroupService,
    JoinRequestService,
    PostService,
    GroupScheduleService,
    // application은 domain 인터페이스만 알고, 구현체는 여기서 꽂는다
    { provide: GroupRepository, useClass: PrismaGroupRepository },
    { provide: PostRepository, useClass: PrismaPostRepository },
    {
      provide: GroupScheduleRepository,
      useClass: PrismaGroupScheduleRepository,
    },
  ],
})
export class GroupsModule {}
