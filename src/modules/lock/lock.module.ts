import { FileModule } from '@modules/file/file.module';
import { StationModule } from '@modules/station/station.module';
import { HttpModule } from '@nestjs/axios';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobRegisterModule } from '../job-register/job-register.module';
import { LogsModule } from '../logs/logs.module';
import { NotificationModule } from '../notification/notification.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import Lock from './entities/lock.entity';
import { LockAdminController } from './lock-admin.controller';
import { LockController } from './lock.controller';
import { LockService } from './lock.service';

@Module({
  imports: [
    RabbitmqModule,
    TypeOrmModule.forFeature([Lock]),
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
    LogsModule,
    StationModule,
    FileModule,
    NotificationModule,
    JobRegisterModule,
    SystemConfigModule,
  ],
  controllers: [LockController, LockAdminController],
  providers: [LockService],
  exports: [LockService],
})
export class LockModule {}
