import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DistrictService } from './district.service';

@ApiTags('District')
@Controller('district')
export class DistrictController {
  constructor(private readonly districtService: DistrictService) {}

  @ApiOperation({
    summary: 'List quận/huyện theo tỉnh/tp',
  })
  @Get('/:code/organization')
  allDistrictByOrganization(@Param('code') code: string) {
    return this.districtService.allDistrictByOrganization(code);
  }
}
