import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { Transform, TransformFnParams, Type } from 'class-transformer';

export enum SortByUserBill {
  ID = 'id',
  CREATED_AT = 'createdAt',
}

export class MyBillDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByUserBill, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByUserBill).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByUserBill,
    example: SortByUserBill.CREATED_AT,
  })
  sortBy: SortByUserBill;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by user bill',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'sharePoint',
    }),
  })
  @Transform(
    ({ value }: TransformFnParams) =>
      value && value.toString().toLowerCase() === 'true',
  )
  @ApiPropertyOptional({ type: Boolean })
  sharePoint: boolean;
}
