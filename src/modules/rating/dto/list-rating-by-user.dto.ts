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

export enum SortRatingByUser {
  ID = 'id',
  RATING = 'rating',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListRatingByUserDto {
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
  @IsEnum(SortRatingByUser, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortRatingByUser).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortRatingByUser,
    example: SortRatingByUser.ID,
  })
  sortBy: SortRatingByUser;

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
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'rating',
      }),
    },
  )
  @ApiPropertyOptional({ description: 'Search by rating' })
  rating: number;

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
