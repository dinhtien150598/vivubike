import { StatusKyc } from './../kyc.constant';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateKycStatusDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'status',
    }),
  })
  @IsEnum(StatusKyc, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(StatusKyc).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    required: true,
    example: StatusKyc.VERIFIED,
    description: 'Status kyc user',
  })
  status: StatusKyc;
}
