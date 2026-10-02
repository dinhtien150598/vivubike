import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Base for every list DTO. Module DTOs extend it and declare their own
 * `sortBy` (with their module's SortBy enum) plus their filters.
 *
 * Every property MUST carry class-validator decorators — the global
 * ValidationPipe runs with whitelist: true, which strips undecorated
 * properties from the request before the service sees them.
 */
export class PageOptionsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  @ApiPropertyOptional({
    description: 'Page number, starting at 1',
    default: 1,
  })
  page = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({ description: 'Items per page', default: 10 })
  pageSize = 10;
}
