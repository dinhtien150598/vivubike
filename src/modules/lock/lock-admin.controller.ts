import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { LockApis } from '@common/constants/api.constant';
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
import { CreateLockDto } from './dto/create-lock.dto';
import { DistanceLockStationDto } from './dto/distance-lock-station.dto';
import { ListLockDto } from './dto/list-lock.dto';
import { UpdateLockDto } from './dto/update-lock.dto';
import Lock from './entities/lock.entity';
import { LockService } from './lock.service';
import { ListAllPackageLockDto } from './dto/list-all-package-lock.dto';

@ApiTags('admin/locks')
@Controller('admin/locks')
export class LockAdminController {
  constructor(private readonly lockService: LockService) {}

  @AdminAuth(LockApis.ADD_LOCK)
  @ApiOperation({
    summary: 'Create a lock, role ADMIN or role have permission ADD_LOCK',
  })
  @Post()
  create(
    @Body() createLockDto: CreateLockDto,
    @I18n() i18n: I18nContext,
  ): Promise<Lock> {
    return this.lockService.create(createLockDto, i18n.lang);
  }

  @AdminAuth(LockApis.VIEW_LOCK)
  @ApiOperation({
    summary: 'Find all lock, role ADMIN or role have permission VIEW_LOCK',
  })
  @Get()
  find(@Query() query: ListLockDto): Promise<List<Lock>> {
    return this.lockService.find(query);
  }

  /**
   * get new position for new station
   */
  @AdminAuth(LockApis.VIEW_LOCK)
  @Post('get-station-position')
  getStationPosition(
    @Body() payload: { listIMEI: string[]; stationId: number },
  ) {
    return this.lockService.getStationPosition(payload);
  }

  /**
   * get new position for new station
   */
  @AdminAuth(LockApis.EDIT_LOCK)
  @Post('interval-lock-position')
  intervalLockPosition(
    @Body() payload: { listIMEI: string[]; secondInterval: number },
  ) {
    return this.lockService.intervalLockPosition(payload);
  }

  @AdminAuth(LockApis.VIEW_LOCK)
  @ApiOperation({
    summary: 'List location lock and distance',
  })
  @Get(':imei/distance-station')
  listLocationLockAndDistance(
    @Param('imei') IMEI: string,
    @I18n() i18n: I18nContext,
    @Query() query: DistanceLockStationDto,
  ) {
    return this.lockService.listLocationLockAndDistance(IMEI, query, i18n.lang);
  }

  @AdminAuth(LockApis.VIEW_LOCK)
  @ApiOperation({ summary: 'Get lock by IMEI' })
  @Get(':imei/get')
  getLockByIMEI(@Param('imei') IMEI: string, @I18n() i18n: I18nContext) {
    return this.lockService.findByIMEI(IMEI, i18n.lang);
  }

  // [Admin] mở khóa thủ công
  @AdminAuth(LockApis.EDIT_LOCK)
  @ApiOperation({
    summary: 'Mở khóa thủ công',
  })
  @Get(':imei/manual-unlock')
  manualUnlock(@Param('imei') IMEI: string, @I18n() i18n: I18nContext) {
    return this.lockService.manualUnlock(IMEI, i18n.lang);
  }

  @AdminAuth(LockApis.VIEW_LOCK)
  @ApiOperation({
    summary: 'Find a lock, role ADMIN or role have permission VIEW_LOCK',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Lock> {
    return this.lockService.findOne(+id, i18n.lang);
  }

  @AdminAuth(LockApis.EDIT_LOCK)
  @ApiOperation({
    summary: 'Update a lock, role ADMIN or role have permission EDIT_LOCK',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateLockDto: UpdateLockDto,
    @I18n() i18n: I18nContext,
  ): Promise<Lock> {
    return this.lockService.update(+id, updateLockDto, i18n.lang);
  }

  @AdminAuth(LockApis.DELETE_LOCK)
  @ApiOperation({
    summary: 'Update a lock, role ADMIN or role have permission DELETE_LOCK',
  })
  @Delete(':id')
  remove(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<boolean> {
    return this.lockService.remove(+id, i18n.lang);
  }

  @AdminAuth(LockApis.VIEW_LOCK)
  @ApiOperation({
    summary: 'List gói tin của của khoá',
  })
  @Get(':imei/list-packages')
  listAllPackageLock(
    @Param('imei') IMEI: string,
    @Query() query: ListAllPackageLockDto,
  ) {
    return this.lockService.listAllPackageLock(IMEI, query);
  }
}
