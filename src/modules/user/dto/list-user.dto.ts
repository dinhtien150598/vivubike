import { Gender } from '@modules/user/user.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderBy } from '@common/utils/order-by';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { StatusKyc } from './../../kyc/kyc.constant';
import { Status } from './../user.constant';

export enum SortByUser {
  ID = 'id',
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
}

export class ListUserDto {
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
  @IsEnum(SortByUser, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(SortByUser).join(', '),
      field: 'sortBy',
    }),
  })
  @ApiPropertyOptional({
    description: 'Sort by field name',
    enum: SortByUser,
    example: SortByUser.ID,
  })
  sortBy: SortByUser;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(OrderBy).join(', '),
      field: 'orderBy',
    }),
  })
  @ApiPropertyOptional({ enum: OrderBy, example: OrderBy.DESC })
  orderBy: OrderBy;

  @IsOptional()
  @IsNumberString(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional()
  organizationId: number;

  @IsOptional()
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiPropertyOptional({ enum: Status })
  status: Status;

  @IsOptional()
  @IsEnum(StatusKyc, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(StatusKyc).join(', '),
      field: 'statusKyc',
    }),
  })
  @ApiPropertyOptional({ enum: StatusKyc })
  statusKyc: StatusKyc;

  // search
  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'search',
    }),
  })
  @ApiPropertyOptional({
    description: 'Search theo mã CCCD, số điện thoại, tên user',
  })
  search: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'phone',
    }),
  })
  @ApiPropertyOptional()
  phone: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @ApiPropertyOptional()
  fullName: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'referralCode',
    }),
  })
  @ApiPropertyOptional()
  referralCode: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'identityNumber',
    }),
  })
  @ApiPropertyOptional({ description: 'Search theo mã CCCD' })
  identityNumber: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fromDate',
    }),
  })
  @ApiPropertyOptional()
  fromDate: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'toDate',
    }),
  })
  @ApiPropertyOptional()
  toDate: string;

  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({ enum: Gender })
  gender: Gender;
}
