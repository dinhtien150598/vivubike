import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
} from 'class-validator';
import { TransactionType } from '../bill.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EvictUserPointDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'userId',
    }),
  })
  @IsInt()
  @ApiProperty({ type: Number })
  userId: number;

  @IsNotEmpty()
  @IsInt()
  @IsPositive()
  @Min(1)
  @ApiProperty({
    type: Number,
  })
  amount: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({
    description: 'Ghi chú',
  })
  description: string;
}
