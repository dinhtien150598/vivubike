import Rating from '@modules/rating/entities/rating.entity';
import { RentModule } from '@modules/rent/rent.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RatingController } from './rating.controller';
import { RatingAdminController } from './rating-admin.controller';
import { RatingService } from './rating.service';

@Module({
  imports: [TypeOrmModule.forFeature([Rating]), RentModule],
  controllers: [RatingController, RatingAdminController],
  providers: [RatingService],
})
export class RatingModule {}
