import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { RatingApis } from '@common/constants/api.constant';
import { Controller, Delete, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { List } from '@common/utils/list-response';
import { ListRatingDto } from './dto/list-rating.dto';
import Rating from './entities/rating.entity';
import { RatingService } from './rating.service';
import { ListRatingByUserDto } from './dto/list-rating-by-user.dto';

@ApiTags('admin/ratings')
@Controller('admin/ratings')
export class RatingAdminController {
  constructor(private readonly ratingService: RatingService) {}

  @AdminAuth(RatingApis.VIEW_RATING)
  @ApiOperation({
    summary: 'List tất cả đánh giá KH, role have permission VIEW_RATING',
  })
  @Get()
  find(@Query() listRatingDto: ListRatingDto): Promise<List<Rating>> {
    return this.ratingService.find(listRatingDto);
  }

  @AdminAuth(RatingApis.VIEW_RATING)
  @ApiOperation({
    summary: 'List đánh giá của 1 KH, role have permission VIEW_RATING',
  })
  @Get(':id/list')
  findByUser(
    @Param('id') id: string,
    @Query() listRatingDto: ListRatingByUserDto,
  ): Promise<List<Rating>> {
    return this.ratingService.findByUser(+id, listRatingDto);
  }

  @AdminAuth(RatingApis.VIEW_RATING)
  @ApiOperation({
    summary: 'Find a rating, role ADMIN or role have permission VIEW_RATING',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Rating> {
    return this.ratingService.findOne(+id, i18n.lang);
  }

  @AdminAuth(RatingApis.DELETE_RATING)
  @ApiOperation({
    summary: 'Delete rating, role ADMIN or role have permission DELETE_RATING',
  })
  @Delete(':id')
  remove(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<boolean> {
    return this.ratingService.remove(+id, i18n.lang);
  }
}
