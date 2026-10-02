import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as ms from 'ms';
import {
  TokenType,
  TokenPayload,
  jwtConstants,
} from '@common/constants/auth.constants';

export interface TokenPair {
  token: string;
  expiredTime: number;
  refreshToken: string;
}

/**
 * Signs and verifies JWT pairs for both audiences. Access and refresh
 * tokens always carry an explicit `type` claim and are signed with the
 * audience-specific secret.
 */
@Injectable()
export class TokenService {
  constructor(private readonly jwtService: JwtService) {}

  private expiredAt(expiresIn: string): number {
    return Date.now() + ms(expiresIn as ms.StringValue);
  }

  private secrets(type: TokenType) {
    return type === 'user'
      ? { access: jwtConstants.secret, refresh: jwtConstants.keyRefresh }
      : {
          access: jwtConstants.adminSecret,
          refresh: jwtConstants.adminKeyRefresh,
        };
  }

  signPair(id: number, type: TokenType): TokenPair {
    const payload: TokenPayload = { id, type };
    const { access, refresh } = this.secrets(type);

    return {
      token: this.jwtService.sign(payload, { secret: access as string }),
      expiredTime: this.expiredAt(jwtConstants.expiresIn),
      refreshToken: this.jwtService.sign(payload, {
        secret: refresh as string,
        expiresIn: jwtConstants.refreshExpiresIn as any,
      }),
    };
  }

  verifyRefreshToken(refreshToken: string, type: TokenType): TokenPayload {
    const payload = this.jwtService.verify<TokenPayload>(refreshToken, {
      secret: this.secrets(type).refresh as string,
    });
    if (payload?.type !== type) {
      throw new UnauthorizedException();
    }
    return payload;
  }

  // Task 3.4 — mirror of verifyRefreshToken for the socket gateway's
  // handshake auth: same audience secret, plus the `type` claim check
  // so a user token can never authenticate as admin (or vice versa).
  verifyAccessToken(accessToken: string, type: TokenType): TokenPayload {
    const payload = this.jwtService.verify<TokenPayload>(accessToken, {
      secret: this.secrets(type).access as string,
    });
    if (payload?.type !== type) {
      throw new UnauthorizedException();
    }
    return payload;
  }
}
