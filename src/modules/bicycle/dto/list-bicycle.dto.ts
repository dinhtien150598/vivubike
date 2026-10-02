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
import { Status } from '../bicycle.constants';
import { LockStatus } from '../../lock/dto/list-lock.dto';

export enum SortByBicycle {
  ID = 'id',
  NAME = 'name',
  LICENSE_PLATE = 'licensePlate',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListBicycleDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByBicycle, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByBicycle).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByBicycle,
    example: SortByBicycle.ID,
  })
  sortBy: SortByBicycle;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by bicycle',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

  // search
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description: 'Search theo: name, licensePlate, phone',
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
    description: 'Sort by status',
    enum: Status,
  })
  status: Status;

  @IsOptional()
  @IsBooleanString({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiPropertyOptional({ description: 'Search bicycle active', type: Boolean })
  isActive: boolean;

  @IsOptional()
  @IsEnum(LockStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(LockStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái sử dụng',
    enum: LockStatus,
  })
  lockStatus: LockStatus;

  @IsOptional()
  @IsNumberString()
  @ApiPropertyOptional({ description: 'Search xe theo tỉnh thành' })
  organizationId: string;

  @IsOptional()
  @IsBooleanString()
  @ApiPropertyOptional({ description: 'Tình trạng sạc của khóa xe' })
  isCharge: boolean;
}
