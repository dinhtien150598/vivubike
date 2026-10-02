import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

class LocationDto {
  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiPropertyOptional()
  lat?: number;

  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiPropertyOptional()
  long?: number;
}

export class EndRentDto {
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

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'location',
    }),
  })
  @IsObject({
    message: i18nValidationMessage('validation.isObject', { name: 'location' }),
  })
  // @ValidateNested()
  @Type(() => LocationDto)
  @ApiPropertyOptional({
    example: {
      lat: 21.0048967499086,
      long: 105.80677102746375,
    },
    type: LocationDto,
  })
  location: LocationDto;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'rentId',
      }),
    },
  )
  @ApiProperty()
  rentId: number;

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional()
  stationId: number;
}
