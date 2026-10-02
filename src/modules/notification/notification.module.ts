import { DeviceModule } from '@modules/device/device.module';
import { UserModule } from '@modules/user/user.module';
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocketModule } from '@shared/socket/socket.module';
import NotificationCountRequest from './entities/notification-count-request.entity';
import Notification from './entities/notification.entity';
import NotificationTemplate from './entities/notificationTemplate.entity';
import NotificationTopic from './entities/notificationTopic.entity';
import { NotificationController } from './notification.controller';
import { NotificationAdminController } from './notification-admin.controller';
import { NotificationService } from './notification.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Notification,
      NotificationTopic,
      NotificationTemplate,
      NotificationCountRequest,
    ]),
    forwardRef(() => UserModule),
    DeviceModule,
    SocketModule,
  ],
  controllers: [NotificationController, NotificationAdminController],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
