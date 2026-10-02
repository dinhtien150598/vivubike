import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { PermissionApis } from '@common/constants/api.constant';
import { ApiService } from './api.service';

@ApiTags('admin/apis')
@Controller('admin/apis')
export class ApiController {
  constructor(private readonly apiService: ApiService) {}

  @AdminAuth(PermissionApis.VIEW_PERMISSION)
  @ApiOperation({ summary: 'Get all APIs have required permission' })
  @Get('list')
  getApiRequired() {
    return this.apiService.listAllApiByGroup();
  }
}
