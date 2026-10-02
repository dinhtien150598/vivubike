import { Gender } from '@modules/user/user.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsPhoneNumber,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Status } from '../user.constant';
import * as dayjs from 'dayjs';

export class CreateUserDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @IsPhoneNumber('VN', {
    message: i18nValidationMessage('validation.phone.notValid'),
  })
  @ApiProperty({ type: String })
  phone: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'password' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'password',
    }),
  })
  @ApiProperty({ type: String })
  password: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'fullName',
    }),
  })
  @ApiProperty({ type: String })
  fullName: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'dateOfBirth',
      }),
    },
  )
  @ApiPropertyOptional({
    example: dayjs().subtract(18, 'year').format('YYYY-MM-DD'),
  })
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

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'status',
    }),
  })
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: Status,
    example: Status.ACTIVE,
  })
  status: Status;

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
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'address' }),
  })
  @ApiPropertyOptional()
  address: string;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'identificationCode',
      }),
    },
  )
  @ApiPropertyOptional()
  identificationCode: string;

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
}
