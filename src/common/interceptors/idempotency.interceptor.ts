import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, of } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { RedisService } from '@shared/redis/redis.service';

/**
 * Task 1.5 — Idempotency-Key for the money-moving trip routes
 * (unlock / temporaryUnlock / rent end). Clients send the same
 * `Idempotency-Key` header on retries (double-tap, FE retry after
 * timeout); the first successful response body is cached in Redis for
 * 24h and replayed with an `X-Idempotent-Replay: true` header instead
 * of charging/refunding twice.
 *
 * Route-level interceptor: it caches the handler's raw return value,
 * so a replay still flows through the global ClassSerializer +
 * TransformInterceptor and gets the standard { data, meta } envelope.
 * A handler that throws is never cached — only successful responses.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly redisService: RedisService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const key = request.headers['idempotency-key'];
    if (!key || typeof key !== 'string') return next.handle();

    const http = context.switchToHttp().getResponse<Response>();
    const redisKey = `idem:${request.method}:${request.route?.path ?? request.url}:${key}`;

    const cached = await this.redisService.getValue(redisKey);
    if (cached) {
      http.setHeader('X-Idempotent-Replay', 'true');
      return of(JSON.parse(cached));
    }

    return next.handle().pipe(
      mergeMap(async (body) => {
        await this.redisService.setValue(
          redisKey,
          JSON.stringify(body ?? null),
          24 * 3600,
        );
        return body;
      }),
    );
  }
}
