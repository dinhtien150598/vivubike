import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UpdateTicketDto {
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
      name: 'price',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'price',
      }),
    },
  )
  @Min(0, {
    message: i18nValidationMessage('validation.min', {
      name: 'price',
      value: 0,
    }),
  })
  @ApiProperty()
  price: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'minutesForOriginalPrice',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'minutesForOriginalPrice',
      }),
    },
  )
  @Min(1, {
    message: i18nValidationMessage('validation.min', {
      name: 'minutesForOriginalPrice',
      value: 1,
    }),
  })
  @ApiProperty()
  minutesForOriginalPrice: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'overTimePrice',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'overTimePrice',
      }),
    },
  )
  @Min(0, {
    message: i18nValidationMessage('validation.min', {
      name: 'overTimePrice',
      value: 0,
    }),
  })
  @ApiProperty()
  overTimePrice: number;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'minutesForOverTimePrice',
    }),
  })
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'minutesForOverTimePrice',
      }),
    },
  )
  @Min(1, {
    message: i18nValidationMessage('validation.min', {
      name: 'minutesForOverTimePrice',
      value: 1,
    }),
  })
  @ApiProperty()
  minutesForOverTimePrice: number;
}
