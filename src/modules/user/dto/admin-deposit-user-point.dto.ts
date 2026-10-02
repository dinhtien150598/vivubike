import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';

export class AdminDepositUserPointDto {
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @IsPositive()
  @ApiProperty()
  amount: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  description: string;
}
