import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
} from 'class-validator';
import { NotiType } from '../notification.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateNotiCoundReqDto {
  @IsNotEmpty()
  @IsEnum(NotiType)
  @ApiProperty({ enum: NotiType, example: NotiType.USER_KYC })
  notiType: NotiType;

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional()
  count_req_user_kyc?: number;

  @IsOptional()
  @IsNumber()
  @ApiPropertyOptional()
  count_req_user_report?: number;
}
