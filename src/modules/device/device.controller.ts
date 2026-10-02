import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { DeviceService } from './device.service';
import { ApiTags } from '@nestjs/swagger';
import { DeviceInfoDto } from './dto/device-info.dto';

@ApiTags('devices')
@Controller('device')
export class DeviceController {
  constructor(private readonly deviceService: DeviceService) {}

  @Post('/info')
  verifyOtpRegister(@Body() payload: DeviceInfoDto) {
    return this.deviceService.getDeviceInfo(payload);
  }
}
