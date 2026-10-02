import { i18nValidationMessage } from 'nestjs-i18n';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CheckOrderStatusDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'refNumber',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'refNumber',
    }),
  })
  @ApiProperty({ example: '12345-abcd', description: 'Reference number' })
  refNumber: string;

  @IsOptional({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'paymentMethodId',
    }),
  })
  @ApiPropertyOptional({
    example: '1',
    description: 'Payment method to checkout',
  })
  paymentMethodId?: string;
}

export class CheckOrderRespStatus {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'status',
      }),
    },
  )
  status: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'orderId',
      }),
    },
  )
  orderId: number | null;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'message',
    }),
  })
  message: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'referenceNumber',
    }),
  })
  referenceNumber: string;
}
