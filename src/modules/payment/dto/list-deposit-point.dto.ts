import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { PaymentStatus } from '../payment.constant';

export class ListDepositPointDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsNumberString()
  page: number;

  @ApiProperty()
  @IsNotEmpty()
  @IsNumberString()
  pageSize: number;

  @IsOptional()
  @IsString()
  @IsEnum(PaymentStatus)
  @ApiPropertyOptional({ enum: PaymentStatus, example: PaymentStatus.PENDING })
  paymentStatus: PaymentStatus;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  search: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  fromDate: string | Date;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  toDate: string | Date;
}
