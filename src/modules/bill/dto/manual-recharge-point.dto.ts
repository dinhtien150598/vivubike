import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { TransactionType } from '../bill.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ManualRechargePointDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'userId',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', { name: 'userId' }),
    },
  )
  @ApiProperty({ type: Number })
  userId: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'transactionType',
    }),
  })
  @IsEnum(TransactionType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(TransactionType).join(', '),
      field: 'transactionType',
    }),
  })
  @ApiProperty({
    enum: TransactionType,
    description: 'Loại tính doanh thu giao dịch',
  })
  transactionType: TransactionType;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'points',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', { name: 'points' }),
    },
  )
  @ApiProperty({
    type: Number,
  })
  points: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'promotionPoints',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'promotionPoints',
      }),
    },
  )
  @ApiProperty({
    type: Number,
  })
  promotionPoints: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', { name: 'fileId' }),
    },
  )
  @ApiPropertyOptional({
    type: Number,
  })
  fileId: number;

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

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'paymentMethodId',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'paymentMethodId',
      }),
    },
  )
  @ApiProperty({
    type: Number,
  })
  paymentMethodId: number;
}
