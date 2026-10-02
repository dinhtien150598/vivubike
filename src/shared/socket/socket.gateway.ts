import { InjectEntityManager } from '@nestjs/typeorm';
import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { EntityManager } from 'typeorm';
import { TokenService } from '@common/auth/token.service';
import NotificationCountRequest from '@modules/notification/entities/notification-count-request.entity';
import { NotiType } from '@modules/notification/notification.constant';
import { convertPhone } from '@common/utils/common';

// Task 3.4 — the gateway now carries user JWTs in the socket handshake,
// so its origin allowlist is the same env-driven list as HTTP (main.ts)
// instead of '*'. Listing '*' in CORS_ORIGIN still means allow-all — an
// explicit opt-in, never the default.
const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost')
  .split(',')
  .map((o) => o.trim());

@WebSocketGateway(0, {
  cors: {
    origin: corsOrigins.includes('*') ? true : corsOrigins,
  },
})
export class SocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(SocketGateway.name);

  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly tokenService: TokenService,
  ) {}

  @WebSocketServer() server: Server;

  /**
   * Task 3.4 — user trip rooms. The FE connects with
   * `io(url, { auth: { token: '<JWT user>' } })`; a valid USER access
   * token joins room `user:{id}`, the target of every `trip:*` event.
   *
   * Policy:
   *  - no token  → legacy client, allowed through unchanged: the admin
   *    badge flow (count-noti-request / noti-request / user-debt-point)
   *    has no auth today — pre-existing, deliberately not changed this
   *    round. It joins no room, so it never receives `trip:*` events.
   *  - bad token → disconnected (fail closed): an expired or
   *    wrong-audience token must not silently degrade into "connected
   *    but no room".
   */
  /**
   * Redis adapter — trip:state / trip:ended emits cross API replicas
   * (a user connected to instance A receives events emitted from
   * instance B). Requires only the standard redis config.
   */
  afterInit(server: Server) {
    if (process.env.REDIS_HOST) {
      const redisOpts = {
        host: process.env.REDIS_HOST,
        port: Number(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
      };
      server.adapter(createAdapter(new Redis(redisOpts), new Redis(redisOpts)));
    }
  }

  async handleConnection(client: Socket) {
    const token = client.handshake?.auth?.token;
    if (!token) return;
    try {
      const payload = this.tokenService.verifyAccessToken(token, 'user');
      await client.join(`user:${payload.id}`);
    } catch (error) {
      this.logger.warn(
        `[socket] disconnect ${client.id}: invalid user token (${error?.message})`,
      );
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {}

  /**
   * Task 3.4 — single choke point for user-room emits. Socket failures
   * are swallowed here (and the call sites wrap again): a dead socket
   * must never break the telemetry / end-rent flow it only reports on.
   */
  emitToUser(
    userId: number,
    event: 'trip:state' | 'trip:ended',
    payload: Record<string, unknown>,
  ): void {
    try {
      // `server` is undefined only if an emit races the gateway init —
      // exactly the failure class this guard exists for.
      this.server?.to(`user:${userId}`).emit(event, payload);
    } catch (error) {
      this.logger.warn(
        `[socket] emit ${event} to user:${userId} failed: ${error?.message}`,
      );
    }
  }

  @SubscribeMessage('count-noti-request')
  async handleMessage(client: Socket, payload: any) {
    const notiCount = await this.entityManager
      .getRepository(NotificationCountRequest)
      .findOne({ where: {} });
    this.server.emit('noti-request', notiCount);
  }

  @SubscribeMessage('update-noti-request')
  async updateNotiRequest(
    client: Socket,
    payload: { notiType: NotiType; count: number },
  ) {
    const { count, notiType } = payload;
    let notiCount = await this.entityManager
      .getRepository(NotificationCountRequest)
      .findOne({ where: {} });
    let count_req_user_kyc = notiCount.count_req_user_kyc || 0;
    let count_req_user_report = notiCount.count_req_user_report || 0;
    switch (notiType) {
      case NotiType.USER_KYC:
        count_req_user_kyc =
          count_req_user_kyc >= count ? count_req_user_kyc - count : 0;
        break;
      case NotiType.USER_REPORT:
        count_req_user_report =
          count_req_user_report >= count ? count_req_user_report - count : 0;
        break;
      default:
        break;
    }
    notiCount.count_req_user_kyc = count_req_user_kyc;
    notiCount.count_req_user_report = count_req_user_report;
    notiCount = await this.entityManager
      .getRepository(NotificationCountRequest)
      .save(notiCount);
    this.server.emit('updated-noti-request', notiCount);
  }

  async emitUpdateNotiCount(notiType: NotiType) {
    let notiCount = await this.entityManager
      .getRepository(NotificationCountRequest)
      .findOne({ where: {} });
    switch (notiType) {
      case NotiType.USER_KYC:
        notiCount.count_req_user_kyc = notiCount.count_req_user_kyc + 1;
        break;
      case NotiType.USER_REPORT:
        notiCount.count_req_user_report = notiCount.count_req_user_report + 1;
        break;
      default:
        break;
    }
    notiCount = await this.entityManager
      .getRepository(NotificationCountRequest)
      .save(notiCount);

    this.server.emit('increase-noti-count', notiCount);
    return notiCount;
  }

  async emitUserDebtPoint(payload: { phone: string; debtPoint: number }) {
    this.server.emit('user-debt-point', {
      phone: convertPhone(payload.phone),
      debtPoint: payload.debtPoint,
    });
  }
}
