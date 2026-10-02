import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { OrderBy } from '@common/utils/order-by';

export enum SortByNearStation {
  ID = 'id',
  CREATED_AT = 'createdAt',
  DISTANCE = 'distance',
}

export class NearStationDto {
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
    example: 1,
    default: 1,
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
    example: 10,
    default: 1,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortByNearStation, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByNearStation).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field',
    enum: SortByNearStation,
    example: SortByNearStation.DISTANCE,
  })
  sortBy: SortByNearStation;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by incident',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'lat',
    }),
  })
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiProperty({ example: 21.0048967499086 })
  lat: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'long',
    }),
  })
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiProperty({ example: 105.80677102746375 })
  long: number;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'distance',
      }),
    },
  )
  @ApiPropertyOptional()
  distance: number;
}
