import User from '@modules/user/entities/user.entity';
import { CreateReportIncidentDto } from './dto/create-report-incident.dto';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserAuth } from '@common/decorators/user-auth.decorator';
import ReportIncident from './entities/report-incident.entity';
import { ReportService } from './report.service';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import { I18n, I18nContext } from 'nestjs-i18n';

@ApiTags('report')
@Controller('report')
export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  // Report incident
  @ApiOperation({
    summary: 'Create report incident with bicycle',
  })
  @UserAuth()
  @Post('incident')
  createReportIncident(
    @Body() createReportIncidentDto: CreateReportIncidentDto,
    @GetAuthUser() user: User,
    @I18n() i18n: I18nContext,
  ): Promise<ReportIncident> {
    return this.reportService.createReportIncident(
      createReportIncidentDto,
      user,
      i18n.lang,
    );
  }
}
