import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';

export enum SortByLogPackage {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class DistanceLockStationDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;

  @IsOptional()
  @IsEnum(SortByLogPackage, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByLogPackage).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    enum: SortByLogPackage,
    example: SortByLogPackage.ID,
  })
  sortBy: SortByLogPackage;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @Type(() => Number)
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'stationId',
      }),
    },
  )
  stationId: number;
}
