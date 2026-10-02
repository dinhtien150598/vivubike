import { Gender } from '@modules/user/user.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class RegisterV1Dto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty({ required: true, example: '+84947754271' })
  phone: string;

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
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fcmToken',
    }),
  })
  @ApiPropertyOptional()
  fcmToken: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Infomation of device user login' })
  deviceInfo: string;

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

  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  code: string;

  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  token: string;
}
