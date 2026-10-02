import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { Status } from '../user.constant';

export class AdminToggleUserStatusDto {
  @IsNotEmpty()
  @IsEnum(Status)
  @IsString()
  @ApiProperty({ enum: Status, example: Status.ACTIVE })
  status: Status;
}
