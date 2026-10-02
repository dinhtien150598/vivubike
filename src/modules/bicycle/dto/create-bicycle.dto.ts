import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { BicycleState } from '../bicycle.constants';

export class CreateBicycleDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'name',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'name',
    }),
  })
  @ApiProperty({ description: 'Tên xe' })
  name: string;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @ApiPropertyOptional({ example: 'This is description' })
  description: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'licensePlate',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'licensePlate',
    }),
  })
  @ApiProperty({ description: 'Biển số xe' })
  licensePlate: string;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'lockId',
      }),
    },
  )
  @ApiPropertyOptional({ description: 'ID khóa xe' })
  lockId: number;

  @IsOptional()
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'stationId',
      }),
    },
  )
  @ApiPropertyOptional({ description: 'ID trạm xe' })
  stationId: number;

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

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Nhãn hiệu xe' })
  vendor: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Màu sắc xe' })
  color: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Ngày sản xuất xe' })
  productionDate: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Ngày sử dụng xe' })
  dateOfUse: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Ngày bảo dưỡng xe' })
  dateOfMaintain: string;

  @IsOptional()
  @IsEnum(BicycleState)
  @ApiPropertyOptional({ description: 'Trạng thái xe', enum: BicycleState })
  state: BicycleState;
}
