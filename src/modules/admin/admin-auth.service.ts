import { Injectable, UnauthorizedException } from '@nestjs/common';
import { I18nService } from 'nestjs-i18n';
import { TokenPair, TokenService } from '@common/auth/token.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { ChangePasswordDto } from '@modules/user/dto/change-password.dto';
import { AdminService } from './admin.service';
import Admin from './entities/admin.entity';

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly adminService: AdminService,
    private readonly tokenService: TokenService,
    private readonly i18n: I18nService,
  ) {}

  /** Login by username + password against the ADMIN table only. */
  async login(
    { username, password }: AdminLoginDto,
    lang: string,
  ): Promise<TokenPair> {
    const admin: Admin = await this.adminService.findByUsername(
      username.replace('+', ''),
    );

    if (!admin || admin.status === 'INACTIVE') {
      const message: string = await this.i18n.t('auth.wrongCredentials', {
        lang,
      });
      throw new UnauthorizedException(message);
    }

    const isValidPassword: boolean = await this.adminService.comparePassword(
      admin.id,
      password,
    );
    if (!isValidPassword) {
      const message: string = await this.i18n.t('auth.password.wrong', {
        lang,
      });
      throw new UnauthorizedException(message);
    }

    await this.adminService.updateTimeLogin(admin.id);
    return this.tokenService.signPair(admin.id, 'admin');
  }

  /** Exchanges a valid `admin` refresh token for a fresh pair. */
  async refresh(refreshToken: string, lang: string): Promise<TokenPair> {
    try {
      const payload = this.tokenService.verifyRefreshToken(
        refreshToken,
        'admin',
      );
      const admin = await this.adminService.findById(+payload.id);
      if (!admin || admin.deletedAt) {
        const message: string = await this.i18n.t('auth.refreshToken.invalid', {
          lang,
        });
        throw new UnauthorizedException(message);
      }
      return this.tokenService.signPair(admin.id, 'admin');
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      const message: string = await this.i18n.t('auth.refreshToken.invalid', {
        lang,
      });
      throw new UnauthorizedException(message);
    }
  }

  /**
   * JWTs are stateless — logout is acknowledged client-side (the FE
   * discards the tokens). Provided for API symmetry with the customer
   * logout endpoint.
   */
  async logout(): Promise<boolean> {
    return true;
  }

  async changePassword(
    adminId: number,
    dto: ChangePasswordDto,
    lang: string,
  ): Promise<boolean> {
    return this.adminService.changePassword(adminId, dto, lang);
  }
}
