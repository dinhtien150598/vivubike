import helmet from 'helmet';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import {
  ExpressAdapter,
  NestExpressApplication,
} from '@nestjs/platform-express';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from '@common/utils/http-exception.filter';
import 'dotenv/config';
import { cert, initializeApp } from 'firebase-admin/app';
import { i18nValidationErrorFactory } from 'nestjs-i18n';
// The pino-backed Nest logger — alias to keep the @nestjs/common Logger
// (routed through it after useLogger below) usable in this file.
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { LoggerInterceptor } from '@common/interceptors/logger.interceptor';
import { EnvelopeI18nValidationExceptionFilter } from '@common/utils/i18n-validation-exception.filter';
import { RABBITMQ_CLIENT } from '@shared/rabbitmq/rabbitmq.constants';

// Firebase credentials are gitignored; without them the API still
// boots — only FCM push / phone auth / Storage features are disabled.

let serviceAccount: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  serviceAccount = require('../serviceAccountKey');
} catch {
  serviceAccount = null;
}

async function bootstrap(): Promise<void> {
  process.env.TZ = 'UTC';
  if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) });
  } else {
    Logger.warn(
      'serviceAccountKey.json not found — Firebase features (FCM, phone auth, Storage) are disabled',
    );
  }
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
    {
      // Buffer boot logs (InstanceLoader, routes resolved) and flush
      // them through pino once useLogger swaps it in below — keeps
      // stdout pure JSON from the first line.
      bufferLogs: true,
    },
  );
  // Route every Nest Logger.log/warn/error call (the ~130 existing
  // call sites included) through pino as JSON. The LoggerModule is
  // configured in app.module.ts.
  app.useLogger(app.get(PinoLogger));
  // Origins from env (comma-separated); '*' only if explicitly set.
  const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: corsOrigins.includes('*') ? true : corsOrigins });
  app.use(helmet());
  const configService = app.get(ConfigService);
  const appName = configService.get<string>('app_name');
  const appUrl = configService.get<string>('app_url');
  const appEnv = configService.get<string>('app_env');
  const port = +configService.get<number>('port');
  const app_url_ssl = configService.get('app_url_ssl');
  const app_logger = configService.get('app_logger');
  const serverIpUrl = appEnv === 'production' ? appUrl : `${appUrl}:${port}`;
  console.log('🚀️ ~ serverIpUrl', serverIpUrl);

  if (app_logger === 'true') {
    app.useGlobalInterceptors(new LoggerInterceptor());
  }
  app.useGlobalPipes(
    new ValidationPipe({
      exceptionFactory: i18nValidationErrorFactory,
      transform: true,
      // Strip unknown properties and reject requests that send them —
      // see docs/API_CONTRACT.md ("Field lạ trong body/query → 400").
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalFilters(
    new EnvelopeI18nValidationExceptionFilter({ detailedErrors: false }),
  );

  const config: Omit<OpenAPIObject, 'paths'> = new DocumentBuilder()
    .addBearerAuth()
    .setTitle(appName)
    .setDescription('')
    .setVersion('1.0')
    .addTag('auth')
    .addServer(serverIpUrl, 'IP', {})
    .addServer(app_url_ssl, 'SSL', {})
    .build();

  if (appEnv !== 'production') {
    const document: OpenAPIObject = SwaggerModule.createDocument(app, config, {
      deepScanRoutes: true,
    });
    SwaggerModule.setup('api', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  // add rabbitmq microservice
  const rabbitmq = configService.get('rabbitmq');
  const rabbitmqUrl = `amqp://${rabbitmq.user}:${rabbitmq.password}@${rabbitmq.host}:${rabbitmq.port}`;
  const queueName = rabbitmq.queue;
  await app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [rabbitmqUrl],
      queue: queueName,
      noAck: false,
      queueOptions: {
        durable: true,
      },
    },
  });
  app.startAllMicroservices();

  // Connect the publisher eagerly: a lazy first-connect mid-traffic
  // raced its reply consumer and crashed the process (406 "reply
  // consumer cannot acknowledge"). Errors are logged, not fatal —
  // amqp-connection-manager reconnects on its own.
  const publisher = app.get(RABBITMQ_CLIENT);
  try {
    await publisher.connect();
    const channelWrapper = (
      publisher as unknown as {
        channelWrapper?: { on: (ev: string, cb: (e: Error) => void) => void };
      }
    ).channelWrapper;
    channelWrapper?.on('error', (err) =>
      Logger.error(`RMQ publisher channel error: ${err.message}`),
    );
  } catch (err) {
    Logger.error(
      `RMQ publisher initial connect failed (will retry on first emit): ${err?.message}`,
    );
  }

  await app.listen(port);
  if (appEnv === 'production') {
    Logger.log(`🚀 ~ App running at ${appUrl}/api`, 'NestApplication');
  } else {
    Logger.log(`🚀 ~ App running at ${appUrl}:${port}/api`, 'NestApplication');
  }
}

bootstrap();
