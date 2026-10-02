import {
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { ProtocolLock } from '../lock.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ListAllPackageLockDto {
  @IsOptional()
  @IsString()
  @IsEnum(ProtocolLock)
  @ApiPropertyOptional({
    enum: ProtocolLock,
    example: ProtocolLock.HEARTBEAT,
    description: 'Bản tin khoá',
  })
  protocol: ProtocolLock;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  page: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  pageSize: number;
}
