import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService {
  private readonly redisClient: Redis;

  constructor(private readonly configService: ConfigService) {
    this.redisClient = new Redis({
      host: configService.get('redis.host'),
      port: Number(configService.get('redis.port')),
      password: configService.get('redis.password') || undefined,
    });
  }

  // ===================================
  /**
   * @WHAT :For internal redis (cache mem)
   */
  async setValue(
    key: string,
    value: string,
    expiredTime?: number,
  ): Promise<void> {
    if (expiredTime) {
      await this.redisClient
        .set(key, value)
        .then(() => this.redisClient.expire(key, expiredTime));
    } else {
      await this.redisClient.set(key, value);
    }
  }

  async setExpired(key: string, expiredTime: number) {
    await this.redisClient.expire(key, expiredTime);
  }

  async getValue(key: string): Promise<any> {
    return await this.redisClient.get(key);
  }

  async delValue(key: string): Promise<number> {
    return await this.redisClient.del(key);
  }

  async getTtlKey(key: string) {
    return await this.redisClient.ttl(key);
  }

  /**
   * SET key value EX ttl NX — true chỉ khi key VỪA được tạo (chưa tồn
   * tại). Dùng làm throttle exactly-once (VD: cảnh báo OT 1 lần/rent —
   * key ot-warn:{rentId} TTL 24h).
   */
  async setIfNotExists(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const res = await this.redisClient.set(key, value, 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  }

  // Round-trip liveness probe backing GET /health (app.controller).
  async ping(): Promise<string> {
    return this.redisClient.ping();
  }
}
