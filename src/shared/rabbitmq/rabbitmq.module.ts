import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import { RABBITMQ_CLIENT } from './rabbitmq.constants';

/**
 * Single shared RabbitMQ publisher client. Replaces the three
 * byte-identical provider factories that used to live in lock, rent
 * and bicycle modules.
 */
@Module({
  providers: [
    {
      provide: RABBITMQ_CLIENT,
      useFactory: (configService: ConfigService) => {
        const rabbitmq = configService.get('rabbitmq');
        const rabbitmqUrl = `amqp://${rabbitmq.user}:${rabbitmq.password}@${rabbitmq.host}:${rabbitmq.port}`;
        const queueName = rabbitmq.queue;

        return ClientProxyFactory.create({
          transport: Transport.RMQ,
          options: {
            urls: [rabbitmqUrl],
            queue: queueName,
            // NOTE: no noAck / queueOptions here — the server (main.ts
            // connectMicroservice) owns the queue and its manual acks.
            // Passing noAck:false down makes the client's internal
            // reply consumer use manual acks, which RabbitMQ rejects
            // on amq.rabbitmq.reply-to (406 "reply consumer cannot
            // acknowledge") and crashed the process on first publish.
          },
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [RABBITMQ_CLIENT],
})
export class RabbitmqModule {}
