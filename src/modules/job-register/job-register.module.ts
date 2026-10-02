import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import JobRegister from './entities/job-register.entity';
import { JobRegisterService } from './job-register.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([JobRegister])],
  providers: [JobRegisterService],
  exports: [JobRegisterService],
})
export class JobRegisterModule {}
