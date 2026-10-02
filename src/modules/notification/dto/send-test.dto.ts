import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { NotiType } from '../notification.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class PayloadSendTest {
  @IsNotEmpty()
  @IsNumber()
  @ApiProperty()
  userId: number;
}

export class SendTestDto {
  @IsOptional()
  @IsEnum(NotiType)
  @ApiPropertyOptional({ enum: NotiType, example: NotiType.USER_KYC })
  notiType: NotiType;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  title: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional()
  body: string;

  @IsNotEmpty()
  @IsArray()
  @IsString({ each: true })
  @ApiProperty({ type: [String] })
  fcmToken: string[];

  @IsNotEmpty()
  @ApiProperty({
    type: PayloadSendTest,
  })
  payload: PayloadSendTest;
}

export class SocketTestDto {
  @IsEnum(NotiType)
  @IsString()
  @ApiProperty({ enum: NotiType, example: NotiType.USER_KYC })
  notiType: NotiType;
}
