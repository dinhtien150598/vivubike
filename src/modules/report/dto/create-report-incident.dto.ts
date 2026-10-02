import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { IssueReport } from '../report.constant';

export class CreateReportIncidentDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'bicycleId',
    }),
  })
  @ApiProperty({
    example: 1,
    description: 'Create report incident with bicycle id',
    default: 1,
  })
  bicycleId: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'issueType',
    }),
  })
  @IsArray({
    message: i18nValidationMessage('validation.isArrayString', {
      name: 'issueType',
    }),
  })
  @IsEnum(IssueReport, {
    each: true,
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(IssueReport).join(', '),
      field: 'issueType',
    }),
  })
  @ApiProperty({
    enum: IssueReport,
    example: [IssueReport.BROKEN_LOCK],
    description: 'Report issue with bicycle',
  })
  issueType: IssueReport[];

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @ApiPropertyOptional({ description: 'Description report issue' })
  description: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'imageIds',
      }),
    },
  )
  @ApiPropertyOptional({
    description: 'Report issue with image',
    example: [1, 2, 3],
  })
  imageIds: number[];
}
