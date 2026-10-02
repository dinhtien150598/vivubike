import { apis } from '@common/constants/api.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class CreatePermissionDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'name' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'name' }),
  })
  @ApiProperty({ type: String })
  name: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional()
  description: string;

  // @IsOptional()
  // @IsNumber(
  //   {},
  //   {
  //     message: i18nValidationMessage('validation.isNumber', {
  //       name: 'roleId',
  //     }),
  //   },
  // )
  // @ApiPropertyOptional()
  // roleId: number;

  @IsArray()
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', { name: 'name' }),
  })
  @IsString({
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(apis).join(', '),
      field: 'apis',
    }),
    each: true,
  })
  @ApiProperty({ type: [String], enum: apis })
  apis: string[];
}
