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

export enum SortBillByUser {
  ID = 'id',
  CREATED_AT = 'createdAt',
}

export class ListBillByUserDto {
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
  @IsEnum(SortBillByUser, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortBillByUser).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name bill',
    enum: SortBillByUser,
    example: SortBillByUser.ID,
  })
  sortBy: SortBillByUser;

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
    description: 'Lọc theo loại Giao dịch',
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
    description: 'Lọc theo trạng thái thanh toán',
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
    description: 'Lọc theo phương thức thanh toán',
    enum: PaymentType,
  })
  paymentType: PaymentType;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'referenceNumber',
    }),
  })
  @ApiPropertyOptional({
    description: 'Lọc theo mã giao dịch',
  })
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
