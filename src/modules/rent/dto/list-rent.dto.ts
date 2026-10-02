import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderBy } from '@common/utils/order-by';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { PaymentStatus, RentStatus } from '../rent.constant';
import { TicketType } from '../../ticket/ticket.constant';

export enum SortByRent {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListRentDto {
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
  @IsEnum(SortByRent, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByRent).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByRent,
    example: SortByRent.ID,
  })
  sortBy: SortByRent;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by Rent',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsEnum(RentStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(RentStatus).join(', '),
      field: 'status',
    }),
    each: true,
  })
  @ApiPropertyOptional({
    description: 'Order by rent status',
    enum: RentStatus,
    isArray: true,
  })
  status: RentStatus[];

  @IsOptional()
  @IsEnum(PaymentStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(PaymentStatus).join(', '),
      field: 'paymentStatus',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by payment status',
    enum: PaymentStatus,
  })
  paymentStatus: PaymentStatus;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo id tỉnh/tp',
  })
  organizationId: number;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo id trạm bắt đầu',
  })
  fromStationId: number;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo id trạm kết thúc',
  })
  toStationId: number;

  // search
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description:
      'Filter rent by phone, identityNumber, licensePlate, qrCode, fullName',
  })
  search: string;

  @IsOptional()
  @IsEnum(TicketType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(TicketType).join(', '),
      field: 'ticketType',
    }),
  })
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo loại vé',
    enum: TicketType,
  })
  ticketType: TicketType;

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
