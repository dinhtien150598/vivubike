import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { OrderBy } from '@common/utils/order-by';

export enum SortByDistanceLockStation {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class StatisticDistanceLockStationDto {
  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty({
    required: true,
    example: 1,
    description: 'Page number',
  })
  page: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty({
    required: true,
    example: 10,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortByDistanceLockStation, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByDistanceLockStation).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    enum: SortByDistanceLockStation,
    example: SortByDistanceLockStation.ID,
  })
  sortBy: SortByDistanceLockStation;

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
}
