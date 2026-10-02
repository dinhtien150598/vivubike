import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { KycType } from '../kyc.constant';
import { Gender } from '../../user/user.constant';

export class CreateKycDto {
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
    example: 'Peter',
    description: 'Create kyc user fullName',
  })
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
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'dateOfBirth',
    }),
  })
  @ApiProperty({
    example: '2022-12-01',
    description: 'Create kyc user date of birth',
  })
  dateOfBirth: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'address',
    }),
  })
  @ApiProperty({
    example: 'Address',
    description: 'Create kyc user address',
  })
  address: string;

  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumberString', {
        name: 'identificationCode',
      }),
    },
  )
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'identificationCode',
    }),
  })
  @MinLength(9, {
    message: i18nValidationMessage('validation.identificationCode.length'),
  })
  @MaxLength(15, {
    message: i18nValidationMessage('validation.identificationCode.length'),
  })
  @ApiProperty({
    example: '09876789123',
    description: 'Create kyc user identification code',
  })
  identificationCode: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'countryName',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'countryName',
    }),
  })
  @ApiProperty({
    example: 'Viet Nam',
    description: 'Create kyc user country name',
  })
  countryName: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'countryCode',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'countryCode',
    }),
  })
  @ApiProperty({
    example: 'VN',
    description: 'Create kyc user country code',
  })
  countryCode: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'kycType',
    }),
  })
  @IsEnum(KycType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(KycType).join(', '),
      field: 'kycType',
    }),
  })
  @ApiProperty({
    enum: KycType,
    example: KycType.IDENTIFY_CARD,
    description: 'Create kyc user type',
  })
  kycType: KycType;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'frontPhotoId',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'frontPhotoId',
      }),
    },
  )
  @ApiProperty({
    default: 1,
    description: 'Create kyc user front photo',
  })
  frontPhotoId: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'backPhotoId',
      }),
    },
  )
  @ApiPropertyOptional({
    default: 1,
    description: 'Create kyc user back photo',
  })
  backPhotoId: number;

  // @IsNotEmpty({
  //   message: i18nValidationMessage('validation.isRequired', {
  //     name: 'gender',
  //   }),
  // })
  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by gender',
    enum: Gender,
  })
  gender: Gender;
}
