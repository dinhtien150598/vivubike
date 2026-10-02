import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  Display,
  Status,
  PaymentType,
  MerchantType,
} from './../payment.constant';

export class UpdatePaymentMethodDto {
  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'imageId',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'id image after user upload file',
    example: 1,
  })
  imageId: number;

  @IsOptional()
  @IsEnum(Object.values(PaymentType), {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentType).join(', '),
      field: 'paymentType',
    }),
  })
  @ApiPropertyOptional({
    enum: Object.values(PaymentType),
    description: 'Change payment type',
  })
  paymentType: PaymentType;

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
  @ApiProperty({ example: 'VTCPAY' })
  method: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'intergratedID',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'ID tích hợp AppID hoặc WebsiteID',
  })
  intergratedID: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'receiverAccount',
    }),
  })
  @ApiPropertyOptional({ example: 'abc' })
  receiverAccount: string;

  @IsOptional()
  @IsEnum(Object.values(MerchantType), {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(MerchantType).join(', '),
      field: 'merchantType',
    }),
  })
  @ApiPropertyOptional({
    enum: Object.values(MerchantType),
    description: 'Change merchant Type',
  })
  merchantType: MerchantType;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({ example: 'This is description' })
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
  @ApiProperty({ example: Status.ACTIVE })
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
  @ApiProperty({ example: Display.ON, required: true })
  display: Display;
}
