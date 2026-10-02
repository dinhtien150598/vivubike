import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import * as dayjs from 'dayjs';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateSimDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'phone',
    }),
  })
  @ApiProperty({ type: String })
  phone: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'sim_added_date',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  sim_added_date: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'sim_expired_date',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  sim_expired_date: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'sim_package',
    }),
  })
  @ApiPropertyOptional({ type: String })
  sim_package: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'package_price',
      }),
    },
  )
  @ApiPropertyOptional({ type: Number })
  package_price: number;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'package_register',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  package_register: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'package_expired',
      }),
    },
  )
  @ApiPropertyOptional({ example: dayjs().format('YYYY-MM-DD') })
  package_expired: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'is_active',
    }),
  })
  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'is_active',
    }),
  })
  @ApiProperty({ type: Boolean, example: true })
  is_active: boolean;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'lockId',
      }),
    },
  )
  @ApiPropertyOptional()
  lockId: number;
}
