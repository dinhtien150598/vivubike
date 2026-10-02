import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export enum SortByNotification {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListNotificationDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByNotification, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByNotification).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByNotification,
    example: SortByNotification.ID,
  })
  sortBy: SortByNotification;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by notice',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;
}
