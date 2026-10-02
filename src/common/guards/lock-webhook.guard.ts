import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Optional shared-secret protection for the lock telemetry webhooks
 * (POST /lock/message, /lock/message-data). The paths themselves are
 * FROZEN — the vendor server posts to them.
 *
 * Behavior:
 *  - LOCK_WEBHOOK_SECRET set: the request must carry an `x-api-key`
 *    header matching it (constant-time compare).
 *  - LOCK_WEBHOOK_SECRET unset: requests pass, and a one-time warning
 *    is logged so production deployments notice the open endpoint.
 */
@Injectable()
export class LockWebhookGuard implements CanActivate {
  private logger = new Logger(LockWebhookGuard.name);
  private warnedOnce = false;

  canActivate(context: ExecutionContext): boolean {
    const secret = process.env.LOCK_WEBHOOK_SECRET;

    if (!secret) {
      if (!this.warnedOnce) {
        this.warnedOnce = true;
        this.logger.warn(
          'LOCK_WEBHOOK_SECRET is not set — lock telemetry webhooks accept unauthenticated requests',
        );
      }
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const provided = request?.headers?.['x-api-key'];
    const ok =
      typeof provided === 'string' &&
      provided.length === secret.length &&
      crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
    if (!ok) {
      throw new ForbiddenException('Invalid webhook key');
    }
    return true;
  }
}
