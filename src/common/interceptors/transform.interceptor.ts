import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SKIP_ENVELOPE_METADATA } from '@common/decorators/skip-envelope.decorator';
import { wrap } from '@common/utils/api-envelope';

/**
 * Wraps every HTTP response in the standard { data, meta } envelope.
 * Registered globally AFTER ClassSerializerInterceptor so serialization
 * strips @Exclude'd fields before the payload is wrapped.
 *
 * - Microservice (RMQ @EventPattern) and WebSocket handlers are passed
 *   through untouched — the envelope is an HTTP-only contract.
 * - Handlers using @Res() bypass interceptors entirely (Nest semantics),
 *   so binary file responses and vendor redirects stay raw.
 * - Handlers decorated with @SkipEnvelope() return their body as-is,
 *   for the few endpoints whose consumer parses the raw body (payment
 *   gateway callbacks).
 */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    // getAllAndOverride over [handler, class]: @SkipEnvelope() works on
    // either the method or the whole controller.
    const skip = this.reflector.getAllAndOverride<boolean>(
      SKIP_ENVELOPE_METADATA,
      [context.getHandler(), context.getClass()],
    );
    if (skip) {
      return next.handle();
    }

    return next.handle().pipe(map((body) => wrap(body)));
  }
}
