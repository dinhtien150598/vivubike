import { Controller } from '@nestjs/common';
import { TaskService } from './task.service';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

@Controller('task')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @EventPattern('sync_bicycle_in_station')
  async queueSyncBicycleInStation(
    @Payload() payload: { IMEI: string },
    @Ctx() context: RmqContext,
  ) {
    try {
      await this.taskService.queueSyncBicycleInStation(payload.IMEI);
      this.ack(context);
    } catch (error) {
      console.log('[EventPattern-sync_bicycle_in_station]🛑️ ~ Errors ', error);
      this.drop(context);
    }
  }

  ack(context: RmqContext) {
    const channel = context.getChannelRef();
    const originalMsg = context.getMessage();
    channel.ack(originalMsg);
  }

  drop(context: RmqContext) {
    const channel = context.getChannelRef();
    const originalMsg = context.getMessage();
    channel.reject(originalMsg, false);
  }
}
