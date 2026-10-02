import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderBy } from '@common/utils/order-by';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IssueReport } from '../report.constant';
import { SolveStatus } from './../report.constant';

export enum SortReportIncidentByUser {
  ID = 'id',
  CREATED_AT = 'createdAt',
}

export class ListReportIncidentByUserDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'page' }),
  })
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'page',
      }),
    },
  )
  @ApiProperty({
    required: true,
    example: 1,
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
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'pageSize',
      }),
    },
  )
  @ApiProperty({
    required: true,
    example: 10,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortReportIncidentByUser, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortReportIncidentByUser).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortReportIncidentByUser,
    example: SortReportIncidentByUser.ID,
  })
  sortBy: SortReportIncidentByUser;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by user',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validattion.isString', {
      name: 'licensePlate',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search theo biển số xe',
  })
  licensePlate: string;

  @IsOptional()
  @ApiPropertyOptional({
    description: 'Search theo loại sự cố',
    type: [IssueReport],
    enumName: 'IssueReport',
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
    description: 'Search theo trạng thái giải quyết sự cố',
    enum: SolveStatus,
  })
  status: SolveStatus;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fromDate',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by created at from date' })
  fromDate: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'toDate',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by created at to date' })
  toDate: string;
}
