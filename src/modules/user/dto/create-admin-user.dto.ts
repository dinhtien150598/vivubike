import { Gender } from '@modules/user/user.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsString,
  ValidateIf,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { Status } from '../user.constant';

export class CreateAdminUserDto {
  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsEmail({}, { message: i18nValidationMessage('validation.email.notValid') })
  @ApiPropertyOptional({ example: 'example@gmail.com' })
  email: string;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @IsPhoneNumber('VN', {
    message: i18nValidationMessage('validation.phone.notValid'),
  })
  @ApiProperty({ example: '+84947754271' })
  phone: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'username' }),
  })
  @ApiPropertyOptional()
  username: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'password' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'password',
    }),
  })
  @ApiProperty({ example: '123' })
  password: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'fullName',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'fullName',
    }),
  })
  @ApiProperty({ example: 'Peter' })
  fullName: string;

  @IsOptional()
  @ValidateIf((_, value: string) => !!value)
  @IsDateString(
    {},
    {
      message: i18nValidationMessage('validation.isDateString', {
        name: 'dateOfBirth',
      }),
    },
  )
  @ApiPropertyOptional({ example: '2022-12-01' })
  dateOfBirth: string;

  @IsOptional()
  @IsEnum(Gender, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Gender).join(', '),
      field: 'gender',
    }),
  })
  @ApiPropertyOptional({
    enum: Gender,
    example: Gender.MALE,
  })
  gender: Gender;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'status',
    }),
  })
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(Status).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: Status,
    example: Status.ACTIVE,
  })
  status: Status;

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'roleIds',
    }),
  })
  @IsArray()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'roleIds',
      }),
    },
  )
  @ApiProperty({ type: [Number] })
  roleIds: number[];

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isRequired', {
        name: 'organizationId',
      }),
    },
  )
  @ApiPropertyOptional()
  organizationId: number;
}
