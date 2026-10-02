import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsPhoneNumber, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ForgotPasswordDto {
  // @IsPhoneNumber('VN', {
  //   message: i18nValidationMessage('validation.phone.notValid'),
  // })
  @IsString()
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @ApiProperty({ required: true, example: '+84947754271' })
  phone: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'idToken',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'idToken',
    }),
  })
  @ApiProperty()
  idToken: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'password',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'password',
    }),
  })
  @ApiProperty({ required: true, example: '123' })
  password: string;
}
