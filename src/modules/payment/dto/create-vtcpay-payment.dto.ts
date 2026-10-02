import { CountryCode, Currency, Language } from '../payment.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVTCPayPaymentDto {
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
  @ApiProperty({ default: 10000, description: 'Point amount to charge' })
  amount: number;

  @IsOptional()
  @IsEnum(CountryCode, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(CountryCode).join(', '),
      field: 'country',
    }),
  })
  @ApiPropertyOptional({
    enum: CountryCode,
    default: CountryCode.VN,
    description: 'Country code user',
  })
  country: CountryCode;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'currency',
    }),
  })
  @IsEnum(Currency, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Currency).join(', '),
      field: 'currency',
    }),
  })
  @ApiProperty({
    enum: Currency,
    default: Currency.VND,
    description: 'Currency payment user',
  })
  currency: Currency;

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
    description: 'Language user',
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
  @ApiProperty({ default: 1, description: 'Payment method to checkout' })
  paymentMethodId: number;
}
