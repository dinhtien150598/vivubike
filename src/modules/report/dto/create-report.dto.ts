import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import { ApiProperty } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsNumber, IsObject } from 'class-validator';

export class CreateReportDto {
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'rent',
    }),
  })
  @ApiProperty()
  rent: Rent;

  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'user',
    }),
  })
  @ApiProperty()
  user: User;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'overTime',
      }),
    },
  )
  @ApiProperty()
  overTime: number;
}
