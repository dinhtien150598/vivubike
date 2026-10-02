import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { v4 as uuid } from 'uuid';

export class CreateLockDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'code',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'code',
    }),
  })
  @ApiProperty({ required: true, example: '90e4890b64b8' })
  code: string;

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

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'bluetoothMAC',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'bluetoothMAC',
    }),
  })
  @ApiProperty({ required: true, example: uuid() })
  bluetoothMAC: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'IMEI',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'IMEI',
    }),
  })
  @ApiProperty({ required: true, example: uuid() })
  IMEI: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  @ApiPropertyOptional({ example: 1 })
  bicycleId: number;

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
        name: 'simId',
      }),
    },
  )
  @ApiPropertyOptional()
  simId: number;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional()
  isNewModel: boolean;
}
