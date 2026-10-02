import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { CouponApis } from '@common/constants/api.constant';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { CouponService } from './coupon.service';
import { CreateTemplateDto } from './dto/template/create-template.dto';
import { ListTemplateDto } from './dto/template/list-template.dto';
import { SendCouponDto } from './dto/template/send-coupon.dto';
import { UpdateTemplateDto } from './dto/template/update-template.dto';
import Coupon from './entities/coupon.entity';
import Template from './entities/couponTemplate.entity';

@ApiTags('admin/coupons')
@Controller('admin/coupons')
export class CouponAdminController {
  constructor(private readonly couponService: CouponService) {}

  @AdminAuth(CouponApis.ADD_TEMPLATE)
  @ApiOperation({
    summary:
      'Create a coupon template, role ADMIN or role have permission ADD_TEMPLATE',
  })
  @Post()
  create(
    @Body() createTemplateDto: CreateTemplateDto,
    @I18n() i18n: I18nContext,
  ): Promise<Template> {
    return this.couponService.createTemplate(createTemplateDto, i18n.lang);
  }

  @AdminAuth(CouponApis.VIEW_TEMPLATE)
  @ApiOperation({
    summary:
      'Find all coupon template, role ADMIN or role have permission VIEW_TEMPLATE',
  })
  @Get()
  findAll(@Query() query: ListTemplateDto): Promise<List<Template>> {
    return this.couponService.findTemplate(query);
  }

  @AdminAuth(CouponApis.VIEW_TEMPLATE)
  @ApiOperation({
    summary:
      'Find one coupon template, role ADMIN or role have permission VIEW_TEMPLATE',
  })
  @Get(':id')
  findOne(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<Template> {
    return this.couponService.findOneTemplate(+id, i18n.lang);
  }

  @AdminAuth(CouponApis.EDIT_TEMPLATE)
  @ApiOperation({
    summary:
      'Update a coupon template, role ADMIN or role have permission EDIT_TEMPLATE',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateTemplateDto: UpdateTemplateDto,
    @I18n() i18n: I18nContext,
  ): Promise<Template> {
    return this.couponService.updateTemplate(+id, updateTemplateDto, i18n.lang);
  }

  @AdminAuth(CouponApis.SEND_COUPON)
  @ApiOperation({
    summary:
      'Send coupon to user, role ADMIN or role have permission SEND_COUPON',
  })
  @Post('send')
  send(
    @Body() sendCouponDto: SendCouponDto,
    @I18n() i18n: I18nContext,
  ): Promise<Coupon[]> {
    return this.couponService.sendCoupon(sendCouponDto, i18n.lang);
  }

  @AdminAuth(CouponApis.DELETE_TEMPLATE)
  @ApiOperation({
    summary:
      'Delete a coupon template, role ADMIN or role have permission DELETE_TEMPLATE',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.couponService.remove(+id, i18n.lang);
  }
}
