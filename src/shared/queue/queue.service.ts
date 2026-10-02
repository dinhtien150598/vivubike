import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, QueueOptions, JobsOptions } from 'bullmq';

/**
 * BullMQ producer side. Queues are created lazily per name and share a
 * single Redis connection config (the Redis password must match
 * REDIS_PASSWORD used by docker-compose --requirepass).
 *
 * Consumer side (Worker) lives where the jobs are processed — gated by
 * CRONJOB so a multi-instance deployment has exactly one worker fleet.
 */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private queues = new Map<string, Queue>();

  constructor(private readonly configService: ConfigService) {}

  private connection(): QueueOptions['connection'] {
    return {
      host: this.configService.get('redis.host'),
      port: Number(this.configService.get('redis.port')) || 6379,
      password: this.configService.get('redis.password') || undefined,
    };
  }

  getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      this.queues.set(
        name,
        new Queue(name, {
          connection: this.connection(),
          defaultJobOptions: {
            removeOnComplete: { age: 3600, count: 500 },
            removeOnFail: { age: 24 * 3600 },
          },
        } as QueueOptions),
      );
    }
    return this.queues.get(name)!;
  }

  async addJob(
    queueName: string,
    name: string,
    data: Record<string, unknown>,
    opts?: JobsOptions,
  ): Promise<void> {
    await this.getQueue(queueName).add(name, data, {
      removeOnComplete: { age: 3600, count: 500 },
      removeOnFail: { age: 24 * 3600 },
      ...opts,
    });
  }

  /** Idempotent repeatable job — stable jobId dedupes on re-boot. */
  async ensureRepeatable(
    queueName: string,
    name: string,
    everyMs: number,
  ): Promise<void> {
    await this.getQueue(queueName).add(
      name,
      {},
      {
        repeat: { every: everyMs },
        jobId: name,
        removeOnComplete: { count: 50 },
      },
    );
  }

  async onModuleDestroy() {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}
