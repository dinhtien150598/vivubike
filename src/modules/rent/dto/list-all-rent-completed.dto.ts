import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { TicketType } from '../../ticket/ticket.constant';

export class ListAllRentCompletedDto {
  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  page: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  pageSize: number;

  @IsOptional()
  @IsNumberString()
  @ApiPropertyOptional({ description: 'ID tram bat dau' })
  fromStationId: number;

  @IsOptional()
  @IsNumberString()
  @ApiPropertyOptional({ description: 'ID tram ket thuc' })
  toStationId: number;

  // search
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Tim kiem theo phone, fullName' })
  search: string;

  @IsOptional()
  @IsEnum(TicketType)
  @ApiPropertyOptional({
    description: 'Tìm kiếm theo loại vé',
    enum: TicketType,
  })
  ticketType: TicketType;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  fromDate: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  toDate: string;
}
