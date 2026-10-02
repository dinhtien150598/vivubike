import { Module } from '@nestjs/common';
import { GuideService } from './guide.service';
import { GuideAdminController } from './guide-admin.controller';
import { GuideController } from './guide.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import Guide from './entities/guide.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Guide])],
  controllers: [GuideController, GuideAdminController],
  providers: [GuideService],
})
export class GuideModule {}
