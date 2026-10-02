import { TicketType } from '@modules/ticket/ticket.constant';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';

export class UnlockBicycleDto {
  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'bicycleId',
      }),
    },
  )
  @ApiProperty({ example: 1 })
  bicycleId: number;

  @IsEnum(TicketType, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(TicketType).join(', '),
      field: 'ticketType',
    }),
  })
  @ApiPropertyOptional({
    enum: TicketType,
    example: TicketType.BLOCK,
  })
  ticketType: TicketType;

  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'lat' }) },
  )
  @ApiProperty({
    description: 'Get location lat from user',
    example: 21.0048967499086,
  })
  lat?: number;

  @IsOptional()
  @IsNumber(
    {},
    { message: i18nValidationMessage('validation.isNumber', { name: 'long' }) },
  )
  @ApiPropertyOptional({
    description: 'Get location long from user',
    example: 105.80677102746375,
  })
  long?: number;
}
