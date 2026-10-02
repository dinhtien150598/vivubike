import { FileModule } from '@modules/file/file.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocketModule } from '@shared/socket/socket.module';
import { NotificationModule } from '../notification/notification.module';
import { UserModule } from '../user/user.module';
import ReportIncident from './entities/report-incident.entity';
import Report from './entities/report.entity';
import { ReportController } from './report.controller';
import { ReportAdminController } from './report-admin.controller';
import { ReportService } from './report.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Report, ReportIncident]),
    FileModule,
    NotificationModule,
    UserModule,
    SocketModule,
  ],
  controllers: [ReportController, ReportAdminController],
  providers: [ReportService],
  exports: [ReportService],
})
export class ReportModule {}
