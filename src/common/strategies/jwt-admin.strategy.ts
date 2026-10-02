import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { VerifiedCallback } from 'passport-jwt';
import { jwtConstants } from '@common/constants/auth.constants';
import { AdminService } from '@modules/admin/admin.service';
import { Status } from '@modules/user/user.constant';

/**
 * Back-office tokens. Named 'jwt-admin' explicitly so it never collides
 * with the customer strategy. Loads the admin with roles → permissions
 * for the AdminPermissionsGuard, and rejects INACTIVE / soft-deleted.
 */
@Injectable()
export class JwtAdminStrategy extends PassportStrategy(Strategy, 'jwt-admin') {
  constructor(private readonly adminService: AdminService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtConstants.adminSecret,
    });
  }

  async validate(
    payload: { id: number; type: string },
    done: VerifiedCallback,
  ) {
    if (payload?.type !== 'admin') {
      return done(new UnauthorizedException());
    }
    const admin = await this.adminService.findById(+payload.id);
    if (!admin || admin.deletedAt || admin.status !== Status.ACTIVE) {
      return done(new UnauthorizedException());
    }
    return done(null, admin);
  }
}
