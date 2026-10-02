import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { GuideStatus } from '../guide.constant';

export class CreateGuideDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'title',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'title',
    }),
  })
  @ApiProperty({ required: true, example: 'This is title' })
  title: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', { name: 'content' }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'content',
    }),
  })
  @ApiProperty({ required: true, example: 'This is content' })
  content: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'thumbnailId',
      }),
    },
  )
  @ApiProperty({ example: 1 })
  thumbnailId: number;

  @IsEnum(GuideStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(GuideStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: GuideStatus,
    example: GuideStatus.ACTIVE,
  })
  status: GuideStatus;
}
