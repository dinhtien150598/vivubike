import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { PaymentStatus } from '../payment.constant';
import { ApiProperty } from '@nestjs/swagger';

export class TogglePaymentStatusDto {
  @IsNotEmpty()
  @IsString()
  @IsEnum(PaymentStatus)
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.SUCCESSFULLY })
  status: PaymentStatus;
}
