import Payment from '@modules/payment/entities/payment.entity';
import Rent from '@modules/rent/entities/rent.entity';
import User from '@modules/user/entities/user.entity';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsEnum, IsNumber, IsObject, IsOptional } from 'class-validator';
import { BillAction, BillType } from '../bill.constant';

export class CreateBillDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'points',
      }),
    },
  )
  points: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'pointsAfterChange',
      }),
    },
  )
  pointsAfterChange: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'promotionPoints',
      }),
    },
  )
  promotionPoints: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'promotionPointsAfterChange',
      }),
    },
  )
  promotionPointsAfterChange: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'amount',
      }),
    },
  )
  amount: number;

  @IsEnum(BillAction, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(BillAction).join(', '),
      field: 'action',
    }),
  })
  action: BillAction;

  @IsEnum(BillType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(BillType).join(', '),
      field: 'type',
    }),
  })
  type: BillType;

  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'user',
    }),
  })
  user: User;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'userShare',
    }),
  })
  userShare?: User;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'userReceiver',
    }),
  })
  userReceiver?: User;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'payment',
    }),
  })
  payment?: Payment;

  @IsOptional()
  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'rent',
    }),
  })
  rent?: Rent;
}
