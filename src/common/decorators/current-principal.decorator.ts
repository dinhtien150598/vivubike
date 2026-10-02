import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Injects the authenticated customer (User entity loaded by
 * JwtUserStrategy) from request.user.
 */
export const GetAuthUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest().user,
);

/**
 * Injects the authenticated back-office admin (Admin entity with
 * roles → permissions, loaded by JwtAdminStrategy).
 */
export const GetAdmin = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest().user,
);
