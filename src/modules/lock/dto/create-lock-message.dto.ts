import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

interface IMessageData {
  protocol: string;
  data: Record<string, any>;
}

export class CreateLockMessageDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  IMEI: string;

  @IsOptional()
  @ApiPropertyOptional()
  message: IMessageData;
}
