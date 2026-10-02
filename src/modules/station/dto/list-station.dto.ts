import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Type } from 'class-transformer';
import {
  IsBooleanString,
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByStation {
  ID = 'id',
  NAME = 'name',
  PARKING = 'parking',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListStationDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByStation, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByStation).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByStation,
    example: SortByStation.ID,
  })
  sortBy: SortByStation;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by station',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'name',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by name' })
  name: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by address' })
  address: string;

  @IsOptional()
  @IsBooleanString({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiPropertyOptional({ description: 'Search station active', type: Boolean })
  isActive: string;

  @IsOptional()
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
}
