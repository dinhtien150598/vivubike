import { ApiPropertyOptional } from '@nestjs/swagger';
import { ValidateIf } from 'class-validator';

export class RentingDto {
  @ValidateIf((_) => !!_?.pageSize)
  @ApiPropertyOptional({
    example: 1,
    description: 'Page number',
  })
  page: number;

  @ValidateIf((_) => !!_?.page)
  @ApiPropertyOptional({
    example: 5,
    description: 'Items per page number',
  })
  pageSize: number;
}
