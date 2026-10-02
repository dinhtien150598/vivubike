import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { v4 as uuid } from 'uuid';
import * as dayjs from 'dayjs';
import {
  CouponApplicable,
  CouponStatus,
} from '@modules/coupon/coupon.constant';

export class CreateTemplateDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'title',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'title',
    }),
  })
  @ApiProperty({ required: true, example: 'This is title' })
  title: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({ example: 'This is description' })
  description: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'code',
    }),
  })
  @ApiPropertyOptional({ example: uuid() })
  code: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'discount',
      }),
    },
  )
  @Max(100, {
    message: i18nValidationMessage('validation.max', {
      name: 'discount',
      value: 100,
    }),
  })
  @Min(0, {
    message: i18nValidationMessage('validation.min', {
      name: 'discount',
      value: 0,
    }),
  })
  @ApiProperty({ default: 5 })
  discount: number;

  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isFullDateString', {
        name: 'startTime',
      }),
    },
  )
  @ApiProperty({ example: dayjs().toISOString() })
  startTime: string;

  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isFullDateString', {
        name: 'startTime',
      }),
    },
  )
  @ApiProperty({ example: dayjs().toISOString() })
  endTime: string;

  @IsEnum(CouponApplicable, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(CouponApplicable).join(', '),
      field: 'applicable',
    }),
  })
  @ApiProperty({
    enum: CouponApplicable,
    example: CouponApplicable.ALL,
  })
  applicable: CouponApplicable;

  @ValidateIf((_) => _?.applicable === CouponApplicable.USER)
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'userIds',
      }),
    },
  )
  @ApiProperty({ example: [1, 2, 3], default: [] })
  userIds: number[];

  @IsEnum(CouponStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(CouponStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: CouponStatus,
    example: CouponStatus.ACTIVE,
  })
  status: CouponStatus;
}
