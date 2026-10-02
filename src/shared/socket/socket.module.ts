import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TokenService } from '@common/auth/token.service';
import { SocketGateway } from './socket.gateway';

// Task 3.4 — TokenService is registered locally (same pattern as
// AdminModule: JwtModule.register({}) + TokenService in providers).
// Importing AuthModule here would be circular — AuthModule imports
// NotificationModule, which imports SocketModule. Registering {} is
// enough: TokenService passes the audience secret per-call, it never
// reads a module-level default.
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [SocketGateway, TokenService],
  exports: [SocketGateway],
})
export class SocketModule {}
