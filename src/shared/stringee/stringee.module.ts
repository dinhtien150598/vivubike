import { Global, Module } from '@nestjs/common';
import { StringeeService } from './stringee.service';
import { HttpModule } from '@nestjs/axios';

@Global()
@Module({
  imports: [
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
      headers: {
        'Content-type': 'application/json',
      },
    }),
  ],
  providers: [StringeeService],
  exports: [StringeeService],
})
export class StringeeModule {}
