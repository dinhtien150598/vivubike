import { RentModule } from '@modules/rent/rent.module';
import { StationModule } from '@modules/station/station.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BicycleAdminController } from './bicycle-admin.controller';
import { BicycleController } from './bicycle.controller';
import { BicycleService } from './bicycle.service';
import Bicycle from './entities/bicycle.entity';

/**
 * Fleet CRUD only. Trip routes moved to RentModule's TripController
 * (same /bicycle wire paths). Depends on RentModule one-way (rented
 * guard + log-history delegation) — no forwardRef.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Bicycle]), StationModule, RentModule],
  controllers: [BicycleController, BicycleAdminController],
  providers: [BicycleService],
  exports: [BicycleService],
})
export class BicycleModule {}
