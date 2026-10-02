import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefundRentDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  description: string;
}
