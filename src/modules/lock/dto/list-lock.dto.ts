import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderBy } from '@common/utils/order-by';
import {
  IsBooleanString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByLock {
  ID = 'id',
  CODE = 'code',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export enum LockStatus {
  READY = 'READY',
  UNAVAILABLE = 'UNAVAILABLE',
}

export class ListLockDto {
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
  @IsEnum(SortByLock, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByLock).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByLock,
    example: SortByLock.ID,
  })
  sortBy: SortByLock;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by Lock',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  // search
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description: 'Filter theo mã khóa, IMEI, số điện thoại',
  })
  search: string;

  @IsOptional()
  @IsBooleanString({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search lock active/inactive',
    type: Boolean,
  })
  isActive: boolean;

  @IsOptional()
  @IsBooleanString()
  @ApiPropertyOptional({
    description: 'Search trạng thái sạc khóa',
    type: Boolean,
  })
  isCharge: boolean;

  @IsOptional()
  @IsBooleanString()
  @ApiPropertyOptional({
    description: 'Search trạng thái khóa/không khóa',
    type: Boolean,
  })
  isLocked: boolean;

  @IsOptional()
  @IsBooleanString()
  @ApiPropertyOptional({
    description: 'Search loại khóa cũ/mới',
    type: Boolean,
  })
  isNewModel: boolean;

  @IsOptional()
  @IsEnum(LockStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(LockStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Filter lock status available',
    enum: LockStatus,
  })
  status: LockStatus;
}
