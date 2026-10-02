import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { GuideStatus } from '../guide.constant';

export enum SortByGuide {
  ID = 'id',
  TITLE = 'title',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListGuideDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByGuide, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByGuide).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByGuide,
    example: SortByGuide.ID,
  })
  sortBy: SortByGuide;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by dGuide',
    enum: OrderBy,
    example: OrderBy.ASC,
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
  @IsEnum(GuideStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(GuideStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by status',
    enum: GuideStatus,
  })
  status: GuideStatus;
}
