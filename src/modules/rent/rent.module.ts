import { BicycleModule } from '@modules/bicycle/bicycle.module';
import { ReportModule } from '@modules/report/report.module';
import { StationModule } from '@modules/station/station.module';
import { TicketModule } from '@modules/ticket/ticket.module';
import { UserModule } from '@modules/user/user.module';
import { HttpModule } from '@nestjs/axios';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogsModule } from '../logs/logs.module';
import { RentTrace } from './entities/rent-trace.entity';
import Rent from './entities/rent.entity';
import { RentController } from './rent.controller';
import { RentAdminController } from './rent-admin.controller';
import { RentService } from './rent.service';

@Module({
  imports: [
    RabbitmqModule,
    TypeOrmModule.forFeature([Rent, RentTrace]),
    forwardRef(() => StationModule),
    TicketModule,
    forwardRef(() => BicycleModule),
    ReportModule,
    UserModule,
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 5,
    }),
    LogsModule,
  ],
  controllers: [RentController, RentAdminController],
  providers: [RentService],
  exports: [RentService],
})
export class RentModule {}
