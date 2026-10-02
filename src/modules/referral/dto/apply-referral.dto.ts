import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ApplyReferralDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'code',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'code',
    }),
  })
  @ApiProperty({ example: 'f4b1c2' })
  code: string;
}
