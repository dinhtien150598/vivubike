import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class ReserveBicycleDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'bicycleId',
    }),
  })
  @ApiProperty({ example: 1 })
  bicycleId: number;
}
