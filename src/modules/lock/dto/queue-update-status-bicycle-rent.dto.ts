import Rent from '../../rent/entities/rent.entity';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsBoolean, IsNumber, IsObject, IsOptional } from 'class-validator';

export class QueueUpdateStatusBicycleRentDto {
  @IsOptional()
  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isLocked',
    }),
  })
  isLocked?: boolean;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  bicycleId: number;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'state',
    }),
  })
  state?: any;

  @IsOptional()
  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'sendNoti',
    }),
  })
  sendNoti?: boolean;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'lat',
      }),
    },
  )
  lat?: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'long',
      }),
    },
  )
  long?: number;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'rent',
    }),
  })
  rent?: Rent;
}
