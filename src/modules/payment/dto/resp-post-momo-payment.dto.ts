import { i18nValidationMessage } from 'nestjs-i18n';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class RespPostMomoPayment {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'accessKey',
    }),
  })
  // Real MoMo IPN bodies carry accessKey — without it the whitelist
  // pipe would 400 every genuine callback.
  accessKey: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'partnerCode',
    }),
  })
  partnerCode: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'orderId',
    }),
  })
  orderId: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'requestId',
    }),
  })
  requestId: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'amount',
      }),
    },
  )
  amount: number;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'orderInfo',
    }),
  })
  orderInfo: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'orderType',
    }),
  })
  orderType: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'transId',
      }),
    },
  )
  transId: number;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'resultCode',
      }),
    },
  )
  resultCode: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'message',
    }),
  })
  message: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'payType',
    }),
  })
  payType: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'responseTime',
      }),
    },
  )
  responseTime: number;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'extraData',
    }),
  })
  extraData: any;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'signature',
    }),
  })
  signature: string;
}
