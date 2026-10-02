import { ApiProperty } from '@nestjs/swagger';
import { i18nValidationMessage } from 'nestjs-i18n';
import { IsNumber, IsObject, IsString } from 'class-validator';

export class FileDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'originalname',
    }),
  })
  @ApiProperty()
  originalname: string;

  @IsObject({
    message: i18nValidationMessage('validation.isObject', {
      name: 'buffer',
    }),
  })
  @ApiProperty()
  buffer: Buffer;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'mimetype',
    }),
  })
  @ApiProperty()
  mimetype: string;

  @IsNumber(
    {},
    {
      message: i18nValidationMessage('validation.isNumber', {
        name: 'size',
      }),
    },
  )
  @ApiProperty()
  size: number;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'filename',
    }),
  })
  @ApiProperty()
  filename: string;

  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'path',
    }),
  })
  @ApiProperty()
  path: string;
}

export class FileManualDto {
  @IsString({
    message: i18nValidationMessage('validation.isString', {
      name: 'url',
    }),
  })
  @ApiProperty()
  url: string;
}
