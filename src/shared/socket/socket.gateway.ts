import { InjectEntityManager } from '@nestjs/typeorm';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { EntityManager } from 'typeorm';
import NotificationCountRequest from '@modules/notification/entities/notification-count-request.entity';
import { NotiType } from '@modules/notification/notification.constant';
import { convertPhone } from '@common/utils/common';

@WebSocketGateway(0, {
  cors: {
    origin: '*',
  },
})
export class SocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  constructor(
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  @WebSocketServer() server: Server;

  handleConnection(client: Socket) {}

  handleDisconnect(client: Socket) {}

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
