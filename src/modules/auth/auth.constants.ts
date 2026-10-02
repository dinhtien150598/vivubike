import 'dotenv/config';

export const jwtConstants = {
  secret: process.env.JWT_KEY,
  expiresIn: process.env.JWT_KEY_EXPIRED,
  keyRefresh: process.env.JWT_KEY_REFRESH,
  refreshExpiresIn: process.env.JWT_KEY_REFRESH_EXPIRED,
};
