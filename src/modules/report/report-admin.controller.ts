import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { ReportIncidentApis } from '@common/constants/api.constant';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult, UpdateResult } from 'typeorm';
import { List } from '@common/utils/list-response';
import { ListReportIncidentDto } from './dto/list-report-incident.dto';
import ReportIncident from './entities/report-incident.entity';
import { ReportService } from './report.service';
import { UpdateReportIncidentDto } from './dto/update-report-incident.dto';
import { ListReportIncidentByUserDto } from './dto/list-report-incident-by-user.dto';

@ApiTags('admin/reports')
@Controller('admin/reports')
export class ReportAdminController {
  constructor(private readonly reportService: ReportService) {}

  // Report incident
  @AdminAuth(ReportIncidentApis.VIEW_REPORT_INCIDENT)
  @ApiOperation({
    summary: 'List báo cáo sự cố KH, role have permission VIEW_REPORT_INCIDENT',
  })
  @Get('incident')
  listReportIncident(
    @Query()
    listReportIncidentDto: ListReportIncidentDto,
  ): Promise<List<ReportIncident>> {
    return this.reportService.findAllReportIncident(listReportIncidentDto);
  }

  @AdminAuth(ReportIncidentApis.VIEW_REPORT_INCIDENT)
  @ApiOperation({
    summary:
      'List báo cáo sự cố của 1 KH, role have permission VIEW_REPORT_INCIDENT',
  })
  @Get('incident/:id/list')
  findByUser(
    @Param('id') id: string,
    @Query() payload: ListReportIncidentByUserDto,
    @I18n() i18n: I18nContext,
  ): Promise<List<ReportIncident>> {
    return this.reportService.findRIByUser(+id, payload, i18n.lang);
  }

  @AdminAuth(ReportIncidentApis.VIEW_REPORT_INCIDENT)
  @ApiOperation({
    summary:
      'Get report incident, role ADMIN or role have permission VIEW_REPORT_INCIDENT',
  })
  @Get('incident/:id')
  findOneReportIncident(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<ReportIncident> {
    return this.reportService.findOneReportIncident(+id, i18n.lang);
  }

  @AdminAuth(ReportIncidentApis.EDIT_REPORT_INCIDENT)
  @ApiOperation({
    summary:
      'update status report incident, role ADMIN or role have permission EDIT_REPORT_INCIDENT',
  })
  @Put('incident/:id')
  updateStatusRI(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
    @Body() updateReportIncidentDto: UpdateReportIncidentDto,
  ): Promise<UpdateResult> {
    return this.reportService.updateReportIncident(
      +id,
      i18n.lang,
      updateReportIncidentDto,
    );
  }

  @AdminAuth(ReportIncidentApis.DELETE_REPORT_INCIDENT)
  @ApiOperation({
    summary:
      'Delete report incident, role ADMIN or role have permission DELETE_REPORT_INCIDENT',
  })
  @Delete('incident/:id')
  deleteReportIncident(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.reportService.deleteReportIncident(+id, i18n.lang);
  }
}
