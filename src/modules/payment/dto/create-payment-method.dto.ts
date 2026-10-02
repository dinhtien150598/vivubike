import {
  Display,
  Status,
  PaymentType,
  MerchantType,
} from './../payment.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePaymentMethodDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'paymentType',
    }),
  })
  @IsEnum(Object.values(PaymentType), {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentType).join(', '),
      field: 'paymentType',
    }),
  })
  @ApiProperty({
    enum: Object.values(PaymentType),
    example: PaymentType.VTC_PAY,
    description: 'Create type of payment method',
  })
  paymentType: PaymentType;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'imageId',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'imageId',
      }),
    },
  )
  @ApiProperty({
    default: 1,
    description: 'Create payment method image id',
  })
  imageId: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'method',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'method',
    }),
  })
  @ApiProperty({
    default: 'VTC PAY',
    description: 'Create payment method name',
  })
  method: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'intergratedID',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'intergratedID',
      }),
    },
  )
  @ApiProperty({
    default: 1,
    description: 'ID tích hợp AppID hoặc WebsiteID',
  })
  intergratedID: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'receiverAccount',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'receiverAccount',
    }),
  })
  @ApiProperty({
    default: 'abc',
    description: 'Tài khoản ví',
  })
  receiverAccount: string;

  // @IsNotEmpty({
  //   message: i18nValidationMessage('validation.isRequired', {
  //     name: 'merchantType',
  //   }),
  // })
  // @IsEnum(MerchantType, {
  //   message: i18nValidationMessage('validation.matchEnum', {
  //     enum: Object.values(MerchantType).join(', '),
  //     field: 'merchantType',
  //   }),
  // })
  // @ApiProperty({
  //   enum: MerchantType,
  //   example: MerchantType.APP,
  //   description: 'WEBSITE hoặc APP',
  // })
  // merchantType: MerchantType;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({
    default: 'This is description',
    description: 'Create payment method description',
  })
  description: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'status',
    }),
  })
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: Status,
    example: Status.ACTIVE,
    description: 'Create payment method status',
  })
  status: Status;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'display',
    }),
  })
  @IsEnum(Display, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Display).join(', '),
      field: 'display',
    }),
  })
  @ApiProperty({
    enum: Display,
    example: Display.ON,
    description: 'Create payment method display',
  })
  display: Display;
}
