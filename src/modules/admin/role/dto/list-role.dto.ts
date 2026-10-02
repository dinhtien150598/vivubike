import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Type } from 'class-transformer';
import { IsBooleanString, IsEnum, IsOptional, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByRole {
  ID = 'id',
  NAME = 'name',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListRoleDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByRole, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByRole).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByRole,
    example: SortByRole.ID,
  })
  sortBy: SortByRole;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by role',
    enum: OrderBy,
    example: OrderBy.ASC,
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
  @IsBooleanString({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiPropertyOptional({ description: 'Search role active', type: Boolean })
  isActive: boolean;
}
