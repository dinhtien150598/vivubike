import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByLockPackage {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListLockPackageStatusDto {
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
  @IsEnum(SortByLockPackage, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByLockPackage).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by lock package status',
    enum: SortByLockPackage,
    example: SortByLockPackage.ID,
  })
  sortBy: SortByLockPackage;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by Lock package status',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description: 'Filter search by IMEI, protocol',
  })
  search: string;

  @IsOptional()
  @IsBooleanString()
  @ApiPropertyOptional({ type: Boolean, description: 'Filter by lock model' })
  isNewModel: boolean;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  fromDate: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  toDate: string;
}
