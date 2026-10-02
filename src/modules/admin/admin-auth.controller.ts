import { Body, Post } from '@nestjs/common';
import { Controller } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { I18n, I18nContext } from 'nestjs-i18n';
import { AdminAuth } from '@common/decorators/admin-auth.decorator';
import { GetAdmin } from '@common/decorators/current-principal.decorator';
import { EnvelopeOfDto } from '@common/utils/swagger-envelope.dto';
import { ChangePasswordDto } from '@modules/user/dto/change-password.dto';
import { RefreshTokenDto } from '@modules/auth/dto/refresh-token.dto';
import { AdminAuthService } from './admin-auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';

@ApiTags('admin/auth')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @ApiOperation({ summary: 'Admin login (username + password)' })
  @ApiOkResponse({ type: EnvelopeOfDto(Object) })
  login(@Body() payload: AdminLoginDto, @I18n() i18n: I18nContext) {
    return this.adminAuthService.login(payload, i18n.lang);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Exchange an admin refresh token for a new pair' })
  @ApiOkResponse({ type: EnvelopeOfDto(Object) })
  refresh(@Body() payload: RefreshTokenDto, @I18n() i18n: I18nContext) {
    return this.adminAuthService.refresh(payload.refreshToken, i18n.lang);
  }

  @AdminAuth()
  @Post('logout')
  @ApiOperation({ summary: 'Admin logout (tokens are discarded client-side)' })
  logout(@I18n() i18n: I18nContext) {
    return this.adminAuthService.logout();
  }

  @AdminAuth()
  @Post('change-password')
  @ApiOperation({ summary: 'Change the logged-in admin password' })
  changePassword(
    @GetAdmin() admin,
    @Body() payload: ChangePasswordDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.adminAuthService.changePassword(admin.id, payload, i18n.lang);
  }
}
