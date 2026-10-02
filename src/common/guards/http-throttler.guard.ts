import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * HTTP-only throttler. The base ThrottlerGuard throws on non-HTTP
 * contexts — RMQ @EventPattern handlers (lock telemetry) and the
 * WebSocket gateway must pass through untouched.
 */
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }
    return super.canActivate(context);
  }
}
