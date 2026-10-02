import { ApiPropertyOptional } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PageOptionsDto } from '@common/utils/dto/page-options.dto';
import { OrderBy } from '@common/utils/order-by';
import { Status } from '@modules/user/user.constant';

export enum SortByStaff {
  ID = 'id',
  FULLNAME = 'fullName',
  USERNAME = 'username',
  CREATED_AT = 'createdAt',
}

export class ListStaffDto extends PageOptionsDto {
  @IsOptional()
  @IsEnum(SortByStaff, {
    message: i18nValidationMessage('validation.matchEnum', { name: 'sortBy' }),
  })
  @ApiPropertyOptional({ enum: SortByStaff, default: SortByStaff.ID })
  sortBy: SortByStaff = SortByStaff.ID;

  @IsOptional()
  @IsEnum(OrderBy, {
    message: i18nValidationMessage('validation.matchEnum', { name: 'orderBy' }),
  })
  @ApiPropertyOptional({ enum: OrderBy, default: OrderBy.DESC })
  orderBy: OrderBy = OrderBy.DESC;

  // Query strings arrive as strings — convert before validation.
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @ApiPropertyOptional({ description: 'Filter by role id' })
  roleId: number;

  @IsOptional()
  @IsEnum(Status, {
    message: i18nValidationMessage('validation.matchEnum', { name: 'status' }),
  })
  @ApiPropertyOptional({ enum: Status })
  status: Status;

  @IsOptional()
  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'search' }),
  })
  @ApiPropertyOptional({ description: 'Search by username / fullName / email' })
  search: string;
}
