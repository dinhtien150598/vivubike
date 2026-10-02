import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Min } from 'class-validator';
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
