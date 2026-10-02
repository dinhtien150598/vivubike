import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ApplyReferralDto } from './dto/apply-referral.dto';
import { ReferralService } from './referral.service';

@ApiTags('referral')
@Controller('referral')
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @UserAuth()
  @ApiOperation({
    summary: 'Áp dụng mã giới thiệu (1 lần, trước chuyến đi đầu tiên)',
  })
  @Post('apply')
  apply(
    @Body() applyReferralDto: ApplyReferralDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ) {
    return this.referralService.apply(applyReferralDto.code, user, i18n.lang);
  }
}
