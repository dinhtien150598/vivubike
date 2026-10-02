import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateRatingDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'rating',
      }),
    },
  )
  @Max(5, {
    message: i18nValidationMessage('validation.max', {
      name: 'rating',
      value: 5,
    }),
  })
  @Min(0, {
    message: i18nValidationMessage('validation.min', {
      name: 'rating',
      value: 0,
    }),
  })
  @ApiProperty({ default: 5 })
  rating: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'trailerId',
      }),
    },
  )
  @ApiProperty({ example: 1 })
  rentId: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'message',
    }),
  })
  @ApiProperty({
    default: 'Nice trip',
    required: false,
    example: 'Nice trip',
  })
  message: string;
}
