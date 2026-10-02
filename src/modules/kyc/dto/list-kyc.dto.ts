import { KycType } from '@modules/kyc/kyc.constant';
import { StatusKyc } from './../kyc.constant';
import { OrderBy } from '@common/utils/order-by';
import { i18nValidationMessage } from 'nestjs-i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { Gender } from '../../user/user.constant';

export enum SortByKyc {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListKycDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'page',
    }),
  })
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'page' }) },
  )
  @ApiProperty({
    required: true,
    example: 1,
    description: 'Page number',
  })
  page: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'pageSize',
    }),
  })
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'pageSize',
      }),
    },
  )
  @ApiProperty({
    required: true,
    example: 10,
    description: 'Items per page number',
  })
  pageSize: number;

  @IsOptional()
  @IsEnum(SortByKyc, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByKyc).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByKyc,
    example: SortByKyc.CREATED_AT,
  })
  sortBy: SortByKyc;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Order by kyc',
    enum: OrderBy,
    example: OrderBy.DESC,
  })
  orderBy: OrderBy;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @ApiPropertyOptional({ description: 'Search by full name' })
  fullName: string;

  @ValidateIf((_, value: string) => !!value)
  @IsOptional()
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'dateOfBirth',
      }),
    },
  )
  @ApiPropertyOptional({ description: 'Search by date of birth' })
  dateOfBirth: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'identificationCode',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by Identification Code',
  })
  identificationCode: string;

  // @IsOptional()
  // @IsEnum(Gender, {
  //   message: i18nValidationMessage('validation.matchEnum', {
  //     enum: Object.values(Gender).join(', '),
  //     field: 'gender',
  //   }),
  // })
  // @ApiPropertyOptional({
  //   description: 'Search by gender',
  //   enum: Gender,
  // })
  // gender: Gender;

  @IsOptional()
  @IsEnum(StatusKyc, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(StatusKyc).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by status',
    enum: StatusKyc,
  })
  status: StatusKyc;

  @IsOptional()
  @IsEnum(KycType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(KycType).join(', '),
      field: 'kycType',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search by kycType',
    enum: KycType,
  })
  kycType: KycType;
}
