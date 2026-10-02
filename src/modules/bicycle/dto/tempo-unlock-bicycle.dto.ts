import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class TemporaryUnlockBicycleDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  @ApiProperty({ example: 1 })
  bicycleId: number;

  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiPropertyOptional({ example: 21.0048701 })
  lat?: number;

  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiPropertyOptional({ example: 105.8071407 })
  long?: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', { name: 'rentId' }),
    },
  )
  @ApiPropertyOptional()
  rentId: number;
}
