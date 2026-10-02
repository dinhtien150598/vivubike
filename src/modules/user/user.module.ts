import { FileModule } from '@modules/file/file.module';
import { KycModule } from '@modules/kyc/kyc.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import User from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';
import { WalletService } from './wallet.service';
import OtpSession from './entities/otp-session.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, OtpSession]),
    FileModule,
    KycModule,
  ],
  controllers: [UserController],
  providers: [UserService, WalletService],
  exports: [UserService, WalletService],
})
export class UserModule {}
