import { FileModule } from '@modules/file/file.module';
import { HttpModule } from '@nestjs/axios';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { JobRegisterModule } from '../job-register/job-register.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import Lock from './entities/lock.entity';
import { LockAdminController } from './lock-admin.controller';
import { LockController } from './lock.controller';
import { LockService } from './lock.service';

@Module({
  imports: [
    RabbitmqModule,
    TypeOrmModule.forFeature([Lock, Bicycle]),
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    FileModule,
    JobRegisterModule,
    SystemConfigModule,
  ],
  controllers: [LockController, LockAdminController],
  providers: [LockService],
  exports: [LockService],
})
export class LockModule {}
