import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Gender } from '../user.constant';

export class UpdateProfileDto {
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
  @ApiProperty({
    required: true,
    example: 'John',
    description: 'Update user full name',
  })
  fullName: string;

  @ValidateIf((_, value: string) => !!value)
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'dateOfBirth',
    }),
  })
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'dateOfBirth',
      }),
    },
  )
  @ApiProperty({
    required: true,
    description: 'Update user date of birth',
    example: '2022-12-01',
  })
  dateOfBirth: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'email',
    }),
  })
  @ApiPropertyOptional({
    description: 'Update user email',
    example: 'example@gmail.com',
  })
  email: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @ApiPropertyOptional({
    description: 'Update user address',
    example: 'address',
  })
  address: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'identificationCode',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'identificationCode',
    }),
  })
  @ApiProperty({
    required: true,
    description: 'Update user identification code',
    example: '0987612345',
  })
  identificationCode: string;

  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({
    description: 'Update user gender',
    enum: Gender,
    example: Gender.MALE,
  })
  gender: Gender;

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
