import { UserAuth } from '@common/decorators/user-auth.decorator';
import { GetAuthUser } from '@common/decorators/current-principal.decorator';
import User from '@modules/user/entities/user.entity';
import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  EnvelopeOfDto,
  LoginResponseDto,
} from '@common/utils/swagger-envelope.dto';
import { I18n, I18nContext } from 'nestjs-i18n';
import { AuthService } from './auth.service';
import { LoginDto, LoginResponse, LogoutDto } from './dto/auth.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterV1Dto } from './dto/register-v1.dto';
import { CheckPhoneDto, RegisterDto } from './dto/register.dto';
import { ResendOtpRegisterDto } from './dto/resend-otp-register.dto';
import { ResetPasswordV1Dto } from './dto/reset-password-v1.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendOtpForgotPasswordDto } from './dto/send-otp-forgot-password.dto';
import { SendOtpRegisterDto } from './dto/send-otp-register.dto';
import { VerifyOtpForgotPasswordDto } from './dto/verify-otp-forgot-password.dto';
import { VerifyOtpRegisterDto } from './dto/verify-otp-register.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Login to service' })
  @ApiOkResponse({ type: EnvelopeOfDto(LoginResponseDto) })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  login(
    @Body() loginDto: LoginDto,
    @I18n() i18n: I18nContext,
  ): Promise<LoginResponse> {
    return this.authService.login(loginDto, i18n.lang);
  }

  @ApiOperation({ summary: 'Refresh token to service' })
  @ApiOkResponse({ type: EnvelopeOfDto(LoginResponseDto) })
  @Post('refreshToken')
  refreshToken(
    @Body() refreshTokenDto: RefreshTokenDto,
    @I18n() i18n: I18nContext,
  ): Promise<LoginResponse> {
    return this.authService.refresh(refreshTokenDto, i18n.lang);
  }

  @ApiOperation({ summary: 'Register account' })
  @ApiOkResponse({ type: EnvelopeOfDto(LoginResponseDto) })
  @Post('register')
  register(
    @Body() registerDto: RegisterDto,
    @I18n() i18n: I18nContext,
  ): Promise<LoginResponse> {
    return this.authService.register(registerDto, i18n.lang);
  }

  @ApiOperation({ summary: 'Check exist phone number before register' })
  @Post('checkPhone')
  checkPhone(
    @Body() phone: CheckPhoneDto,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.authService.checkPhoneNumber(phone, i18n.lang);
  }

  @ApiOperation({ summary: 'Check exist phone number forgot password' })
  @Post('check-phone-forgot-password')
  checkPhoneForgotPassword(
    @Body() phone: CheckPhoneDto,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.authService.checkPhoneForgotPassword(phone, i18n.lang);
  }

  @ApiOperation({ summary: 'Reset your password' })
  @Post('resetPassword')
  resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
    @I18n() i18n: I18nContext,
  ): Promise<boolean> {
    return this.authService.resetPassword(resetPasswordDto, i18n.lang);
  }

  @UserAuth()
  @ApiOperation({ summary: 'Logout to service' })
  @Post('logout')
  logout(@Body() logoutDto: LogoutDto, @GetAuthUser() user: User) {
    return this.authService.logout(logoutDto, user);
  }

  // otp
  @ApiOperation({ summary: 'Send otp register' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('send-otp-register')
  sendOtpRegister(
    @Body() payload: SendOtpRegisterDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.sendOtpRegister(payload, i18n.lang);
  }

  @ApiOperation({ summary: 'Resend otp register' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('resend-otp-register')
  resendOtpRegister(
    @Body() payload: ResendOtpRegisterDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.resendOtpRegister(payload, i18n.lang);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('verify-otp-register')
  verifyOtpRegister(
    @Body() payload: VerifyOtpRegisterDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.verifyOtpRegister(payload, i18n.lang);
  }

  @ApiOperation({ summary: 'Send otp forgot password' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('send-otp-forgot-password')
  sendOtpForgotPassword(
    @Body() payload: SendOtpForgotPasswordDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.sendOtpForgotPassword(payload, i18n.lang);
  }

  @ApiOperation({ summary: 'Resend otp forgot password' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('resend-otp-forgot-password')
  resendOtpForgotPassword(
    @Body() payload: SendOtpForgotPasswordDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.resendOtpForgotPassword(payload, i18n.lang);
  }

  @ApiOperation({ summary: 'Verify otp forgot password' })
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('verify-otp-forgot-password')
  verifyOtpForgotPassword(
    @Body() payload: VerifyOtpForgotPasswordDto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.verifyOtpForgotPassword(payload, i18n.lang);
  }

  @ApiOkResponse({ type: EnvelopeOfDto(User) })
  @Post('/register/V1')
  registerV1(@Body() payload: RegisterV1Dto, @I18n() i18n: I18nContext) {
    return this.authService.registerV1(payload, i18n.lang);
  }

  @Post('/reset-password/V1')
  resetPasswordV1(
    @Body() payload: ResetPasswordV1Dto,
    @I18n() i18n: I18nContext,
  ) {
    return this.authService.resetPasswordV1(payload, i18n.lang);
  }
}
