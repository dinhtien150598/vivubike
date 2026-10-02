import { DeviceModule } from '@modules/device/device.module';
import { NotificationModule } from '@modules/notification/notification.module';
import { UserModule } from '@modules/user/user.module';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TokenService } from '@common/auth/token.service';
import { JwtUserStrategy } from '@common/strategies/jwt-user.strategy';
import { jwtConstants } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    UserModule,
    PassportModule,
    JwtModule.register({
      secret: jwtConstants.secret,
      signOptions: { expiresIn: jwtConstants.expiresIn as any },
    }),
    NotificationModule,
    DeviceModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, TokenService, JwtUserStrategy],
  exports: [AuthService],
})
export class AuthModule {}
