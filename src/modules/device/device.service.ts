import { getRepository } from '@common/utils/legacy-repository';
import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { getMessaging } from 'firebase-admin/messaging';
import { DeleteResult, Not, Repository } from 'typeorm';
import Device from './entities/device.entity';
import { DeviceInfoDto } from './dto/device-info.dto';

@Injectable()
export class DeviceService {
  constructor(
    @InjectRepository(Device)
    private deviceRepository: Repository<Device>,
  ) {}

  verifyFcmToken(fcmToken: string): Promise<boolean> {
    return new Promise(async (resolve) => {
      return getMessaging()
        .send(
          {
            token: fcmToken,
          },
          true,
        )
        .then(() => resolve(true))
        .catch((error: Error) => {
          resolve(false);
        });
    });
  }

  async create(
    fcmToken: string,
    user: User,
    deviceInfo?: string,
  ): Promise<Device> {
    return await this.verifyFcmToken(fcmToken).then(async (valid: boolean) => {
      if (valid) {
        let device = await this.deviceRepository.findOne({
          where: {
            fcmToken,
            userId: user.id,
          },
        });

        if (!device) {
          const nDevice = new Device();
          nDevice.fcmToken = fcmToken;
          nDevice.user = user;
          nDevice.deviceInfo = deviceInfo || null;

          device = await this.deviceRepository.save(nDevice);
        } else {
          device.deviceInfo = deviceInfo || null;
          device = await this.deviceRepository.save(device);
        }

        return device;
      }
    });
  }

  async findAll(): Promise<Device[]> {
    return await this.deviceRepository.find({ relations: ['user'] });
  }

  async findFcmByUser(userId: number): Promise<string[]> {
    const devices: Device[] = await this.deviceRepository.find({
      where: { user: { id: userId } },
    });

    return devices.map((device: Device) => device.fcmToken);
  }

  async remove(fcmToken: string, user: User) {
    await this.deviceRepository.delete({
      fcmToken,
      userId: user.id,
    });
  }

  // info
  async getDeviceInfo(payload: DeviceInfoDto) {
    const phone = payload.phone.replace('+', '');
    const user = await getRepository(User).findOne({
      where: { phone },
      relations: ['devices'],
      order: {
        id: 'DESC',
      },
    });
    if (!user) throw new BadRequestException('User phone not found');

    return user.devices;
  }

  async registerNotification(
    fcmToken: string,
    user: User,
    deviceInfo?: string,
  ): Promise<Device> {
    let device = await this.deviceRepository.findOne({
      where: {
        fcmToken,
      },
      // relations: ['user'],
    });
    if (!device) {
      const nDevice = new Device();
      nDevice.fcmToken = fcmToken;
      nDevice.deviceInfo = deviceInfo || null;

      device = await this.deviceRepository.save(nDevice);
    } else {
      device.deviceInfo = deviceInfo || device.deviceInfo;
      device = await this.deviceRepository.save(device);
    }
    await this.deviceRepository.delete({
      id: Not(device.id),
      userId: user.id,
    });
    user.devices = [device];
    await getRepository(User).save(user);

    return device;
  }
}
