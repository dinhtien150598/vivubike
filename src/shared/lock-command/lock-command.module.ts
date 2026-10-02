import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';
import { LockCommandService } from './lock-command.service';

@Global()
@Module({
  imports: [
    HttpModule.register({
      timeout: 10000,
      maxRedirects: 5,
    }),
  ],
  providers: [LockCommandService],
  exports: [LockCommandService],
})
export class LockCommandModule {}
