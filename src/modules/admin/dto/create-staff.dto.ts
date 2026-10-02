import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { Status } from '@modules/user/user.constant';

export class CreateStaffDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'username' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'username',
    }),
  })
  @ApiProperty({ required: true, example: 'staff01' })
  username: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'fullName' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'fullName',
    }),
  })
  @ApiProperty({ required: true, example: 'Nguyen Van A' })
  fullName: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'phone' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'phone' }),
  })
  @ApiProperty({ required: true, example: '0900000002' })
  phone: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'email' }),
  })
  @ApiPropertyOptional({ example: 'staff01@vivubike.vn' })
  email: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'password' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'password',
    }),
  })
  @ApiProperty({ required: true, example: 'password' })
  password: string;

  @IsOptional()
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', { name: 'status' }),
  })
  @ApiPropertyOptional({ enum: Status, default: Status.ACTIVE })
  status: Status;

  @IsArray({
    message: i18nValidationMessage('validation.isArray', { name: 'roleIds' }),
  })
  @ArrayNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'roleIds',
    }),
  })
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isNumber', {
        name: 'roleIds',
      }),
    },
  )
  @ApiProperty({ required: true, type: [Number], example: [2] })
  roleIds: number[];
}
