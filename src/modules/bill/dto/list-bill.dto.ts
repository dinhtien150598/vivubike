import { BillAction } from '@modules/bill/bill.constant';
import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { PaymentStatus, PaymentType } from '../../payment/payment.constant';

export enum SortByBill {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListBillDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'page',
    }),
  })
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'page' }) },
  )
  @ApiProperty({
    required: true,
    example: 1,
    description: 'Page number',
  })
  page: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'pageSize',
    }),
  })
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'pageSize',
      }),
    },
  )
  @ApiProperty({
    required: true,
    example: 10,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortByBill, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByBill).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name bill',
    enum: SortByBill,
    example: SortByBill.CREATED_AT,
  })
  sortBy: SortByBill;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by bill',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsEnum(BillAction, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(BillAction).join(', '),
      field: 'action',
    }),
  })
  @ApiPropertyOptional({
    description: 'Filter by action name',
    enum: BillAction,
  })
  action: BillAction;

  @IsOptional()
  @IsEnum(PaymentStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentStatus).join(', '),
      field: 'paymentStatus',
    }),
  })
  @ApiPropertyOptional({
    description: 'Filter by payment status',
    enum: PaymentStatus,
  })
  paymentStatus: PaymentStatus;

  @IsOptional()
  @IsEnum(PaymentType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentType).join(', '),
      field: 'paymentType',
    }),
  })
  @ApiPropertyOptional({
    description: 'Filter by payment type',
    enum: PaymentType,
  })
  paymentType: PaymentType;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'name',
    }),
  })
  @ApiPropertyOptional({
    description: 'search user bill by user name',
  })
  name: string;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'phone',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'search user bill by user phone',
    example: '',
  })
  phone: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'referenceNumber',
    }),
  })
  @ApiPropertyOptional()
  referenceNumber: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fromDate',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by created at from date' })
  fromDate: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'toDate',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by created at to date' })
  toDate: string;
}
