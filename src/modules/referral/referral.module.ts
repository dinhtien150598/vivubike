import { UserModule } from '@modules/user/user.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from '@modules/user/entities/user.entity';
import { ReferralController } from './referral.controller';
import { ReferralService } from './referral.service';

/**
 * Roadmap 2.4 — referral program: apply mã giới thiệu (endpoint này).
 * Hook thưởng referrer nằm ở TripService.maybeRewardReferral (rent
 * module sở hữu trip lifecycle).
 */
@Module({
  // forFeature([User]) riêng: UserModule export UserService chứ không
  // export UserRepository, nên ReferralService phải tự đăng ký repo.
  imports: [TypeOrmModule.forFeature([User]), UserModule],
  controllers: [ReferralController],
  providers: [ReferralService],
  exports: [ReferralService],
})
export class ReferralModule {}
