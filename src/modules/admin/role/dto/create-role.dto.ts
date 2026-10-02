import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreateRoleDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'name' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'name' }),
  })
  @ApiProperty({ type: String })
  name: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  description: string;

  @IsOptional()
  @IsArray()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'userIds',
      }),
    },
  )
  @ApiPropertyOptional({ required: false, type: [Number] })
  userIds: number[];

  @IsOptional()
  @IsArray()
  @IsNumber(
    {},
    {
      each: true,
      message: i18nValidationMessage('validation.isArrayNumber', {
        name: 'permissionIds',
      }),
    },
  )
  @ApiPropertyOptional({ required: false, type: [Number] })
  permissionIds: number[];

  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'isActive',
    }),
  })
  @IsBoolean({
    message: i18nValidationMessage('validation.isBoolean', {
      name: 'isActive',
    }),
  })
  @ApiProperty({ default: true })
  isActive: boolean;
}
