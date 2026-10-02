import { CouponApplicable, CouponStatus } from './../../coupon.constant';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByTemplate {
  ID = 'id',
  TITLE = 'title',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListTemplateDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByTemplate, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByTemplate).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByTemplate,
    example: SortByTemplate.CREATED_AT,
  })
  sortBy: SortByTemplate;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by template',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'title',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by title' })
  title: string;

  @IsOptional()
  @IsEnum(CouponApplicable, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(CouponApplicable).join(', '),
      field: 'applicable',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by applicable',
    enum: CouponApplicable,
  })
  applicable: CouponApplicable;

  @IsOptional()
  @IsEnum(CouponStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(CouponStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by status',
    enum: CouponStatus,
  })
  status: CouponStatus;
}
