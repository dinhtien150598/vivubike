import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiOperation } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Response } from 'express';
import { I18n, I18nContext } from 'nestjs-i18n';
import { DataSource } from 'typeorm';
import { RedisService } from '@shared/redis/redis.service';
import { AppService } from './app.service';

const HEALTH_CHECK_TIMEOUT_MS = 5_000;

type CheckStatus = 'up' | 'down';

interface HealthStatus {
  status: 'ok' | 'degraded';
  checks: { db: CheckStatus; redis: CheckStatus };
  uptime: number;
  version: string;
}

// Race the check against a hard timeout so a hung DB/Redis cannot hang
// the healthcheck (docker would otherwise never see a degraded state).
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timeout after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// package.json version via require — tsconfig has no resolveJsonModule.
let appVersion = 'unknown';
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  appVersion = require('../package.json').version ?? appVersion;
} catch {
  // keep 'unknown'
}

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Health check' })
  getHello(@I18n() i18n: I18nContext): Promise<string> {
    return this.appService.getHello(i18n.lang);
  }

  // Liveness/readiness for docker healthcheck, LBs and Prometheus
  // blackbox. SkipThrottle: infra probes must never be rate-limited —
  // a 429 would read as "app down" and trigger restarts.
  // BullMQ connectivity is intentionally not checked: a Redis-backed
  // queue client that is momentarily reconnecting does not mean the
  // API should be restarted.
  @Get('health')
  @ApiExcludeEndpoint()
  @SkipThrottle()
  async health(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthStatus> {
    const checks = {
      db: await this.checkDb(),
      redis: await this.checkRedis(),
    };
    const status: HealthStatus['status'] =
      checks.db === 'up' && checks.redis === 'up' ? 'ok' : 'degraded';

    // 503 when degraded. Set on the response directly (passthrough):
    // throwing an HttpException would route through HttpExceptionFilter,
    // which replaces the body with { data: null, ... } — the checks
    // payload would be lost. This way TransformInterceptor still wraps.
    res.status(status === 'ok' ? 200 : 503);

    return {
      status,
      checks,
      uptime: Math.round(process.uptime()),
      version: appVersion,
    };
  }

  private async checkDb(): Promise<CheckStatus> {
    try {
      await withTimeout(
        this.dataSource.query('SELECT 1'),
        HEALTH_CHECK_TIMEOUT_MS,
      );
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<CheckStatus> {
    try {
      const pong = await withTimeout(
        this.redisService.ping(),
        HEALTH_CHECK_TIMEOUT_MS,
      );
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }
}
