import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNumberString,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateKycDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @ApiProperty({ required: false, example: 'John' })
  fullName: string;

  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'dateOfBirth',
      }),
    },
  )
  @ApiPropertyOptional({ example: '2022-12-01' })
  dateOfBirth: string;

  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'identificationCode',
      }),
    },
  )
  @ApiProperty({ required: false, example: '09876789123' })
  identificationCode: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'countryName',
    }),
  })
  @ApiProperty({ required: false, example: 'Viet Nam' })
  countryName: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'countryCode',
    }),
  })
  @ApiProperty({ required: false, example: 'VN' })
  countryCode: string;
}
