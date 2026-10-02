import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class SharePointDto {
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'phone',
    }),
  })
  @IsString()
  @ApiProperty({
    description: 'Share point to user phone',
  })
  phone: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'amount',
      }),
    },
  )
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'amount',
    }),
  })
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1, description: 'Share point amount' })
  amount: number;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'message',
    }),
  })
  @ApiPropertyOptional()
  message: string;
}
