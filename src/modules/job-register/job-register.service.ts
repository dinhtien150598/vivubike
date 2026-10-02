import { Injectable, Logger } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';

@Injectable()
export class JobRegisterService {
  private readonly logger = new Logger(JobRegisterService.name);

  constructor(private readonly scheduleRegistry: SchedulerRegistry) {}

  createScheduledJob(
    jobName: string,
    cronTime: string,
    jobFunc: () => Promise<void>,
  ) {
    const job = new CronJob(cronTime, jobFunc);

    this.scheduleRegistry.addCronJob(jobName, job);
    job.start();
    this.logger.log(`🚀️ ~ job [${jobName}] start`, {
      cronTime,
    });
  }

  existedJob(jobName: string): boolean {
    const jobs = this.scheduleRegistry.getCronJobs();
    let existed = false;
    for (const job of jobs) {
      if (job[0] === jobName) {
        existed = true;
        break;
      }
    }
    return existed;
  }

  existedJobWithIMEI(IMEI: string): boolean {
    const jobs = this.scheduleRegistry.getCronJobs();
    let existed = false;
    for (const job of jobs) {
      const jobName = job[0];
      existed = jobName.includes(IMEI);
      if (existed) break;
    }
    return existed;
  }

  removeScheduledJob(jobName: string) {
    const job = this.scheduleRegistry.getCronJob(jobName);
    if (job) {
      job.stop();
      this.scheduleRegistry.deleteCronJob(jobName);
      this.logger.log(`🚀️ ~ job [${jobName}] stop`);
    }
  }
}
