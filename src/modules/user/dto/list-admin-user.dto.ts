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
import { Gender, Status } from './../user.constant';

export enum SortByUser {
  ID = 'id',
  EMAIL = 'email',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListAdminUserDto {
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
  @IsEnum(SortByUser, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByUser).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByUser,
    example: SortByUser.ID,
  })
  sortBy: SortByUser;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by user',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'fullName' }),
  })
  @ApiPropertyOptional({ description: 'Search by name' })
  fullName: string;

  // search
  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'search',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search theo mã CCCD, số điện thoại, tên user',
  })
  search: string;

  @IsOptional()
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by status',
    enum: Status,
  })
  status: Status;

  @IsOptional()
  @IsNumberString()
  @ApiPropertyOptional({ description: 'Filter theo phân quyền user' })
  roleId: number;

  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by gender',
    enum: Gender,
  })
  gender: Gender;
}
