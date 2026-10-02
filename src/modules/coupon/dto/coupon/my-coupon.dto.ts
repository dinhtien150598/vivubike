import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { Type } from 'class-transformer';

export class MyCouponDto extends PageOptionsDto {
  // Redeclared so query-string values ('?page=2') are converted to numbers
  // before the @IsInt/@Min/@Max validators inherited from PageOptionsDto run.
  @Type(() => Number)
  declare page: number;

  @Type(() => Number)
  declare pageSize: number;
}
