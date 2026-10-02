import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrganizationService } from './organization.service';

@ApiTags('Organization')
@Controller('organization')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @ApiOperation({
    summary: 'List tỉnh/thành phố trên Việt Nam',
  })
  @Get()
  getAllOrganization() {
    return this.organizationService.allOrganization();
  }

  @ApiOperation({
    summary: 'List tỉnh/thành phố theo mã Quốc gia',
  })
  @Get('/:code')
  allOrganizationByCountry(@Param('code') code: string) {
    return this.organizationService.allOrganizationByCountry(code);
  }
}
