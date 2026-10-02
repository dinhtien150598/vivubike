import { BicycleModule } from '@modules/bicycle/bicycle.module';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { HttpModule } from '@nestjs/axios';
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemConfigModule } from '../system-config/system-config.module';
import Station from './entities/station.entity';
import { StationController } from './station.controller';
import { StationAdminController } from './station-admin.controller';
import { StationService } from './station.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Station, Bicycle]),
    forwardRef(() => BicycleModule),
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 5,
    }),
    SystemConfigModule,
  ],
  controllers: [StationController, StationAdminController],
  providers: [StationService],
  exports: [StationService],
})
export class StationModule {}
