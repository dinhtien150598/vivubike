import { Controller, Get, Query, Post, Body } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { StatisticService } from './statistic.service';
import { StatisticApis } from '@common/constants/api.constant';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { StatisticUserDto } from './dto/statistic-user.dto';
import { StatisticRechargePointDto } from './dto/statistic-recharge-point.dto';
import { StatisticDistanceLockStationDto } from './dto/statistic-distance-lock-station.dto';

@ApiTags('admin/statistics')
@Controller('admin/statistics')
export class StatisticController {
  constructor(private readonly statisticService: StatisticService) {}

  @AdminAuth(StatisticApis.VIEW_STATISTIC)
  @ApiOperation({
    summary: 'View statistic, role have permission VIEW_STATISTIC',
  })
  @Get('user')
  statisticUser(@Query() payload: StatisticUserDto) {
    return this.statisticService.statisticUser(payload);
  }

  @AdminAuth(StatisticApis.VIEW_STATISTIC)
  @ApiOperation({
    summary: 'View statistic, role have permission VIEW_STATISTIC',
  })
  @Get('recharge-point')
  statisticRechargePoint(@Query() payload: StatisticRechargePointDto) {
    return this.statisticService.statisticRechargePoint(payload);
  }

  @AdminAuth(StatisticApis.VIEW_STATISTIC)
  @ApiOperation({
    summary: 'Thống kê tọa độ khóa, khoảng cách so với trạm',
  })
  @Get('distance-lock-station')
  statisticDistanceLockAndStation(
    @Query() payload: StatisticDistanceLockStationDto,
  ) {
    return this.statisticService.statisticDistanceLockAndStation(payload);
  }
}
