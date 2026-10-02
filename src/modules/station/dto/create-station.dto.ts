import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  Matches,
  IsArray,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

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

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @ApiProperty()
  address: string;
}

export class CreateStationDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'name',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'name',
    }),
  })
  @ApiProperty({ required: true, example: 'This is name' })
  name: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({ example: 'This is description' })
  description: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'lat',
    }),
  })
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiProperty({ example: 21.0048967499086 })
  lat: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'long',
    }),
  })
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiProperty({ example: 105.80677102746375 })
  long: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'address',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @ApiProperty({ example: '82/116 Nhân Hòa' })
  address: string;

  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: i18nValidationMessage('validation.matchRegex', {
      field: 'openTime',
      example: '06:00',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'openTime',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'openTime',
    }),
  })
  @ApiProperty({ required: true, example: '06:00' })
  openTime: string;

  @Matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: i18nValidationMessage('validation.matchRegex', {
      field: 'closeTime',
      example: '22:00',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'closeTime',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'closeTime',
    }),
  })
  @ApiProperty({ required: true, example: '22:00' })
  closeTime: string;

  @IsOptional()
  @IsArray()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'bicyleIds',
      }),
    },
  )
  @ApiPropertyOptional({ type: [Number] })
  bicyleIds: number[];

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'park_limit',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'park_limit',
      }),
    },
  )
  @Min(0, {
    message: i18nValidationMessage('validation.min', {
      name: 'park_limit',
      value: 0,
    }),
  })
  @Max(1000, {
    message: i18nValidationMessage('validation.max', {
      name: 'park_limit',
      value: 1000,
    }),
  })
  @ApiProperty({ type: Number })
  park_limit: number;

  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiProperty({ default: true })
  isActive: boolean;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional()
  organizationId: number;
}
