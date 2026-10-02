import { UseGuards, applyDecorators } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtUserGuard } from '@common/guards/jwt-user.guard';

/**
 * Marks an endpoint as customer-only: requires a valid `user`-type JWT.
 * End users have no permissions — customer routes never take keys.
 */
export const UserAuth = () =>
  applyDecorators(UseGuards(JwtUserGuard), ApiBearerAuth());
