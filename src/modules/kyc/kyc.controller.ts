import User from '@modules/user/entities/user.entity';
import { Body, Controller, Post } from '@nestjs/common';
import { KycService } from './kyc.service';
import { CreateKycDto } from './dto/create-kyc.dto';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import Kyc from './entities/kyc.entity';

@ApiTags('kyc')
@Controller('kyc')
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @UserAuth()
  @ApiOperation({
    summary: '[User] Create kyc',
  })
  @Post('')
  create(
    @Body() createKycDto: CreateKycDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Kyc> {
    return this.kycService.create(user, createKycDto, i18n.lang);
  }
}
