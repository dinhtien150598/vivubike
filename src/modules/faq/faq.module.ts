import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Faq from './entities/faq.entity';
import { FaqAdminController } from './faq-admin.controller';
import { FaqController } from './faq.controller';
import { FaqService } from './faq.service';

@Module({
  imports: [TypeOrmModule.forFeature([Faq])],
  controllers: [FaqController, FaqAdminController],
  providers: [FaqService],
})
export class FaqModule {}
