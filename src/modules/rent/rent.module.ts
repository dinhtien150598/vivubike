import { ReportModule } from '@modules/report/report.module';
import { StationModule } from '@modules/station/station.module';
import { TicketModule } from '@modules/ticket/ticket.module';
import { UserModule } from '@modules/user/user.module';
import { NotificationModule } from '@modules/notification/notification.module';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import Tracking from '@modules/tracking/entities/tracking.entity';
import { LogsModule } from '../logs/logs.module';
import { JobRegisterModule } from '../job-register/job-register.module';
import { RentTrace } from './entities/rent-trace.entity';
import Rent from './entities/rent.entity';
import { RentController } from './rent.controller';
import { RentAdminController } from './rent-admin.controller';
import { RentService } from './rent.service';
import { TripController } from './trip.controller';
import { TripService } from './trip.service';
import { TripStateService } from './trip-state.service';

/**
 * Owns the whole trip lifecycle: Rent/RentTrace rows plus row-level
 * Bicycle/Tracking access (no BicycleModule dependency — BicycleModule
 * imports RentModule one-way for its rented guard).
 */
@Module({
  imports: [
    RabbitmqModule,
    TypeOrmModule.forFeature([Rent, RentTrace, Bicycle, Tracking]),
    StationModule,
    TicketModule,
    UserModule,
    ReportModule,
    NotificationModule,
    JobRegisterModule,
    LogsModule,
  ],
  controllers: [RentController, RentAdminController, TripController],
  providers: [RentService, TripStateService, TripService],
  exports: [RentService, TripService, TripStateService],
})
export class RentModule {}
