import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleService } from '@modules/admin/role/role.service';
import Admin from '@modules/admin/entities/admin.entity';

export const ADMIN_PERMISSIONS_KEY = 'adminPermissions';

/**
 * Permission check for back-office routes, driven by @AdminAuth(...keys).
 * An empty key list allows any active admin (authentication-only
 * routes like /admin/auth/logout); otherwise EVERY listed permission
 * key must be granted by at least one of the admin's roles.
 * (RoleModule is @Global, so RoleService is injectable everywhere.)
 */
@Injectable()
export class AdminPermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly roleService: RoleService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredKeys: string[] = this.reflector.get<string[]>(
      ADMIN_PERMISSIONS_KEY,
      context.getHandler(),
    );

    if (!requiredKeys || requiredKeys.length === 0) {
      return true;
    }

    const admin = context.switchToHttp().getRequest().user as Admin;
    for (const key of requiredKeys) {
      const allowed = await this.roleService.can(admin.roles, key);
      if (!allowed) {
        throw new ForbiddenException(`Missing permission: ${key}`);
      }
    }
    return true;
  }
}
