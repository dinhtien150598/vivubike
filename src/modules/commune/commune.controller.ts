import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CommuneService } from './commune.service';

@ApiTags('Commune')
@Controller('commune')
export class CommuneController {
  constructor(private readonly communeService: CommuneService) {}

  @ApiOperation({
    summary: 'List xã theo quận/huyện',
  })
  @Get('/:code/district')
  allCommuneByDistrict(@Param('code') code: string) {
    return this.communeService.allCommuneByDistrict(code);
  }
}
