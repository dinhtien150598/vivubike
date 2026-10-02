import { SolveStatus } from './../report.constant';
import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { IssueReport } from '../report.constant';
import { Transform, Type } from 'class-transformer';

export enum SortByReportIncident {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListReportIncidentDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'page',
    }),
  })
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'page' }) },
  )
  @ApiProperty({
    example: 1,
    default: 1,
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
      message: i18nValidationMessage('validation.isNumber', {
        name: 'pageSize',
      }),
    },
  )
  @ApiProperty({
    example: 10,
    default: 1,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortByReportIncident, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByReportIncident).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by report incident field',
    enum: SortByReportIncident,
    example: SortByReportIncident.ID,
  })
  sortBy: SortByReportIncident;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by incident',
    enum: OrderBy,
    example: OrderBy.ASC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'id',
      }),
    },
  )
  @ApiPropertyOptional()
  id: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validattion.isString', {
      name: 'licensePlate',
    }),
  })
  @ApiPropertyOptional({
    description: 'search report incident by license plate',
  })
  licensePlate: string;

  @IsOptional()
  @ApiPropertyOptional({
    description: 'Search by issue report incident',
    type: [IssueReport],
    enumName: 'IssueReport',
    example: [IssueReport.BROKEN_LOCK],
  })
  issueType: string[];

  @IsOptional()
  @IsEnum(SolveStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SolveStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by status solve report incident',
    example: SolveStatus.UNRESOLVED,
    enum: SolveStatus,
  })
  status: SolveStatus;
}
