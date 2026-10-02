import Rent from '@modules/rent/entities/rent.entity';
import { RentStatus } from '@modules/rent/rent.constant';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { I18nService } from 'nestjs-i18n';
import { DataSource, IsNull, Repository } from 'typeorm';

/**
 * Roadmap 2.4 — referral program (phía người được giới thiệu).
 *
 * User B mới đăng ký nhập referralCode của user A qua POST /referral/apply:
 * đúng 1 lần, không tự-referral, và chỉ trước chuyến đi COMPLETED đầu
 * tiên. Khi chuyến đầu tiên đó hoàn thành, TripService.maybeRewardReferral
 * phát +REFERRAL_REWARD_POINTS cho referrer (kèm Bill REFERRAL_REWARD).
 */
@Injectable()
export class ReferralService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly i18n: I18nService,
  ) {}

  /**
   * [POST - /referral/apply] Áp dụng mã giới thiệu.
   * Trả về { referredById, referrerName } cho FE hiển thị.
   */
  async apply(code: string, user: User, lang: string) {
    const trimmedCode = (code || '').trim();

    const referrer = await this.userRepository.findOne({
      where: { referralCode: trimmedCode },
    });
    if (!referrer) {
      throw new BadRequestException(
        await this.i18n.t('referral.codeInvalid', { lang }),
      );
    }

    if (referrer.id === user.id) {
      throw new BadRequestException(
        await this.i18n.t('referral.selfReferral', { lang }),
      );
    }

    const gUser = await this.userRepository.findOne({
      where: { id: user.id },
    });
    if (!gUser) throw new BadRequestException('User not found');

    if (gUser.referredById) {
      throw new BadRequestException(
        await this.i18n.t('referral.alreadyApplied', { lang }),
      );
    }

    // referral chỉ dành cho user mới — trước chuyến COMPLETED đầu tiên
    const completedCount = await this.dataSource.getRepository(Rent).count({
      where: { userId: gUser.id, status: RentStatus.COMPLETED },
    });
    if (completedCount > 0) {
      throw new BadRequestException(
        await this.i18n.t('referral.tooLate', { lang }),
      );
    }

    // conditional claim — hai request song song cùng nhập mã: request
    // thua thấy referredById đã set (0 affected) và nhận alreadyApplied
    const claim = await this.userRepository.update(
      { id: gUser.id, referredById: IsNull() },
      { referredById: referrer.id },
    );
    if (!claim.affected) {
      throw new BadRequestException(
        await this.i18n.t('referral.alreadyApplied', { lang }),
      );
    }

    return { referredById: referrer.id, referrerName: referrer.fullName };
  }
}
