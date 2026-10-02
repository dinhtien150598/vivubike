import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Gender } from '../user.constant';
import { Status } from './../user.constant';

export class LocationDto {
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiProperty()
  lat: number;

  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiProperty()
  long: number;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @ApiPropertyOptional({ example: 'John' })
  fullName: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsEmail({}, { message: i18nValidationMessage('validation.email.notValid') })
  @ApiPropertyOptional({ example: 'example@gmail.com' })
  email: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'password',
    }),
  })
  @ApiPropertyOptional({ example: '123' })
  password: string;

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
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({ enum: Status, example: Status.ACTIVE })
  status: Status;

  @IsOptional()
  @IsArray()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'roleIds',
      }),
    },
  )
  @ApiPropertyOptional({ type: [Number] })
  roleIds: number[];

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
}
