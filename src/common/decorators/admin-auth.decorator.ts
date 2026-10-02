import { SetMetadata, UseGuards, applyDecorators } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAdminGuard } from '@common/guards/jwt-admin.guard';
import {
  ADMIN_PERMISSIONS_KEY,
  AdminPermissionsGuard,
} from '@common/guards/admin-permissions.guard';

/**
 * Marks an endpoint as back-office: requires a valid `admin`-type JWT.
 * With permission keys, the AdminPermissionsGuard requires EVERY key
 * to be granted by one of the admin's roles; without keys it is
 * authentication-only.
 */
export const AdminAuth = (...permissionKeys: string[]) =>
  applyDecorators(
    SetMetadata(ADMIN_PERMISSIONS_KEY, permissionKeys),
    UseGuards(JwtAdminGuard, AdminPermissionsGuard),
    ApiBearerAuth(),
  );
