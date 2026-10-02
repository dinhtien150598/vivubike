import Station from '@modules/station/entities/station.entity';
import { TicketType } from '@modules/ticket/ticket.constant';
import Bicycle from '@modules/bicycle/entities/bicycle.entity';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsEnum, IsObject } from 'class-validator';

export class StartRentDto {
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'bicycle',
    }),
  })
  bicycle: Bicycle;

  @IsEnum(TicketType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(TicketType).join(', '),
      field: 'ticketType',
    }),
  })
  ticketType: TicketType;

  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'station',
    }),
  })
  station: Station;
}
