import { AdminModule } from '@modules/admin/admin.module';
import { ApiModule } from '@modules/admin/api/api.module';
import { AuthModule } from '@modules/auth/auth.module';
import { BicycleModule } from '@modules/bicycle/bicycle.module';
import { BillModule } from '@modules/bill/bill.module';
import { CouponModule } from '@modules/coupon/coupon.module';
import { DeviceModule } from '@modules/device/device.module';
import { FaqModule } from '@modules/faq/faq.module';
import { FileModule } from '@modules/file/file.module';
import { GuideModule } from '@modules/guide/guide.module';
import { KycModule } from '@modules/kyc/kyc.module';
import { LockModule } from '@modules/lock/lock.module';
import { NewsModule } from '@modules/news/news.module';
import { NotificationModule } from '@modules/notification/notification.module';
import { PaymentModule } from '@modules/payment/payment.module';
import { PermissionModule } from '@modules/admin/permission/permission.module';
import { RatingModule } from '@modules/rating/rating.module';
import { ReferralModule } from '@modules/referral/referral.module';
import { RentModule } from '@modules/rent/rent.module';
import { ReportModule } from '@modules/report/report.module';
import { RoleModule } from '@modules/admin/role/role.module';
import { SIMModule } from '@modules/admin/sim/sim.module';
import { StatisticModule } from '@modules/admin/statistic/statistic.module';
import { StationModule } from '@modules/station/station.module';
import { NoCronJobModule, TaskModule } from '@modules/task/task.module';
import { TicketModule } from '@modules/ticket/ticket.module';
import { TrackingModule } from '@modules/tracking/tracking.module';
import { UserModule } from '@modules/user/user.module';
import { ClassSerializerInterceptor, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import 'dotenv/config';
import { HttpThrottlerGuard } from '@common/guards/http-throttler.guard';
import { TransformInterceptor } from '@common/interceptors/transform.interceptor';
import { AcceptLanguageResolver, I18nModule, QueryResolver } from 'nestjs-i18n';
import { LoggerModule } from 'nestjs-pino';
import * as path from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import configuration from '@common/config/configuration';
import { CommuneModule } from './modules/commune/commune.module';
import { CountriesModule } from './modules/countries/countries.module';
import { DatabaseModule } from './modules/database/database.module';
import { DistrictModule } from './modules/district/district.module';
import { LogsModule } from './modules/logs/logs.module';
import { OrganizationModule } from './modules/organization/organization.module';
import { LockCommandModule } from '@shared/lock-command/lock-command.module';
import { MetricsInterceptor } from '@shared/metrics/metrics.interceptor';
import { MetricsModule } from '@shared/metrics/metrics.module';
import { QueueModule } from '@shared/queue/queue.module';
import { RabbitmqModule } from '@shared/rabbitmq/rabbitmq.module';
import { RedisModule } from '@shared/redis/redis.module';
import { RedisService } from '@shared/redis/redis.service';
import { RuntimeModule } from '@shared/runtime/runtime.module';
import { SystemConfigModule } from './modules/system-config/system-config.module';
import { SocketModule } from '@shared/socket/socket.module';
import { StringeeModule } from '@shared/stringee/stringee.module';

@Module({
  imports: [
    // Structured JSON logging (pino). The Nest logger is swapped for
    // it in main.ts (app.useLogger) so every existing Logger.log/warn/
    // error call site emits JSON without changes. No pino transport:
    // plain JSON on stdout — container-native, parsed by the log shipper.
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL || 'info',
        autoLogging: {
          // /metrics is scraped every few seconds and /health probed
          // every 30s — logging them would drown real traffic.
          ignore: (req) =>
            req.url?.startsWith('/health') || req.url?.startsWith('/metrics'),
        },
        // Request-id for correlation with FE/support: honor an incoming
        // x-request-id (LB/CDN trace ids) or mint a UUID; always echo it
        // back on the response.
        genReqId: (req, res) => {
          const incoming = req.headers['x-request-id'];
          const header = Array.isArray(incoming) ? incoming[0] : incoming;
          const id = header || randomUUID();
          res.setHeader('x-request-id', id);
          return id;
        },
        // Logger.log(msg, 'SomeContext') carries the context in the
        // record already; the mixin re-attaches it when a record only
        // has it via child bindings (PinoLogger.setContext).
        mixin: (obj: Record<string, unknown>) =>
          obj?.context !== undefined ? { context: obj.context } : {},
      },
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['.env'],
    }),
    ThrottlerModule.forRootAsync({
      // Redis storage → rate limits are GLOBAL across API replicas
      // (in-memory storage resets per process, multiplying every limit
      // by the replica count).
      imports: [RedisModule],
      inject: [RedisService],
      useFactory: (redisService: { redisClient: Redis }) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 100 }],
        storage: new ThrottlerStorageRedisService(redisService.redisClient),
      }),
    }),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(__dirname, '/i18n/'),
        watch: true,
      },
      resolvers: [
        { use: QueryResolver, options: ['lang'] },
        AcceptLanguageResolver,
      ],
    }),
    DatabaseModule,
    SystemConfigModule,
    process.env.CRONJOB === 'false' ? NoCronJobModule : TaskModule,
    ScheduleModule.forRoot(),
    AdminModule,
    UserModule,
    AuthModule,
    RoleModule,
    PermissionModule,
    FileModule,
    FaqModule,
    ApiModule,
    NotificationModule,
    DeviceModule,
    StationModule,
    BicycleModule,
    TicketModule,
    RatingModule,
    KycModule,
    RentModule,
    ReferralModule,
    PaymentModule,
    ReportModule,
    BillModule,
    NewsModule,
    LockModule,
    GuideModule,
    CouponModule,
    TrackingModule,
    LogsModule,
    SIMModule,
    StatisticModule,
    OrganizationModule,
    DistrictModule,
    CommuneModule,
    CountriesModule,
    SocketModule,
    RabbitmqModule,
    QueueModule,
    RuntimeModule,
    RedisModule,
    MetricsModule,
    LockCommandModule,
    StringeeModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: HttpThrottlerGuard },
    // Registration order matters: TransformInterceptor wraps the
    // response AFTER ClassSerializerInterceptor has stripped @Exclude'd
    // fields, so { data, meta } contains only serialized data.
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
    // Last on purpose: it only measures handler time and must not
    // change response behavior — innermost keeps the envelope and
    // serialization untouched.
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor },
  ],
})
export class AppModule {}
