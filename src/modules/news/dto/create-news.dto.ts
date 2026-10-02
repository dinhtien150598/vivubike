import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { i18nValidationMessage } from 'nestjs-i18n';
import { NewsStatus } from '../news.constant';

export class CreateNewsDto {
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
    message: i18nValidationMessage('validation.isString', {
      name: 'description',
    }),
  })
  @IsNotEmpty({
    message: i18nValidationMessage('validation.isRequired', {
      name: 'description',
    }),
  })
  @ApiProperty({ required: true, example: 'This is description' })
  description: string;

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

  @IsEnum(NewsStatus, {
    message: i18nValidationMessage('validation.matchEnum', {
      enum: Object.values(NewsStatus).join(', '),
      field: 'status',
    }),
  })
  @ApiProperty({
    enum: NewsStatus,
    example: NewsStatus.ACTIVE,
  })
  status: NewsStatus;
}
