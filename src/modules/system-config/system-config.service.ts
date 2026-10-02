import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SYSTEM_CONFIG } from '@common/constants/system-config.constant';
import { SystemConfig } from './entities/system-config.entity';
import { RedisService } from '@shared/redis/redis.service';

@Injectable()
export class SystemConfigService {
  constructor(
    @InjectRepository(SystemConfig)
    private repo: Repository<SystemConfig>,
    private readonly redisService: RedisService,
  ) {}

  async initSystemConfig() {
    let systemConfig = await this.repo.findOne({ where: {} });
    if (!systemConfig) {
      const nSystemConfig = new SystemConfig();
      nSystemConfig.minute_position_interval_scan_qr =
        SYSTEM_CONFIG.minute_position_interval_scan_qr;
      nSystemConfig.second_position_interval_scan_qr =
        SYSTEM_CONFIG.second_position_interval_scan_qr;
      nSystemConfig.second_position_interval_reting =
        SYSTEM_CONFIG.second_position_interval_reting;
      nSystemConfig.second_position_interval_locked =
        SYSTEM_CONFIG.second_position_interval_locked;
      nSystemConfig.minute_position_interval_endrent =
        SYSTEM_CONFIG.minute_position_interval_endrent;
      nSystemConfig.second_position_interval_endrent =
        SYSTEM_CONFIG.second_position_interval_endrent;
      nSystemConfig.block_distance_station =
        SYSTEM_CONFIG.block_distance_station;
      nSystemConfig.minute_ready_use_lock = SYSTEM_CONFIG.minute_ready_use_lock;
      nSystemConfig.heartbeat_timer = SYSTEM_CONFIG.heartbeat_timer;
      nSystemConfig.block_distance_rent = SYSTEM_CONFIG.block_distance_rent;
      nSystemConfig.block_distance_bicycle_and_station =
        SYSTEM_CONFIG.block_distance_bicycle_and_station;
      nSystemConfig.count_wrong_otp = SYSTEM_CONFIG.count_wrong_otp;
      nSystemConfig.minute_cancel_pending_rent =
        SYSTEM_CONFIG.minute_cancel_pending_rent;
      systemConfig = await this.repo.save(nSystemConfig);
    }
    console.log('🚀️ ~ systemConfig', systemConfig);

    // set redis cache
    await this.redisService.setValue(
      'system_config',
      JSON.stringify(systemConfig),
    );

    return;
  }

  async findOne() {
    let systemConfig = await this.repo.findOne({ where: {} });
    if (!systemConfig) {
      const nSystemConfig = new SystemConfig();
      nSystemConfig.minute_position_interval_scan_qr =
        SYSTEM_CONFIG.minute_position_interval_scan_qr;
      systemConfig = await this.repo.create(nSystemConfig);
    }
    return systemConfig;
  }
}
