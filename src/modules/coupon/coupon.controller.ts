import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { CouponService } from './coupon.service';
import { MyCouponDto } from './dto/coupon/my-coupon.dto';
import Coupon from './entities/coupon.entity';

@ApiTags('coupon')
@Controller('coupon')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @UserAuth()
  @ApiOperation({
    summary: 'Find all my coupon',
  })
  @Get('my')
  myCoupon(
    @Query() query: MyCouponDto,
    @GetAuthUser() user: User,
  ): Promise<List<Coupon>> {
    return this.couponService.myCoupon(query, user);
  }
}
