import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TokenService } from '@common/auth/token.service';
import { JwtAdminStrategy } from '@common/strategies/jwt-admin.strategy';
import { UserModule } from '@modules/user/user.module';
import Admin from './entities/admin.entity';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Admin]),
    PassportModule,
    JwtModule.register({}),
    UserModule,
  ],
  controllers: [AdminController, AdminAuthController],
  providers: [AdminService, AdminAuthService, TokenService, JwtAdminStrategy],
  exports: [AdminService],
})
export class AdminModule {}
