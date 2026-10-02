import { FileModule } from '@modules/file/file.module';
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocketModule } from '@shared/socket/socket.module';
import { NotificationModule } from '../notification/notification.module';
import { UserModule } from '../user/user.module';
import Kyc from './entities/kyc.entity';
import { KycAdminController } from './kyc-admin.controller';
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Kyc]),
    FileModule,
    forwardRef(() => UserModule),
    forwardRef(() => NotificationModule),
    SocketModule,
  ],
  controllers: [KycController, KycAdminController],
  providers: [KycService],
  exports: [KycService],
})
export class KycModule {}
