import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumberString, ValidateIf } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class DetailStationDto {
  @ValidateIf((_) => !!_?.long)
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiPropertyOptional({ example: 21.0048967499086 })
  lat: number;

  @ValidateIf((_) => !!_?.lat)
  @IsNumberString(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiPropertyOptional({ example: 105.80677102746375 })
  long: number;
}
