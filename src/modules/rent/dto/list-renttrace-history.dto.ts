import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { StateRentTrace, StatusRentTrace } from '../rent.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { OrderBy } from '@common/utils/order-by';

export enum SortByStateRentTrace {
  ID = 'id',
  START_TIME = 'start_time',
}

export class ListRentTraceHistoryDto {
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
  @IsEnum(SortByStateRentTrace, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByStateRentTrace).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    enum: SortByStateRentTrace,
    example: SortByStateRentTrace.ID,
  })
  sortBy: SortByStateRentTrace;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  // filter
  @IsOptional()
  @IsEnum(StateRentTrace)
  @IsString()
  @ApiPropertyOptional({
    enum: StateRentTrace,
  })
  rentState: StateRentTrace;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional()
  fromDate: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional()
  toDate: string;

  @IsOptional()
  @IsEnum(StatusRentTrace)
  @IsString()
  @ApiPropertyOptional({
    enum: StatusRentTrace,
  })
  status: StatusRentTrace;
}
