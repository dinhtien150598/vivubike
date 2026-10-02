import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { OrderBy } from '@common/utils/order-by';

export enum SortByNearStationOrganization {
  ID = 'id',
  DISTANCE = 'distance',
}

export class NearStationInOrganizationDto {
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
  @IsEnum(SortByNearStationOrganization, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByNearStationOrganization).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field',
    enum: SortByNearStationOrganization,
    example: SortByNearStationOrganization.DISTANCE,
  })
  sortBy: SortByNearStationOrganization;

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

  @IsOptional()
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiPropertyOptional()
  lat: number;

  @IsOptional()
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiPropertyOptional()
  long: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'organizationId',
    }),
  })
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional()
  organizationId: number;

  // @IsOptional()
  // @IsNumberString(
  //   {},
  //   {
  //     message: i18nValidationMessage('validation.isNumber', {
  //       name: 'distance',
  //     }),
  //   },
  // )
  // @ApiPropertyOptional()
  // distance: number;
}
