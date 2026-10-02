import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import SIM from './entities/sim.entity';
import { SIMService } from './sim.service';
import { SIMController } from './sim.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SIM])],
  controllers: [SIMController],
  providers: [SIMService],
  // exports: [],
})
export class SIMModule {}
