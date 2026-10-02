import { Controller, Get, Header } from '@nestjs/common';
import { SkipEnvelope } from '@common/decorators/skip-envelope.decorator';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import * as promClient from 'prom-client';

// Default process metrics (GC, event loop lag, heap, open fds, ...)
// exported under the vivubike_ prefix. Registered once per process:
// the default registry is a prom-client module singleton and this
// file is loaded a single time by Node's module cache.
promClient.collectDefaultMetrics({ prefix: 'vivubike_' });

// Scraped by Prometheus. Must stay PUBLIC (no global auth guard is
// registered) and outside the rate limiter — the scraper out-paces
// the default 100 req/min and a 429 would surface as scrape gaps.
@SkipThrottle()
@SkipEnvelope() // Prometheus cần raw text — envelope JSON phá scraper
@Controller('metrics')
export class MetricsController {
  @Get()
  @ApiExcludeEndpoint()
  @Header('Content-Type', promClient.register.contentType)
  async metrics(): Promise<string> {
    return promClient.register.metrics();
  }
}
