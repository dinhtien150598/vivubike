import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumberString } from 'class-validator';

export class StationNearUserDto {
  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  bicycleId: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  lat: number;

  @IsNotEmpty()
  @IsNumberString()
  @ApiProperty()
  long: number;
}
