import {
  Display,
  Status,
  PaymentType,
  MerchantType,
} from './../payment.constant';
import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum SortByMethod {
  ID = 'id',
  METHOD = 'method',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListPaymentMethodDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByMethod, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByMethod).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByMethod,
    example: SortByMethod.ID,
  })
  sortBy: SortByMethod;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by payment method',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'method',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by name payment method' })
  method: string;

  @IsOptional()
  @IsEnum(Object.values(PaymentType), {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentType).join(', '),
      field: 'paymentType',
    }),
  })
  @ApiPropertyOptional({
    enum: Object.values(PaymentType),
    description: 'Search by payment type',
  })
  paymentType: PaymentType;

  @IsOptional()
  @ApiPropertyOptional({ description: 'Search by intergratedID' })
  intergratedID: string;

  @IsOptional()
  @ApiPropertyOptional({ description: 'Search by receiver account' })
  receiverAccount: string;

  @IsOptional()
  @IsEnum(MerchantType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(MerchantType).join(', '),
      field: 'merchantType',
    }),
  })
  @ApiPropertyOptional({
    enum: MerchantType,
    description: 'Search by merchantType',
  })
  merchantType: MerchantType;

  @IsOptional()
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    example: Status.ACTIVE,
    enum: Status,
    description: 'Search by status',
  })
  status: Status;

  @IsOptional()
  @IsEnum(Display, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Display).join(', '),
      field: 'display',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by display',
    enum: Display,
  })
  display: Display;
}
