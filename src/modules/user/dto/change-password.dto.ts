import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ChangePasswordDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'oldPassword',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'oldPassword',
    }),
  })
  @ApiProperty({ required: true, example: 'password' })
  oldPassword: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'newPassword',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'newPassword',
    }),
  })
  @ApiProperty({ required: true, example: 'password' })
  newPassword: string;
}
