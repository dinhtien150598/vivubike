import { ApiProperty } from '@nestjs/swagger';
import { PageMeta } from './api-envelope';

/**
 * Swagger schema helpers for the { data, meta } envelope.
 * The runtime envelope is plain JSON produced by TransformInterceptor;
 * these classes exist only to document it in Swagger.
 */
export class PageMetaDto implements PageMeta {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  pageSize: number;

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 5 })
  totalPage: number;
}

export class EnvelopeDto {
  @ApiProperty({ description: 'Response payload' })
  data: object;

  @ApiProperty({ type: PageMetaDto, nullable: true })
  meta: PageMetaDto | null;
}

/** Swagger schema for the auth token payload returned by login/register/refresh. */
export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token: string;

  @ApiProperty({
    example: 1727769600000,
    description: 'Token expiry as epoch milliseconds',
  })
  expiredTime: number;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  refreshToken: string;
}

/** Swagger class for a paginated envelope of `item` schemas. */
export function PaginatedEnvelopeDto(item: any) {
  class Inner extends EnvelopeDto {
    @ApiProperty({ type: [item] })
    declare data: any;

    @ApiProperty({ type: PageMetaDto })
    declare meta: PageMetaDto;
  }
  Object.defineProperty(Inner, 'name', {
    value: `PaginatedEnvelopeOf${item?.name ?? 'Item'}`,
  });
  return Inner;
}

/** Swagger class for a single-item envelope of `item` schema. */
export function EnvelopeOfDto(item: any) {
  class Inner extends EnvelopeDto {
    @ApiProperty({ type: item })
    declare data: any;
  }
  Object.defineProperty(Inner, 'name', {
    value: `EnvelopeOf${item?.name ?? 'Item'}`,
  });
  return Inner;
}
