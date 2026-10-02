import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateLogDto {
  @IsOptional()
  @IsString()
  protocol?: string;

  @IsOptional()
  @IsBoolean()
  isUpdate?: boolean;

  @IsObject()
  message: any;
}
