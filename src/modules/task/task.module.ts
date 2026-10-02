import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { LogsModule } from '../logs/logs.module';
import { PaymentModule } from '../payment/payment.module';
import { SystemConfigModule } from '../system-config/system-config.module';
import { TaskController } from './task.controller';
import { TaskService } from './task.service';
import { JobRegisterModule } from '../job-register/job-register.module';
import { RedisModule } from '@shared/redis/redis.module';

@Module({
  imports: [
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 5,
    }),
    LogsModule,
    PaymentModule,
    SystemConfigModule,
    JobRegisterModule,
    RedisModule,
  ],
  controllers: [TaskController],
  providers: [TaskService],
  // exports: [TaskService],
})
export class TaskModule {}

@Module({})
export class NoCronJobModule {}
