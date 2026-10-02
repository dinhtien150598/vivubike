import { Module } from '@nestjs/common';
import { CouponService } from './coupon.service';
import { CouponAdminController } from './coupon-admin.controller';
import { CouponController } from './coupon.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import CouponTemplate from './entities/couponTemplate.entity';
import Coupon from './entities/coupon.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CouponTemplate, Coupon])],
  controllers: [CouponController, CouponAdminController],
  providers: [CouponService],
  exports: [CouponService],
})
export class CouponModule {}
