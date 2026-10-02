import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderBy } from '@common/utils/order-by';
import {
  IsBoolean,
  IsBooleanString,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import * as dayjs from 'dayjs';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortBySim {
  ID = 'id',
  CREATED_AT = 'createdAt',
  SIM_EXPIRED_DATE = 'sim_expired_date',
}

export class ListSIMDto {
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
  @IsEnum(SortBySim, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortBySim).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by SIM',
    enum: SortBySim,
    example: SortBySim.CREATED_AT,
  })
  sortBy: SortBySim;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by SIM',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;
  // ============

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description: 'Filter SIM by phone, sim_package',
  })
  search: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'fromPackageExpired',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  fromPackageExpired: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'toPackageExpired ',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  toPackageExpired: string;

  @IsOptional()
  @IsBooleanString({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'is_active',
    }),
  })
  @ApiPropertyOptional()
  is_active: boolean;
}
