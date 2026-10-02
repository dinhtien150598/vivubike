import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

export class GetLogHistoryDto {
  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  page: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  pageSize: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  fromDate?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  toDate?: string;
}
