import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AdminRefundPaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiProperty({
    required: false,
    description: 'Lý do hoàn tiền',
    example: 'Nạp sai điểm',
  })
  reason?: string;
}
