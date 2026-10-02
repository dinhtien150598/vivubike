import { BillModule } from '@modules/bill/bill.module';
import { CouponModule } from '@modules/coupon/coupon.module';
import { UserModule } from './../user/user.module';
import { FileModule } from './../file/file.module';
import PaymentMethod from './entities/paymentMethod.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { PaymentController } from './payment.controller';
import { PaymentAdminController } from './payment-admin.controller';
import Payment from './entities/payment.entity';
import { HttpModule } from '@nestjs/axios';
import { LogsModule } from '../logs/logs.module';
import PaymentEvict from './entities/paymentEvict.entity';
import { NotificationModule } from '../notification/notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentMethod, Payment, PaymentEvict]),
    FileModule,
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 5,
    }),
    UserModule,
    CouponModule,
    BillModule,
    LogsModule,
    NotificationModule,
  ],
  controllers: [PaymentController, PaymentAdminController],
  providers: [PaymentService],
  exports: [PaymentService],
})
export class PaymentModule {}
