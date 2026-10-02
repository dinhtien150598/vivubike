import { CountryCode, Currency, Language } from '../payment.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMoMoPaymentDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'amount',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'amount',
      }),
    },
  )
  @Min(
    10000, // minimum sensible top-up floor
    {
      message: i18nValidationMessage('validation.min', {
        name: 'amount',
        value: 0,
      }),
    },
  )
  @ApiProperty({ description: 'Point amount to charge' })
  amount: number;

  @IsOptional()
  @IsEnum(Language, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Language).join(', '),
      field: 'language',
    }),
  })
  @ApiPropertyOptional({
    enum: Language,
    default: Language.VI,
    description: 'Ngôn ngữ hiển thị thanh toán',
  })
  language: Language;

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
  @ApiProperty({ description: 'Payment method to checkout' })
  paymentMethodId: number;
}
