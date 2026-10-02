import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { RoleApis } from '@common/constants/api.constant';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { List } from '@common/utils/list-response';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DeleteResult } from 'typeorm';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleDto } from './dto/list-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import Role from './entities/role.entity';
import { RoleService } from './role.service';

@ApiTags('admin/roles')
@Controller('admin/roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @AdminAuth(RoleApis.ADD_ROLE)
  @ApiOperation({
    summary: '[ADMIN] Create a role, role have permission ADD_ROLE',
  })
  @Post()
  create(
    @Body() createRoleDto: CreateRoleDto,
    @I18n() i18n: I18nContext,
  ): Promise<Role> {
    return this.roleService.create(createRoleDto, i18n.lang);
  }

  @AdminAuth(RoleApis.VIEW_ROLE)
  @ApiOperation({
    summary: '[ADMIN] Find all role, role have permission VIEW_ROLE',
  })
  @Get()
  find(@Query() query: ListRoleDto): Promise<List<Role>> {
    return this.roleService.find(query);
  }

  @AdminAuth(RoleApis.VIEW_ROLE)
  @ApiOperation({
    summary: '[ADMIN] Find a role, role have permission VIEW_ROLE',
  })
  @Get(':id')
  findOne(@Param('id') id: string, @I18n() i18n: I18nContext): Promise<Role> {
    return this.roleService.findOne(+id, i18n.lang);
  }

  @AdminAuth(RoleApis.EDIT_ROLE)
  @ApiOperation({
    summary: '[ADMIN] Update a role, role have permission EDIT_ROLE',
  })
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateRoleDto: UpdateRoleDto,
    @I18n() i18n: I18nContext,
  ): Promise<Role> {
    return this.roleService.update(+id, updateRoleDto, i18n.lang);
  }

  @AdminAuth(RoleApis.DELETE_ROLE)
  @ApiOperation({
    summary: '[ADMIN] Delete a role, role have permission DELETE_ROLE',
  })
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @I18n() i18n: I18nContext,
  ): Promise<DeleteResult> {
    return this.roleService.remove(+id, i18n.lang);
  }
}
