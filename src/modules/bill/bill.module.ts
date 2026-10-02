import { UserModule } from './../user/user.module';
import { Module } from '@nestjs/common';
import { BillService } from './bill.service';
import { ReceiptService } from './receipt.service';
import { BillAdminController } from './bill-admin.controller';
import { BillController } from './bill.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import Bill from './entities/bill.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Bill]), UserModule],
  controllers: [BillController, BillAdminController],
  providers: [BillService, ReceiptService],
  exports: [BillService],
})
export class BillModule {}
