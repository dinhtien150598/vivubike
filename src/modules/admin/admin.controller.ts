import { Body, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Controller } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { I18n, I18nContext } from 'nestjs-i18n';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import {
  EnvelopeOfDto,
  PaginatedEnvelopeDto,
} from '@common/utils/swagger-envelope.dto';
import { UserApis } from '@common/constants/api.constant';
import { CreateUserDto } from '@modules/user/dto/create-user.dto';
import { ListUserDto } from '@modules/user/dto/list-user.dto';
import { UpdateUserDto } from '@modules/user/dto/update-user.dto';
import { AdminDepositUserPointDto } from '@modules/user/dto/admin-deposit-user-point.dto';
import { AdminToggleUserStatusDto } from '@modules/user/dto/admin-toggle-user-status.dto';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import Admin from './entities/admin.entity';
import { AdminService } from './admin.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { ListStaffDto } from './dto/list-staff.dto';

@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly userService: UserService,
  ) {}

  // ===== staff accounts =====

  @AdminAuth(UserApis.VIEW_USER)
  @ApiOperation({ summary: 'List staff accounts (SUPER_ADMIN excluded)' })
  @ApiOkResponse({ type: PaginatedEnvelopeDto(Admin) })
  @Get('admins')
  findStaff(@Query() query: ListStaffDto): Promise<any> {
    return this.adminService.findStaff(query);
  }

  @AdminAuth(UserApis.VIEW_USER)
  @ApiOperation({ summary: 'Get a staff account' })
  @ApiOkResponse({ type: EnvelopeOfDto(Admin) })
  @Get('admins/:id')
  findOneStaff(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.adminService.findOneStaff(+id, i18n.lang);
  }

  @AdminAuth(UserApis.ADD_USER)
  @ApiOperation({ summary: 'Create a staff account' })
  @ApiOkResponse({ type: EnvelopeOfDto(Admin) })
  @Post('admins')
  createStaff(@Body() payload: CreateStaffDto, @I18n() i18n: I18nContext) {
    return this.adminService.createStaff(payload, i18n.lang);
  }

  // ===== customer management =====

  @AdminAuth(UserApis.VIEW_USER)
  @ApiOperation({ summary: 'List customers' })
  @ApiOkResponse({ type: PaginatedEnvelopeDto(User) })
  @Get('users')
  findUsers(@Query() query: ListUserDto): Promise<any> {
    return this.userService.find(query);
  }

  @AdminAuth(UserApis.VIEW_USER)
  @ApiOperation({ summary: 'Get a customer' })
  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Get('users/:id')
  findOneUser(@Param('id') id: string, @I18n() i18n: I18nContext) {
    return this.userService.adminFindOne(+id, i18n.lang);
  }

  @AdminAuth(UserApis.ADD_USER)
  @ApiOperation({ summary: 'Create a customer account' })
  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Post('users')
  createUser(
    @GetAdmin() admin: Admin,
    @Body() payload: CreateUserDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.userService.createUser(admin, payload, i18n.lang);
  }

  @AdminAuth(UserApis.EDIT_USER)
  @ApiOperation({ summary: 'Update a customer account' })
  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Put('users/:id')
  updateUser(
    @GetAdmin() admin: Admin,
    @Param('id') id: string,
    @Body() payload: UpdateUserDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.userService.update(admin, +id, payload, i18n.lang);
  }

  @AdminAuth(UserApis.EDIT_USER)
  @ApiOperation({ summary: 'Manually deposit points to a customer' })
  @Post('users/:id/deposit-point')
  depositPoint(
    @GetAdmin() admin: Admin,
    @Param('id') id: string,
    @Body() payload: AdminDepositUserPointDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.userService.adminDepositUserPoint(
      +id,
      admin,
      payload,
      i18n.lang,
    );
  }

  @AdminAuth(UserApis.EDIT_USER)
  @ApiOperation({ summary: 'Activate / deactivate a customer' })
  @Post('users/:id/toggle-status')
  toggleStatus(
    @GetAdmin() admin: Admin,
    @Param('id') id: string,
    @Body() payload: AdminToggleUserStatusDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.userService.adminToggleStatusUser(
      +id,
      admin,
      payload,
      i18n.lang,
    );
  }
}
