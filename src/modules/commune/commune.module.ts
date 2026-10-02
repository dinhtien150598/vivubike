import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommuneService } from './commune.service';
import Commune from './entities/commune.entity';
import { CommuneController } from './commune.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Commune])],
  controllers: [CommuneController],
  providers: [CommuneService],
  exports: [CommuneService],
})
export class CommuneModule {}
