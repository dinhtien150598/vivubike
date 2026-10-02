import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class FindByNameDto {
  @IsNotEmpty()
  @IsString()
  @ApiProperty()
  name: string;
}
