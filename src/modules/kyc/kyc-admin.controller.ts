import { KycApis } from '@common/constants/api.constant';
import { UpdateKycStatusDto } from './dto/update-kyc-status.dto';
import { List } from '@common/utils/list-response';
import Admin from '@modules/admin/entities/admin.entity';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { KycService } from './kyc.service';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { I18n, I18nContext } from 'nestjs-i18n';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import Kyc from './entities/kyc.entity';
import { ListKycDto } from './dto/list-kyc.dto';
import { ListKycUserDto } from './dto/list-kyc-user.dto';

@ApiTags('admin/kyc')
@Controller('admin/kyc')
export class KycAdminController {
  constructor(private readonly kycService: KycService) {}

  @AdminAuth(KycApis.VIEW_KYC)
  @ApiOperation({
    summary: 'List kyc user, role have permission VIEW_KYC',
  })
  @Get()
  findAll(@Query() query: ListKycDto): Promise<List<Kyc>> {
    return this.kycService.find(query);
  }

  @AdminAuth(KycApis.VIEW_KYC)
  @ApiOperation({
    summary: 'Find one Kyc, role ADMIN or role have permission VIEW_KYC',
  })
  @Get(':kycId')
  findOne(@Param('kycId') kycId: number, @I18n() i18n: I18nContext) {
    return this.kycService.findOne(+kycId, i18n.lang);
  }

  @AdminAuth(KycApis.EDIT_KYC)
  @ApiOperation({
    summary: 'Approved/Unapproved kyc user, role ADMIN have permission',
  })
  @Put(':kycId')
  updateKycStatus(
    @Param('kycId') kycId: number,
    @GetAdmin() admin: Admin,
    @Body() updateKycStatusDto: UpdateKycStatusDto,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.kycService.updateKycStatus(
      +kycId,
      admin,
      updateKycStatusDto,
      i18n.lang,
    );
  }

  @AdminAuth(KycApis.DELETE_KYC)
  @ApiOperation({
    summary: 'Delete kyc user, role ADMIN or role have permission DELETE_KYC',
  })
  @Delete(':kycId')
  remove(
    @Param('kycId') kycId: number,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.kycService.remove(+kycId, i18n.lang);
  }

  @AdminAuth(KycApis.DELETE_KYC)
  @ApiOperation({
    summary: 'List kyc history user',
  })
  @Get('user/:userId')
  listKycHistoryUser(
    @Param('userId') userId: number,
    @Query() query: ListKycUserDto,
  ) {
    return this.kycService.listKycHistoryUser(+userId, query);
  }
}
