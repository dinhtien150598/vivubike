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

export enum SortByStatisticType {
  DAY = 'day',
  MONTH = 'month',
}

export class StatisticRechargePointDto {
  // @IsNotEmpty({
  //   message: i18nValidationMessage('validation.isRequired', {
  //     name: 'page',
  //   }),
  // })
  // @IsNumberString(
  //   {},
  //   { message: i18nValidationMessage('validation.isNumber', { name: 'page' }) },
  // )
  // @ApiProperty({
  //   required: true,
  //   example: 1,
  //   description: 'Page number',
  // })
  // page: number;

  // @IsNotEmpty({
  //   message: i18nValidationMessage('validation.isRequired', {
  //     name: 'pageSize',
  //   }),
  // })
  // @IsNumberString(
  //   {},
  //   {
  //     message: i18nValidationMessage('validation.isNumber', {
  //       name: 'pageSize',
  //     }),
  //   },
  // )
  // @ApiProperty({
  //   required: true,
  //   example: 10,
  //   description: 'Items per page number',
  // })
  // pageSize: number;

  @IsOptional()
  @IsEnum(SortByStatisticType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByStatisticType).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field',
    enum: SortByStatisticType,
    example: SortByStatisticType.DAY,
  })
  sortBy: SortByStatisticType;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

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
