import { SolveStatus } from './../report.constant';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateReportIncidentDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'status',
    }),
  })
  @IsEnum(SolveStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SolveStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    description: 'Update status report incident',
    enum: SolveStatus,
    example: SolveStatus.SOLVED,
  })
  status: SolveStatus;
}
