import 'dotenv/config';

/**
 * JWT secrets per audience. Customers and admins use different secrets
 * so a token minted for one can never authenticate as the other — the
 * strategies additionally verify the `type` payload claim.
 */
export const jwtConstants = {
  // customers
  secret: process.env.JWT_KEY,
  expiresIn: process.env.JWT_KEY_EXPIRED,
  keyRefresh: process.env.JWT_KEY_REFRESH,
  refreshExpiresIn: process.env.JWT_KEY_REFRESH_EXPIRED,
  // admins
  adminSecret: process.env.JWT_KEY_ADMIN,
  adminKeyRefresh: process.env.JWT_KEY_ADMIN_REFRESH,
};

export type TokenType = 'user' | 'admin';

export interface TokenPayload {
  id: number;
  type: TokenType;
}
