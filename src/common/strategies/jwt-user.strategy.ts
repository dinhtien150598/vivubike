import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { VerifiedCallback } from 'passport-jwt';
import { jwtConstants } from '@common/constants/auth.constants';
import { UserService } from '@modules/user/user.service';
import { Status } from '@modules/user/user.constant';

/**
 * Customer tokens. Named 'jwt-user' explicitly so it never collides
 * with the admin strategy. Rejects INACTIVE and soft-deleted accounts.
 */
@Injectable()
export class JwtUserStrategy extends PassportStrategy(Strategy, 'jwt-user') {
  constructor(private readonly userService: UserService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtConstants.secret,
    });
  }

  async validate(
    payload: { id: number; type: string },
    done: VerifiedCallback,
  ) {
    if (payload?.type !== 'user') {
      return done(new UnauthorizedException());
    }
    const user = await this.userService.findById(+payload.id);
    if (!user || user.deletedAt || user.status !== Status.ACTIVE) {
      return done(new UnauthorizedException());
    }
    return done(null, user);
  }
}
