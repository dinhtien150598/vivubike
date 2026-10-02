import { Gender } from '@modules/user/user.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class RegisterDto {
  // @IsPhoneNumber('VN', {
  //   message: i18nValidationMessage('validation.phone.notValid'),
  // })
  @IsNotEmpty()
  @IsString()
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
  @ApiProperty({ required: true, example: '123' })
  idToken: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'password' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'password',
    }),
  })
  @ApiProperty({ required: true, example: '123' })
  password: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'fullName' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'fullName',
    }),
  })
  @ApiProperty({ required: true, example: 'John' })
  fullName: string;

  @IsOptional()
  // @ValidateIf((_, value: string) => !!value)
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

  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({
    enum: Gender,
    example: Gender.MALE,
  })
  gender: Gender;

  @IsOptional()
  // @ValidateIf((_, value: string) => !!value)
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fcmToken',
    }),
  })
  @ApiPropertyOptional()
  fcmToken: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isRequired', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional()
  organizationId: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isRequired', {
        name: 'countryId',
      }),
    },
  )
  @ApiPropertyOptional()
  countryId: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  deviceInfo?: string;
}

export class CheckPhoneDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @IsString()
  @ApiProperty({ required: true, example: '+84947754271' })
  phone: string;
}
