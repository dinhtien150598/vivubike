import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { CreateRatingDto } from './dto/create-rating.dto';
import Rating from './entities/rating.entity';
import { RatingService } from './rating.service';

@ApiTags('rating')
@Controller('rating')
export class RatingController {
  constructor(private readonly ratingService: RatingService) {}

  @UserAuth()
  @ApiOperation({
    summary: 'Đánh giá chuyến đi của khách hàng',
  })
  @Post()
  create(
    @Body() createRatingDto: CreateRatingDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<Rating> {
    return this.ratingService.create(createRatingDto, user, i18n.lang);
  }
}
