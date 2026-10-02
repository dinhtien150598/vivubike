import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import * as promClient from 'prom-client';
import { Observable } from 'rxjs';

// HTTP request duration, labeled by method/route/status. `route` uses
// the matched route PATTERN (e.g. /users/:id), never the raw URL, so
// label cardinality stays bounded as traffic grows.
export const HTTP_REQUEST_DURATION = new promClient.Histogram({
  name: 'vivubike_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // Envelope is an HTTP-only contract — same guard as
    // TransformInterceptor for RMQ/WebSocket contexts.
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    // Never instrument /metrics itself — the scraper would otherwise
    // observe its own scrape in the histogram.
    if (req.path === '/metrics') {
      return next.handle();
    }

    const route = req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : 'unmatched';
    const start = process.hrtime.bigint();

    // Observe on 'finish', not in an rxjs tap: the exception filter
    // runs AFTER the interceptor chain unwinds, so only by then does
    // res.statusCode hold the status the client actually received
    // (401/404/500 would be recorded as 200 from a tap).
    res.once('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      HTTP_REQUEST_DURATION.observe(
        { method: req.method, route, status: String(res.statusCode) },
        seconds,
      );
    });

    return next.handle();
  }
}
