import { PermissionModule } from '@modules/admin/permission/permission.module';
import { forwardRef, Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Role from './entities/role.entity';
import { RoleController } from './role.controller';
import { RoleService } from './role.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Role]),
    forwardRef(() => PermissionModule),
  ],
  controllers: [RoleController],
  providers: [RoleService],
  exports: [RoleService],
})
export class RoleModule {}
