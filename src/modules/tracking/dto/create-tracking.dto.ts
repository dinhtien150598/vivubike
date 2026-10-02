import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateTrackingDto {
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiProperty({ example: 21.0048967499086 })
  lat: number;

  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiProperty({ example: 105.80677102746375 })
  long: number;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'address',
    }),
  })
  @ApiProperty({ example: '82/116 Nhân Hòa' })
  address: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'battery',
      }),
    },
  )
  @ApiProperty({ example: 50 })
  battery: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'kilomets',
      }),
    },
  )
  @ApiProperty({ example: 10 })
  kilomets: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'calories',
      }),
    },
  )
  @ApiProperty({ example: 21 })
  calories: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'minutes',
      }),
    },
  )
  @ApiProperty({ example: 21 })
  minutes: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', { name: 'rentId' }),
    },
  )
  @ApiProperty({ example: 1 })
  rentId: number;
}
