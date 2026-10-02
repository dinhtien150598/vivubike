import { RentModule } from '@modules/rent/rent.module';
import Station from '@modules/station/entities/station.entity';
import { StationModule } from '@modules/station/station.module';
import { HttpModule } from '@nestjs/axios';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LockModule } from '../lock/lock.module';
import { LogsModule } from '../logs/logs.module';
import { NotificationModule } from '../notification/notification.module';
import { TicketModule } from '../ticket/ticket.module';
import { UserModule } from '@modules/user/user.module';
import { BicycleAdminController } from './bicycle-admin.controller';
import { BicycleController } from './bicycle.controller';
import { BicycleService } from './bicycle.service';
import Bicycle from './entities/bicycle.entity';

@Module({
  imports: [
    RabbitmqModule,
    TypeOrmModule.forFeature([Bicycle, Station]),
    forwardRef(() => StationModule),
    forwardRef(() => RentModule),
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 5,
    }),
    LogsModule,
    LockModule,
    TicketModule,
    NotificationModule,
    UserModule,
  ],
  controllers: [BicycleController, BicycleAdminController],
  providers: [BicycleService],
  exports: [BicycleService],
})
export class BicycleModule {}
