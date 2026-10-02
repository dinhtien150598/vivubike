import Lock from '../entities/lock.entity';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsObject } from 'class-validator';

export class QueueSyncLockNearStationDto {
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'lock',
    }),
  })
  lock: Lock;
}
