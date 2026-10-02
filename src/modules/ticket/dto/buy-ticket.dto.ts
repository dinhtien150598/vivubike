import { TicketType } from '@modules/ticket/ticket.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, Min } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class BuyTicketDto {
  // @IsNumber(
  //   {},
  //   {
  //     message: i18nValidationMessage('validation.isNumber', {
  //       name: 'projectId',
  //     }),
  //   },
  // )
  // @ApiProperty({ example: 1 })
  // projectId: number;

  /**
   * Task 2.6 — loại vé muốn mua. Bỏ trống = DAY (hành vi cũ giữ nguyên).
   * MONTH chỉ mua số lượng 1 và kích hoạt ngay 30 ngày kể từ lúc mua.
   */
  @IsOptional()
  @IsEnum(TicketType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(TicketType).join(', '),
      field: 'ticketType',
    }),
  })
  @ApiPropertyOptional({
    enum: TicketType,
    default: TicketType.DAY,
    example: TicketType.DAY,
  })
  ticketType?: TicketType;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'quantity',
      }),
    },
  )
  @Min(1, {
    message: i18nValidationMessage('validation.min', {
      name: 'quantity',
      value: 1,
    }),
  })
  @ApiProperty({ example: 1 })
  quantity: number;
}
