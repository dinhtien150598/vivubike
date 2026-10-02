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
            noAck: false,
            queueOptions: {
              durable: true,
              persistent: true,
            },
          },
        });
      },
      inject: [ConfigService],
    },
  ],
  exports: [RABBITMQ_CLIENT],
})
export class RabbitmqModule {}
