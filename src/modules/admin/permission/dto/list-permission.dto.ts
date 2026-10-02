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

export enum SortByPermission {
  ID = 'id',
  NAME = 'name',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListPermissionDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'page' }),
  })
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'page',
      }),
    },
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
      message: i18nValidationMessage('validation.isNumberString', {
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
  @IsEnum(SortByPermission, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByPermission).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByPermission,
    example: SortByPermission.ID,
  })
  sortBy: SortByPermission;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by permission',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'name' }),
  })
  @ApiPropertyOptional({ description: 'Search by name' })
  name: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'role' }),
  })
  @ApiPropertyOptional({ description: 'Search by role' })
  role: string;
}
